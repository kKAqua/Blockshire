// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IVitality} from "./IVitality.sol";

interface IVitalLedger {
    function consumeFood(address player, uint256 item, uint256 units) external;
    function goods() external view returns (IBrewGoods);
    function initialized() external view returns (bool);
    function owner() external view returns (address);
}
interface IBrewGoods {
    function issueBeer(address player, uint256 units) external;
}
interface IVitalRoster {
    function hasBed(uint256 house) external view returns (bool);
    function assignment(address player, uint8 group, uint256 id) external view returns (bool, uint256);
}
interface IVitalRanch { function workshop() external view returns (address); }
interface IVitalGame { function checkOpen(uint8 module) external view; }
interface IVitalHouses { function designOf(uint256 id) external view returns (uint32); }
interface IVitalHome {
    function houses() external view returns (IVitalHouses);
    function farmRoster() external view returns (IVitalRoster);
    function cropland() external view returns (address);
    function wildlife() external view returns (IVitalRanch);
    function admission() external view returns (IVitalGame);
    function canPlay(address player) external view returns (bool);
    function equipped(address player) external view returns (bool,uint256,uint256,uint256,bool,bool);
}

/// Shared by the wallet's entire roster. Equipment changes can end rest but never refill bars.
/// No block polling, keeper, ERC-1155 operator approval or expiry transaction is needed.
abstract contract Vitality is IVitality {
    IVitalLedger private immutable ledger = IVitalLedger(msg.sender);
    IVitalHome private immutable residence;
    uint64 private revision = 1;
    // Each closed interval preserves only the clock settings in their public
    // positions. An unrelated edit (e.g. a recipe) needs no extra interval.
    uint64 private clockId = 1;
    struct Window { uint64 end; uint32[42] terms; }
    mapping(uint64 => Window) private history;
    // [0..3] caps & real seconds per point (awake drain, bed gain), [4..6] house rates,
    // [7..10] thresholds, [11..14] wear discount, fatigue surcharge, hungry & empty drain bps,
    // [15..20] action costs (hundredths), [21] hunger bps,
    // [22..39] satiety and stamina in whole points for four items then five dishes.
    // [40] hundredths per real hour, [41] whole points protected from time only.
    uint32[42] private rules;
    // Energy has nine extra decimal places to preserve fractional changes across actions.
    uint256 private constant SCALE = 1e9;
    uint256 private constant POINT = 100*SCALE;
    struct State {
        uint64 energy;
        uint32 food;
        uint64 timestamp;
        uint64 clock; // zero until this wallet actually starts
        uint16 remainder; // numerator modulo 3600, in hundredths of a point
        uint8 bed; // zero awake, otherwise the house design's rule index (4..6)
        uint256 house;
    }
    mapping(address => State) private players;

    // Independent from the five on-site meals. Neither stocking nor selling a
    // bottle confers a buff, starts a clock or changes a player's recovery.
    struct BeerRules { uint16 wheat; uint16 satiety; uint16 stamina; uint32 cooldown; uint64 revision; }
    BeerRules public beerRules = BeerRules(3,12,12,1800,1);
    mapping(address => uint256) public nextDrink;
    uint256 public brewed;
    uint256 public drunk;
    event BeerRulesChanged(uint64 revision);
    event Brewed(address indexed player,uint256 units,uint256 wheat);
    event BeerDrunk(address indexed player,uint256 nextDrink);

    mapping(uint256 => uint256) public foodConsumed;
    event VitalityChanged(uint64 revision);
    event Rested(address indexed player,uint256 indexed house,bool sleeping);
    event Ate(address indexed player,uint256 indexed item,uint256 units);
    event Activity(address indexed player,uint8 action,uint256 stamina,uint256 satiety);
    error Exhausted();
    error InvalidRest();
    error InvalidFood();
    error StaleVitality();
    error InvalidVitals();

    constructor(address home) {
        residence=IVitalHome(home);
        // Initial values fit in two bytes. Storage and administrator input
        // remain uint32. Order matches the public rules above.
        bytes memory initial =
            hex"00640064005a000c271030d43a98005a001e000a001e01f407d030d43a98"
            hex"0096003c008c0064006404b01770"
            hex"000600000008000000060002000c0005"
            hex"00070003001000080044000c0022000f00640014"
            hex"00320014";
        for(uint256 i;i<42;++i) {
            // Read the word ending at this two-byte entry, including for i=0.
            uint256 word;
            assembly ("memory-safe") { word := mload(add(initial,mul(add(i,1),2))) }
            rules[i]=uint16(word);
        }
    }

    // Same fixed-size payload as 004, different semantics. Never infer the version from length.
    function staminaVersion() external pure returns(uint8) { return 5; }

    function vitalityRules() external view returns(uint32[42] memory,uint64) {
        return (rules,revision);
    }

    function _mealRevised(uint8 id) internal virtual;

    function setVitalityRules(uint32[42] calldata v,uint64 expected) external {
        require(msg.sender==ledger.owner());
        if(expected!=revision) revert StaleVitality();
        for(uint256 i;i<2;++i) {
            if(v[i]<10 || v[i]>1000 || v[i+2]<1 || v[i+2]>1 days) revert InvalidVitals();
        }
        for(uint256 i=4;i<=6;++i) if(v[i]<1000 || v[i]>50000) revert InvalidVitals();
        if(v[9]==0 || v[9]>v[8] || v[8]>=v[7] || v[7]>v[0] || v[10]==0 || v[10]>v[1]
            || v[11]>5000 || v[12]>10000 || v[13]<10000 || v[14]<v[13] || v[14]>50000
            || v[21]>20000 || v[40]>10000 || v[41]>v[1]) revert InvalidVitals();
        for(uint256 i=15;i<=20;++i) if(v[i]>10000) revert InvalidVitals();
        for(uint256 i=22;i<40;++i) if(v[i]>1000) revert InvalidVitals();
        // Lock a pending meal purchase to the restorative terms quoted to the player.
        for(uint8 i;i<5;++i){
            uint256 k=30+2*i;
            if(v[k]!=rules[k] || v[k+1]!=rules[k+1]) _mealRevised(i);
        }
        // Time-based terms: indices 0..6, 10, 13, 14, 40 and 41.
        bytes12 keys=hex"000102030405060a0d0e2829";
        for(uint256 i;i<keys.length;++i) {
            uint8 k=uint8(keys[i]);
            if(v[k]==rules[k]) continue;
            Window storage old=history[clockId++];
            old.end=uint64(block.timestamp);
            for(uint256 j;j<keys.length;++j) {
                uint8 key=uint8(keys[j]);
                old.terms[key]=rules[key];
            }
            break;
        }
        rules=v;
        emit VitalityChanged(++revision);
    }

    // Count seconds at the opening rate, including the second crossing a threshold.
    function _above(State memory s,uint256 threshold,uint256 elapsed,uint256 loss,uint256 floor)
        private pure returns(uint256)
    {
        if(s.food<threshold) return 0;
        if(loss==0 || floor>=threshold) return elapsed;
        unchecked {
            return Math.min(elapsed,Math.ceilDiv((s.food-threshold+1)*3600-s.remainder,loss));
        }
    }

    function _advance(State memory s,uint32[42] storage r,uint256 end) private view returns(uint256 fullAt) {
        // Ordered block times, <=1000 points, <=50,000 bps and <3600 carry.
        // Even uint64.max seconds * 50,000 * POINT fits in uint256.
        unchecked {
            uint256 elapsed=end-s.timestamp;
            uint256 cap=uint256(r[0])*POINT;
            uint32 maxFood=r[1]*100;
            uint32 floor=r[41]*100;
            uint256 loss=r[40];
            // Apply caps at the start of each interval, even a zero-length one.
            // A higher floor never feeds a wallet already below it.
            if(s.food>maxFood) {
                s.food=maxFood;
                s.remainder=0;
            }
            if(s.food<=floor) s.remainder=0;
            uint256 e=Math.min(s.energy,cap);
            if(s.bed!=0) {
                uint256 speed=POINT*r[s.bed];
                uint256 interval=10000*uint256(r[3]);
                uint256 gain=elapsed*speed/interval;
                if(e+gain<cap) {
                    fullAt=s.timestamp+Math.ceilDiv((cap-e)*interval,speed);
                }
                e=Math.min(cap,e+gain);
            } else {
                uint256 fed=_above(s,r[10]*100,elapsed,loss,floor);
                uint256 nonempty=_above(s,1,elapsed,loss,floor);
                uint256 weighted=fed*10000+(nonempty-fed)*r[13]+(elapsed-nonempty)*r[14];
                uint256 delta=weighted*POINT/(10000*uint256(r[2]));
                e=delta>=e ? 0 : e-delta;
            }
            s.energy=uint64(e);
            if(s.food>floor) {
                uint256 accrued=elapsed*loss+s.remainder;
                if(accrued/3600>=s.food-floor) {
                    s.food=floor;
                    s.remainder=0;
                } else {
                    s.food-=uint32(accrued/3600);
                    s.remainder=uint16(accrued%3600);
                }
            }
            s.timestamp=uint64(end);
        }
    }

    // Reads and writes run the same timeline. The last player action already
    // settled all earlier windows. Never iterate over players or elapsed ticks.
    function _project(address player) private view returns(State memory s,uint256 fullAt) {
        s=players[player];
        if(s.clock==0) {
            unchecked {
                s.energy=uint64(uint256(rules[0])*POINT);
                s.food=rules[1]*100;
                s.timestamp=uint64(block.timestamp);
            }
            return (s,0);
        }
        while(s.clock<clockId) {
            Window storage old=history[s.clock++];
            _advance(s,old.terms,old.end);
        }
        fullAt=_advance(s,rules,block.timestamp);
    }

    function vitals(address player) external view returns(
        uint256 stamina,uint256 satiety,bool sleeping,uint256 fullAt,uint256 house,uint64 rulesRevision
    ) {
        (State memory s,uint256 end)=_project(player);
        return (s.energy/SCALE,s.food,s.bed!=0,end,s.house,revision);
    }

    // Kept for ABI compatibility. recoveryBps scales the active mode: awake
    // loss or bed recovery. The mode is returned by vitals at the same block.
    function satietyClock(address player) external view returns(
        bool started,uint32 perHour,uint32 floor,uint32 recoveryBps,uint32 secondsPerPoint
    ) {
        (State memory s,)=_project(player);
        uint32 rate=s.bed!=0 ? rules[s.bed] : s.food==0 ? rules[14] : s.food<rules[10]*100 ? rules[13] : 10000;
        return (s.clock!=0,rules[40],rules[41],rate,s.bed!=0 ? rules[3] : rules[2]);
    }

    function _save(address player,State memory s) private {
        if(s.bed!=0) emit Rested(player,s.house,false);
        s.house=0;
        s.bed=0;
        s.clock=clockId;
        if(s.food<=rules[41]*100) s.remainder=0;
        players[player]=s;
    }

    function sleep(uint256 house,uint64 expected) external {
        if(expected!=revision) revert StaleVitality();
        require(ledger.initialized());
        residence.admission().checkOpen(4);
        (bool character,,,,,)=residence.equipped(msg.sender);
        if(!character || !residence.canPlay(msg.sender) || house==type(uint256).max) revert InvalidRest();
        IVitalRoster roster=residence.farmRoster();
        (bool bound,)=roster.assignment(msg.sender,1,house);
        (State memory s,)=_project(msg.sender);
        if(!bound || !roster.hasBed(house) || s.bed!=0) revert InvalidRest();
        s.clock=clockId;
        s.house=house;
        uint32 design=residence.houses().designOf(house);
        s.bed=design<3 ? uint8(4+design) : 4;
        players[msg.sender]=s;
        emit Rested(msg.sender,house,true);
    }

    function wake() external {
        (State memory s,)=_project(msg.sender);
        if(s.bed==0) revert InvalidRest();
        _save(msg.sender,s);
    }

    function interrupt(address player,uint256 house) external {
        require(msg.sender==address(residence.farmRoster()));
        State storage prior=players[player];
        // Only FarmRoster.checkpointCharacter sends the sentinel. The first
        // equip starts both clocks in that transaction. Swapping is not a refill.
        bool character=house==type(uint256).max;
        if((character && prior.clock==0) || (prior.bed!=0 && (character || house==prior.house))) {
            (State memory s,)=_project(player);
            _save(player,s);
        }
    }

    function _restore(address player,uint256 pair,uint256 units,bool personal) internal {
        _refill(player,rules[pair],rules[pair+1],units,personal);
    }

    function _refill(address player,uint256 food,uint256 stamina,uint256 units,bool personal) private {
        // The only callers pass 1..100 units. Recovery and both caps are
        // limited to 1000 points, so each scaled product is at most 1e16.
        unchecked {
            (State memory s,)=_project(player);
            food*=100;
            stamina*=POINT;
            uint256 cap=uint256(rules[0])*POINT;
            uint256 maxFood=uint256(rules[1])*100;
            if(personal && (food==0 || s.food+food*(units-1)>=maxFood)
                && (stamina==0 || s.energy+stamina*(units-1)>=cap)) revert InvalidFood();
            s.food=uint32(Math.min(maxFood,s.food+food*units));
            if(food!=0 && s.food==maxFood) s.remainder=0;
            s.energy=uint64(Math.min(cap,s.energy+stamina*units));
            _save(player,s);
        }
    }

    function setBeerRules(uint16 wheat,uint16 satiety,uint16 stamina,uint32 cooldown,uint64 expected) external {
        require(msg.sender==ledger.owner() && expected==beerRules.revision);
        if(wheat==0 || wheat>100 || satiety>1000 || stamina>1000 || (satiety==0 && stamina==0)
            || cooldown>1 days) revert InvalidVitals();
        beerRules=BeerRules(wheat,satiety,stamina,cooldown,expected+1);
        emit BeerRulesChanged(expected+1);
    }

    function brew(uint256 units,uint64 expected) external {
        if(expected!=beerRules.revision) revert StaleVitality();
        if(units==0 || units>100) revert InvalidFood();
        uint256 wheat=units*beerRules.wheat;
        ledger.consumeFood(msg.sender,4000,wheat);
        brewed+=units;
        emit Brewed(msg.sender,units,wheat);
        // The ERC-1155 receiver runs only after the full debit and counters.
        ledger.goods().issueBeer(msg.sender,units);
    }

    function drinkBeer(uint64 expected) external {
        BeerRules memory b=beerRules;
        if(expected!=b.revision) revert StaleVitality();
        if(block.timestamp<nextDrink[msg.sender]) revert InvalidFood();
        _refill(msg.sender,b.satiety,b.stamina,1,true);
        ++drunk;
        nextDrink[msg.sender]=block.timestamp+b.cooldown;
        ledger.consumeFood(msg.sender,6100,1);
        emit BeerDrunk(msg.sender,nextDrink[msg.sender]);
    }

    function eat(uint256 item,uint256 units,uint64 expected) external {
        if(expected!=revision) revert StaleVitality();
        uint256 k=item==4001?22:item==4004?24:item==4006?26:item==6001?28:0;
        if(k==0 || units==0 || units>100) revert InvalidFood();
        _restore(msg.sender,k,units,true);
        foodConsumed[item]+=units;
        ledger.consumeFood(msg.sender,item,units);
        emit Ate(msg.sender,item,units);
    }

    function work(address player,uint8 action,uint256 wear) external returns(uint256) {
        if(action==0) require(msg.sender==residence.cropland());
        else require(action<=5 && msg.sender==residence.wildlife().workshop());
        (State memory s,)=_project(player);
        if(action==5 && s.energy<uint256(rules[9])*POINT) revert Exhausted();
        if(s.energy>=uint256(rules[7])*POINT) wear-=wear*rules[11]/10000;
        unchecked {
            // Action 0..5, base <= 10,000, both charges <= 20,000. Wear
            // is supplied externally and stays checked above this block.
            uint256 base=rules[15+action];
            uint256 cost=base;
            if(s.energy<uint256(rules[8])*POINT) cost+=Math.ceilDiv(base*rules[12],10000);
            uint256 food=Math.ceilDiv(base*rules[21],10000);
            s.food=uint32(food>=s.food?0:s.food-food);
            s.energy=uint64(cost*SCALE>=s.energy?0:s.energy-cost*SCALE);
        }
        _save(player,s);
        emit Activity(player,action,s.energy/SCALE,s.food);
        return wear;
    }
}

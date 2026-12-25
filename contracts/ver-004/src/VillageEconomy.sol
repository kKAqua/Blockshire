// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {NextEconomy as Rules} from "./economy/NextEconomy.sol";
import {Vitality} from "./Vitality.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

interface IVillageLedger {
    function owner() external view returns (address);
    function settle() external;
    function pools(uint256 id) external view returns (uint128 stock, uint128 cash);
    function terms(uint256 id) external view returns (uint32 stock, uint32 reserve, uint16, uint16, bool, uint64, uint64, uint32);
    function closePrice(uint256 id, uint256 day) external view returns (uint256);
}
interface IVillageClock {
    function gameTick() external view returns (uint256);
    function epochBlock() external view returns (uint256);
}

/// @notice A single ledger owns every token. This immutable child keeps rules,
/// bounded spending envelopes, action-time benefits and read-only observations.
contract VillageEconomy is Vitality {
    IVillageLedger public immutable policy;
    IVillageClock private immutable clock;
    uint256 private constant CENT = 1e16;
    struct Recipe {
        uint16[4] units;
        uint16[4] buffs;
        uint32 secondsActive;
        uint16 markupBps;
        uint64 revision;
    }
    struct Active { uint16[4] buffs; uint64 until; uint8 id; }
    struct Rule { uint16[4] factors; uint16 decay; uint64 revision; }
    struct Fractions { uint32 demand; uint16 decay; }
    mapping(uint8 => Recipe) private menu;
    mapping(address => Active) private active;
    mapping(uint256 => Rule) private seasons;
    mapping(uint256 => Fractions) public carry;
    mapping(uint256 => uint256) public lastDecay;
    uint256 public mealsSold;
    uint256 public salesCents;
    uint256 public costCents;
    uint256[3] private balances = [uint256(140000),40000,20000];
    uint16[3] private weights = [6000,3000,1000];
    uint64 private weightRevision = 1;
    mapping(uint256 => uint256) private invalidClose;
    Rules.Policy private projection;
    uint128 private supply;
    uint16 private activity;
    uint256 private observedDay;

    // Both filters start at 1% and can be disabled separately. A change settles every due window under its
    // previous rules. It cannot clear an existing alert or change accepted work.
    struct DemandRules { uint16 stockBps; uint16 volumeBps; uint64 revision; }
    DemandRules public demandRules = DemandRules(100,100,1);
    event DemandRulesChanged(uint16 stockBps,uint16 volumeBps,uint64 revision);
    function setDemandRules(uint16 stockBps,uint16 volumeBps,uint64 revision) external admin {
        require(revision==demandRules.revision && stockBps<=5000 && volumeBps<=1000);
        demandRules=DemandRules(stockBps,volumeBps,revision+1);
        emit DemandRulesChanged(stockBps,volumeBps,revision+1);
    }

    event MealChanged(uint8 indexed id,uint64 revision);
    event SeasonChanged(uint256 indexed id,uint64 revision);
    event WeightsChanged(uint64 revision);
    event MealSold(address indexed player,uint8 indexed id,uint256 priceCents,uint256 costCents,uint64 until);
    event Spoiled(uint256 indexed id,uint256 units);
    event BudgetChanged(uint256 quests,uint256 livestock,uint256 eventsBalance);
    modifier onlyPolicy() { require(msg.sender==address(policy)); _; }
    modifier admin() { require(msg.sender==policy.owner()); policy.settle(); _; }

    constructor(address home) Vitality(home) {
        policy=IVillageLedger(msg.sender);
        clock=IVillageClock(home);
        // Two bits per quantity, from low to high: wheat, egg, milk, berries. The compact tables keep
        // the ledger + child below the EIP-3860 creation limit.
        bytes5 ingredients=0x0104114147;
        bytes5 hoursPerMeal=0x0102060303;
        bytes4 boosts=0x141e0819; // 20%, 30%, 8%, 25%
        for(uint256 i;i<5;++i) {
            Recipe storage r=menu[uint8(i)];
            r.secondsActive=uint32(uint8(hoursPerMeal[i]))*1 hours;
            r.markupBps=1000;
            r.revision=1;
            for(uint256 j;j<4;++j){
                r.units[j]=(uint16(uint8(ingredients[i]))>>(2*j))&3;
                if(i==4 || i==j) r.buffs[j]=uint16(uint8(boosts[j]))*100;
            }
        }
        // One index per crop, then per animal product. Spring through winter
        // are percentages. The last byte of each group is decay in tens of bps.
        bytes27 group=0x000202020002010201010102010102020304050603060604050404;
        bytes memory table=hex"69556e7802647d6450146964695f0a645a647808646964781e55506982006464646400";
        for(uint256 i;i<27;++i) {
            Rule storage r=seasons[i<16?4000+i:5984+i];
            uint256 k=uint256(uint8(group[i]))*5;
            r.revision=1;
            r.decay=uint16(uint8(table[k+4]))*10;
            for(uint256 j;j<4;++j) r.factors[j]=uint16(uint8(table[k+j]))*100;
        }
    }

    function _mealRevised(uint8 id) internal override {
        emit MealChanged(id,++menu[id].revision);
    }
    function meal(uint8 id) external view returns(uint16[4] memory,uint16[4] memory,uint32,uint16,uint64) {
        Recipe storage r=menu[id];
        require(r.revision!=0);
        return (r.units,r.buffs,r.secondsActive,r.markupBps,r.revision);
    }
    function setMeal(uint8 id,uint16[4] calldata units,uint16[4] calldata buffs,uint32 secondsActive,uint16 markupBps,uint64 revision) external admin {
        require(id<5 && menu[id].revision==revision && secondsActive>=60 && secondsActive<=1 days && markupBps<=5000);
        uint16[4] memory max=[uint16(5000),5000,1000,3000];
        uint256 food;
        uint256 benefit;
        for(uint256 i;i<4;++i) {
            require(units[i]<=20 && buffs[i]<=max[i]);
            food+=units[i]; benefit+=buffs[i];
        }
        require(food>0 && benefit>0);
        menu[id]=Recipe(units,buffs,secondsActive,markupBps,revision+1);
        emit MealChanged(id,revision+1);
    }
    function effects(address player) external view returns(uint16[4] memory buffs,uint64 until,uint8 id) {
        Active storage a=active[player];
        if(a.until>block.timestamp) return (a.buffs,a.until,a.id);
    }
    function adjust(address player,uint256 value,uint8 effect) external view returns(uint256) {
        Active storage a=active[player];
        if(a.until<=block.timestamp) return value;
        uint256 b=a.buffs[effect];
        if(effect==2) return Math.min(10000,value+b);
        uint256 delta=Math.mulDiv(value,b,10000);
        return effect==3?value+delta:value-delta;
    }
    function _quote(Recipe storage r) private view returns(uint256 cost,uint256 price) {
        require(r.revision!=0);
        uint16[4] memory ids=[uint16(4000),6000,6001,4006];
        for(uint256 i;i<4;++i) {
            uint256 n=r.units[i];
            if(n==0) continue;
            (uint128 x,uint128 y)=policy.pools(ids[i]);
            (uint32 opening,,,,,,,)=policy.terms(ids[i]);
            require(opening>0 && x>=n && (x-n)*2>=opening);
            cost+=Math.ceilDiv(uint256(y)*n,x-n);
        }
        price=Math.ceilDiv(cost*(10000+r.markupBps),10000);
    }
    function quoteMeal(uint8 id) external view returns(uint256 costWei,uint256 priceWei) {
        (uint256 c,uint256 p)=_quote(menu[id]);
        return (c*CENT,p*CENT);
    }
    function serve(address player,uint8 id,uint64 revision) external onlyPolicy returns(uint16[4] memory,uint256,uint256) {
        Recipe storage r=menu[id];
        require(revision==r.revision && active[player].until<=block.timestamp);
        (uint256 cost,uint256 price)=_quote(r);
        uint64 until=uint64(block.timestamp+r.secondsActive);
        _restore(player,30+2*id,1,false);
        active[player]=Active(r.buffs,until,id);
        ++mealsSold; salesCents+=price; costCents+=cost;
        emit MealSold(player,id,price,cost,until);
        return (r.units,cost,price);
    }

    function budgets() external view returns(uint256[3] memory,uint16[3] memory,uint64) {
        return (balances,weights,weightRevision);
    }
    function setWeights(uint16[3] calldata w,uint64 revision) external admin {
        require(weightRevision==revision && uint256(w[0])+w[1]+w[2]==10000);
        weights=w;
        emit WeightsChanged(++weightRevision);
    }
    function questCents() external view returns(uint256) { return balances[0]; }
    function debit(uint8 kind,uint256 cents) external onlyPolicy {
        balances[kind]-=cents;
        emit BudgetChanged(balances[0],balances[1],balances[2]);
    }
    function topup(uint256 amount) external onlyPolicy returns(uint256 added) {
        uint256[3] memory caps=[uint256(140000),40000,20000];
        for(uint256 i;i<3;++i) {
            uint256 value=Math.min(caps[i]-balances[i],amount*weights[i]/10000);
            balances[i]+=value;
            added+=value;
        }
        if(added>0) emit BudgetChanged(balances[0],balances[1],balances[2]);
    }

    function season() public view returns(uint8) {
        return uint8(((clock.gameTick()-clock.epochBlock())/81000)%4);
    }
    function seasonRule(uint256 id) external view returns(uint16[4] memory,uint16,uint64) {
        Rule storage r=seasons[id];
        require(r.revision!=0);
        return (r.factors,r.decay,r.revision);
    }
    function setSeasonRule(uint256 id,uint16[4] calldata factors,uint16 decay,uint64 revision) external admin {
        require(seasons[id].revision==revision && revision!=0 && decay<=500);
        for(uint256 i;i<4;++i) require(factors[i]>=8000 && factors[i]<=13000);
        seasons[id]=Rule(factors,decay,revision+1);
        emit SeasonChanged(id,revision+1);
    }
    function beginDay(uint256 day,Rules.Policy calldata parameters,uint128 outstanding,uint16 activeBps) external onlyPolicy {
        projection=parameters;
        supply=outstanding;
        activity=activeBps;
        observedDay=day;
    }
    function consume(uint256 id,uint256 surplus,uint256 demand,uint8 seasonId,bool excluded)
        external onlyPolicy returns(uint256 used,uint256 spoiled,uint16 normalized)
    {
        if(excluded) invalidClose[id]=observedDay;
        Rule storage r=seasons[id];
        Fractions storage c=carry[id];
        uint256 raw=demand*r.factors[seasonId]+c.demand;
        used=Math.min(surplus,raw/7000000);
        c.demand=uint32(raw%7000000);
        normalized=uint16(c.demand/10000);
        uint256 remaining=surplus-used;
        uint256 loss=remaining==0?0:remaining*r.decay+c.decay;
        spoiled=loss/10000;
        c.decay=remaining>spoiled?uint16(loss%10000):0;
        lastDecay[id]=spoiled;
        if(spoiled!=0) emit Spoiled(id,spoiled);
    }

    // A skipped close, thin pool or suspended refill makes the 7-day series
    // ineligible. No spot fallback and no connection to the real issuer.
    function observe() external view returns(uint256 indexBps,uint256 samples,uint256 shadowLimit) {
        uint256 day=observedDay;
        if(day<7 || day!=block.timestamp/1 days) return (0,0,0);
        uint16[7] memory ids=[uint16(4000),4004,4001,4002,6000,6001,6002];
        uint16[7] memory w=[uint16(2500),1500,1000,1000,1500,1500,1000];
        Rules.PriceSample[] memory basket=new Rules.PriceSample[](7);
        for(uint256 i;i<7;++i) {
            uint256 id=ids[i];
            if(invalidClose[id]>day-7) continue;
            uint256 sum;
            for(uint256 k=1;k<=7;++k) {
                uint256 price=policy.closePrice(id,day-k);
                if(price==0){sum=0;break;}
                sum+=price;
            }
            if(sum==0) continue;
            (uint32 qty,uint32 cash,,,,,,)=policy.terms(id);
            basket[i]=Rules.PriceSample(uint128(sum/7),uint128(uint256(cash)*1e6/qty),w[i]);
            ++samples;
        }
        if(samples==7) {
            indexBps=Rules.priceIndex(basket);
            (,shadowLimit)=Rules.shadowRelease(projection,supply,activity,indexBps);
        }
    }
}

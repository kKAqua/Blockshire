// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IRoundAccess} from "./IRoundAccess.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {AnimalLife, ILifeRanch, ILifeRegistry} from "./AnimalLife.sol";
import {FarmBalance} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

interface IAppraisalStore {
    struct Reference { uint128 sale; uint128 buyback; uint64 units; uint128 budget; bool enabled; uint64 version; }
    function pricing(uint8 category,uint32 generation,uint256 design) external view returns (
        Reference memory,uint256,uint256,uint256,uint256
    );
    function animalTerms(uint8 breed) external view returns (uint16[4] memory,uint16,uint32,uint64,uint256,uint256);
}
interface IAppraisalReserve { function availableReserve() external view returns (uint256); }
interface IAppraisalHome {
    function attributes() external view returns (ILifeRegistry);
    function currency() external view returns (IAppraisalReserve);
    function admission() external view returns (IRoundAccess);
    function balanceRules() external view returns (FarmBalance);
    function wildlife() external view returns (ILifeRanch);
    function gameTick() external view returns (uint256);
}

/// @notice One ledger per farm world, created by Homestead. This contract
/// cannot transfer assets, edit shop policy, mint, burn or pay out SEED.
contract AnimalAppraisal {
    IAppraisalHome private home = IAppraisalHome(msg.sender);

    function _longest(uint256 base, uint8 a, uint8 b, uint8 c) private pure returns (uint256) {
        return (base * Math.max(Math.max(a,b),c) + 9) / 10;
    }

    /// A fresh lifetime must leave time to finish a cycle in every supported climate.
    function validLife(uint256 tokenId,uint32 ticks) external view returns (bool) {
        FarmBalance rules = home.balanceRules();
        uint256 longest;
        if (tokenId >= 3000 && tokenId <= 3015) {
            (GenesisPlan.Crop memory c,) = rules.cropRule(uint8(tokenId-3000));
            longest = _longest(c.baseBlocks,c.plains,c.coast,c.highlands);
        } else if (tokenId >= 5000 && tokenId <= 5010) {
            (GenesisPlan.Breed memory a,,) = rules.breedRule(uint8(tokenId-5000));
            longest = _longest(a.blocks,a.plains,a.coast,a.highlands);
        } else return false;
        return ticks > longest;
    }

    struct History {
        uint16 entryPrice;
        uint8 grade;
        uint64 checkpoint;
    }
    mapping(uint256 => History) public history;

    function _price(uint8 breed) private view returns (uint16) {
        (GenesisPlan.Breed memory spec,,) = home.balanceRules().breedRule(breed);
        return spec.cost;
    }

    // Before an idle animal eats automatically at the critical threshold it
    // passed through the stopped stage. A meal due exactly at hunger during
    // production prevents hunger. A transfer never changes this checkpoint.
    function _grade(History memory record, uint8 stage, uint256 fed, uint256 ready)
        private pure returns (uint8)
    {
        if (ready == 0 && fed > record.checkpoint && stage < 2) stage = 2;
        return stage > record.grade ? stage : record.grade;
    }

    /// Called only by the home, via its fixed balance, before a manual meal,
    /// collection or admission. The underlying meal clock is still readable.
    function observe(address player,uint8 slot,uint8 pos,uint8 action) external {
        require(msg.sender == address(home));
        AnimalLife policy = AnimalLife(home.admission().policy());
        if (address(policy) == address(0)) return;
        uint256 id = policy.serialAt(player,slot,pos);
        require(id != 0);
        History storage record = history[id];
        if (record.entryPrice == 0) {
            require(action == 4);
            (uint8 breed,,) = home.wildlife().animalAt(player,slot,pos);
            record.entryPrice = _price(breed);
            record.checkpoint = uint64(home.gameTick());
            return;
        }
        (address owner,,,,,uint256 fed,,uint8 stage,uint256 ready,) = policy.animalView(id);
        require(owner == player && stage < 4);
        uint8 grade = _grade(record,stage,fed,ready);
        if (action == 3 && stage == 0 && grade != 0) {
            (,,,,uint256 units,) = home.wildlife().animalOutcome(player,slot,pos);
            if (units != 0) --grade;
        }
        record.grade = grade;
        record.checkpoint = uint64(action == 0 ? home.gameTick() : fed);
    }

    struct Quote {
        address owner;
        uint8 breed;
        uint8 grade;
        uint8 reason;
        uint64 version;
        uint256 amount;
    }
    function assess(uint256 id) external view returns (Quote memory q) {
        AnimalLife policy = AnimalLife(home.admission().policy());
        uint256 born;
        uint256 fed;
        uint256 end;
        uint256 ready;
        (q.owner,q.breed,,,born,fed,end,q.grade,ready,) = policy.animalView(id);
        if (q.grade == 4) {
            q.reason = 1;
            return q;
        }
        History memory record = history[id];
        q.grade = _grade(record,q.grade,fed,ready);
        (uint256 price,,,) = policy.animalSale(id);
        if (price != 0) q.reason = 2;
        else if (ready != 0) q.reason = 3;
        if (q.reason == 0) {
            uint256 base = Math.min(_price(q.breed),record.entryPrice);
            _value(q,base,end - home.gameTick(),end - born);
        }
    }

    function _value(Quote memory q,uint256 base,uint256 left,uint256 life) private view {
        IAppraisalStore store = IAppraisalStore(home.attributes().inventory());
        (uint16[4] memory rates,uint16 units,uint32 budget,uint64 version,uint256 used,uint256 spent) =
            store.animalTerms(q.breed);
        q.version = version;
        (IAppraisalStore.Reference memory sale,uint256 categoryLimit,,,uint256 categorySpent) =
            store.pricing(6,1,5000 + uint256(q.breed));
        base = Math.min(base,sale.sale / 1 ether);
        uint256 whole = base * rates[q.grade] * left / (10000 * life);
        q.amount = whole * 1 ether;
        if (whole == 0) q.reason = 4;
        else if (used >= units || spent + whole > budget || categorySpent + q.amount > categoryLimit) q.reason = 5;
        else if (q.amount > home.currency().availableReserve()) q.reason = 6;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IRoundAccess} from "./IRoundAccess.sol";
import {AnimalLife, ILifeRanch} from "./AnimalLife.sol";
import {FarmBalance} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

interface IAppraisalHome {
    function admission() external view returns (IRoundAccess);
    function balanceRules() external view returns (FarmBalance);
    function wildlife() external view returns (ILifeRanch);
    function gameTick() external view returns (uint256);
}

/// @notice One ledger per farm world, created by Homestead. This contract
/// cannot transfer assets, edit shop policy, mint, burn or pay out SEED.
contract AnimalAppraisal {
    IAppraisalHome private home = IAppraisalHome(msg.sender);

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
        uint16 base;
        uint256 left;
        uint256 life;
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
        q.left = end - home.gameTick();
        q.life = end - born;
        q.base = _price(q.breed);
        if (record.entryPrice < q.base) q.base = record.entryPrice;
    }
}

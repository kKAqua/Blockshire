// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Traits} from "./Traits.sol";
import {FarmRules} from "./FarmRules.sol";

interface IRoundOwner {
    function owner() external view returns (address);
}

/// @notice A blank, per-round draft. Only the current Genesis owner can replace
/// the complete draft. Finalization and registration are atomic in Genesis.
contract GenesisPlan {
    struct Crop {
        uint32 baseBlocks;
        uint16 seedCost;
        uint16 buyback;
        uint8 units;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
        uint8 waterDays;
    }

    struct Breed {
        uint16 cost;
        uint16 blocks;
        uint8 food;
        uint8 amount;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
        uint8 feedHours;
    }

    struct Tool {
        uint16 costBps;
        uint8 uses;
    }

    struct Plan {
        uint8[13] races;
        Traits.Bonuses[13] characters;
        Traits.Bonuses[3] houses;
        Traits.Bonuses[3] farms;
        uint8[3] climates;
        uint16[15] petGrowth;
        Crop[16] crops;
        Breed[11] breeds;
        uint16[11] thirst;
        uint16 fertilizerBps;
        uint16 feedBps;
        uint16 wateringBps;
        Tool can;
        Tool bucket;
    }
    address public immutable game;
    bytes32 public digest;
    bool public finalized;
    Plan private draft;
    error Unauthorized();
    error InvalidPlan();
    error Locked();
    event Prepared(bytes32 indexed digest);
    event Finalized(bytes32 indexed digest);

    constructor(address round) {
        game = round;
    }

    function prepare(Plan calldata p) external {
        if (msg.sender != IRoundOwner(game).owner()) revert Unauthorized();
        if (finalized) revert Locked();
        for (uint8 i; i < 13; ++i) {
            if (p.races[i] >= 13) revert InvalidPlan();
            draft.characters[i] = p.characters[i];
        }
        draft.races = p.races;
        for (uint8 i; i < 3; ++i) {
            if (p.climates[i] == 0 || p.climates[i] > 3) revert InvalidPlan();
            draft.houses[i] = p.houses[i];
            draft.farms[i] = p.farms[i];
        }
        draft.climates = p.climates;
        draft.petGrowth = p.petGrowth;
        for (uint8 i; i < 16; ++i) {
            Crop calldata c = p.crops[i];
            uint256 interval = uint256(c.waterDays) * FarmRules.REFILL_BLOCKS;
            if (
                c.baseBlocks == 0 || c.seedCost < 5 || c.buyback == 0 || c.units == 0 || interval == 0
                    || FarmRules.CROP_CAPACITY % interval != 0 || (c.plains | c.coast | c.highlands) == 0
            ) revert InvalidPlan();
            // Limit the dawn scan to the longest cycle already supported by this round.
            if (uint256(c.baseBlocks) * _max(c.plains, c.coast, c.highlands) > 1_944_000 * 10) revert InvalidPlan();
            draft.crops[i] = c;
        }
        for (uint8 i; i < 11; ++i) {
            Breed calldata b = p.breeds[i];
            uint256 factor = _max(b.plains, b.coast, b.highlands);
            uint256 duration = (uint256(b.blocks) * factor + 9) / 10;
            if (
                b.cost < 5 || b.food >= 16 || b.amount == 0 || b.feedHours == 0 || duration == 0 || p.thirst[i] == 0
                    || duration * 3 * p.thirst[i] > FarmRules.TROUGH_CAPACITY
                    || duration >= uint256(b.feedHours) * 1800 * 3
            ) revert InvalidPlan();
            draft.breeds[i] = b;
        }
        draft.thirst = p.thirst;
        if (
            p.fertilizerBps > 10000 || p.feedBps >= 10000 || p.wateringBps > 10000 || !_valid(p.can)
                || !_valid(p.bucket)
        ) revert InvalidPlan();
        draft.fertilizerBps = p.fertilizerBps;
        draft.feedBps = p.feedBps;
        draft.wateringBps = p.wateringBps;
        draft.can = p.can;
        draft.bucket = p.bucket;
        digest = keccak256(abi.encode(p));
        emit Prepared(digest);
    }

    function _max(uint8 a, uint8 b, uint8 c) private pure returns (uint256) {
        uint8 m = a > b ? a : b;
        return m > c ? m : c;
    }

    function _valid(Tool calldata t) private pure returns (bool) {
        return t.uses != 0 && t.costBps != 0 && t.costBps <= 10000
            && uint256(FarmRules.REFILL_BLOCKS) * t.costBps % 10000 == 0;
    }

    function finalize(bytes32 expected) external {
        if (msg.sender != game) revert Unauthorized();
        if (finalized) revert Locked();
        if (expected == 0 || digest != expected) revert InvalidPlan();
        finalized = true;
        emit Finalized(expected);
    }

    function read() external view returns (Plan memory) {
        return draft;
    }

    /// @notice Immutable race ordering shared by all character generations.
    function raceName(uint8 raceId) external pure returns (string memory) {
        if (raceId >= 13) revert InvalidPlan();
        string[13] memory names = [
            "Human",
            "Elf",
            "Drakari",
            "Lunari",
            "Flugel",
            "Vampire",
            "Dwarf",
            "Maridian",
            "Wildkin",
            "Floralis",
            "Automata",
            "Nivara",
            "Aetherborn"
        ];
        return names[raceId];
    }

    function race(uint8 id) external view returns (uint8) {
        return draft.races[id];
    }

    function climate(uint8 id) external view returns (uint8) {
        return draft.climates[id];
    }

    function character(uint8 id) external view returns (Traits.Bonuses memory) {
        return draft.characters[id];
    }

    function house(uint8 id) external view returns (Traits.Bonuses memory) {
        return draft.houses[id];
    }

    function farm(uint8 id) external view returns (Traits.Bonuses memory) {
        return draft.farms[id];
    }

    function pet(uint8 index) external view returns (uint16) {
        return draft.petGrowth[index];
    }

    function crop(uint8 id) external view returns (Crop memory) {
        return draft.crops[id];
    }

    function breed(uint8 id) external view returns (Breed memory) {
        return draft.breeds[id];
    }

    function thirst(uint8 id) external view returns (uint16) {
        return draft.thirst[id];
    }

    function fertilizerBps() external view returns (uint16) {
        return draft.fertilizerBps;
    }

    function feedBps() external view returns (uint16) {
        return draft.feedBps;
    }

    function wateringBps() external view returns (uint16) {
        return draft.wateringBps;
    }

    function fill(uint256 id) external view returns (uint16, uint8) {
        if (id != 7002 && id != 7003) revert InvalidPlan();
        Tool storage t = id == 7002 ? draft.can : draft.bucket;
        return (t.costBps, t.uses);
    }
}

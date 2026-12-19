// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Growth} from "./Growth.sol";
import {Bestiary} from "./Bestiary.sol";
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
        // 0..12 characters, 13..15 houses, 16..18 farms, 19..33 pets.
        uint16[7][34] special;
        uint8[16] cropTags;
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
        for (uint8 i; i < 34; ++i) {
            if (p.special[i][1] > 10000 || p.special[i][5] > 10000) revert InvalidPlan();
            draft.special[i] = p.special[i];
        }
        draft.cropTags = p.cropTags;
        draft.races = p.races;
        for (uint8 i; i < 3; ++i) {
            if (p.climates[i] == 0 || p.climates[i] > 3) revert InvalidPlan();
            draft.houses[i] = p.houses[i];
            draft.farms[i] = p.farms[i];
        }
        draft.climates = p.climates;
        draft.petGrowth = p.petGrowth;
        for (uint8 i; i < 16; ++i) {
            if (p.cropTags[i] > 7) revert InvalidPlan();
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

    function special(uint8 row) external view returns (uint16[7] memory) {
        return draft.special[row];
    }

    function cropTags(uint8 id) external view returns (uint8) {
        return draft.cropTags[id];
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

    function _night(uint256 elapsed, uint256 half) private pure returns (uint256) {
        uint256 full = elapsed / (2 * half);
        uint256 rest = elapsed % (2 * half);
        return full * half + (rest > half ? rest - half : 0);
    }

    /// @dev Count elapsed intervals [last,height). Search the first crossing,
    /// bounded by the crop's remaining base duration even after long absences.
    function integrate(Growth.Plot calldata p, uint64 height, uint256 rate, uint256 night, uint256 start, uint256 half)
        external
        pure
        returns (uint256 progress, uint64 maturity)
    {
        uint256 need = uint256(p.duration) * Growth.SCALE - p.progress;
        uint256 prior = _night(start, half);
        uint256 elapsed = height - p.lastBlock;
        uint256 bonus = night - rate;
        uint256 gain = rate * elapsed + bonus * (_night(start + elapsed, half) - prior);
        if (gain < need) return (p.progress + gain, 0);
        uint256 hi = (need + rate - 1) / rate;
        if (bonus != 0) {
            uint256 lo;
            while (lo < hi) {
                uint256 mid = (hi + lo) / 2;
                if (rate * mid + bonus * (_night(start + mid, half) - prior) >= need) hi = mid;
                else lo = mid + 1;
            }
        }
        return (p.progress + need, p.lastBlock + uint64(hi));
    }

    function recipe(uint8 species) external pure returns (Bestiary.Recipe memory) {
        return Bestiary.recipe(species);
    }

    function stats(uint8 tier) external pure returns (uint16 window, uint16 chance, uint256 price) {
        return Bestiary.stats(tier);
    }
}

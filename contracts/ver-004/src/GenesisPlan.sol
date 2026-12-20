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
    }

    struct Breed {
        uint16 cost;
        uint16 blocks;
        uint8 food;
        uint8 amount;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
        uint8 feedHours; // Reserved ABI field. Care uses independent game ticks.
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
            if (
                c.baseBlocks == 0 || c.seedCost < 5 || c.buyback == 0 || c.units == 0
                    || (c.plains | c.coast | c.highlands) == 0
            ) revert InvalidPlan();
            // Limit the dawn scan to the longest cycle already supported by this round.
            if (uint256(c.baseBlocks) * _max(c.plains, c.coast, c.highlands) > 324_000 * 10) revert InvalidPlan();
            draft.crops[i] = c;
        }
        for (uint8 i; i < 11; ++i) {
            Breed calldata b = p.breeds[i];
            uint256 factor = _max(b.plains, b.coast, b.highlands);
            uint256 duration = (uint256(b.blocks) * factor + 9) / 10;
            if (
                b.cost < 5 || b.food >= 16 || b.amount == 0 || duration == 0 || duration >= 9000 || p.thirst[i] == 0
                    || duration * 3 * p.thirst[i] > FarmRules.TROUGH_CAPACITY
            ) revert InvalidPlan();
            draft.breeds[i] = b;
        }
        draft.thirst = p.thirst;
        if (
            p.fertilizerBps > 10000 || p.feedBps >= 10000 || p.wateringBps > 10000 || p.can.uses < 3 || !_valid(p.can)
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

    // The existing plan lane holds each species' primary core or terrain value.
    // Seven conditional effects have their own editable columns in special.
    function petBase(uint8 i) external view returns (Traits.Bonuses memory b) {
        uint16 value = draft.petGrowth[i];
        if (i == 2) b.fertilize = value;
        else if (i == 7) b.firstWater = value;
        else if (i == 8) b.coastGrowth = value;
        else if (i == 9) b.taming = value;
        else if (i == 13) b.petAmplifier = value;
        else if (i != 4 && i != 14) b.growth = value;
    }

    // Unnormalised probability of [lo,hi) with weight 1000 - value.
    function mass(uint256 lo, uint256 hi) private pure returns (uint256) {
        return (hi-lo)*(2001-lo-hi)/2;
    }

    function _pick(uint256 odds, uint256 n, uint256 random) private pure returns (uint256 i) {
        uint256 r = random % 10000;
        while (i < n && r >= uint16(odds)) {
            r -= uint16(odds);
            odds >>= 16;
            ++i;
        }
    }

    function validCurve(uint256 odds, uint256 tuning) external pure returns (bool) {
        uint256 total;
        if (uint112(odds) != 0) return false;
        for (uint256 i=7; i < 16; ++i) {
            total += uint16(odds >> (16*i));
            if (total > 10000) return false;
            if (i == 8 || i == 9 || i == 12 || i == 14) total = 0;
        }
        uint256 a = tuning & 1023;
        uint256 s = (tuning >> 10) & 1023;
        if (a == 0 || s <= a || s >= 1000 || uint8(tuning >> 20) & 15 != 0) return false;
        uint256 bpsB = uint16(odds >> 112);
        uint256 bpsA = uint16(odds >> 128);
        uint256 bpsS = 10000-bpsB-bpsA;
        return bpsS > 0 && bpsB*(1001-a)*mass(a,s) > bpsA*(1000-a)*mass(0,a)
            && bpsA*(1001-s)*mass(s,1000) > bpsS*(1000-s)*mass(a,s);
    }

    function drawValue(uint256 grade, uint256 tuning, uint256 entropy) public pure returns (uint16) {
        uint256 a = tuning & 1023;
        uint256 s = (tuning >> 10) & 1023;
        uint256 start = grade == 0 ? 0 : grade == 1 ? a : s;
        uint256 hi = grade == 0 ? a : grade == 1 ? s : 1000;
        uint256 target = entropy % mass(start, hi);
        uint256 lo = start;
        while (lo+1 < hi) {
            uint256 mid = (lo+hi)/2;
            if (target < mass(start,mid)) hi = mid;
            else lo = mid;
        }
        return uint16(lo);
    }

    function individualRoll(uint256 roll, uint256 odds, uint256 tuning, uint256 r)
        external pure returns (uint64 appearance, uint16 tv)
    {
        // Preserve default 0..99 tier rolls while allowing hundredth-percent weights.
        uint256 grade = roll == 0 ? 0 : _pick(odds >> 112, 2, (roll-1)%100*100 + (roll-1)/100%100);
        tv = roll == 0 ? 0 : drawValue(grade, tuning, (roll-1)/10000);
        appearance = uint64((r % 10000 < uint16(odds >> 144) ? 1 : 0)
            | (_pick(odds >> 160, 3, r >> 48) << 1)
            | (_pick(odds >> 208, 2, r >> 96) << 3)
            | ((r >> 192) % 10000 < uint16(odds >> 240) ? 256 : 0)
            | (grade << 9));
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

    /// Store initialization iterates 0..15. Animals start at 0 and pets at 1.
    /// Keep the breed record decoder and the pet price table out of the nested
    /// store creation code. Only the two cost fields cross this boundary.
    function stockPrices(uint8 i) external view returns (uint16 animalCost, uint256 petWei) {
        if (i < 11) animalCost = draft.breeds[i].cost;
        if (i != 0) (,, petWei) = Bestiary.stats((i - 1) % 5 + 1);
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

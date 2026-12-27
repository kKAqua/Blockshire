// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice M001..M015 are grouped by climate, then by ascending rarity.
library Bestiary {
    error UnknownSpecies();

    // Safety ceiling for equipment only. Neither visits nor inventory consume slots.
    uint8 internal constant SLOTS = 5;
    uint256 internal constant GROWTH_CAP = 7500; // before house and character amplification

    // Each phase is two game hours, starting with bit zero at 06:00.
    // Season and weather masks use the WorldClock enum order. 255 means no ripe crop.
    struct Spawn {
        uint32 harvests;
        uint8 kinds;
        uint16 phases;
        uint16 clearPhases;
        uint8 seasons;
        uint8 weather;
        uint8 matureCrop;
        uint16 weight;
        uint8 maxFeeds;
        bool enabled;
    }

    function defaults(uint8 species) internal pure returns (Spawn memory r) {
        if (species == 0 || species > 15) revert UnknownSpecies();
        // Index by species, then by tier. At most 15 species, 5 tiers,
        // 3 regions. The largest harvest requirement is 70 * 10 = 700.
        unchecked {
            uint8 index = species - 1;
            uint8 tier = index % 5;
            bytes5 steps = hex"01050f2346";
            bytes5 weights = hex"36190c0603";
            bytes5 phaseBits = hex"0c0c060402";
            bytes15 crops = hex"ffffffff0fffffffff0affffffff0e";
            r.harvests = uint16(uint8(steps[tier])) * (10 - 2 * (index / 5));
            r.kinds = tier + 1;
            r.phases = (uint16(1) << uint8(phaseBits[tier])) - 1;
            r.clearPhases = tier == 4 ? 12 : 0;
            r.seasons = 15;
            r.weather = 15;
            r.matureCrop = uint8(crops[index]);
            r.weight = uint8(weights[tier]);
        }
        r.maxFeeds = 3;
        r.enabled = true;
    }

    struct Recipe {
        uint8 crop;
        uint8 units;
        uint8 extra;
        uint8 extraUnits;
    }

    function recipe(uint8 species) internal pure returns (Recipe memory food) {
        if (species == 0 || species > 15) revert UnknownSpecies();
        // One byte per species, grouped by region in the same order as Studio.
        bytes15 crops = hex"0001060f0f" hex"0708090a0a" hex"020c0d0e0e";
        food.crop = uint8(crops[species - 1]);
        food.units = 5 * (1 + (species - 1) % 5);
        if (species % 5 == 0) {
            food.extra = species == 5 ? 14 : species == 10 ? 15 : 10;
            food.extraUnits = 5;
        }
    }

    function ceiling(uint8 region, uint256 count, uint8 kinds, bool matureLocal, uint256 phase, bool clearedAfterRain)
        internal
        pure
        returns (uint8)
    {
        // Successes on this farm, scaled to local production time. Farm level is unchanged.
        if (region == 0 || region > 3) revert UnknownSpecies();
        uint256 step = region == 1 ? 10 : region == 2 ? 8 : 6;
        if (count < step || kinds < 1) return 0;
        if (count < 5 * step || kinds < 2) return 1;
        if (count < 15 * step || kinds < 3 || phase >= 6) return 2;
        if (count < 35 * step || kinds < 4 || phase >= 4) return 3;
        // Dawn until 10:00 every day. Clearing after rain extends this to 14:00.
        if (count < 70 * step || kinds < 5 || !matureLocal || (phase >= 2 && !clearedAfterRain)) return 4;
        return 5;
    }

    /// @dev 20% spawn check, then normalize weights over the eligible prefix.
    function pick(uint256 word, uint8 eligible) internal pure returns (uint8) {
        if (word % 100 >= 20 || eligible == 0) return 0;
        uint8[5] memory sums = [uint8(54), 79, 91, 97, 100];
        uint256 roll = (word / 100) % sums[eligible - 1];
        for (uint8 i; i < eligible; ++i) {
            if (roll < sums[i]) return i + 1;
        }
        revert UnknownSpecies();
    }

    function stats(uint8 tier) internal pure returns (uint16 window, uint16 chance, uint256 price) {
        if (tier == 0 || tier > 5) revert UnknownSpecies();
        uint16[5] memory windows = [uint16(900), 600, 450, 450, 450];
        uint16[5] memory odds = [uint16(8000), 5000, 3000, 2000, 1000];
        uint16[5] memory prices = [uint16(100), 500, 2000, 10000, 50000];
        return (windows[tier - 1], odds[tier - 1], uint256(prices[tier - 1]) * 1 ether);
    }
}

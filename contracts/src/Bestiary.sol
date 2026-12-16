// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice M001..M015 are grouped by climate, then by ascending rarity.
library Bestiary {
    error UnknownSpecies();

    struct Recipe {
        uint8 crop;
        uint8 units;
        uint8 extra;
        uint8 extraUnits;
    }

    function recipe(uint8 species) internal pure returns (Recipe memory food) {
        if (species == 0 || species > 15) revert UnknownSpecies();
        uint8[15] memory crops = [uint8(0), 1, 6, 15, 15, 7, 8, 9, 10, 10, 2, 12, 13, 14, 14];
        uint8[5] memory amounts = [uint8(5), 10, 15, 30, 50];
        food.crop = crops[species - 1];
        food.units = amounts[(species - 1) % 5];
        if (species % 5 == 0) {
            food.extra = species == 5 ? 14 : species == 10 ? 15 : 10;
            food.extraUnits = 10;
        }
    }

    function ceiling(uint256 count, uint8 kinds, bool matureLocal, uint256 phase, bool clearedAfterRain)
        internal
        pure
        returns (uint8)
    {
        // Level 1 + one step per 25 harvests, capped at 15. Thresholds imply each required level.
        if (count < 10 || kinds < 1) return 0;
        if (count < 50 || kinds < 2) return 1;
        if (count < 200 || kinds < 3 || phase > 2) return 2;
        if (count < 500 || kinds < 4 || phase > 1) return 3;
        if (count < 2000 || kinds < 5 || phase != 0 || !matureLocal || !clearedAfterRain) return 4;
        return 5;
    }

    /// @dev 20% spawn check, then normalize weights over the eligible prefix.
    function pick(uint256 word, uint8 eligible) internal pure returns (uint8) {
        if (word % 100 >= 20 || eligible == 0) return 0;
        uint8[5] memory sums = [uint8(60), 85, 95, 99, 100];
        uint256 roll = (word / 100) % sums[eligible - 1];
        for (uint8 i; i < eligible; ++i) {
            if (roll < sums[i]) return i + 1;
        }
        revert UnknownSpecies();
    }

    function stats(uint8 tier) internal pure returns (uint16 window, uint16 chance, uint16 bonus, uint256 price) {
        if (tier == 0 || tier > 5) revert UnknownSpecies();
        uint16[5] memory windows = [uint16(900), 600, 450, 300, 150];
        uint16[5] memory odds = [uint16(8000), 5000, 3000, 1500, 500];
        uint16[5] memory boosts = [uint16(300), 600, 1000, 1500, 2500];
        uint16[5] memory prices = [uint16(100), 500, 2000, 10000, 50000];
        return (windows[tier - 1], odds[tier - 1], boosts[tier - 1], uint256(prices[tier - 1]) * 1 ether);
    }
}

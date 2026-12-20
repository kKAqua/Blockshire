// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Integer units keep even a single block of consumption or recharge exact.
library FarmRules {
    uint32 internal constant DAY_TICKS = 900;
    uint32 internal constant CROP_LIFETIME = 864_000;
    uint32 internal constant ANIMAL_LIFETIME = 6_048_000;

    function defaultLife(uint256 tokenId) internal pure returns (uint32) {
        if (tokenId >= 3000 && tokenId <= 3015) return CROP_LIFETIME;
        if (tokenId >= 5000 && tokenId <= 5010) return ANIMAL_LIFETIME;
        return 0;
    }

    uint32 internal constant TROUGH_CAPACITY = 24 * 43_200;
    uint32 internal constant REFILL_BLOCKS = 10_800;
}

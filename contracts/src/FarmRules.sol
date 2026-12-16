// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Integer units keep even a single block of consumption or recharge exact.
library FarmRules {
    uint32 internal constant CROP_CAPACITY = 84 * 43_200;
    uint32 internal constant TROUGH_CAPACITY = 24 * 43_200;
    uint16 internal constant FEED_BPS = 2000;
    uint32 internal constant REFILL_BLOCKS = 43_200;
    error InvalidTool();

    function thirst(uint8 breed) internal pure returns (uint16) {
        uint16[11] memory rate = [uint16(3), 8, 5, 6, 4, 2, 4, 9, 5, 8, 6];
        return rate[breed];
    }

    function fill(uint256 id) internal pure returns (uint16 costBps, uint8 charges) {
        if (id == 7002) return (1000, 3);
        if (id == 7003) return (2000, 1);
        revert InvalidTool();
    }
}

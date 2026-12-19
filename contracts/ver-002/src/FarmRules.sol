// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Integer units keep even a single block of consumption or recharge exact.
library FarmRules {
    uint32 internal constant CROP_CAPACITY = 84 * 43_200;
    uint32 internal constant TROUGH_CAPACITY = 24 * 43_200;
    uint32 internal constant REFILL_BLOCKS = 43_200;
}

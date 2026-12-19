// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Ver.003 initial quotes in whole SEED. Only the store converts them to token units.
/// @dev Keep in sync with scripts/economy-data.mjs and both genesis plans using scripts/economy.mjs.
library Economy {
    function productPrice(uint256 i) internal pure returns (uint128) {
        uint8[11] memory prices = [uint8(10), 37, 21, 26, 11, 27, 33, 33, 30, 39, 46];
        return prices[i];
    }

    function toolPrice(uint256 id) internal pure returns (uint128) {
        uint8[5] memory prices = [uint8(20), 20, 120, 80, 20];
        return prices[id - 7002];
    }

    function salePrice(uint256 id) internal pure returns (uint128) {
        if (id >= 6000) return 2 * productPrice(id - 6000);
        uint8[16] memory prices = [uint8(4), 6, 7, 9, 8, 25, 11, 5, 9, 18, 42, 26, 8, 20, 37, 34];
        return 2 * uint128(prices[id - 4000]);
    }
}

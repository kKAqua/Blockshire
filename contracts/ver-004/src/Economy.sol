// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;


/// @notice Ver. 004 shared settlement rules. Initial product and tool quotes use whole SEED.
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

    // Paid is a whole-token amount in base units. Charge once per fill,
    // including livestock, using the fee locked by that individual order.
    function marketFee(uint256 paid, uint256 rate) internal pure returns (uint256) {
        // Live and locked fees are < 10,000 bps. Even at uint256.max paid,
        // the numerator fits after converting wei to cents. The rounded fee
        // cannot exceed the original count of cents.
        assert(rate <= 10_000);
        unchecked { return ((paid / 1e16) * rate + 9_999) / 10_000 * 1e16; }
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";

/// @dev A seller moving an asset out and then reacquiring it must not resurrect a stale order.
/// Versions are specific to a wallet and token ID. Incoming gifts cannot invalidate a listing.
abstract contract Outflow {
    mapping(address => mapping(uint256 => uint256)) public outflow;
}

abstract contract Tracked1155 is ERC1155, Outflow {
    function _update(address from, address to, uint256[] memory ids, uint256[] memory amounts)
        internal
        virtual
        override
    {
        super._update(from, to, ids, amounts);
        if (from == address(0) || from == to) return;
        for (uint256 i; i < ids.length; ++i) {
            if (amounts[i] != 0) ++outflow[from][ids[i]];
        }
    }
}

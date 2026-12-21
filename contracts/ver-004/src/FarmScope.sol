// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Bind a single operation to the sender's equipped farm without a separate selection transaction.
/// The destination is always this same contract. Its regular entry point keeps the original sender,
/// applies its usual permission checks and reverts the selection if the action fails.
abstract contract FarmScope {
    bool private transient routingFarm;
    error NestedFarmCall();

    function _focus(uint256 key) internal virtual;

    function atFarm(uint256 key, bytes calldata action) external returns (bytes memory result) {
        if (routingFarm) revert NestedFarmCall();
        routingFarm = true;
        _focus(key);
        bool ok;
        (ok, result) = address(this).delegatecall(action);
        if (!ok) assembly ("memory-safe") { revert(add(result, 32), mload(result)) }
        routingFarm = false;
    }
}

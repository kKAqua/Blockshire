// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Read-only double for 84532 deployment rehearsals in an isolated Anvil process.
/// No oracle, requests or fulfillment. Never packaged in the public signing kit.
contract RehearsalWrapper {
    function typeAndVersion() external pure returns (string memory) {
        return "VRFV2PlusWrapper local-rehearsal";
    }

    function link() external pure returns (address) {
        return address(0);
    }

    function estimateRequestPriceNative(uint32, uint32, uint256) external pure returns (uint256) {
        return 5000000000000;
    }
}

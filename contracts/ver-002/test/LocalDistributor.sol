// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "../src/AssetRegistry.sol";

/// @dev Isolated Anvil catalog checks only. No deployment script includes this fixture.
contract LocalDistributor {
    function issueHouse(AssetRegistry home, uint256 id) external {
        home.issueProperty(msg.sender, AssetRegistry.Kind.House, id);
    }
}

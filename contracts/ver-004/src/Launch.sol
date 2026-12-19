// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {RoundFactory} from "./RoundFactory.sol";
import {Marketplace} from "./Marketplace.sol";
import {Genesis} from "./Genesis.sol";
import {RoundPolicy} from "./RoundPolicy.sol";
import {NpcBoard} from "./NpcBoard.sol";
import {TestDollar} from "./testnet/TestDollar.sol";

/// @notice Test-only deployment preset. The linked balance factory hosts the two faucets. No extra account receives any owner permissions.
contract LaunchFactory is RoundFactory {
    constructor(address tuning) RoundFactory(tuning) {}
    function mockUSDC() external view returns (TestDollar) { return balanceFactory.mockUSDC(); }
    function mockUSDT() external view returns (TestDollar) { return balanceFactory.mockUSDT(); }
}

/// @notice The market, clock and NPC board share one creation transaction.
/// The Genesis owner must still verify and bind the clock and board before launch.
contract LaunchMarket is Marketplace {
    RoundPolicy public immutable launchPolicy;
    NpcBoard public immutable launchBoard;

    constructor(Genesis genesis, uint8 speed) Marketplace(genesis) {
        launchPolicy = new RoundPolicy(address(genesis), speed);
        launchBoard = new NpcBoard(address(genesis));
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {RoundFactory} from "./RoundFactory.sol";
import {Marketplace} from "./Marketplace.sol";
import {Genesis} from "./Genesis.sol";
import {RoundPolicy} from "./RoundPolicy.sol";
import {NpcBoard} from "./NpcBoard.sol";
import {TestDollar} from "./testnet/TestDollar.sol";

/// @notice Test-only deployment preset. Both zero-value faucets and the workshop
/// factory are created together. No extra account receives any owner permissions.
contract LaunchFactory is RoundFactory {
    TestDollar public immutable mockUSDC = new TestDollar(true);
    TestDollar public immutable mockUSDT = new TestDollar(false);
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

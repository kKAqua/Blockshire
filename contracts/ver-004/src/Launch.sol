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

/// @notice One trading and policy endpoint. The board alone retains permission
/// to consume quest items and award SEED. Genesis still binds both addresses.
contract LaunchMarket is Marketplace, RoundPolicy {
    NpcBoard public immutable launchBoard;

    constructor(Genesis genesis, uint8 multiplier) Marketplace(genesis) RoundPolicy(address(genesis), multiplier) {
        launchBoard = new NpcBoard(address(genesis));
    }

    function game() public view override(Marketplace, RoundPolicy) returns (address) {
        return address(marketRound);
    }

    function launchPolicy() external view returns (RoundPolicy) {
        return this;
    }
}

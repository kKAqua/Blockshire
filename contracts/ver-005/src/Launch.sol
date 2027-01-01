// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {RoundFactory} from "./RoundFactory.sol";
import {Marketplace} from "./Marketplace.sol";
import {Genesis} from "./Genesis.sol";
import {RoundPolicy} from "./RoundPolicy.sol";
import {NpcBoard} from "./NpcBoard.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

/// @notice The factory only forwards the round currency address. No token is issued on Base Sepolia.
contract LaunchFactory is RoundFactory {
    constructor(address tuning) RoundFactory(tuning) {}
    function usdc() external view returns (IERC20Metadata) { return balanceFactory.usdc(); }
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

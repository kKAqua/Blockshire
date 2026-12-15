// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Genesis, IRandomSource} from "../src/Genesis.sol";

contract MockDollar is ERC20 {
    constructor(string memory ticker) ERC20("Blockshire mock dollar", ticker) {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function faucet(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }
}

/// @dev Local fixture only. Tests choose exact values for boundary coverage.
contract MockSource is IRandomSource {
    mapping(address => mapping(uint256 => bool)) public requested;

    function request(uint256 id) external {
        requested[msg.sender][id] = true;
    }

    function deliver(Genesis game, uint256 id, uint256 word) external {
        require(requested[address(game)][id], "Unknown request");
        game.fulfill(id, word);
    }
}

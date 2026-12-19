// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Zero-value admission fixture. One claim of 1,000 units per wallet per token per deployment.
contract TestDollar is ERC20 {
    mapping(address => bool) public claimed;
    error TestNetworksOnly();
    error AlreadyClaimed();

    constructor(bool usdc) ERC20("Blockshire Test Only", usdc ? "MockUSDC" : "MockUSDT") {
        if (block.chainid != 31337 && block.chainid != 84532) revert TestNetworksOnly();
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function faucet() external {
        if (claimed[msg.sender]) revert AlreadyClaimed();
        claimed[msg.sender] = true;
        _mint(msg.sender, 1_000e6);
    }
}

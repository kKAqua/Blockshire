// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

// Circle's six-decimal test USDC on Base Sepolia. Never accept a symbol alone.
address constant BASE_SEPOLIA_USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;

/// @notice Local Anvil fixture. No public chain may deploy this faucet.
contract TestDollar is ERC20 {
    mapping(address => bool) public claimed;
    error TestNetworksOnly();
    error AlreadyClaimed();

    constructor() ERC20("Blockshire Local Only", "MockUSDC") {
        if (block.chainid != 31337) revert TestNetworksOnly();
    }

    function decimals() public view override returns (uint8) {
        return 6;
    }

    function faucet() external {
        if (claimed[msg.sender]) revert AlreadyClaimed();
        claimed[msg.sender] = true;
        _mint(msg.sender, 1_000e6);
    }
}

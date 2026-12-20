// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Only the Anvil rehearsal installs this runtime. The public deployment
/// package references IERC20Metadata at the external USDC address.
contract RehearsalUSDC is ERC20 {
    constructor() ERC20("Local rehearsal", "USDC") {
        require(block.chainid == 31337);
    }

    // anvil_setCode installs runtime code without constructor storage.
    function symbol() public pure override returns (string memory) { return "USDC"; }
    function decimals() public pure override returns (uint8) { return 6; }

    function fundRehearsal(address player) external {
        require(totalSupply() == 0);
        _mint(player, 2e6);
    }
}

contract RehearsalWrongUSDCPrecision {
    function symbol() external pure returns (string memory) { return "USDC"; }
    function decimals() external pure returns (uint8) { return 18; }
}

contract RehearsalWrongUSDCSymbol {
    function symbol() external pure returns (string memory) { return "OTHER"; }
    function decimals() external pure returns (uint8) { return 6; }
}

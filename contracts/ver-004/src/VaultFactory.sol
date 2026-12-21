// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {OfficialStore, BuybackTreasury} from "./OfficialStore.sol";
import {RecipeVault} from "./MintController.sol";

/// @notice Each vault trusts only its fixed store. The factory has no
/// administrator, holds no funds and cannot replace a round's vaults.
contract VaultFactory {
    function createPool() external returns (BuybackTreasury) {
        return new BuybackTreasury(OfficialStore(msg.sender));
    }

    function createRecipes(OfficialStore store) external returns (RecipeVault) {
        return new RecipeVault(store);
    }
}

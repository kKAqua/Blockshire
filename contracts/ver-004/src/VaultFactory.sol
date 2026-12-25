// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {OfficialStore, BuybackTreasury} from "./OfficialStore.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {Homestead} from "./Homestead.sol";
import {InventoryLens} from "./InventoryLens.sol";
import {Traits} from "./Traits.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {RecipeVault} from "./MintController.sol";

/// @notice Each vault trusts only its fixed store. The factory has no
/// administrator, holds no funds and cannot replace a round's vaults.
contract VaultFactory {
    function inventoryTraits(AttributeRegistry registry, bool tools, uint256 id) external view returns (Traits.Data memory) {
        return InventoryLens.inventoryTraits(registry, tools, id);
    }

    /// @dev Stateless deployment helper. Only the home can use its own verified link.
    function createTalentLogic(Homestead farm) external returns (TalentLogic) {
        return new TalentLogic(farm);
    }

    function createPool() external returns (BuybackTreasury) {
        return new BuybackTreasury(OfficialStore(msg.sender));
    }

    function createRecipes(OfficialStore store) external returns (RecipeVault) {
        return new RecipeVault(store);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {MintController, RecipeVault} from "../../src/MintController.sol";
import {TriggerRegistry} from "../../src/TriggerRegistry.sol";
import {Traits} from "../../src/Traits.sol";

interface ILegacyTriggerWriter {
    function set(bytes32 key, TriggerRegistry.Rules calldata rules) external;
}

contract ConsolidationTest is EconomyFixture {
    function testRuleBookSharesControllerAndCannotBypassRevision() public {
        TriggerRegistry book = ctrl.triggers();
        assert(address(book) == address(ctrl) && book.controller() == address(ctrl));
        assert(book.game() == game && book.home() == home && book.pets() == wild);
        uint256 id = _farm();
        bytes32 key = shop.keyOf(FARM, 2, id);
        TriggerRegistry.Rules memory rule;
        rule.minSeed = 1001 ether;
        MintController.Terms memory limits = MintController.Terms(2, 1, true, false, false);
        MintController.Ingredient[] memory parts = new MintController.Ingredient[](0);
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 0);
        assert(!book.passes(key, ALICE, 0));
        rule.minSeed = 0;
        // Even the owner must use the normal, revisioned configuration path.
        vm.expectRevert();
        ILegacyTriggerWriter(address(book)).set(key, rule);
        vm.startPrank(ALICE);
        vm.expectRevert(MintController.Unauthorized.selector);
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 1);
        vm.stopPrank();
        rule.seasons = 16;
        vm.expectRevert(TriggerRegistry.InvalidRule.selector);
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 1);
        assert(ctrl.version(key) == 1 && book.get(key).minSeed == 1001 ether);
        rule.seasons = 0;
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 1);
        assert(ctrl.version(key) == 2 && book.passes(key, ALICE, 0));
    }

    function testVaultAliasesAreLimitedToManagedCategories() public view {
        RecipeVault shared = ctrl.vault(ITEM);
        assert(address(shared) != address(0) && shared.store() == shop);
        assert(address(shared) != address(shop) && address(shared) != reserve);
        assert(address(shared) != address(game.treasury()) && address(shared) != address(ctrl));
        assert(ctrl.custody(address(shared)) && !ctrl.custody(address(0)));
        for (uint8 i; i <= uint8(type(Traits.Category).max); ++i) {
            Traits.Category c = Traits.Category(i);
            address v = address(ctrl.vault(c));
            if (c == CHARACTER || c == HOUSE || c == FARM || c == PET || c == ITEM) {
                assert(v == address(shared));
            } else {
                assert(v == address(0));
            }
        }
    }

    function testSharedRecipeProceedsKeepIndependentTermsAndIssuance() public {
        uint256 id = _farm();
        reg.setGeneration(HOUSE, 2);
        reg.setDesignCapacity(HOUSE, 1);
        uint256 house = home.registerProperty(AssetRegistry.Kind.House, 2, AssetRegistry.Climate.None);
        assert(house == id);
        TriggerRegistry.Rules memory rule;
        MintController.Terms memory limits = MintController.Terms(1, 1, true, false, false);
        MintController.Ingredient[] memory parts = new MintController.Ingredient[](1);
        parts[0] = MintController.Ingredient(address(seed), 0, 3 ether);
        ctrl.configure(FARM, 2, id, limits, rule, parts);
        parts[0].amount = 7 ether;
        ctrl.configure(HOUSE, 2, house, limits, rule, parts);
        RecipeVault vault = ctrl.vault(HOUSE);
        uint256 beforeReserve = seed.balanceOf(reserve);
        vm.startPrank(ALICE);
        seed.approve(address(ctrl), 10 ether);
        ctrl.mint(FARM, 2, id, 1);
        assert(seed.balanceOf(address(vault)) == 3 ether);
        ctrl.mint(HOUSE, 2, house, 1);
        assert(seed.balanceOf(address(vault)) == 10 ether);
        vm.expectRevert();
        vault.forward(address(seed), 0, 10 ether);
        vm.stopPrank();
        assert(ctrl.minted(shop.keyOf(HOUSE, 2, house)) == 1);
        assert(ctrl.minted(shop.keyOf(FARM, 2, id)) == 1);
        vault.forward(address(seed), 0, 10 ether);
        assert(seed.balanceOf(address(vault)) == 0 && seed.balanceOf(reserve) == beforeReserve + 10 ether);
    }
}

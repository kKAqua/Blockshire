// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {EconomyFixture} from "../economy/Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {MintController} from "../../src/MintController.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {TriggerRegistry} from "../../src/TriggerRegistry.sol";
import {TalentBook} from "../../src/TalentBook.sol";
import {Traits} from "../../src/Traits.sol";

contract AdminTest is EconomyFixture {
    function testReviewedIssuanceIncludesRulesPaymentAndStock() public {
        reg.setGeneration(FARM, 2);
        reg.setDesignCapacity(FARM, 1);
        uint256 id = home.registerProperty(AssetRegistry.Kind.Farm, 2, AssetRegistry.Climate.Plains);
        TriggerRegistry.Rules memory rules;
        rules.seasons = 2;
        MintController.Ingredient[] memory recipe = new MintController.Ingredient[](3);
        recipe[0] = MintController.Ingredient(address(seed), 0, 100 ether);
        recipe[1] = MintController.Ingredient(address(items), 4000, 25);
        recipe[2] = MintController.Ingredient(address(items), 6002, 25);
        MintController.Terms memory t = MintController.Terms(8, 1, true, true, false);
        vm.startPrank(ALICE);
        vm.expectRevert(MintController.Unauthorized.selector);
        ctrl.configureChecked(FARM, 2, id, t, rules, recipe, 0);
        vm.stopPrank();
        ctrl.configureChecked(FARM, 2, id, t, rules, recipe, 0);
        ctrl.mintStock(FARM, 2, id);
        (
            uint256 v,
            uint256 n,
            MintController.Terms memory limits,
            TriggerRegistry.Rules memory r,
            MintController.Ingredient[] memory payment
        ) = ctrl.issuance(FARM, 2, id);
        assert(v == 1 && n == 1 && limits.frozen && limits.maxSupply == 8 && r.seasons == 2);
        assert(keccak256(abi.encode(payment)) == keccak256(abi.encode(recipe)));
        vm.expectRevert(MintController.StaleConfiguration.selector);
        ctrl.configureChecked(FARM, 2, id, t, rules, recipe, 0);
        t.maxSupply = 9;
        vm.expectRevert(MintController.InvalidTerms.selector);
        ctrl.configureChecked(FARM, 2, id, t, rules, recipe, 1);
        vm.expectRevert(MintController.InvalidTerms.selector);
        ctrl.configureChecked(FARM, 1, 0, t, rules, recipe, 0);
    }

    function testVersionedRetailAndListing() public {
        address asset = address(home.houses());
        _fundedEquip(ALICE);
        ctrl.mintStock(HOUSE, 1, 0);
        shop.setPriceChecked(HOUSE, 1, 0, 5 ether, 2 ether, true, 5, 10 ether, 0);
        shop.setBudgetChecked(HOUSE, 20 ether, 0);
        vm.expectRevert(OfficialStore.StaleQuote.selector);
        shop.setBudgetChecked(HOUSE, 10 ether, 0);
        vm.expectRevert(OfficialStore.StaleQuote.selector);
        shop.setPriceChecked(HOUSE, 1, 0, 5 ether, 1 ether, false, 0, 0, 0);
        vm.expectRevert(OfficialStore.StaleQuote.selector);
        shop.listChecked(asset, 0, 1, 0, 0);
        shop.listChecked(asset, 0, 1, 0, 1);
        vm.expectRevert(OfficialStore.StaleQuote.selector);
        shop.listChecked(asset, 0, 0, 0, 1);
        (uint256 held, uint256 listed, bytes32 k) = shop.stock(asset, 0);
        assert(held == 1 && listed == 1 && k == shop.keyOf(HOUSE, 1, 0));
        vm.startPrank(ALICE);
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.listChecked(asset, 0, 0, 1, 1);
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.setBudgetChecked(HOUSE, 0, 20 ether);
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.setPriceChecked(HOUSE, 1, 0, 2 ether, 1 ether, false, 0, 0, 1);
        seed.approve(address(shop), 5 ether);
        shop.buy(asset, 0, 1, 5 ether, 1);
        home.houses().setApprovalForAll(address(shop), true);
        shop.sell(asset, 0, 1, 2 ether, 1);
        vm.stopPrank();
        (OfficialStore.Price memory p, uint256 budget, uint256 n, uint256 spent, uint256 catSpent) =
            shop.pricing(HOUSE, 1, 0);
        assert(p.enabled && budget == 20 ether && n == 1 && spent == 2 ether && catSpent == spent);
    }

    function testStaleTalentAndInheritance() public {
        TalentBook b = reg.talents();
        Traits.Effect e = Traits.Effect.Fertilize;
        vm.startPrank(ALICE);
        vm.expectRevert(TalentBook.Unauthorized.selector);
        b.editRaceChecked(0, e, 999, true, 0);
        vm.expectRevert(TalentBook.Unauthorized.selector);
        b.editDesignChecked(CHARACTER, 1, 0, e, 999, true, 0);
        vm.stopPrank();
        b.editRaceChecked(0, e, 2000, true, 0);
        vm.expectRevert(TalentBook.StaleRevision.selector);
        b.editDesignChecked(CHARACTER, 1, 0, e, 2500, true, 0);
        b.editDesignChecked(CHARACTER, 1, 0, e, 0, true, 1);
        assert(reg.profile(CHARACTER, 1, 0).bonuses.fertilize == 0);
        b.editDesignChecked(CHARACTER, 1, 0, e, 0, false, 2);
        assert(reg.profile(CHARACTER, 1, 0).bonuses.fertilize == 2000);
        vm.expectRevert(TalentBook.StaleRevision.selector);
        b.editRaceChecked(0, e, 0, false, 2);
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        b.editDesignChecked(CHARACTER, 1, 1, Traits.Effect.PlainsGrowth, 0, true, 3);
        b.editDesignChecked(PET, 1, 1, e, 700, true, 3);
        assert(reg.profile(PET, 1, 1).bonuses.fertilize == 700);
    }
}

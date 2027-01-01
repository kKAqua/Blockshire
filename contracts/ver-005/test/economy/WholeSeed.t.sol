// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {MintController, RecipeVault} from "../../src/MintController.sol";
import {TriggerRegistry} from "../../src/TriggerRegistry.sol";

contract WholeSeedTest is EconomyFixture {
    function testRejectFractionalOfficialTermsAndAllowDisablingBudget() public {
        vm.expectRevert(OfficialStore.InvalidTerms.selector);
        shop.setPrice(HOUSE, 1, 0, 5 ether + 1, 1 ether, false, 0, 0);
        vm.expectRevert(OfficialStore.InvalidTerms.selector);
        shop.setPrice(HOUSE, 1, 0, 5 ether, 1 ether + 1, true, 2, 5 ether);
        vm.expectRevert(OfficialStore.InvalidTerms.selector);
        shop.setPrice(HOUSE, 1, 0, 5 ether, 1 ether, true, 2, 5 ether - 1);
        vm.expectRevert(OfficialStore.InvalidTerms.selector);
        shop.setCategoryBudget(HOUSE, 1);
        shop.setCategoryBudget(HOUSE, 0);
        shop.setPrice(HOUSE, 1, 0, 5 ether, 1 ether, false, 0, 0);
        OfficialStore.Price memory p = shop.price(shop.keyOf(HOUSE, 1, 0));
        assert(p.version == 1 && p.sale == 5 ether && p.buyback == 1 ether && !p.enabled);
    }

    function testRejectFractionalMintTermsAndForwardOnlyWholePayments() public {
        _fundedEquip(ALICE);
        uint256 id = _farm();
        MintController.Terms memory limits = MintController.Terms(1, 1, true, false, false);
        TriggerRegistry.Rules memory rule;
        MintController.Ingredient[] memory parts = new MintController.Ingredient[](1);
        parts[0] = MintController.Ingredient(address(seed), 0, 1 ether + 1);
        vm.expectRevert(MintController.InvalidTerms.selector);
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 0);
        parts[0].amount = 1 ether;
        rule.minSeed = 1;
        vm.expectRevert(MintController.InvalidTerms.selector);
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 0);
        rule.minSeed = 1 ether;
        ctrl.configureChecked(FARM, 2, id, limits, rule, parts, 0);

        RecipeVault vault = ctrl.vault(FARM);
        vm.startPrank(ALICE);
        seed.approve(address(ctrl), 1 ether);
        ctrl.mint(FARM, 2, id, 1);
        vm.stopPrank();
        uint256 beforePool = seed.balanceOf(reserve);
        vm.expectRevert();
        vault.forward(address(seed), 0, 0);
        vm.expectRevert();
        vault.forward(address(seed), 0, 1);
        vm.expectRevert();
        vault.forward(address(seed), 1, 1 ether);
        assert(seed.balanceOf(address(vault)) == 1 ether && seed.balanceOf(reserve) == beforePool);
        vault.forward(address(seed), 0, 1 ether);
        assert(seed.balanceOf(address(vault)) == 0 && seed.balanceOf(reserve) == beforePool + 1 ether);
    }
}

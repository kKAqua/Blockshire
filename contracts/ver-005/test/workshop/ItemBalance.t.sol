// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "./Workshop.t.sol";
import {ItemBalance} from "../../src/ItemBalance.sol";
import {Workshop} from "../../src/Workshop.sol";

contract ItemBalanceTest is WorkshopFixture {
    function testOwnerAndRevisionFollowHomestead() public {
        ItemBalance t = home.talentLogic();
        assert(t.itemRevision() == 0);
        vm.startPrank(ALICE);
        vm.expectRevert(ItemBalance.NotItemOwner.selector);
        t.setFill(7002, 100, 3, 0);
        vm.stopPrank();
        home.transferOwnership(BOB);
        vm.startPrank(BOB);
        home.acceptOwnership();
        t.setEffectBps(7000, 0, 0);
        vm.expectRevert(ItemBalance.StaleItemRule.selector);
        t.setMaterialCost(4000, 0, 0);
        vm.stopPrank();
        vm.expectRevert(ItemBalance.NotItemOwner.selector);
        t.setDurability(7004, 55, 1);
        assert(t.effectBps(7000) == 0 && t.materialCost(4000) == 2 && t.itemRevision() == 1);
    }

    function testToolBoundsAndExactRefillPrices() public {
        ItemBalance t = home.talentLogic();
        for (uint256 id = 7002; id <= 7006; ++id) assert(t.durability(id) == (id == 7005 ? 1 : 100));
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setEffectBps(7001, 10000, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setEffectBps(7003, 100, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setFill(7002, 100, 2, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setFill(7003, 150, 11, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setFill(7002, 100, 5, 0); // A full can of 108 cannot be divided exactly into five.
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setFill(7002, 101, 3, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setDurability(7004, 54, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setDurability(7002, 0, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setDurability(7005, 10001, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setMaterialCost(6011, 2, 0);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        t.setMaterialCost(4016, 2, 0);
        t.setFill(7003, 150, 2, 0);
        t.setDurability(7004, 55, 1);
        t.setDurability(7005, 10000, 2);
        (uint16 bps, uint8 uses) = t.fill(7003);
        assert(bps == 150 && uses == 2 && t.durability(7004) == 55 && t.durability(7005) == 10000);
        assert(t.itemRevision() == 3);
    }

    function testPartialTopUpWithUpdatedCapacity() public {
        _open();
        ItemBalance t = home.talentLogic();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        station.drawWater(7002);
        home.water(0);
        vm.stopPrank();
        uint256 before = station.wellLevel(ALICE);
        assert(station.usesLeft(ALICE, 7002) == 2);
        t.setFill(7002, 100, 6, 0);
        vm.startPrank(ALICE);
        station.drawWater(7002);
        assert(station.usesLeft(ALICE, 7002) == 6 && before - station.wellLevel(ALICE) == 72);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.drawWater(7002);
        vm.stopPrank();
        (uint16 originalBps, uint8 originalUses) = home.plan().fill(7002);
        assert(originalBps == 1000 && originalUses == 3);
    }

    function testRecipesAndLiveFeedEffect() public {
        _open();
        _expandFarm(1, 1);
        _stock(4001, 3);
        _stock(4000, 1);
        _stock(6002, 2);
        ItemBalance t = home.talentLogic();
        assert(t.effectBps(7001) == home.plan().feedBps());
        t.setMaterialCost(4001, 3, 0);
        t.setMaterialCost(6002, 2, 1);
        t.setMaterialCost(4000, 0, 2);
        t.setEffectBps(7001, 5000, 3);
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.InvalidRecipe.selector);
        station.craft(4000);
        station.craft(4001);
        station.craft(6002);
        assert(items.balanceOf(ALICE, 4001) == 0 && items.balanceOf(ALICE, 6002) == 0);
        assert(tools.balanceOf(ALICE, 7000) == 1 && tools.balanceOf(ALICE, 7001) == 1);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAcceleratedAt(0, 0);
        (,, uint256 ready) = wild.animalAt(ALICE, 0, 0);
        assert(ready == vm.getBlockNumber() + 120);
        vm.stopPrank();
        t.setEffectBps(7001, 0, 4);
        (,, uint256 stillReady) = wild.animalAt(ALICE, 0, 0);
        assert(stillReady == ready && t.effectBps(7001) == 0 && home.plan().feedBps() == 2000);
    }
}

contract ItemWearTest is WorkshopFixture {
    function testReducedDurabilityDoesNotStrandAnAlreadyWornCan() public {
        _open();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        station.drawWater(7002);
        home.water(0);
        vm.stopPrank();
        assert(station.wear(ALICE, 7002) == 10000);
        home.talentLogic().setDurability(7002, 1, 0);
        _advance(19_800); // First wheat refill window.
        vm.startPrank(ALICE);
        home.water(0);
        vm.stopPrank();
        assert(tools.balanceOf(ALICE, 7002) == 0 && station.usesLeft(ALICE, 7002) == 0);
    }

    function testHammerWearFollowsTransferAfterAdminRaisesCap() public {
        _open();
        home.talentLogic().setDurability(7005, 2, 0);
        vm.startPrank(ALICE);
        station.claimTool(7005);
        seed.approve(address(station), 120 ether);
        station.unlockPen(0, 120 ether);
        assert(station.wear(ALICE, 7005) == 1);
        tools.safeTransferFrom(ALICE, BOB, 7005, 1, "");
        vm.stopPrank();
        assert(station.wear(ALICE, 7005) == 0 && station.wear(BOB, 7005) == 1);
    }

    function testToolTraitsAndFieldEffectsUseCurrentRules() public {
        _open();
        ItemBalance t = home.talentLogic();
        t.setEffectBps(7000, 0, 0);
        t.setEffectBps(7001, 1700, 1);
        t.setEffectBps(7002, 0, 2);
        t.setFill(7002, 100, 6, 3);
        assert(tools.traits(7000).bonusBps == 0 && tools.traits(7001).bonusBps == 1700);
        assert(tools.traits(7002).usesPerFill == 6 && tools.traits(7002).wellCostBps == 100);
        (,, uint256 firstWater, uint256 fertilizer,) = home.activeEffects(ALICE);
        assert(firstWater == 0 && fertilizer == 0);
    }
}

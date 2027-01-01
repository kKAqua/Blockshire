// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmBalance} from "../../src/FarmBalance.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {Workshop} from "../../src/Workshop.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";

abstract contract RanchRuleFixture is WorkshopFixture {
    function _revision() internal view returns (GenesisPlan.Breed memory spec) {
        spec = home.plan().breed(0);
        spec.cost = 120;
        spec.blocks = 1800;
        spec.plains = 10;
        spec.food = 1;
        spec.amount = 2;
    }
}

contract RanchBalanceTest is RanchRuleFixture {
    function _assertPen(uint8 slot, bool revised) private view {
        (uint32 period, uint16 thirst, uint8 food, uint8 amount, uint8 factor, uint8 units) =
            station.penRules(ALICE, slot);
        if (revised) {
            assert(period == 1800 && thirst == 18 && food == 1 && amount == 2 && factor == 10 && units == 2);
        } else {
            assert(period == 240 && thirst == 3 && food == 0 && amount == 1 && factor == 8 && units == 1);
        }
    }

    function testPenKeepsRecipeDrainAndYieldUntilEmpty() public {
        _open();
        _expandFarm(1, 2);
        _stock(4000, 2);
        _stock(4001, 2);
        vm.startPrank(ALICE);
        wild.buyAnimalAtPrice(0, 20 ether);
        wild.stableAnimalAt(0, 0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimalAt(0, 0);
        _advance(10);
        vm.stopPrank();
        home.balanceRules().setBreedRule(0, _revision(), 18, 2, 0);
        (uint16 price, uint16 base,,,,,,) = wild.breeds(0);
        assert(price == 120 && base == 1800 && wild.cycle(0, 1) == 1800);
        assert(wild.disposalFee(0) == 6 ether && home.plan().breed(0).cost == 20);
        _assertPen(0, false);
        vm.startPrank(ALICE);
        uint256 funds = seed.balanceOf(ALICE);
        vm.expectRevert();
        wild.buyAnimalAtPrice(0, 20 ether);
        assert(funds == seed.balanceOf(ALICE) && items.balanceOf(ALICE, 5000) == 0);
        wild.buyAnimalAtPrice(0, 120 ether);
        wild.buyAnimal(0);
        assert(seed.balanceOf(ALICE) == funds - 240 ether);
        wild.stableAnimalAt(0, 1, 0);
        wild.feedAnimalAt(0, 1);
        wild.stableAnimalAt(1, 1, 0);
        _assertPen(0, false);
        _assertPen(1, true);
        vm.expectRevert(Workshop.LowWater.selector);
        wild.feedAnimalAt(1, 1);
        station.drawWater(7003);
        station.fillTrough(1);
        wild.feedAnimalAt(1, 1);
        assert(items.balanceOf(ALICE, 4000) == 0 && items.balanceOf(ALICE, 4001) == 0);
        _advance(240);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(level == station.TROUGH_CAPACITY() - 10 * 3 - 240 * 6 && rate == 6);
        wild.collectAt(0, 0);
        wild.collectAt(0, 1);
        assert(items.balanceOf(ALICE, 6000) == 2);
        wild.removeAnimalAt(0, 0);
        _assertPen(0, false);
        wild.removeAnimalAt(0, 1);
        (uint32 empty,,,,,) = station.penRules(ALICE, 0);
        assert(empty == 0);
        wild.stableAnimalAt(0, 2, 0);
        _assertPen(0, true);
        (uint256 next, uint256 newRate) = station.trough(ALICE, 0);
        assert(next == level && newRate == 18);
        _advance(1800 - 240);
        wild.collectAt(1, 1);
        assert(items.balanceOf(ALICE, 6000) == 4);
        vm.stopPrank();
    }
}

contract RanchUpdateTest is RanchRuleFixture {
    function testStarvationAndWaterUseOriginalPeriodAndRate() public {
        _open();
        home.balanceRules().setAnimalCare(0, 480, 560, 640, 720, 12, 0);
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimal(0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        _advance(20);
        vm.stopPrank();
        // Change both deadlines and production rate. The existing pen must retain both snapshots.
        home.balanceRules().setAnimalCare(0, 9000, 18000, 540000, 1296000, 48, 1);
        home.balanceRules().setBreedRule(0, _revision(), 18, 2, 2);
        _advance(710);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(level == station.TROUGH_CAPACITY() - 720 * 3 - 10 * 8 && rate == 0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 0, 2 ether);
        wild.clearDeadAnimalAt(0, 0, 6 ether);
        (uint32 empty,,,,,) = station.penRules(ALICE, 0);
        assert(empty == 0);
        vm.stopPrank();
    }

    function testRejectUnachievableWaterOrStaleChange() public {
        FarmBalance rules = home.balanceRules();
        GenesisPlan.Breed memory spec = _revision();
        vm.startPrank(ALICE);
        vm.expectRevert(FarmBalance.Unauthorized.selector);
        rules.setBreedRule(0, spec, 18, 2, 0);
        vm.stopPrank();
        // 1,800 ticks * 3 animals * 154 = 831,600, just above 80% of capacity.
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        rules.setBreedRule(0, spec, 154, 2, 0);
        rules.setBreedRule(0, spec, 153, 2, 0);
        vm.expectRevert(FarmBalance.StaleRevision.selector);
        rules.setBreedRule(0, spec, 18, 2, 0);
        assert(rules.balanceRevision() == 1);
    }

    function testProtectedCraftUsesExactlyQuotedAmountOrReverts() public {
        _open();
        _stock(4001, 5);
        home.talentLogic().setMaterialCost(4001, 3, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.InvalidRecipe.selector);
        station.craftAtCost(2, 4001, 2);
        assert(items.balanceOf(ALICE, 4001) == 5);
        station.craftAtCost(2, 4001, 3);
        assert(items.balanceOf(ALICE, 4001) == 2 && tools.balanceOf(ALICE, 7001) == 1);
        vm.stopPrank();
        home.talentLogic().setMaterialCost(4001, 0, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.InvalidRecipe.selector);
        station.craftAtCost(2, 4001, 3);
        vm.stopPrank();
    }

    function testRefillChargesOnlyMissingWaterAndPreservesExistingVolume() public {
        _open();
        home.balanceRules().setCropCare(0, 1, 5000, 7500, 0, home.balanceRules().balanceRevision());
        home.talentLogic().setFill(7002, 100, 6, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        station.drawWater(7002);
        home.water(0);
        assert(station.usesLeft(ALICE, 7002) == 5 && station.wear(ALICE, 7002) == 10000);
        vm.stopPrank();
        home.talentLogic().setFill(7002, 100, 3, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.drawWater(7002);
        assert(station.usesLeft(ALICE, 7002) == 5);
        for (uint8 i; i < 3; ++i) {
            _advance(8);
            home.water(0);
        }
        uint256 level = station.wellLevel(ALICE);
        station.drawWater(7002);
        assert(station.usesLeft(ALICE, 7002) == 3 && station.wellLevel(ALICE) == level - 36);
        assert(station.wear(ALICE, 7002) == 40000);
        vm.stopPrank();
    }
}

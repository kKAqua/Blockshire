// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmBalance} from "../../src/FarmBalance.sol";
import {Workshop} from "../../src/Workshop.sol";
import {ItemBalance} from "../../src/ItemBalance.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";

contract RanchTuningTest is WorkshopFixture {
    function testCareTroughAndActualDrinkTimeRemainLockedWhileOccupied() public {
        _open();
        _expandFarm(1, 2);
        FarmBalance b = home.balanceRules();
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimal(0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        vm.stopPrank();
        b.setAnimalCare(0, 361, 420, 520, 601, 24, 0);
        b.setTroughRule(1200000, 16, 1);
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimal(0, 0);
        wild.buyAnimal(0);
        wild.stableAnimal(1, 0);
        station.drawWater(7003);
        station.fillTrough(1);
        vm.stopPrank();
        (uint32 hunger, uint32 death, uint32 cap, uint16 evap) = station.penCare(ALICE, 0);
        assert(hunger == 9000 && death == 1_296_000 && cap == 1036800 && evap == 8);
        (hunger, death, cap, evap) = station.penCare(ALICE, 1);
        assert(hunger == 361 && death == 601 && cap == 1200000 && evap == 16);
        _advance(360);
        (,bool hungry,,,,bool dead) = wild.animalOutcome(ALICE, 1, 0);
        assert(!hungry && !dead);
        _advance(1);
        (,hungry,,,,dead) = wild.animalOutcome(ALICE, 1, 0);
        assert(hungry && !dead);
        (,hungry,,,,dead) = wild.animalOutcome(ALICE, 0, 1);
        assert(!hungry && !dead);
        _advance(250);
        (uint256 level, uint256 rate) = station.trough(ALICE, 1);
        assert(level == 1200000 - 601 * 3 - 10 * 16 && rate == 0);
        (level,rate) = station.trough(ALICE, 0);
        assert(level == 1036800 - 611 * 6 && rate == 6);
        b.setDisposalRule(2500, 1, 4, 2);
        assert(wild.disposalFee(0) == 4 ether);
        vm.startPrank(ALICE);
        vm.expectRevert();
        wild.clearDeadAnimalAt(1, 0, 2 ether);
        wild.clearDeadAnimalAt(1, 0, 4 ether);
        vm.stopPrank();
        assert(wild.penCount(ALICE, 1) == 0);
    }

    function testClearWeatherDeathStopsConsumptionEvenAfterStarvationDeadline() public {
        _open();
        _expandFarm(1, 1);
        _stock(4000, 1);
        home.balanceRules().setAnimalCare(0, 480, 560, 640, 720, 12, 0);
        home.balanceRules().setProductionRates(0, 10000, 10000, 0);
        _advance(900);
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimal(0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimal(0);
        _advance(730);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == 1036800 - 240 * 3 - 490 * 8);
        wild.clearDeadAnimalAt(0, 0, 2 ether);
        vm.stopPrank();
    }

    function testWellPeriodSettlesBeforeSwitchAndWearAppliesToNextUse() public {
        _open();
        _expandFarm(1, 1);
        FarmBalance b = home.balanceRules();
        vm.startPrank(ALICE);
        station.drawWater(7002);
        vm.stopPrank();
        b.setWellRecovery(21600, 0);
        b.setActionWear(7002, 3, 1);
        b.setActionWear(7003, 5, 2);
        _advance(10);
        assert(station.wellPeriod(ALICE) == 10800 && station.wellLevel(ALICE) == 9730);
        vm.startPrank(ALICE);
        station.drawWater(7003);
        assert(station.wellPeriod(ALICE) == 21600 && station.wellLevel(ALICE) == 7570);
        station.fillTrough(0);
        home.buy(3000, 1);
        home.plant(0, 0);
        home.water(0);
        assert(station.wear(ALICE, 7002) == 30000 && station.wear(ALICE, 7003) == 50000);
        _advance(1);
        station.drawWater(7002);
        assert(station.wellLevel(ALICE) == 7210);
        _advance(1);
        assert(station.wellLevel(ALICE) == 7211);
        vm.stopPrank();
    }
}

contract ExpansionTuningTest is WorkshopFixture {
    function testCheckedExpansionProtectsBothPriceAndWear() public {
        _open();
        FarmBalance b = home.balanceRules();
        ItemBalance itemsLogic = home.talentLogic();
        itemsLogic.setDurability(7005, 3, 0);
        b.setExpansion(false, 1, 551 ether, 7, 0);
        b.setExpansion(true, 0, 351 ether, 2, 1);
        vm.expectRevert(ItemBalance.InvalidItemRule.selector);
        itemsLogic.setDurability(7005, 1, 1);
        vm.startPrank(ALICE);
        station.claimTool(7004);
        station.claimTool(7005);
        seed.approve(address(station), type(uint256).max);
        uint256 before = seed.balanceOf(ALICE);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockChecked(false, 1, 550 ether, 7);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockChecked(false, 1, 551 ether, 5);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockChecked(true, 0, 351 ether, 0);
        assert(station.wear(ALICE, 7004) == 0 && station.wear(ALICE, 7005) == 0);
        station.unlockChecked(false, 1, 551 ether, 7);
        station.unlockChecked(true, 0, 351 ether, 2);
        assert(station.wear(ALICE, 7004) == 7 && station.wear(ALICE, 7005) == 2);
        assert(before - seed.balanceOf(ALICE) == 902 ether);
        vm.stopPrank();
    }

    function testSickleWearCarriesAcrossToolsAndMissingWearDoesNotClearPlot() public {
        _open();
        _expandFarm(2, 0);
        home.balanceRules().setActionWear(7006, 60, 0);
        vm.startPrank(ALICE);
        station.claimTool(7006);
        home.buy(3000, 2);
        home.plant(0, 0);
        home.plant(1, 0);
        _advance(86400);
        home.harvest(0);
        vm.expectRevert(Inventory.InvalidInventory.selector);
        home.harvest(1);
        assert(station.wear(ALICE, 7006) == 60 && home.planted(ALICE) == 1);
        seed.approve(address(station), 20 ether);
        station.buyTool(7006, 20 ether, 1);
        home.harvest(1);
        assert(tools.balanceOf(ALICE, 7006) == 1 && station.wear(ALICE, 7006) == 20);
        assert(items.issued(4000) == 0);
        vm.stopPrank();
    }
}

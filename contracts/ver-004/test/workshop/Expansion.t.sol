// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead} from "../../src/Homestead.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {Workshop} from "../../src/Workshop.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {WorkshopFixture} from "./Workshop.t.sol";

contract ExpansionTest is WorkshopFixture {
    function testInitialLimitsPriceAndOrdering() public {
        _open();
        assert(station.unlockedPlots(ALICE) == 1 && station.unlockedPens(ALICE) == 0);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.expectRevert(Homestead.InvalidPlot.selector);
        home.plant(1, 0);
        assert(items.balanceOf(ALICE, 3000) == 2); // Starter wheat consumed no tradeable seed.
        wild.buyAnimal(0);
        vm.expectRevert(Workshop.InvalidPen.selector);
        wild.stableAnimal(0, 0);
        assert(items.balanceOf(ALICE, 5000) == 1 && wild.penCount(ALICE, 0) == 0);
        station.drawWater(7003);
        vm.expectRevert(Workshop.InvalidPen.selector);
        station.fillTrough(0);
        assert(station.usesLeft(ALICE, 7003) == 1);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.unlockPlot(1, 500 ether);
        station.claimTool(7004);
        station.claimTool(7005);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(7004);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockPlot(2, 800 ether);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockPlot(1, 500 ether + 1);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockPen(1, 800 ether);
        vm.expectRevert(); // Missing approval must roll back a burned hammer too.
        station.unlockPen(0, 120 ether);
        assert(tools.balanceOf(ALICE, 7005) == 1 && station.unlockedPens(ALICE) == 0);
        uint256 poolBefore = seed.balanceOf(reserve);
        seed.approve(address(station), 620 ether);
        station.unlockPlot(1, 500 ether);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockPlot(1, 500 ether);
        home.plant(1, 0);
        station.unlockPen(0, 120 ether);
        wild.stableAnimalAt(0, 2, 0);
        station.fillTrough(0);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(7005);
        assert(station.unlockedPlots(ALICE) == 2 && station.unlockedPens(ALICE) == 1);
        assert(station.unlockedPlots(BOB) == 1 && station.unlockedPens(BOB) == 0);
        assert(tools.balanceOf(ALICE, 7005) == 0 && station.wear(ALICE, 7004) == 5);
        assert(seed.balanceOf(reserve) == poolBefore + 620 ether);
        vm.stopPrank();
    }

    function testAllPlotsInsufficientWearThenCarryAndMaximum() public {
        _open();
        _earn(ALICE, 26_000 ether);
        uint16[8] memory prices = [uint16(500), 800, 1200, 1800, 2500, 3400, 4500, 6000];
        uint8[8] memory wear = [uint8(5), 10, 15, 20, 25, 30, 40, 55];
        vm.startPrank(ALICE);
        seed.approve(address(station), type(uint256).max);
        station.claimTool(7004);
        uint256 paid;
        uint256 wearTotal;
        for (uint8 i = 1; i <= 8; ++i) {
            (uint256 cost, uint256 points) = station.expansionCost(false, i);
            assert(cost == uint256(prices[i - 1]) * 1 ether && points == wear[i - 1]);
            if (i == 6) {
                // The remaining 25 points cannot pay 30. No partial burn, charge or unlock.
                uint256 balance = seed.balanceOf(ALICE);
                vm.expectRevert();
                station.unlockPlot(i, cost);
                assert(station.unlockedPlots(ALICE) == i && seed.balanceOf(ALICE) == balance);
                assert(tools.balanceOf(ALICE, 7004) == 1 && station.wear(ALICE, 7004) == 75);
                (,, OfficialStore.Price memory quote) = shop.quote(address(tools), 7004);
                station.buyTool(7004, quote.sale, quote.version);
                paid += quote.sale;
            }
            station.unlockPlot(i, cost);
            paid += cost;
            wearTotal += points;
            assert(station.wear(ALICE, 7004) == wearTotal % 100);
        }
        assert(station.unlockedPlots(ALICE) == 9 && tools.balanceOf(ALICE, 7004) == 0);
        assert(wearTotal == 200 && seed.balanceOf(reserve) == paid);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockPlot(9, 0);
        vm.stopPrank();
    }

    function testAllPensRequireSeparateHammersAndHaveThreeSlotsEach() public {
        _open();
        _expandFarm(1, 3);
        assert(station.unlockedPens(ALICE) == 3 && tools.balanceOf(ALICE, 7005) == 0);
        uint16[3] memory prices = [uint16(120), 800, 2000];
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            (uint256 cost, uint256 points) = station.expansionCost(true, i);
            assert(cost == uint256(prices[i]) * 1 ether && points == 1);
            for (uint8 j; j < 3; ++j) {
                wild.buyAnimal(0);
                wild.stableAnimalAt(i, j, 0);
            }
            assert(wild.penCount(ALICE, i) == 3);
            vm.expectRevert();
            wild.stableAnimal(i, 0);
        }
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockPen(3, 0);
        vm.stopPrank();
    }

    function testPausedExpansionToolWearAndProgressOnSale() public {
        (RoundPolicy policy,) = _configureRound(10);
        _open();
        policy.setPaused(4, true);
        vm.startPrank(ALICE);
        station.claimTool(7004);
        seed.approve(address(station), 500 ether);
        vm.expectRevert();
        station.unlockPlot(1, 500 ether);
        vm.stopPrank();
        policy.setPaused(4, false);
        vm.startPrank(ALICE);
        station.unlockPlot(1, 500 ether);
        tools.safeTransferFrom(ALICE, BOB, 7004, 1, "");
        game.farms().safeTransferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        assert(station.unlockedPlots(ALICE) == 1 && station.unlockedPlots(BOB) == 1);
        vm.startPrank(BOB);
        home.equip(AssetRegistry.Kind.Farm, 0);
        vm.stopPrank();
        assert(station.unlockedPlots(BOB) == 2 && station.wear(BOB, 7004) == 5);
    }

    function testDryEmptyTroughEvaporatesEvenAfterLongAbsence() public {
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.fillTrough(0);
        _advance(100);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == station.TROUGH_CAPACITY() - 100 * station.EVAPORATION());
        _advance(900 * 1_000_000);
        (level, rate) = station.trough(ALICE, 0);
        assert(level == 0 && rate == 0);
        vm.stopPrank();
    }
}

/// @dev Exercise the deployed calendar algorithm rather than relying on a mocked forecast.
contract ExpansionRainTest is WorkshopFixture {
    function _economyHome() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function _wetDawn(AssetRegistry.Climate climate, WorldClock.Weather wet, uint256 startDay)
        private
        view
        returns (uint256)
    {
        for (uint256 day = startDay; day < startDay + 1440; ++day) {
            if (home.weatherForDay(climate, day) == wet
                && home.weatherForDay(climate, day + 1) == WorldClock.Weather.Clear) {
                return home.epochBlock() + day * 900;
            }
        }
        revert("No wet to clear transition");
    }

    function testRainAndStormFillWhileOfflineWithoutSpendingCharges() public {
        _open();
        home.balanceRules().setAnimalCare(0, 480, 560, 640, 720, 12, 0);
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.drawWater(7002);
        uint256 rain = _wetDawn(AssetRegistry.Climate.Plains, WorldClock.Weather.Rain, 5);
        // This fixture's chicken survives 720 ticks unfed. It is still alive
        // at the first dry reading, but expires before the later storm.
        vm.roll(rain + 250);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 0, 0);
        vm.roll(rain + 350);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        uint256 full = station.TROUGH_CAPACITY();
        assert(level == full && rate == home.plan().thirst(0));
        vm.expectRevert(Workshop.LowWater.selector);
        station.fillTrough(0);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.roll(rain + 899);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.hydratedAt == rain + 899);
        vm.expectRevert();
        home.water(0);
        assert(station.usesLeft(ALICE, 7003) == 1 && station.usesLeft(ALICE, 7002) == 3);
        assert(station.wear(ALICE, 7003) == 0 && station.wear(ALICE, 7002) == 0);
        vm.roll(rain + 937);
        (level,) = station.trough(ALICE, 0);
        assert(level == full - 37 * rate);
        uint256 storm = _wetDawn(AssetRegistry.Climate.Plains, WorldClock.Weather.Thunderstorm,
            (rain - home.epochBlock()) / 900 + 90);
        vm.roll(storm + 910);
        (level, rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == full - 10 * station.EVAPORATION());
        vm.stopPrank();
    }

    function testNewClimateDoesNotBackfillWhileFarmIsUnequipped() public {
        _open();
        _expandFarm(1, 1);
        _draw(BOB, Genesis.Category.Farm, 34);
        vm.startPrank(BOB);
        game.farms().safeTransferFrom(BOB, ALICE, 1);
        vm.stopPrank();
        uint256 rain = _wetDawn(AssetRegistry.Climate.Plains, WorldClock.Weather.Rain, 1);
        vm.roll(rain + 500);
        vm.startPrank(ALICE);
        home.unequip(AssetRegistry.Kind.Farm);
        _advance(100);
        (uint256 level,) = station.trough(ALICE, 0);
        assert(level == 0); // no selected farm, including for token ID zero
        home.equip(AssetRegistry.Kind.Farm, 0);
        (level,) = station.trough(ALICE, 0);
        assert(level == station.TROUGH_CAPACITY() - 100 * station.EVAPORATION());
        home.unequip(AssetRegistry.Kind.Farm);
        // Wait until even a full, unequipped pen would have evaporated.
        uint256 dryDays = station.TROUGH_CAPACITY() / station.EVAPORATION() / 900 + 1;
        uint256 coastal = _wetDawn(AssetRegistry.Climate.Coast, WorldClock.Weather.Rain,
            (rain - home.epochBlock()) / 900 + dryDays);
        vm.roll(coastal + 940);
        home.equip(AssetRegistry.Kind.Farm, 1);
        home.equip(AssetRegistry.Kind.House, 0);
        (level,) = station.trough(ALICE, 0);
        assert(level == 0 && station.unlockedPens(ALICE) == 0);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        (level,) = station.trough(ALICE, 0);
        assert(level == 0 && station.unlockedPens(ALICE) == 1);
        vm.stopPrank();
        vm.expectRevert(Workshop.Forbidden.selector);
        station.checkpointFarm(ALICE);
    }
}

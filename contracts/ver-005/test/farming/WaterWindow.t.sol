// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {CareWeatherHome} from "./CropCare.t.sol";
import {Homestead} from "../../src/Homestead.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract WaterWindowTest is FarmScenario {
    // Clear except for rain on day 100 and thunder on day 200.
    function _homeArtifact() internal pure override returns (string memory) {
        return "CropCare.t.sol:CareWeatherHome";
    }

    function _wheatCycle(uint32 ticks) private returns (uint256) {
        GenesisPlan.Crop memory wheat = home.plan().crop(0);
        wheat.baseBlocks = ticks;
        wheat.plains = 10;
        home.balanceRules().setCropRule(0, wheat, 1, 0);
        return home.gameTick();
    }

    function _blocked(uint8 plot) private {
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(plot);
    }

    function testFirstBoostOnlyOnceAndNoWaterUntilRoundedSnapshotDeadline() public {
        uint256 start = _wheatCycle(1_001);
        _sow(ALICE, 0, 0);
        home.balanceRules().setCropCare(0, 1000, 5000, 7500, 0, 1);
        assert(home.waterInterval(0, AssetRegistry.Climate.Plains) == 101);
        vm.startPrank(ALICE);
        home.water(0);
        _blocked(0);
        vm.roll(start + 1);
        _blocked(0);
        vm.roll(start + 250);
        _blocked(0);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.watered && bed.hydratedAt == start && bed.clock.progress == 3_501_000);
        vm.roll(start + 251);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.hydratedAt == start + 251 && bed.clock.progress == 3_511_000);
        vm.stopPrank();
    }

    function testBatchRollsBackEarlierPlotsAndRejectsDuplicates() public {
        uint256 start = _wheatCycle(1_800);
        _sow(ALICE, 0, 0);
        _sow(ALICE, 1, 0);
        vm.startPrank(ALICE);
        home.water(0);
        vm.roll(start + 1);
        home.water(1);
        uint256 key = home.farmKey(ALICE);
        uint256 revision = home.farmRevision(key);
        vm.roll(start + 450);
        uint8[] memory plots = new uint8[](2);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.waterPlots(plots); // [0, 0]
        plots[1] = 1;
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.waterPlots(plots); // plot 1 needs one more tick
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(home.farmRevision(key) == revision && bed.hydratedAt == start);
        vm.roll(start + 451);
        home.waterPlots(plots);
        assert(home.farmRevision(key) == revision + 2);
        vm.stopPrank();
    }

    function testLossExactlyAtMaturityStillNeedsWaterButOneTickLaterIsSafe() public {
        uint256 start = _wheatCycle(1_800);
        _sow(ALICE, 0, 0);
        _sow(ALICE, 1, 0);
        vm.startPrank(ALICE);
        home.water(0);
        home.water(1);
        vm.roll(start + 720);
        home.water(0); // loss at 1620, the exact maturity tick
        vm.roll(start + 721);
        home.water(1); // loss at 1621
        vm.roll(start + 1171);
        home.water(0);
        _blocked(1);
        vm.roll(start + 1620);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 1);
        assert(mature && !bed.droughtDamaged && bed.hydratedAt == start + 721);
        vm.stopPrank();
    }

    function testEquippingGrowthBonusClosesAnOtherwiseDueWindow() public {
        _founders();
        uint256 start = _wheatCycle(1_800);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        home.water(0);
        vm.roll(start + 720);
        home.water(0);
        vm.roll(start + 1170);
        // At normal speed both maturity and damage would hit at 1620.
        // Character zero adds 5% for the remaining 450 growth ticks.
        home.equip(AssetRegistry.Kind.Character, 0);
        _blocked(0);
        vm.roll(start + 1599);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 0);
        assert(mature && bed.matureAt == start + 1599 && !bed.droughtDamaged);
        vm.stopPrank();
    }

    function testAfterLossOnlyTheDeathDeadlineCanJustifyMoreWater() public {
        uint256 start = _wheatCycle(1_800);
        home.balanceRules().setCropCare(0, 2000, 3000, 6000, 0, 1);
        _sow(ALICE, 0, 0);
        _sow(ALICE, 1, 0);
        vm.startPrank(ALICE);
        home.water(0);
        home.water(1);
        vm.roll(start + 540);
        home.water(0); // damage recorded, death now coincides with maturity
        vm.roll(start + 541);
        home.water(1); // already damaged, but survives until maturity
        vm.roll(start + 901);
        home.water(0);
        _blocked(1);
        vm.roll(start + 1620);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 1);
        assert(mature && bed.droughtDamaged && !bed.dead);
        vm.stopPrank();
    }

    function testRainAndThunderLeaveFirstManualBoostAvailable() public {
        _wheatCycle(1_800);
        for (uint8 i; i < 2; ++i) {
            uint256 dawn = home.epochBlock() + (uint256(i) + 1) * 100 * home.BLOCKS_PER_DAY();
            vm.roll(dawn);
            _sow(ALICE, i, 0);
            vm.startPrank(ALICE);
            _blocked(i);
            vm.roll(dawn + 899);
            _blocked(i);
            (Homestead.Bed memory bed,) = home.inspect(ALICE, i);
            assert(!bed.watered && bed.hydratedAt == dawn + 899);
            vm.roll(dawn + 900);
            home.water(i);
            (bed,) = home.inspect(ALICE, i);
            assert(bed.watered && bed.clock.progress == 1080 * 10_000);
            vm.stopPrank();
        }
    }

    function testRainResetsCooldownForPreviouslyWateredPlot() public {
        _wheatCycle(3_600);
        uint256 rain = home.epochBlock() + 100 * home.BLOCKS_PER_DAY();
        vm.roll(rain - 450);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        home.water(0);
        vm.roll(rain + 450);
        _blocked(0);
        vm.roll(rain + 1799);
        _blocked(0);
        vm.roll(rain + 1800);
        home.water(0);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.hydratedAt == rain + 1800 && bed.clock.progress == 2610 * 10_000);
        vm.stopPrank();
    }

    function testRegrowthStartsANewWaterWindow() public {
        uint256 start = _wheatCycle(1_800);
        home.farmRoster().setRegrowth(0, 2, 5000);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        home.water(0);
        vm.roll(start + 450);
        home.water(0);
        vm.roll(start + 900);
        home.water(0);
        vm.roll(start + 1350);
        _blocked(0);
        vm.roll(start + 1620);
        home.harvest(0);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(!bed.watered && bed.clock.duration == 900);
        home.water(0);
        vm.roll(start + 1620 + 224);
        _blocked(0);
        vm.roll(start + 1620 + 225);
        home.water(0);
        vm.stopPrank();
    }
}

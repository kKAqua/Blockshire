// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Wildlife} from "../../src/Wildlife.sol";
import {Bestiary} from "../../src/Bestiary.sol";
import {MintController} from "../../src/MintController.sol";
import {TriggerRegistry} from "../../src/TriggerRegistry.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";

interface ITimeVm {
    function warp(uint256 timestamp) external;
    function getBlockTimestamp() external view returns (uint256);
}

abstract contract TimeFixture is WorkshopFixture {
    ITimeVm internal constant clock = ITimeVm(address(vm));
}

contract GameTimeTest is TimeFixture {
    function _calendar(uint8 speed) private {
        // Deployment transactions may span many blocks before the fixed-speed policy starts.
        uint256 epoch = home.epochBlock();
        vm.roll(epoch + 500);
        clock.warp(clock.getBlockTimestamp() + 100);
        (, NpcBoard board) = _configureRound(speed);
        uint256 start = clock.getBlockTimestamp();
        uint256 halfDay = 900 / uint256(speed);
        assert(home.gameTick() == epoch);

        // Even 9,000 L2 blocks at a fixed timestamp must not advance gameplay.
        vm.roll(vm.getBlockNumber() + 9_000);
        assert(home.gameTick() == epoch);
        clock.warp(start + 1);
        assert(home.gameTick() == epoch + speed / 2);
        clock.warp(start + halfDay - 1);
        (WorldClock.Calendar memory c,,) = home.currentWorld(0);
        assert(!c.night && c.phase == 5 && c.dayIndex == 0);
        clock.warp(start + halfDay);
        (c,,) = home.currentWorld(0);
        assert(c.night && c.dayBlock == 450 && c.minuteOfDay == 1080);
        clock.warp(start + 2 * halfDay);
        (c,,) = home.currentWorld(0);
        assert(!c.night && c.dayBlock == 0 && c.dayIndex == 1 && c.minuteOfDay == 360);
        assert(board.currentDay() == c.dayIndex);
        clock.warp(start + 86_400 / uint256(speed));
        assert(home.gameTick() == epoch + 43_200 && game.playTime() == home.gameTick());
    }

    function testNormalSpeed() public {
        _calendar(1);
    }

    function testTenTimesSpeed() public {
        _calendar(10);
    }

    function testHundredTimesSpeed() public {
        _calendar(100);
    }

    function testWorldTriggersFollowSpeedAndMintWindowsFollowBlocks() public {
        _configureRound(100);
        uint256 height = vm.getBlockNumber();
        TriggerRegistry triggers = ctrl.triggers();
        TriggerRegistry.Rules memory r;
        r.worldDay = 1;
        r.phases = 1;
        r.activationAgeBlocks = 8;
        r.endBlock = uint64(height + 9);
        r.cooldown = 3;
        uint256 id = _farm();
        bytes32 key = shop.keyOf(FARM, 2, id);
        ctrl.configureChecked(
            FARM, 2, id, MintController.Terms(0, 0, true, false, false),
            r, new MintController.Ingredient[](0), 0
        );

        clock.warp(clock.getBlockTimestamp() + 18);
        assert(!triggers.passes(key, ALICE, 0));
        vm.roll(height + 8);
        assert(triggers.passes(key, ALICE, height + 5));
        assert(!triggers.passes(key, ALICE, height + 6));
        vm.roll(height + 10);
        assert(!triggers.passes(key, ALICE, 0));
    }
}

contract CropTimeTest is TimeFixture {
    function testFastCropLocksMaturityBetweenTimestampUpdates() public {
        _configureRound(100);
        _open();
        uint256 start = clock.getBlockTimestamp();
        uint256 tick = home.gameTick();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        // 100× advances 50 ticks per second. One watering credits 7,920 ticks
        // and splits the cycle into two gaps smaller than the damage threshold.
        vm.roll(vm.getBlockNumber() + 100_000);
        clock.warp(start + 679);
        station.drawWater(7002);
        home.water(0);
        vm.stopPrank();
        clock.warp(start + 1_357);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 0);
        assert(!mature && bed.plantedAt == tick && bed.clock.progress == 67_850 * 10_500 + 7_920 * 10_000);
        clock.warp(start + 1_358);
        (bed, mature) = home.inspect(ALICE, 0);
        assert(mature && bed.matureAt == tick + 67_886);
        clock.warp(start + 5_000);
        (bed, mature) = home.inspect(ALICE, 0);
        assert(mature && bed.matureAt == tick + 67_886 && bed.checkedAt == bed.matureAt);
    }

    function testRapidBlocksDoNotGrantAnotherWatering() public {
        _configureRound(1);
        _open();
        uint256 start = clock.getBlockTimestamp();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        station.drawWater(7002);
        home.water(0);
        (Homestead.Bed memory before,) = home.inspect(ALICE, 0);
        vm.roll(vm.getBlockNumber() + 5);
        clock.warp(start + 1);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        clock.warp(start + 2);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        assert(station.usesLeft(ALICE, 7002) == 2);
        clock.warp(start + 2 * 19_800);
        home.water(0);
        (Homestead.Bed memory afterWater,) = home.inspect(ALICE, 0);
        assert(afterWater.hydratedAt == before.hydratedAt + 19_800);
        assert(afterWater.clock.progress == before.clock.progress + 19_800 * 10_500);
        assert(station.usesLeft(ALICE, 7002) == 1);
        vm.stopPrank();
    }
}

contract AnimalTimeTest is TimeFixture {
    function testWaterProductionAndHungerUseOneClock() public {
        _configureRound(10);
        _open();
        _expandFarm(1, 1);
        _stock(4000, 1);
        uint256 start = clock.getBlockTimestamp();
        uint256 tick = home.gameTick();
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.buyAnimal(0);
        items.safeTransferFrom(ALICE, address(game.policy()), 5000, 1, abi.encode(uint8(0), uint8(0), game.maxLifespan(5000)));
        wild.feedAnimalAt(0, 0);
        vm.stopPrank();
        (,, uint256 ready) = wild.animalAt(ALICE, 0, 0);
        assert(ready == tick + 240);
        vm.roll(vm.getBlockNumber() + 200_000);
        assert(station.wellLevel(ALICE) == 8_640);
        clock.warp(start + 47);
        assert(station.wellLevel(ALICE) == 8_640 + 235);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == 3 && level == station.TROUGH_CAPACITY() - 235 * rate);
        (uint256 fed, bool hungry, bool done,,, bool dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(fed == tick && !hungry && !done && !dead);
        clock.warp(start + 48);
        (, hungry, done,,, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(!hungry && done && !dead);
        clock.warp(start + 96);
        (, hungry, done,,, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(!hungry && done && !dead && station.wellLevel(ALICE) == 8_640 + 480);
        clock.warp(start + 432);
        assert(station.wellLevel(ALICE) == 10_800);
        clock.warp(start + 18 minutes); // The original plains chicken deadline is now safe.
        (, hungry, done,,, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(!hungry && done && !dead);
        clock.warp(start + 30 minutes);
        (, hungry, done,,, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(hungry && done && !dead);
        clock.warp(start + 72 hours);
        (, hungry, done,,, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(hungry && done && dead);
    }

    function testScoutingRetryAndVisitDeadlineUseTicks() public {
        _configureRound(100);
        _open();
        _stock(4000, 5);
        // The clock test needs only the first visit. Leave the actual farm
        // ledger, live crop checks and all retry and cooldown terms intact.
        Bestiary.Spawn memory first = wild.habitat().spawnRule(1);
        first.harvests = 0;
        wild.habitat().setSpawnRule(1, first, wild.habitat().petRevision());
        uint256 start = clock.getBlockTimestamp();
        uint256 tick = home.gameTick();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        seed.approve(address(wild.habitat()), 100 ether);
        wild.habitat().repair(1, 100);
        uint256 id = wild.scout();
        vm.roll(vm.getBlockNumber() + 5_000);
        clock.warp(start + 11);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        wild.retry(id);
        clock.warp(start + 12);
        wild.retry(id);
        assert(wild.encounter(ALICE).requestedAt == tick + 600);
        source.answer(address(wild), id, 0);
        assert(wild.encounter(ALICE).deadline == tick + 1_500);
        clock.warp(start + 29);
        source.answer(address(wild), wild.feed(), 9_999);
        clock.warp(start + 30);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        wild.expire(ALICE);
        assert(wild.cooldown(ALICE) == tick + 1_800);
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        clock.warp(start + 36);
        wild.scout();
        vm.stopPrank();
    }
}

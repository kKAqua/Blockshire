// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {Wildlife} from "../../src/Wildlife.sol";

contract ProductionWeatherTest is FarmScenario {
    function _homeArtifact() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function _day(AssetRegistry.Climate region, WorldClock.Weather target, uint256 minDay)
        private
        view
        returns (uint256)
    {
        for (uint256 i = minDay; i < minDay + 720; ++i) {
            if (home.weatherForDay(region, i) == target) return i;
        }
        revert("missing weather");
    }

    function testRainAndRepeatedWaterHydrateButOnlyFirstCreditsGrowth() public {
        uint256 day = _day(AssetRegistry.Climate.Plains, WorldClock.Weather.Rain, 3);
        uint256 dawn = home.epochBlock() + day * 900;
        home.balanceRules().setCropCare(0, 1, 5000, 7500, 0, home.balanceRules().balanceRevision());
        vm.roll(dawn - 1);
        _sow(ALICE, 0, 0);
        vm.roll(dawn);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.hydratedAt == dawn && !bed.dead);
        vm.startPrank(ALICE);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(!bed.watered && bed.hydratedAt == dawn);
        uint256 clear = _day(AssetRegistry.Climate.Plains, WorldClock.Weather.Clear, day + 1);
        uint256 first = home.epochBlock() + clear * 900 + 1;
        vm.roll(first);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        uint256 p = bed.clock.progress;
        assert(bed.watered && p == (first - dawn + 1 + 7920) * 10_000);
        vm.roll(first + 8);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == p + 8 * 10_000 && bed.hydratedAt == first + 8);
        vm.stopPrank();
    }

    function testSharedWeatherIncreasesReducesAndCanKill() public view {
        uint256 epoch = home.epochBlock();
        AssetRegistry.Climate plains = AssetRegistry.Climate.Plains;
        AssetRegistry.Climate snow = AssetRegistry.Climate.Highlands;
        uint256 rain = epoch + _day(plains, WorldClock.Weather.Rain, 0) * 900;
        uint256 storm = epoch + _day(plains, WorldClock.Weather.Thunderstorm, 90) * 900;
        uint256 snowfall = epoch + _day(snow, WorldClock.Weather.Snow, 0) * 900;
        (, uint256 units, bool dead) = home.productionResult(plains, 8, rain, bytes32(0), 100, false);
        assert(units == 120 && !dead);
        (, units, dead) = home.productionResult(plains, 8, rain, bytes32(0), 100, true);
        assert(units == 90 && !dead);
        (, units, dead) = home.productionResult(snow, 8, snowfall, bytes32(0), 100, false);
        assert(units == 120 && !dead);
        bool sawDeath;
        bool sawSurvivor;
        for (uint256 i; i < 200; ++i) {
            (, units, dead) = home.productionResult(plains, 8, storm, bytes32(i), 100, false);
            if (dead) {
                assert(units == 0);
                sawDeath = true;
            } else {
                assert(units == 70);
                sawSurvivor = true;
            }
        }
        assert(sawDeath && sawSurvivor);
    }

    function _wheatDay(WorldClock.Weather target, uint256 lead) private view returns (uint256) {
        AssetRegistry.Climate region = AssetRegistry.Climate.Plains;
        for (uint256 day = 100; day < 820; ++day) {
            if (home.weatherForDay(region, day) == target &&
                home.weatherForDay(region, (day * 900 + 100 - lead) / 900) == WorldClock.Weather.Clear) return day;
        }
        revert("no dry watering window");
    }

    function testMaturityWeatherLockedThroughLateHarvest() public {
        uint256 duration = home.duration(0, AssetRegistry.Climate.Plains);
        uint256 growth = duration * 9 / 10;
        uint256 day = _wheatDay(WorldClock.Weather.Rain, growth);
        uint256 due = home.epochBlock() + day * 900 + 100;
        uint256 start = due - growth;
        vm.roll(start);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        home.water(0);
        for (uint256 at = start + 7200; at < due; at += 7200) {
            vm.roll(at);
            (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
            if (bed.hydratedAt + duration / 4 <= at && bed.hydratedAt + duration / 2 <= due) home.water(0);
        }
        vm.roll(due);
        (bool done, WorldClock.Weather weather, uint256 units, bool dead) = home.cropOutcome(ALICE, 0);
        assert(done && weather == WorldClock.Weather.Rain && !dead && (units == 3 || units == 4));
        vm.roll(due + 45_000);
        (bool later, WorldClock.Weather laterWeather, uint256 laterUnits, bool laterDead) = home.cropOutcome(ALICE, 0);
        assert(later && laterWeather == weather && laterUnits == units && laterDead == dead);
        home.harvest(0);
        assert(home.farmGoods().balanceOf(ALICE, 4000) == units && home.harvests(ALICE, 0) == 1);
        vm.stopPrank();
    }

    function testRanchWeatherBonusAndMortalitySettleActualInventory() public {
        Wildlife wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        AssetRegistry.Climate plains = AssetRegistry.Climate.Plains;
        uint256 epoch = home.epochBlock();
        uint256 duration = home.duration(0, plains);
        uint256 wheatDay = _wheatDay(WorldClock.Weather.Clear, duration * 9 / 20);
        uint256 due = epoch + wheatDay * 900 + 100;
        // Water midway through the shortened cycle to keep the feed harvest healthy.
        uint256 growing = duration * 9 / 10;
        vm.roll(due - growing);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        vm.roll(due - growing / 2);
        home.water(0);
        vm.roll(due);
        home.harvest(0);
        assert(home.farmGoods().balanceOf(ALICE, 4000) == 3);
        game.seed().approve(address(wild), 20 ether);
        wild.buyAnimal(0);
        uint256 rainDay = _day(plains, WorldClock.Weather.Rain, wheatDay + 1);
        uint256 stormDay = _day(plains, WorldClock.Weather.Thunderstorm, rainDay + 1);
        uint256 rainFeed = _findFeed(epoch + rainDay * 900, false);
        vm.roll(rainFeed);
        wild.stableAnimalAt(0, 0, 0);
        wild.feedAnimalAt(0, 0);
        vm.roll(rainFeed + 240);
        (,, bool done, WorldClock.Weather w, uint256 units, bool dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(done && w == WorldClock.Weather.Rain && units == 2 && !dead);
        wild.collectAt(0, 0);
        assert(home.farmGoods().balanceOf(ALICE, 6000) == 2);
        wild.removeAnimalAt(0, 0);
        uint256 stormFeed = _findFeed(epoch + stormDay * 900, true);
        vm.roll(stormFeed);
        wild.stableAnimalAt(0, 0, 0);
        wild.feedAnimalAt(0, 0);
        vm.roll(stormFeed + 240);
        (,, done, w, units, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(done && w == WorldClock.Weather.Thunderstorm && units == 0 && dead);
        uint256 fee = wild.disposalFee(0);
        game.seed().approve(address(wild), fee);
        uint256 beforeFee = game.seed().balanceOf(home.shop());
        vm.expectRevert();
        wild.collectAt(0, 0);
        vm.expectRevert();
        wild.removeAnimalAt(0, 0);
        vm.expectRevert();
        wild.feedAnimalAt(0, 0);
        assert(wild.penCount(ALICE, 0) == 1 && game.seed().balanceOf(home.shop()) == beforeFee);
        wild.clearDeadAnimalAt(0, 0, fee);
        assert(game.seed().balanceOf(home.shop()) == beforeFee + fee);
        assert(wild.penCount(ALICE, 0) == 0 && home.farmGoods().balanceOf(ALICE, 5000) == 0);
        assert(home.farmGoods().balanceOf(ALICE, 6000) == 2);
        vm.stopPrank();
    }

    function _findFeed(uint256 dawn, bool wantDeath) private view returns (uint256) {
        // Identical pen positions on different farms have independent weather rolls.
        uint256 farm = home.farmKey(ALICE);
        for (uint256 i; i < 600; ++i) {
            uint256 start = dawn + i;
            bytes32 key = keccak256(abi.encode(ALICE, farm, uint8(0), uint8(0), uint8(0), start));
            (, uint256 units, bool dead) =
                home.productionResult(AssetRegistry.Climate.Plains, 8, start + 240, key, 1, false);
            if ((wantDeath && dead) || (!wantDeath && !dead && units == 2)) return start;
        }
        revert("no sample");
    }

    function testIdleAnimalHungerDeathIsPerPosition() public {
        Wildlife wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        vm.startPrank(ALICE);
        game.seed().approve(address(wild), 40 ether);
        wild.buyAnimal(0);
        wild.buyAnimal(0);
        uint256 start = vm.getBlockNumber();
        wild.stableAnimalAt(0, 0, 0);
        uint256 interval = 9000;
        vm.roll(start + interval);
        (uint256 fed, bool hungry, bool resolved,,, bool dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(fed == start && hungry && !resolved && !dead);
        wild.stableAnimalAt(0, 1, 0);
        vm.roll(start + 1_296_000);
        (, hungry, resolved,,, dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(hungry && resolved && dead);
        vm.expectRevert();
        wild.feedAnimalAt(0, 0);
        assert(wild.penCount(ALICE, 0) == 2);
        uint256 fee = wild.disposalFee(0);
        game.seed().approve(address(wild), fee);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 1, fee);
        wild.clearDeadAnimalAt(0, 0, fee);
        (, bool occupied,) = wild.animalAt(ALICE, 0, 0);
        assert(!occupied && wild.penCount(ALICE, 0) == 1 && home.farmGoods().balanceOf(ALICE, 5000) == 0);
        wild.removeAnimalAt(0, 1);
        assert(wild.penCount(ALICE, 0) == 0 && home.farmGoods().balanceOf(ALICE, 5000) == 1);
        vm.stopPrank();
    }
}

contract DroughtProductionTest is FarmScenario {
    function _homeArtifact() internal pure override returns (string memory) {
        return "Fixtures.sol:DryHomestead";
    }

    function testDroughtDamageAndDeathCannotBeRevived() public {
        uint256 start = vm.getBlockNumber();
        // Plains coffee uses a climate multiplier of 1.5.
        _sow(ALICE, 0, 11);
        uint256 interval = home.waterInterval(11, AssetRegistry.Climate.Plains);
        assert(interval == 60_750 && home.waterInterval(0, AssetRegistry.Climate.Plains) == 19_800);
        vm.roll(start + 2 * interval - 1);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(!bed.droughtDamaged && !bed.dead);
        vm.roll(start + 2 * interval);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.droughtDamaged && !bed.dead);
        vm.roll(start + 3 * interval);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.dead);
        vm.startPrank(ALICE);
        vm.expectRevert(Homestead.CropDead.selector);
        home.water(0);
        home.harvest(0);
        assert(home.planted(ALICE) == 0 && home.farmGoods().balanceOf(ALICE, 4011) == 0 && home.harvests(ALICE, 0) == 0);
        vm.stopPrank();
    }
}

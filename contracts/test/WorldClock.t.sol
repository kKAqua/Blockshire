// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "./FarmScenario.sol";
import {WorldClock} from "../src/WorldClock.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";
import {Homestead} from "../src/Homestead.sol";
import {Genesis} from "../src/Genesis.sol";

contract WorldClockTest is FarmScenario {
    function _homeArtifact() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function testDayNightAndSeasonBoundaries() public {
        uint256 epoch = home.epochBlock();
        WorldClock.Calendar memory c = home.calendarAt(epoch);
        assert(c.year == 1 && c.dayIndex == 0 && c.dayOfYear == 1 && c.dayOfSeason == 1);
        assert(c.season == WorldClock.Season.Spring && !c.night && c.minuteOfDay == 360 && c.phase == 0);
        c = home.calendarAt(epoch + 449);
        assert(!c.night && c.phase == 5);
        c = home.calendarAt(epoch + 450);
        assert(c.night && c.minuteOfDay == 1080 && c.phase == 6);
        c = home.calendarAt(epoch + 899);
        assert(c.night && c.dayIndex == 0 && c.phase == 11);
        c = home.calendarAt(epoch + 900);
        assert(!c.night && c.dayIndex == 1 && c.dayOfYear == 2);
        for (uint256 i = 1; i <= 4; ++i) {
            c = home.calendarAt(epoch + i * 81_000 - 1);
            assert(uint256(c.season) == i - 1 && c.dayOfSeason == 90 && c.night);
            c = home.calendarAt(epoch + i * 81_000);
            assert(uint256(c.season) == i % 4 && c.dayOfSeason == 1 && !c.night);
        }
        assert(c.year == 2 && c.dayOfYear == 1 && c.dayIndex == 360);
        if (epoch > 0) {
            vm.expectRevert(WorldClock.BeforeEpoch.selector);
            home.calendarAt(epoch - 1);
        }
    }

    function testWeatherWeightsAndRegionalExclusions() public view {
        for (uint8 region = 1; region <= 3; ++region) {
            AssetRegistry.Climate climate = AssetRegistry.Climate(region);
            for (uint8 season; season < 4; ++season) {
                (uint8 clear, uint8 rain, uint8 thunder, uint8 snow) =
                    home.weatherWeights(climate, WorldClock.Season(season));
                assert(uint256(clear) + rain + thunder + snow == 100 && rain == 20);
                assert(thunder == (season == 1 && region != 3 ? 10 : 0));
                assert(snow == (region == 3 ? 30 : region == 1 && season == 3 ? 25 : 0));
            }
            for (uint256 day; day < 720; ++day) {
                WorldClock.Weather w = home.weatherForDay(climate, day);
                uint256 season = (day % 360) / 90;
                if (w == WorldClock.Weather.Snow) assert(region == 3 || (region == 1 && season == 3));
                if (w == WorldClock.Weather.Thunderstorm) assert(region != 3 && season == 1);
            }
        }
    }

    function testWeatherStableThroughDayAndAcrossSameClimate() public {
        home.openSeries(AssetRegistry.Kind.Farm, address(this), 1);
        home.registerProperty(2100, AssetRegistry.Kind.Farm, 2, AssetRegistry.Climate.Plains);
        uint256 start = home.epochBlock();
        for (uint256 d; d < 360; ++d) {
            (WorldClock.Calendar memory c, WorldClock.Weather w, bool afterRain) = home.worldAt(2000, start + d * 900);
            (, WorldClock.Weather later, bool laterAfterRain) = home.worldAt(2100, start + d * 900 + 899);
            assert(c.dayIndex == d && w == later && afterRain == laterAfterRain);
            if (d == 0) {
                assert(!afterRain);
            } else {
                WorldClock.Weather prior = home.weatherForDay(AssetRegistry.Climate.Plains, d - 1);
                assert(
                    afterRain
                        == (w == WorldClock.Weather.Clear
                                && (prior == WorldClock.Weather.Rain || prior == WorldClock.Weather.Thunderstorm))
                );
            }
        }
        vm.expectRevert(AssetRegistry.InvalidProperty.selector);
        home.worldAt(1000, start);
        vm.expectRevert(AssetRegistry.InvalidProperty.selector);
        home.worldAt(9999, start);
        vm.roll(start + 450);
        (WorldClock.Calendar memory night,,) = home.currentWorld(2000);
        assert(night.night);
    }

    function testDisplayMetadataCannotModifyGameState() public {
        vm.startPrank(ALICE);
        uint256 id = game.requestDraw(Genesis.Category.Character);
        source.deliver(game, id, 0);
        game.settleCharacters();
        game.claim(Genesis.Category.Character);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.expectRevert();
        home.setDisplayURI(0, "ipfs://unauthorized/");
        vm.stopPrank();
        (Homestead.Bed memory before,) = home.inspect(ALICE, 0);
        (, WorldClock.Weather wBefore,) = home.currentWorld(2000);
        home.setDisplayURI(0, "ipfs://example/");
        home.setDisplayURI(1, "ipfs://example/{id}.json");
        home.setDisplayURI(2, "ipfs://items/{id}.json");
        home.setDisplayURI(3, "ipfs://pets/");
        vm.expectRevert(Homestead.InvalidCollection.selector);
        home.setDisplayURI(4, "ipfs://invalid/");
        assert(keccak256(bytes(game.characters().tokenURI(0))) == keccak256("ipfs://example/0"));
        assert(keccak256(bytes(game.properties().uri(2000))) == keccak256("ipfs://example/{id}.json"));
        assert(keccak256(bytes(home.items().uri(3000))) == keccak256("ipfs://items/{id}.json"));
        (uint256 edition, uint256 race) = game.characters().identity(0);
        assert(edition == 1 && race == 0 && home.raceOf(ALICE) == 0);
        (,, AssetRegistry.Climate climate) = home.propertyInfo(2000);
        assert(climate == AssetRegistry.Climate.Plains && home.duration(0, climate) == 79_200);
        (, WorldClock.Weather wAfter,) = home.currentWorld(2000);
        assert(wBefore == wAfter);
        vm.roll(vm.getBlockNumber() + 100);
        (Homestead.Bed memory afterUpdate,) = home.inspect(ALICE, 0);
        assert(afterUpdate.clock.duration == before.clock.duration && afterUpdate.clock.progress == 1_050_000);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {TimeFixture} from "./GameTime.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {WeatherRules} from "../../src/WeatherRules.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";

contract WeatherRulesTest is FarmScenario {
    AssetRegistry.Climate private constant PLAINS = AssetRegistry.Climate.Plains;

    function _homeArtifact() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function testDawnChangesCannotAlterLateHarvestOrRerollToday() public {
        WeatherRules rules = home.balanceRules();
        uint256 epoch = home.epochBlock();
        vm.roll(epoch + 900 * 4 + 899);
        WorldClock.Weather today = home.weatherForDay(PLAINS, 4);
        rules.setWeights(1, 0, 0, 0, 0, 0);
        rules.setWeights(1, 0, 100, 0, 0, 1);
        rules.setProductionRates(1, 15_000, 0, 2);
        rules.setProductionRates(6, 5_000, 0, 3);
        assert(home.weatherForDay(PLAINS, 4) == today);
        (, uint8 rain,,) = home.weatherWeights(PLAINS, WorldClock.Season.Spring);
        assert(rain == 20);
        assert(home.weatherForDay(PLAINS, 5) == WorldClock.Weather.Rain);
        vm.roll(epoch + 900 * 5);
        (, rain,,) = home.weatherWeights(PLAINS, WorldClock.Season.Spring);
        assert(rain == 100);
        rules.setWeights(1, 0, 0, 0, 0, 4);
        rules.setProductionRates(1, 0, 10_000, 5);
        vm.roll(epoch + 900 * 6);
        rules.setWeights(1, 0, 100, 0, 0, 6);
        vm.roll(epoch + 900 * 7);
        rules.setWeights(1, 0, 0, 0, 0, 7);
        vm.roll(epoch + 900 * 8);
        assert(home.weatherForDay(PLAINS, 4) == today);
        assert(home.weatherForDay(PLAINS, 5) == WorldClock.Weather.Rain);
        assert(home.weatherForDay(PLAINS, 6) == WorldClock.Weather.Clear);
        assert(home.weatherForDay(PLAINS, 7) == WorldClock.Weather.Rain);
        assert(home.weatherForDay(PLAINS, 8) == WorldClock.Weather.Clear);
        (, uint256 units, bool dead) = home.productionResult(PLAINS, 8, epoch + 900 * 5, 0, 100, true);
        assert(!dead && units == 75);
        (, units, dead) = home.productionResult(PLAINS, 8, epoch + 900 * 7, 0, 100, false);
        assert(dead && units == 0);
    }

    function testWeatherPermissionsVersionAndDomain() public {
        WeatherRules rules = home.balanceRules();
        vm.startPrank(ALICE);
        vm.expectRevert(WeatherRules.WeatherUnauthorized.selector);
        rules.setWeights(1, 1, 45, 30, 0, 0);
        vm.expectRevert(WeatherRules.WeatherUnauthorized.selector);
        rules.setProductionRates(0, 5_000, 300, 0);
        vm.stopPrank();
        rules.setWeights(1, 1, 45, 30, 0, 0);
        vm.expectRevert(WeatherRules.StaleWeather.selector);
        rules.setProductionRates(0, 5_000, 300, 0);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setWeights(0, 0, 1, 0, 0, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setWeights(1, 1, 99, 2, 0, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setWeights(1, 0, 40, 10, 0, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setWeights(2, 3, 40, 0, 40, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setWeights(3, 1, 0, 1, 1, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setProductionRates(7, 100, 0, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setProductionRates(2, 30_001, 0, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setProductionRates(3, 100, 10_001, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setProductionRates(6, 100, 1, 1);
        vm.expectRevert(WeatherRules.InvalidWeather.selector);
        rules.setProductionRates(6, 10_001, 0, 1);
        assert(rules.weatherRevision() == 1);
    }

    function testSnowAndStormModesAreSeparate() public {
        WeatherRules rules = home.balanceRules();
        AssetRegistry.Climate mountains = AssetRegistry.Climate.Highlands;
        rules.setWeights(3, 1, 0, 0, 100, 0);
        rules.setWeights(1, 1, 0, 100, 0, 1);
        rules.setWeights(1, 3, 0, 0, 100, 2);
        rules.setProductionRates(2, 4_000, 0, 3);
        rules.setProductionRates(3, 5_000, 0, 4);
        rules.setProductionRates(4, 6_000, 0, 5);
        rules.setProductionRates(5, 7_000, 0, 6);
        uint256 summer = home.epochBlock() + 90 * 900;
        (,uint256 units,) = home.productionResult(PLAINS, 8, summer, 0, 100, false);
        assert(units == 40);
        (, units,) = home.productionResult(PLAINS, 8, summer + 180 * 900, 0, 100, false);
        assert(units == 50);
        (, units,) = home.productionResult(mountains, 10, summer, 0, 100, false);
        assert(units == 60);
        (, units,) = home.productionResult(mountains, 8, summer, 0, 100, false);
        assert(units == 70);
    }
}

contract VariableClockTest is TimeFixture {
    function testRebasePreservesClockAndFractionAndPause() public {
        (RoundPolicy policy, NpcBoard board) = _configureRound(1);
        uint256 epoch = home.epochBlock();
        uint256 start = clock.getBlockTimestamp();
        policy.setPaused(2, true);
        clock.warp(start + 1);
        policy.setSpeed(3, 0);
        assert(home.gameTick() == epoch);
        clock.warp(start + 2);
        assert(home.gameTick() == epoch + 2);
        policy.setSpeed(100, 1);
        assert(policy.gameTick() == epoch + 2);
        clock.warp(start + 20);
        assert(home.gameTick() == epoch + 902 && board.currentDay() == 1);
        policy.setSpeed(1, 2);
        assert(home.gameTick() == epoch + 902 && policy.paused(2));
        clock.warp(start + 24);
        assert(home.gameTick() == epoch + 904 && game.playTime() == policy.gameTick());
        assert(policy.start() == start && policy.initialSpeed() == 1);
    }

    function testSpeedPermissionsAndStaleWrites() public {
        (RoundPolicy policy,) = _configureRound(10);
        vm.startPrank(ALICE);
        vm.expectRevert(RoundPolicy.Unauthorized.selector);
        policy.setSpeed(1, 0);
        vm.stopPrank();
        vm.expectRevert(RoundPolicy.InvalidSpeed.selector);
        policy.setSpeed(0, 0);
        vm.expectRevert(RoundPolicy.InvalidSpeed.selector);
        policy.setSpeed(101, 0);
        policy.setSpeed(2, 0);
        vm.expectRevert(RoundPolicy.StaleSpeed.selector);
        policy.setSpeed(10, 0);
        assert(policy.initialSpeed() == 10 && policy.speed() == 2 && policy.speedRevision() == 1);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {DryHomestead} from "../Fixtures.sol";
import {Seed} from "../../src/GenesisAssets.sol";

contract WaterAfterDeathTest is WorkshopFixture {
    function testStaggeredDeathsAndRefillBeforeDisposal() public {
        _open();
        _expandFarm(1, 1);
        uint256 full = station.TROUGH_CAPACITY();
        uint256 thirst = home.plan().thirst(0);
        uint256 evaporation = station.EVAPORATION();
        uint256 lifetime = 1_296_000;
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 0, 0);
        _advance(20);
        wild.stableAnimalAt(0, 2, 0);
        _advance(lifetime - 25);
        station.drawWater(7003);
        station.fillTrough(0);
        _advance(8);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == thirst && level == full - 13 * thirst);
        assert(wild.penCount(ALICE, 0) == 2);
        _advance(21);
        (level, rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == full - 30 * thirst - 4 * evaporation);
        wild.clearDeadAnimalAt(0, 0, wild.disposalFee(0));
        (uint256 settled,) = station.trough(ALICE, 0);
        assert(level == settled);
        station.drawWater(7003);
        station.fillTrough(0);
        _advance(7);
        (level, rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == full - 7 * evaporation);
        wild.clearDeadAnimalAt(0, 2, wild.disposalFee(0));
        _advance(5);
        (level, rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == full - 12 * evaporation);
        vm.stopPrank();
    }
}

/// @dev Force only the production result. Dry trough weather isolates the time of death.
contract LostProductionHome is DryHomestead {
    constructor(address admin, Seed token, address treasury, address game) DryHomestead(admin, token, treasury, game) {}

    function productionResult(Climate, uint8, uint256, bytes32, uint256, bool)
        public pure override returns (Weather, uint256, bool)
    {
        return (Weather.Thunderstorm, 0, true);
    }
}

contract WeatherLossWaterTest is WorkshopFixture {
    function _economyHome() internal pure override returns (string memory) {
        return "WaterAfterDeath.t.sol:LostProductionHome";
    }

    function testEarlierWeatherLossRemainsEffectivePastHungerDeadline() public {
        _open();
        _expandFarm(1, 1);
        _stock(4000, 10);
        home.balanceRules().setAnimalCare(0, 480, 560, 640, 720, 12, 0);
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 1, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimalAt(0, 1);
        uint256 period = wild.cycle(0, 1);
        uint256 remaining = station.TROUGH_CAPACITY() - period * home.plan().thirst(0);
        _advance(period);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == remaining);
        _advance(721 - period);
        (level, rate) = station.trough(ALICE, 0);
        uint256 evaporated = (721 - period) * station.EVAPORATION();
        assert(rate == 0 && level == (evaporated < remaining ? remaining - evaporated : 0));
        vm.stopPrank();
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {Homestead} from "../../src/Homestead.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";

contract PlotStorageTest is FarmScenario {
    function testRegrowthKeepsFullProgressAndLockedTermsAcrossWordBoundaries() public {
        GenesisPlan.Crop memory wheat = home.plan().crop(0);
        wheat.baseBlocks = 324_000;
        wheat.plains = 10;
        wheat.coast = 0;
        wheat.highlands = 0;
        wheat.units = type(uint8).max;
        home.balanceRules().setCropRule(0, wheat, 3, 0);
        home.balanceRules().setCropCare(0, 9998, 9999, 10000, 7, 1);
        home.farmRoster().setRegrowth(0, 8, 20000);
        uint256 start = home.gameTick();
        _sow(ALICE, 0, 0);
        uint256 deadline = home.cropExpiresAt(ALICE, 0);
        home.balanceRules().setCropCare(0, 2500, 5000, 7500, 0, 2);
        home.farmRoster().setRegrowth(0, 1, 5000);

        vm.roll(start + 324_000);
        vm.startPrank(ALICE);
        home.harvest(0);
        vm.roll(start + 324_000 + 400_000);
        home.water(0);
        (Homestead.Bed memory b, bool ready) = home.inspect(ALICE, 0);
        assert(!ready && !b.dead && !b.weatherDead && b.matureAt == 0);
        assert(b.plantedAt == start && b.checkedAt == home.gameTick() && b.hydratedAt == b.checkedAt);
        assert(b.watered && !b.fertilized && !b.droughtDamaged);
        assert(b.clock.progress == (400_000 + 64_800) * 10000 && b.clock.progress > type(uint32).max);
        assert(b.clock.duration == 648_000 && b.regrowTicks == b.clock.duration && b.harvestsLeft == 7);
        assert(b.cropUnits == 255 && b.waterCost == 3 && b.cropFactor == 10 && b.tags == 7);
        assert(b.intervalBps == 9998 && b.damageBps == 9999 && b.deathBps == 10000);
        assert(home.cropExpiresAt(ALICE, 0) == deadline);
        vm.roll(deadline);
        home.harvest(0);
        (b,) = home.inspect(ALICE, 0);
        assert(keccak256(abi.encode(b)) == keccak256(abi.encode(_empty())));
        assert(home.cropExpiresAt(ALICE, 0) == 0);
        vm.stopPrank();
    }

    function _empty() private pure returns (Homestead.Bed memory b) {}

    function testExpirationCanExceedUint64WhileThePlantingTickFits() public {
        uint256 tick = uint256(type(uint64).max) - 1000;
        vm.roll(tick);
        _sow(ALICE, 0, 0);
        assert(home.cropExpiresAt(ALICE, 0) == tick + 864_000);
        (Homestead.Bed memory b,) = home.inspect(ALICE, 0);
        assert(b.clock.lastBlock == tick && b.plantedAt == tick && b.checkedAt == tick);
    }
}

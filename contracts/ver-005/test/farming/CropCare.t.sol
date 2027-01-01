// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {Inventory, Seed} from "../../src/GenesisAssets.sol";
import {Homestead} from "../../src/Homestead.sol";

contract CropCareTest is FarmScenario {
    function _homeArtifact() internal pure override returns (string memory) {
        return "Fixtures.sol:DryHomestead";
    }

    function testEveryCropAndClimateUsesItsOwnDuration() public {
        for (uint8 crop; crop < 16; ++crop) {
            GenesisPlan.Crop memory spec = home.plan().crop(crop);
            uint8[3] memory factors = [spec.plains, spec.coast, spec.highlands];
            for (uint8 region; region < 3; ++region) {
                AssetRegistry.Climate climate = AssetRegistry.Climate(region + 1);
                if (factors[region] == 0) {
                    vm.expectRevert(Homestead.WrongClimate.selector);
                    home.waterInterval(crop, climate);
                    continue;
                }
                uint256 target = (uint256(spec.baseBlocks) * factors[region] + 9) / 10;
                assert(home.duration(crop, climate) == target);
                assert(home.waterInterval(crop, climate) == (target + 3) / 4);
            }
        }
        vm.expectRevert(Homestead.InvalidCrop.selector);
        home.waterInterval(16, AssetRegistry.Climate.Plains);
        vm.expectRevert(Homestead.NoFarm.selector);
        home.waterInterval(0, AssetRegistry.Climate.None);
    }

    function testWheatOnEachFarmLocksDifferentThresholds() public {
        uint256 start = home.gameTick();
        _sow(ALICE, 0, 0);
        _sow(BOB, 0, 0);
        _sow(CAROL, 0, 0);
        vm.roll(start + 39_600);
        (Homestead.Bed memory plains,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory highlands,) = home.inspect(BOB, 0);
        (Homestead.Bed memory coast,) = home.inspect(CAROL, 0);
        assert(plains.clock.duration == 79_200 && plains.droughtDamaged && !plains.dead);
        assert(highlands.clock.duration == 148_500 && !highlands.droughtDamaged);
        assert(coast.clock.duration == 99_000 && !coast.droughtDamaged);
        vm.roll(start + 59_400);
        (plains,) = home.inspect(ALICE, 0);
        (highlands,) = home.inspect(BOB, 0);
        (coast,) = home.inspect(CAROL, 0);
        assert(plains.dead && !highlands.droughtDamaged && coast.droughtDamaged && !coast.dead);
    }

    function testFirstWaterCreditsOnceAndRepeatedWaterIsUseful() public {
        uint256 start = home.gameTick();
        _sow(ALICE, 0, 0);
        _sow(ALICE, 1, 0);
        vm.startPrank(ALICE);
        home.water(0);
        home.water(1);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.duration == 79_200 && bed.clock.progress == 7_920 * 10_000);
        for (uint256 i = 1; i <= 3; ++i) {
            vm.roll(start + i * 19_800);
            if (i == 3) vm.expectRevert(Homestead.AlreadyTended.selector);
            home.water(0);
            (bed,) = home.inspect(ALICE, 0);
            assert(bed.hydratedAt == (i == 3 ? start + 39_600 : home.gameTick()) && !bed.droughtDamaged);
            assert(bed.clock.duration == 79_200 && bed.clock.progress == (7_920 + i * 19_800) * 10_000);
        }
        (Homestead.Bed memory neglected, bool ripe) = home.inspect(ALICE, 1);
        assert(!ripe && neglected.dead);
        // No further drying after maturity, right up to the final living tick.
        vm.roll(start + 864_000 - 1);
        (bed, ripe) = home.inspect(ALICE, 0);
        assert(ripe && !bed.dead && !bed.droughtDamaged);
        assert(bed.checkedAt == start + 71_280 && bed.matureAt == bed.checkedAt);
        home.harvest(0);
        home.harvest(1);
        assert(home.farmGoods().balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
    }

    function testFertilizerDoesNotChangeMoistureAndLateWaterCannotUndoDamage() public {
        uint256 start = home.gameTick();
        _sow(ALICE, 0, 0);
        vm.startPrank(address(home));
        home.items().issue(ALICE, 7000, 1, Inventory.Route.Craft);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.roll(start + 19_800);
        home.fertilize(0);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.hydratedAt == start && !bed.droughtDamaged && !bed.watered);
        assert(bed.clock.duration == 79_200 && bed.clock.progress == 35_640 * 10_000);
        vm.roll(start + 39_599);
        (bed,) = home.inspect(ALICE, 0);
        assert(!bed.droughtDamaged);
        vm.roll(start + 39_600);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.droughtDamaged && bed.hydratedAt == start + 39_600);
        vm.roll(start + 55_440);
        bool ripe;
        (bed, ripe) = home.inspect(ALICE, 0);
        assert(ripe && bed.droughtDamaged && !bed.dead && bed.matureAt == start + 55_440);
        vm.stopPrank();
    }
}

/// @dev Test an odd duration and isolate one wet dawn per wheat cycle.
contract CareWeatherHome is Homestead {
    constructor(address admin, Seed token, address treasury, address game) Homestead(admin, token, treasury, game) {
    }

    function weatherForDay(Climate, uint256 day) public pure override returns (Weather) {
        if (day == 100) return Weather.Rain;
        if (day == 200) return Weather.Thunderstorm;
        return Weather.Clear;
    }
}

contract CareWeatherTest is FarmScenario {
    function _homeArtifact() internal pure override returns (string memory) {
        return "CropCare.t.sol:CareWeatherHome";
    }

    function testEachThresholdRoundsIndependently() public {
        GenesisPlan.Crop memory odd = home.plan().crop(1);
        odd.baseBlocks = 1_001;
        odd.plains = 10;
        home.balanceRules().setCropRule(1, odd, 1, 0);
        uint256 start = home.gameTick();
        _sow(ALICE, 0, 1);
        assert(home.waterInterval(1, AssetRegistry.Climate.Plains) == 251);
        vm.roll(start + 500);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.duration == 1_001 && !bed.droughtDamaged);
        vm.roll(start + 501);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.droughtDamaged && !bed.dead);
        vm.roll(start + 750);
        (bed,) = home.inspect(ALICE, 0);
        assert(!bed.dead);
        vm.roll(start + 751);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.dead);
    }

    function testRainCannotReverseDamageAndStormCannotRevive() public {
        uint256 rain = home.epochBlock() + 100 * 900;
        vm.roll(rain - 39_600);
        _sow(ALICE, 0, 0);
        vm.roll(rain);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.droughtDamaged && !bed.dead && bed.hydratedAt == rain);
        assert(bed.clock.progress == 39_600 * 10_000 && !bed.watered);
        uint256 storm = home.epochBlock() + 200 * 900;
        vm.roll(storm - 59_400);
        _sow(ALICE, 1, 0);
        vm.roll(storm - 5_000);
        _sow(ALICE, 2, 0);
        vm.roll(storm);
        (bed,) = home.inspect(ALICE, 1);
        assert(bed.dead && bed.hydratedAt == storm - 59_400);
        (bed,) = home.inspect(ALICE, 2);
        assert(!bed.dead && bed.hydratedAt == storm);
        assert(!bed.watered && bed.clock.progress == 5_000 * 10_000);
        // No active sessions or wallet calls during the storm.
        vm.roll(storm + 675);
        (bed,) = home.inspect(ALICE, 2);
        assert(!bed.watered && bed.hydratedAt == storm + 675);
        vm.roll(storm + 1_025);
        (bed,) = home.inspect(ALICE, 2);
        assert(!bed.watered && bed.hydratedAt == storm + 900);
    }
}

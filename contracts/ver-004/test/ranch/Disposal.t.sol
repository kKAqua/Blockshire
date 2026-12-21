// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Wildlife} from "../../src/Wildlife.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {FarmVM} from "../FarmScenario.sol";
import {MockSource} from "../Fixtures.sol";
import {PlanFixture} from "../PlanFixture.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";

contract DisposalTest is WorkshopFixture {
    function testFeeMatchesEveryBreedBasePrice() public view {
        for (uint8 breed; breed < 11; ++breed) {
            uint256 fee = uint256(home.plan().breed(breed).cost) / 20;
            assert(wild.disposalFee(breed) == (fee < 2 ? 2 : fee > 10 ? 10 : fee) * 1 ether);
        }
    }

    function testNoSilentChargeOrBypassAndOnlyDeadPositionClears() public {
        _open();
        _expandFarm(1, 2);
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 1, 0);
        uint256 fee = wild.disposalFee(0);
        _advance(1_296_000 - 1);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 1, fee);
        _advance(1);
        uint256 balance = seed.balanceOf(ALICE);
        uint256 pool = seed.balanceOf(reserve);
        // The wallet already approved Wildlife for purchases. None of these
        // actions can spend that allowance on disposal or return a dead animal.
        vm.expectRevert();
        wild.feedAnimal(0);
        vm.expectRevert();
        wild.feedAnimalAt(0, 1);
        vm.expectRevert();
        wild.feedAcceleratedAt(0, 1);
        vm.expectRevert();
        wild.collect(0);
        vm.expectRevert();
        wild.collectAt(0, 1);
        vm.expectRevert();
        wild.removeAnimal(0);
        vm.expectRevert();
        wild.removeAnimalAt(0, 1);
        vm.expectRevert();
        home.unequip(AssetRegistry.Kind.Farm);
        assert(wild.penCount(ALICE, 0) == 1 && seed.balanceOf(ALICE) == balance && seed.balanceOf(reserve) == pool);
        wild.buyAnimal(0);
        vm.expectRevert();
        wild.stableAnimalAt(0, 1, 0);
        wild.stableAnimalAt(0, 2, 0);
        wild.buyAnimal(1);
        wild.stableAnimalAt(1, 1, 1);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 2, fee);
        vm.expectRevert();
        wild.clearDeadAnimalAt(1, 1, fee);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 1, fee - 1);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 1, fee + 1);
        balance = seed.balanceOf(ALICE);
        pool = seed.balanceOf(reserve);
        assert(home.shop() == reserve);
        wild.clearDeadAnimalAt(0, 1, fee);
        assert(seed.balanceOf(ALICE) == balance - fee && seed.balanceOf(reserve) == pool + fee);
        assert(items.balanceOf(ALICE, 5000) == 0 && items.balanceOf(ALICE, 6000) == 0);
        assert(wild.penCount(ALICE, 0) == 1 && wild.penCount(ALICE, 1) == 1 && wild.occupiedPens(ALICE) == 2);
        (, bool occupied,) = wild.animalAt(ALICE, 0, 2);
        assert(occupied);
        (, occupied,) = wild.animalAt(ALICE, 0, 1);
        assert(!occupied);
        (, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == home.plan().thirst(0));
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 1, fee);
        assert(seed.balanceOf(ALICE) == balance - fee);
        vm.stopPrank();
    }

    function testMissingApprovalOrFundsLeavesAnimalAndFarmLocked() public {
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        wild.buyAnimal(1);
        wild.stableAnimalAt(0, 2, 1);
        _advance(1_296_000);
        uint256 fee = wild.disposalFee(1);
        uint256 pool = seed.balanceOf(reserve);
        seed.approve(address(wild), 0);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 2, fee);
        seed.approve(address(wild), fee);
        seed.transfer(BOB, seed.balanceOf(ALICE));
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 2, fee);
        assert(seed.allowance(ALICE, address(wild)) == fee && seed.balanceOf(reserve) == pool);
        (,,,,, bool dead) = wild.animalOutcome(ALICE, 0, 2);
        assert(dead && wild.occupiedPens(ALICE) == 1);
        vm.expectRevert();
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.transfer(ALICE, fee);
        vm.stopPrank();
        vm.startPrank(ALICE);
        wild.clearDeadAnimalAt(0, 2, fee);
        assert(wild.occupiedPens(ALICE) == 0 && seed.balanceOf(ALICE) == 0);
        assert(seed.balanceOf(reserve) == pool + fee && items.balanceOf(ALICE, 5001) == 0);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
    }
}

contract DisposalWeatherTest is WorkshopFixture {
    function _economyHome() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    /// Find a real storm death under the immutable forecast. A wet day around
    /// mid-cycle ensures mortality comes from weather rather than dehydration.
    function _stormFinish(uint256 growth) private view returns (uint256) {
        AssetRegistry.Climate climate = AssetRegistry.Climate.Plains;
        uint256 epoch = home.epochBlock();
        uint256 farm = home.farmKey(ALICE);
        address ledger = address(home.cropland());
        (uint8 harvestsLeft,) = home.farmRoster().regrowth(0);
        for (uint256 day = 100; day < 1540; ++day) {
            if (home.weatherForDay(climate, day) != WorldClock.Weather.Thunderstorm) continue;
            bool wet;
            for (uint256 prior = day - 45; prior < day - 35; ++prior) {
                WorldClock.Weather w = home.weatherForDay(climate, prior);
                if (w == WorldClock.Weather.Rain || w == WorldClock.Weather.Thunderstorm) wet = true;
            }
            if (!wet) continue;
            for (uint256 offset; offset < 900; ++offset) {
                uint256 due = epoch + day * 900 + offset;
                // Crop weather belongs to the planted farm and harvest, even if sold.
                bytes32 key = keccak256(abi.encode(ledger, farm, uint8(0), uint8(0), due - growth, harvestsLeft));
                (,, bool dead) = home.productionResult(climate, 8, due, key, 3, false);
                if (dead) return due;
            }
        }
        revert("No storm mortality sample");
    }

    function testStormKilledCropNeedsSickleWithNoReward() public {
        _open();
        uint256 target = home.duration(0, AssetRegistry.Climate.Plains);
        uint256 growth = (target * 100 + 104) / 105; // Aster, no manual watering
        uint256 due = _stormFinish(growth);
        vm.roll(due - growth);
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.roll(due);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 0);
        assert(mature && !bed.dead && bed.weatherDead);
        vm.expectRevert();
        home.harvest(0);
        assert(home.planted(ALICE) == 1 && items.issued(4000) == 0);
        station.claimTool(7006);
        home.harvest(0);
        assert(home.planted(ALICE) == 0 && home.harvests(ALICE, 0) == 0);
        assert(items.issued(4000) == 0 && tools.toolWear(ALICE, 7006, 0) == 1);
        vm.stopPrank();
    }
}

contract DisposalFeeBoundsTest {
    FarmVM constant vm = FarmVM(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testMinimumRoundingAndUpperCapWithCustomBreedCosts() public {
        MockSource source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        Genesis game = Genesis(vm.deployCode("Genesis.sol:Genesis", abi.encode(address(this), source)));
        GenesisPlan plan = game.seed().plan();
        GenesisPlan.Plan memory config = PlanFixture(vm.deployCode("PlanFixture.sol:PlanFixture", "")).example();
        config.breeds[0].cost = 5;
        config.breeds[1].cost = 199;
        config.breeds[2].cost = 500;
        plan.prepare(config);
        game.finalizeGenesis(plan.digest());
        Homestead home = Homestead(
            vm.deployCode("Homestead.sol:Homestead", abi.encode(address(this), game.seed(), game.treasury(), game))
        );
        game.linkHomestead(home);
        Wildlife wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        assert(wild.disposalFee(0) == 2 ether);
        assert(wild.disposalFee(1) == 9 ether);
        assert(wild.disposalFee(2) == 10 ether);
    }
}

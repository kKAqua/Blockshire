// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Workshop} from "../../src/Workshop.sol";
import {Wildlife} from "../../src/Wildlife.sol";
import {TalentBook} from "../../src/TalentBook.sol";
import {Traits} from "../../src/Traits.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Growth} from "../../src/Growth.sol";

contract ConditionalTalentsTest is WorkshopFixture {
    uint64 constant NOW = type(uint64).max;

    function _play(uint8 character, uint8 region) private {
        _earn(ALICE, 1000 ether);
        _draw(ALICE, Genesis.Category.Character, character);
        _draw(ALICE, Genesis.Category.House, 0);
        _draw(ALICE, Genesis.Category.Farm, region == 0 ? 0 : region == 1 ? 34 : 67);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, character);
        assert(game.farms().designOf(0) == region);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        seed.approve(address(home), type(uint256).max);
        vm.stopPrank();
    }

    function testKaelChecksCropNotLocation() public {
        _play(2, 0);
        _expandFarm(2, 0);
        Traits.Data memory t = home.characters().traits(2);
        assert(t.effect == Traits.Effect.TropicalGrowth && t.bonusBps == 1500);
        vm.startPrank(ALICE);
        home.buy(3007, 1);
        home.buy(3000, 1);
        home.plant(0, 7);
        home.plant(1, 0);
        vm.stopPrank();
        _advance(10);
        (Homestead.Bed memory a,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory b,) = home.inspect(ALICE, 1);
        assert(a.clock.progress == 115000 && b.clock.progress == 100000);
    }

    function testFloraAndYukiIceFlowerStacksOnlyWhenTagged() public {
        _play(9, 2);
        (uint256 day,) = home.talentLogic().ratesAt(ALICE, 14, NOW);
        assert(day == 12000);
        uint16 cold = home.talentLogic().specialAt(CHARACTER, 1, 11, NOW)[6];
        assert(cold == 1500);
        reg.talents().setTalent(HOUSE, 1, 0, Traits.Effect.ColdGrowth, cold);
        (day,) = home.talentLogic().ratesAt(ALICE, 14, NOW);
        assert(day == 13500);
        (day,) = home.talentLogic().ratesAt(ALICE, 12, NOW);
        assert(day == 11500);
        (day,) = home.talentLogic().ratesAt(ALICE, 0, NOW);
        assert(day == 10000);
    }

    function testYukiHighlandAndPlainCrops() public {
        _play(11, 0);
        (uint256 a,) = home.talentLogic().ratesAt(ALICE, 12, NOW);
        (uint256 b,) = home.talentLogic().ratesAt(ALICE, 0, NOW);
        assert(a == 11500 && b == 10000);
    }

    function testNyxSunsetDawnHistoricalRateAndFirstMaturity() public {
        _play(5, 0);
        _expandFarm(2, 0);
        _advance(449);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.stopPrank();
        _advance(1);
        (Homestead.Bed memory a,) = home.inspect(ALICE, 0);
        assert(a.clock.progress == 10000);
        reg.talents().setRaceTalent(5, Traits.Effect.NightGrowth, 3000);
        vm.startPrank(ALICE);
        home.plant(1, 0);
        vm.stopPrank();
        _advance(450);
        (a,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory b,) = home.inspect(ALICE, 1);
        assert(a.clock.progress == 10000 + 450 * 11500 && b.clock.progress == 450 * 13000);
        _advance(450);
        (a,) = home.inspect(ALICE, 0);
        assert(a.clock.progress == 451 * 10000 + 450 * 11500);
        _advance(90000);
        (a,) = home.inspect(ALICE, 0);
        uint256 m = a.matureAt - home.epochBlock();
        uint256 nights = m / 900 * 450 + (m % 900 > 450 ? m % 900 - 450 : 0);
        uint256 progress = (m - 449) * 10000 + nights * 1500;
        assert(progress >= 79200 * 10000);
        assert(progress - ((m - 1) % 900 >= 450 ? 11500 : 10000) < 79200 * 10000);
    }

    function testFuzzNightIntegralMatchesPerBlock(uint16 start, uint16 count, uint16 amount) public view {
        uint64 elapsed = uint64(count % 2000) + 1;
        uint64 duration = uint64(amount % 2500) + 1;
        Growth.Plot memory p = Growth.Plot(start, duration, 133);
        (uint256 got, uint64 when) = home.plan().integrate(p, start + elapsed, 10321, 11821, start, 450);
        uint256 expected = 133;
        uint64 first;
        for (uint64 i = start; i < start + elapsed; i++) {
            expected += i % 900 < 450 ? 10321 : 11821;
            if (expected >= duration * 10000) {
                expected = duration * 10000;
                first = i + 1;
                break;
            }
        }
        assert(got == expected && when == first);
    }

    function testLunaOneUnitAfterWeatherNoReroll() public {
        _play(3, 0);
        _expandFarm(2, 0);
        assert(home.talentLogic().activeAt(ALICE, NOW)[1] == 500);
        reg.talents().setRaceTalent(3, Traits.Effect.LuckyHarvest, 10000);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.stopPrank();
        reg.talents().setRaceTalent(3, Traits.Effect.LuckyHarvest, 0);
        vm.startPrank(ALICE);
        home.plant(1, 0);
        _advance(35_640);
        wild.workshop().claimTool(7002);
        wild.workshop().drawWater(7002);
        home.water(0);
        home.water(1);
        _advance(35_640);
        (Homestead.Bed memory b, bool ripe) = home.inspect(ALICE, 0);
        (Homestead.Bed memory plain,) = home.inspect(ALICE, 1);
        assert(ripe && b.lucky && !plain.lucky);
        (, uint256 expected, bool dead) = home.productionResult(
            AssetRegistry.Climate.Plains,
            8,
            b.matureAt,
            keccak256(abi.encode(address(home.cropland()), home.farmKey(ALICE), uint8(0), b.crop, b.plantedAt, b.harvestsLeft)),
            3,
            false
        );
        (,, uint256 units,) = home.cropOutcome(ALICE, 0);
        assert(!dead && units == expected + 1);
        _advance(2000);
        wild.workshop().claimTool(7006);
        home.harvest(0);
        assert(home.items().toolWear(ALICE, 7006, 0) == 1);
        assert(items.balanceOf(ALICE, 4000) == units);
        vm.expectRevert(Homestead.NotMature.selector);
        home.harvest(0);
        vm.stopPrank();
    }

    function testOrionLocksScoutChanceAndPreservesSpecies() public {
        _play(4, 0);
        assert(home.talentLogic().encounterBps(ALICE) == 2200);
        vm.startPrank(ALICE);
        home.buy(3000, 11);
        wild.workshop().claimTool(7002);
        wild.workshop().claimTool(7006);
        for (uint8 n; n < 10; n++) {
            // Only the harvest count is under test. Avoid a weather death.
            while (home.weatherForDay(AssetRegistry.Climate.Plains,
                (home.gameTick() + 71_280 - home.epochBlock()) / 900) != WorldClock.Weather.Clear) {
                _advance(900);
            }
            home.plant(0, 0);
            _advance(35_640);
            if (n % 3 == 0) wild.workshop().drawWater(7002);
            home.water(0);
            _advance(35_640);
            home.harvest(0);
        }
        assert(home.items().toolWear(ALICE, 7006, 0) == 10);
        home.plant(0, 0);
        seed.approve(address(wild.habitat()), 100 ether);
        wild.habitat().repair(1, 100);
        uint256 req = wild.scout();
        vm.stopPrank();
        assert(wild.encounter(ALICE).chance == 2200);
        reg.talents().setRaceTalent(4, Traits.Effect.Encounter, 0);
        source.answer(address(wild), req, 2200);
        assert(wild.encounter(ALICE).stage == Wildlife.Stage.Idle);
        reg.talents().clearRaceTalent(4, Traits.Effect.Encounter);
        _advance(601);
        vm.startPrank(ALICE);
        req = wild.scout();
        vm.stopPrank();
        reg.talents().setRaceTalent(4, Traits.Effect.Encounter, 0);
        source.answer(address(wild), req, 2199);
        assert(wild.encounter(ALICE).species == 1 && home.talentLogic().encounterBps(ALICE) == 2000);
    }

    function testReducedWearBreaksOnUse125AndPaidReplacementStartsFresh() public {
        _play(10, 0);
        home.balanceRules().setCropCare(7, 40, 100, 7500, 1, home.balanceRules().balanceRevision());
        _expandFarm(1, 1);
        station = wild.workshop();
        vm.startPrank(ALICE);
        station.claimTool(7002);
        station.claimTool(7003);
        station.drawWater(7003);
        station.fillTrough(0);
        assert(station.wear(ALICE, 7003) == 8000);
        home.buy(3007, 1);
        home.plant(0, 7);
        // Avoid watering exactly at dawn when rain has already hydrated the bed.
        _advance(2);
        for (uint256 n; n < 125; n++) {
            _advance(1500);
            if (n % 3 == 0) station.drawWater(7002);
            home.water(0);
        }
        assert(home.items().balanceOf(ALICE, 7002) == 0 && station.wear(ALICE, 7002) == 0);
        assert(station.usesLeft(ALICE, 7002) == 0);
        _advance(1500);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        home.water(0);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(7002);
        seed.approve(address(station), 20 ether);
        station.buyTool(7002, 20 ether, 1);
        station.drawWater(7002);
        home.water(0);
        assert(station.wear(ALICE, 7002) == 8000 && station.wear(ALICE, 7003) == 8000);
        vm.stopPrank();
    }

    function testLaterGenerationInheritancePetsAndExplicitZero() public {
        _open();
        _openFarmFor(BOB);
        TalentBook b = reg.talents();
        reg.setGeneration(CHARACTER, 2);
        reg.setDesignCapacity(CHARACTER, 1);
        Traits.Bonuses memory empty;
        reg.registerCharacter(2, 88, 0, empty);
        b.editRaceChecked(0, Traits.Effect.ColdGrowth, 900, true, 0);
        b.editDesignChecked(CHARACTER, 2, 88, Traits.Effect.ColdGrowth, 0, true, 1);
        assert(home.talentLogic().specialAt(CHARACTER, 2, 88, 1)[6] == 900);
        assert(home.talentLogic().specialAt(CHARACTER, 2, 88, 2)[6] == 0);
        b.clearTalent(CHARACTER, 2, 88, Traits.Effect.ColdGrowth);
        assert(home.talentLogic().specialAt(CHARACTER, 2, 88, 3)[6] == 900);
        b.setTalent(HOUSE, 1, 0, Traits.Effect.WearReduction, 6000);
        b.setTalent(FARM, 1, 0, Traits.Effect.WearReduction, 5000);
        assert(home.talentLogic().wear(ALICE) == 0);
        vm.expectRevert(TalentBook.StaleRevision.selector);
        b.editRaceChecked(0, Traits.Effect.Encounter, 400, true, 2);
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        b.setRaceTalent(0, Traits.Effect.FeedCredit, 500);
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        b.setRaceTalent(0, Traits.Effect.WearReduction, 10001);
        reg.setGeneration(PET, 2);
        reg.setDesignCapacity(PET, 1);
        uint64 d = reg.registerPet(2, 1, 0);
        b.setTalent(PET, 2, d, Traits.Effect.LuckyHarvest, 800);
        _noCost(PET, 2, d, 10, 0, false);
        vm.startPrank(ALICE);
        uint256 token = ctrl.mint(PET, 2, d, 1);
        assert(wild.traits(token).special[1] == 800);
        assert(home.talentLogic().activeAt(ALICE, NOW)[1] == 0);
        wild.habitat().setEquipped(token, true);
        assert(home.talentLogic().activeAt(ALICE, NOW)[1] == 800);
        wild.transferFrom(ALICE, BOB, token);
        assert(home.talentLogic().activeAt(ALICE, NOW)[1] == 0);
        assert(home.talentLogic().activeAt(BOB, NOW)[1] == 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        wild.habitat().setEquipped(token, true);
        assert(home.talentLogic().activeAt(BOB, NOW)[1] == 800);
        vm.stopPrank();
    }
}

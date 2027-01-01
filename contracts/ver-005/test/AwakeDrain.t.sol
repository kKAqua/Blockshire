// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Vitality} from "../src/Vitality.sol";

interface AwakeVm {
    function warp(uint256 timestamp) external;
    function expectRevert(bytes4 selector) external;
}

contract AwakeHarness is Vitality {
    constructor() Vitality(msg.sender) {}
    function _mealRevised(uint8) internal override {}
    function tavernMeal() external { _restore(msg.sender, 30, 1, false); }
}

/// The fixture acts as the ledger, homestead, farm roster and workshop.
/// All clocks, action charges, feeding and sleep transitions use the real Vitality code.
abstract contract AwakeFixture {
    AwakeVm internal constant vm = AwakeVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 internal constant T = 1_800_000_000;
    AwakeHarness internal game;
    bool internal bed = true;

    function setUp() public {
        vm.warp(T);
        game = new AwakeHarness();
    }

    function owner() external view returns (address) { return address(this); }
    function initialized() external pure returns (bool) { return true; }
    function cropland() external view returns (address) { return address(this); }
    function wildlife() external view returns (address) { return address(this); }
    function workshop() external view returns (address) { return address(this); }
    function houses() external view returns (address) { return address(this); }
    function designOf(uint256 id) external pure returns (uint32) {
        require(id < 3 || id == 5);
        return id == 5 ? 2 : uint32(id);
    }
    function farmRoster() external view returns (address) { return address(this); }
    function admission() external view returns (address) { return address(this); }
    function checkOpen(uint8 module) external pure { require(module == 4); }
    function canPlay(address) external pure returns (bool) { return true; }
    function equipped(address) external pure returns (bool,uint256,uint256,uint256,bool,bool) {
        return (true,1,1,1,true,true);
    }
    function assignment(address, uint8 group, uint256 house) external pure returns (bool, uint256) {
        require(group == 1);
        if (house < 3) return (true, house);
        if (house == 5) return (true, 3);
        return (false, type(uint256).max);
    }
    function hasBed(uint256) external view returns (bool) { return bed; }
    function consumeFood(address, uint256, uint256) external view { require(msg.sender == address(game)); }

    function _expect(uint256 energy, uint256 food, bool asleep, uint256 fullAt) internal view {
        (uint256 e, uint256 f, bool sleeping, uint256 end,,) = game.vitals(address(this));
        require(e == energy, "stamina");
        require(f == food, "satiety");
        require(sleeping == asleep, "sleep state");
        require(end == fullAt, "full time");
    }
}

contract AwakeDrainTest is AwakeFixture {
    function testVersionAndDefaults() public view {
        require(game.staminaVersion() == 5);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        require(rev == 1 && r[2] == 90 && r[3] == 12);
        require(r[13] == 12500 && r[14] == 15000);
        require(r[40] == 2000 && r[41] == 20 && r[42] == 1800 && r[43] == 3 && r[44] == 3);
        require(r[45] == 500 && r[46] == 60 && r[47] == 60);
        require(r[31] == 3 && r[33] == 8 && r[35] == 12 && r[37] == 15 && r[39] == 20);
    }

    function testFirstCharacterStartsClockAndSwapsNeverResetIt() public {
        vm.warp(T + 1 days);
        game.interrupt(address(this), 2);
        (bool started,,,,) = game.satietyClock(address(this));
        require(!started);
        game.interrupt(address(this), type(uint256).max);
        (started,,,,) = game.satietyClock(address(this));
        require(started);
        vm.warp(T + 1 days + 90);
        _expect(9900, 9950, false, 0);
        game.interrupt(address(this), type(uint256).max);
        vm.warp(T + 1 days + 1800);
        _expect(8000, 9000, false, 0);
        game.sleep(0, 1);
        vm.warp(T + 1 days + 1812);
        game.interrupt(address(this), type(uint256).max);
        _expect(8100, 9000, false, 0);
    }

    function testIdleBeforeFirstActionThenWaterAndStayAwake() public {
        vm.warp(T + 7 days);
        _expect(10000, 10000, false, 0);
        (bool started,,,,) = game.satietyClock(address(this));
        require(!started);
        require(game.work(address(this), 1, 100) == 95);
        _expect(9940, 9964, false, 0);
        vm.warp(T + 7 days + 30 minutes);
        _expect(7940, 8964, false, 0);
        vm.warp(T + 30 days);
        _expect(0, 2000, false, 0);
        game.work(address(this), 1, 100);
        _expect(0, 1964, false, 0);
    }

    function testCanSleepFullOnlyWithBedAndWakeOnWork() public {
        bed = false;
        vm.expectRevert(Vitality.InvalidRest.selector);
        game.sleep(0, 1);
        bed = true;
        game.sleep(0, 1);
        vm.expectRevert(Vitality.InvalidRest.selector);
        game.sleep(2, 1);
        vm.warp(T + 8 hours);
        _expect(10000, 9200, true, 0);
        game.work(address(this), 0, 100);
        _expect(9850, 9110, false, 0);
        vm.warp(T + 8 hours + 90);
        _expect(9750, 9060, false, 0);
    }

    function testTreehouseStaysAsleepAfterFullAndCarrotWakes() public {
        game.work(address(this), 0, 100);
        game.sleep(2, 1);
        vm.warp(T + 6);
        _expect(9925, 9910, true, T + 12);
        vm.warp(T + 12);
        _expect(10000, 9910, true, 0);
        vm.warp(T + 1 hours);
        _expect(10000, 9810, true, 0);
        game.eat(4001, 1, 1);
        _expect(10000, 10000, false, 0);
        vm.warp(T + 1 hours + 90);
        _expect(9900, 9950, false, 0);
    }

    function testSleepUsesDesignRateButInterruptMatchesExactHouse() public {
        game.work(address(this), 0, 100);
        game.sleep(5, 1);
        vm.warp(T + 6);
        game.interrupt(address(this), 2);
        _expect(9925, 9910, true, T + 12);
        game.interrupt(address(this), 5);
        _expect(9925, 9910, false, 0);
    }

    function testEarlyWakeAndHouseInterruptSettleOnlyOnce() public {
        game.work(address(this), 0, 100);
        game.sleep(0, 1);
        vm.warp(T + 12);
        _expect(9950, 9910, true, T + 18);
        game.wake();
        vm.warp(T + 102);
        _expect(9850, 9860, false, 0);
        game.sleep(2, 1);
        game.interrupt(address(this), 1);
        _expect(9850, 9860, true, T + 114);
        vm.warp(T + 110);
        game.interrupt(address(this), 2);
        _expect(9950, 9860, false, 0);
        vm.warp(T + 200);
        _expect(9850, 9810, false, 0);
    }

    function testFatigueAtThirtyAndExpansionGate() public {
        // Isolate the original energy threshold from the two independent deadlines.
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[43] = 10;
        r[44] = 10;
        game.setVitalityRules(r, rev);
        game.sleep(0, rev + 1);
        game.wake();
        vm.warp(T + 6300);
        _expect(3000, 6500, false, 0);
        require(game.work(address(this), 1, 100) == 100);
        _expect(2940, 6464, false, 0);
        game.work(address(this), 1, 100);
        _expect(2868, 6428, false, 0);
        vm.warp(T + 8100);
        vm.expectRevert(Vitality.Exhausted.selector);
        game.work(address(this), 5, 100);
        _expect(868, 5428, false, 0);
        game.work(address(this), 1, 100);
        _expect(796, 5392, false, 0);
    }

    function testChangeSplitsElapsedTimeAndCarriesFractionsThroughNextAction() public {
        game.work(address(this), 0, 100);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        vm.warp(T + 60);
        r[2] = 45;
        r[40] = 110;
        game.setVitalityRules(r, rev);
        _expect(9783, 9877, false, 0);
        (bool started,uint32 loss,,uint32 rate,uint32 period) = game.satietyClock(address(this));
        require(started && loss == 110 && rate == 10000 && period == 45);
        vm.warp(T + 180);
        // Food debit is floor((60 * 2000 + 120 * 110) / 3600) = 37, not 33 + 3.
        _expect(9516, 9873, false, 0);
        game.work(address(this), 1, 100);
        vm.warp(T + 270);
        _expect(9256, 9835, false, 0);
    }

    function testOfflineWalletsSwitchTogetherWithoutStartingUnusedWallets() public {
        address other = address(0xB0B);
        address unused = address(0xCAFE);
        game.interrupt(address(this), type(uint256).max);
        vm.warp(T + 900);
        game.interrupt(other, type(uint256).max);
        vm.warp(T + 1800);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[2] = 180;
        r[40] = 1000;
        r[41] = 40;
        game.setVitalityRules(r, rev);
        vm.warp(T + 3600);
        _expect(7000, 8500, false, 0);
        vm.warp(T + 5400);
        _expect(6000, 8000, false, 0);
        (uint256 e,uint256 f,,,,uint64 current) = game.vitals(other);
        require(e == 7000 && f == 8500 && current == rev + 1);
        (bool started,uint32 loss,uint32 minimum,,uint32 period) = game.satietyClock(unused);
        require(!started && loss == 1000 && minimum == 40 && period == 180);
        vm.warp(T + 1 days);
        _expect(0, 4000, false, 0);
        game.interrupt(unused, type(uint256).max);
        (e,f,,,,) = game.vitals(unused);
        require(e == 10000 && f == 10000);
    }

    function testMultipleRevisionsAndZeroDurationInterval() public {
        game.interrupt(address(this), type(uint256).max);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        vm.warp(T + 90);
        r[2] = 30;
        r[40] = 3600;
        game.setVitalityRules(r, rev);
        vm.warp(T + 150);
        r[2] = 15;
        r[40] = 7200;
        game.setVitalityRules(r, rev + 1);
        r[2] = 45;
        r[40] = 1800;
        game.setVitalityRules(r, rev + 2);
        vm.warp(T + 240);
        vm.expectRevert(Vitality.StaleVitality.selector);
        game.setVitalityRules(r, rev + 2);
        // 90/90 + 60/30 + 0/15 + 90/45 stamina, 50 + 60 + 0 + 45 food hundredths.
        _expect(9500, 9845, false, 0);
    }

    function testSleepingWalletUsesNewDesignMultiplierAndFullTimeImmediately() public {
        game.work(address(this), 0, 100);
        game.sleep(5, 1); // Token 5 uses the treehouse multiplier.
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        vm.warp(T + 6);
        _expect(9925, 9910, true, T + 12);
        r[3] = 24;
        r[6] = 20000;
        r[45] = 10000;
        r[40] = 3600;
        game.setVitalityRules(r, rev);
        _expect(9925, 9910, true, T + 15);
        (,,,uint32 rate,uint32 period) = game.satietyClock(address(this));
        require(rate == 20000 && period == 24);
        vm.warp(T + 9);
        _expect(9950, 9907, true, T + 15);
        vm.warp(T + 16);
        _expect(10000, 9900, true, 0);
        game.wake();
        vm.warp(T + 106);
        _expect(9900, 9810, false, 0);
    }

    function testThresholdChangeAffectsOnlyTheNewInterval() public {
        game.work(address(this), 0, 100);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        vm.warp(T + 90);
        r[10] = 100;
        r[13] = 20000;
        r[14] = 25000;
        r[40] = 0;
        game.setVitalityRules(r, rev);
        (,,,uint32 rate,) = game.satietyClock(address(this));
        require(rate == 20000);
        vm.warp(T + 180);
        r[10] = 90;
        game.setVitalityRules(r, rev + 1);
        vm.warp(T + 270);
        _expect(9450, 9860, false, 0);
    }

    function testTemporaryLowerCapsApplyEvenIfOfflineUntilRaisedAgain() public {
        game.interrupt(address(this), type(uint256).max);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        vm.warp(T + 90);
        r[0] = 90;
        r[1] = 80;
        game.setVitalityRules(r, rev);
        vm.warp(T + 180);
        r[0] = 100;
        r[1] = 100;
        game.setVitalityRules(r, rev + 1);
        vm.warp(T + 270);
        _expect(8800, 7900, false, 0);
    }

    function testAWholeIntervalCrossesBothHungerThresholds() public {
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[1] = 10;
        r[46] = 0;
        r[10] = 10;
        r[2] = 100;
        r[15] = 0;
        r[40] = 3600;
        r[41] = 0;
        game.setVitalityRules(r, rev);
        game.work(address(this), 0, 0);
        vm.warp(T + 1);
        _expect(9999, 999, false, 0);
        vm.warp(T + 5);
        _expect(9994, 995, false, 0);
        vm.warp(T + 1002);
        // 1 second fed, 999 hungry, 2 empty. Reads never reset the clock.
        _expect(8747, 0, false, 0);
        (,,,uint32 rate,uint32 period) = game.satietyClock(address(this));
        require(rate == 15000 && period == 100);
    }

    function testRepeatedCheckpointsDoNotEraseFractionalDrain() public {
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[15] = 0;
        game.setVitalityRules(r, rev);
        for (uint256 i; i < 90; ++i) {
            vm.warp(T + i);
            game.work(address(this), 0, 0);
        }
        vm.warp(T + 90);
        _expect(9900, 9950, false, 0);
    }

    function testInvalidRulesAndStaleRevision() public {
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[2] = 0;
        vm.expectRevert(Vitality.InvalidVitals.selector);
        game.setVitalityRules(r, rev);
        r[2] = 90;
        r[13] = 9999;
        vm.expectRevert(Vitality.InvalidVitals.selector);
        game.setVitalityRules(r, rev);
        r[13] = 15001;
        vm.expectRevert(Vitality.InvalidVitals.selector);
        game.setVitalityRules(r, rev);
        r[14] = 50001;
        vm.expectRevert(Vitality.InvalidVitals.selector);
        game.setVitalityRules(r, rev);
        r[14] = 50000;
        game.setVitalityRules(r, rev);
        vm.expectRevert(Vitality.StaleVitality.selector);
        game.sleep(0, rev);
    }
}

contract AwakeRoutineTest is AwakeFixture {
    function _start() private {
        game.interrupt(address(this), type(uint256).max);
    }

    function _clock(uint256 meal, uint256 rest, uint256 sleeping) private view {
        (uint64 m, uint64 r, uint64 s) = game.routineClock(address(this));
        require(m == meal && r == rest && s == sleeping, "unexpected awake or sleep duration");
    }

    function _rate(uint32 expected) private view {
        (,,,uint32 rate,) = game.satietyClock(address(this));
        require(rate == expected, "unexpected energy rate");
    }

    function testThreeAwakeDaysUseOpeningRatesAndNeverStackFatigue() public {
        _start();
        vm.warp(T + 5399);
        _rate(10000);
        vm.warp(T + 5400);
        _clock(5400, 5400, 0);
        _expect(4000, 7000, false, 0);
        _rate(12500);
        // The entire 6,300 seconds are projected in one read, including the deadline.
        vm.warp(T + 6300);
        _expect(2750, 6500, false, 0);
        game.work(address(this), 1, 100);
        _expect(2678, 6464, false, 0);
        _clock(6300, 6300, 0);
    }

    function testSeparatePeriodsWearAndSafeExpansion() public {
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[42] = 90;
        r[43] = 1;
        r[44] = 2;
        game.setVitalityRules(r, rev);
        _start();
        vm.warp(T + 90);
        _rate(12500);
        require(game.work(address(this), 1, 100) == 95, "still rested");
        _expect(9840, 9914, false, 0);
        vm.warp(T + 180);
        require(game.work(address(this), 5, 100) == 100, "overdue rest must remove discount");
        _expect(8275, 9144, false, 0);
    }

    function testBeerDoesNotCountAndBothTavernAndBagOnlyResetMealTime() public {
        _start();
        vm.warp(T + 1800);
        game.drinkBeer(1);
        _clock(1800, 1800, 0);
        vm.warp(T + 3600);
        game.tavernMeal();
        _clock(0, 3600, 0);
        vm.warp(T + 5400);
        vm.expectRevert(Vitality.InvalidFood.selector);
        game.eat(4001, 100, 1);
        _clock(1800, 5400, 0);
        game.eat(4001, 1, 1);
        _clock(0, 5400, 0);
        _rate(10000);
        game.work(address(this), 1, 100);
        _expect(5428, 9264, false, 0);
    }

    function testOneDueMealAtFullSatietyWithPassiveLossDisabled() public {
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[40] = 0;
        game.setVitalityRules(r, rev);
        _start();
        vm.warp(T + 5400);
        _expect(4000, 10000, false, 0);
        game.drinkBeer(1);
        _clock(5400, 5400, 0);
        _rate(12500);
        vm.expectRevert(Vitality.InvalidFood.selector);
        game.eat(4001, 2, rev + 1);
        _clock(5400, 5400, 0);
        game.eat(4001, 1, rev + 1);
        _clock(0, 5400, 0);
        _expect(5200, 10000, false, 0);
        _rate(10000);
        vm.expectRevert(Vitality.InvalidFood.selector);
        game.eat(4001, 1, rev + 1);
        require(game.foodConsumed(4001) == 1, "unexpected food debit");
    }

    function testSleepMustBeContinuousAndNeverClearsMealTime() public {
        _start();
        vm.warp(T + 5400);
        game.sleep(0, 1);
        vm.warp(T + 5459);
        _clock(5400, 5400, 59);
        game.wake();
        _clock(5400, 5400, 0);
        game.sleep(1, 1);
        vm.warp(T + 5460);
        _clock(5400, 5400, 1);
        vm.warp(T + 5519);
        _clock(5400, 0, 60);
        game.interrupt(address(this), 1);
        _clock(5400, 0, 0);
        _rate(12500);
        vm.warp(T + 5520);
        _clock(5401, 1, 0);
    }

    function testSleepingWeekStopsAtSixtyAndNeverFeedsAnyoneBelowSixty() public {
        game.sleep(0, 1);
        vm.warp(T + 7 days);
        _expect(10000, 6000, true, 0);
        _clock(0, 0, 7 days);
        game.wake();
        vm.warp(T + 7 days + 1 hours);
        _expect(6000, 4000, false, 0);
        game.sleep(0, 1);
        vm.warp(T + 14 days);
        _expect(10000, 4000, true, 0);
        game.wake();
        _clock(3600, 0, 0);
        vm.warp(T + 14 days + 1 hours);
        _expect(5500, 2000, false, 0);
    }

    function testLiveDeadlineAndBedRulesSplitElapsedTimeWithoutAPlayerAction() public {
        _start();
        vm.warp(T + 1800);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[43] = 1;
        game.setVitalityRules(r, rev);
        _rate(12500);
        vm.warp(T + 2700);
        _expect(6750, 8500, false, 0);
        game.sleep(0, rev + 1);
        vm.warp(T + 2730);
        _clock(2700, 2700, 30);
        r[47] = 30;
        r[45] = 1000;
        r[46] = 84;
        game.setVitalityRules(r, rev + 1);
        _clock(2700, 0, 30);
        vm.warp(T + 2766);
        // 30 s at 1 point/h followed by 36 s at 2 points/h = 2.83 hundredths.
        _expect(7300, 8498, true, T + 3090);
        r[47] = 3600;
        game.setVitalityRules(r, rev + 2);
        _clock(2700, 0, 66);
        vm.warp(T + 6330);
        _expect(10000, 8400, true, 0);
        game.wake();
        _clock(2700, 0, 0);
        _rate(12500);
    }

    function testCarryPersistsAcrossShortSleepsAndFractionalRates() public {
        _start();
        vm.warp(T + 1);
        game.sleep(0, 1);
        vm.warp(T + 17);
        game.wake();
        // 1 s awake plus 16 s at 5% = exactly 0.01 point.
        _expect(10000, 9999, false, 0);
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        r[40] = 1;
        r[45] = 3333;
        game.setVitalityRules(r, rev);
        game.sleep(0, rev + 1);
        vm.warp(T + 17 + 3 hours);
        _expect(10000, 9999, true, 0);
        vm.warp(T + 19 + 3 hours);
        _expect(10000, 9998, true, 0);
    }

    function testNewRuleBounds() public {
        (uint32[48] memory r, uint64 rev) = game.vitalityRules();
        uint32[6] memory upper = [uint32(86400), 365, 365, 10000, r[1], 86400];
        for (uint256 i; i < 6; ++i) {
            r[42 + i] = upper[i] + 1;
            vm.expectRevert(Vitality.InvalidVitals.selector);
            game.setVitalityRules(r, rev);
            if (i != 3 && i != 4) {
                r[42 + i] = 0;
                vm.expectRevert(Vitality.InvalidVitals.selector);
                game.setVitalityRules(r, rev);
            }
            r[42 + i] = upper[i];
        }
        game.setVitalityRules(r, rev);
        r[45] = 0;
        r[46] = 0;
        game.setVitalityRules(r, rev + 1);
    }
}

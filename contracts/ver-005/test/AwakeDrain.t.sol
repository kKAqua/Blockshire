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
}

/// The fixture acts as the ledger, homestead, farm roster and workshop.
/// All clocks, action charges, feeding and sleep transitions use the real Vitality code.
contract AwakeDrainTest {
    AwakeVm private constant vm = AwakeVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant T = 1_800_000_000;
    AwakeHarness private game;
    bool private bed = true;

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
    function list(address) external pure returns (uint256[] memory keys) {
        keys = new uint256[](4);
        keys[1] = 1;
        keys[2] = 2;
        keys[3] = 3;
    }
    function houseOf(address, uint256 key) external pure returns (uint256) { return key == 3 ? 5 : key; }
    function hasBed(uint256) external view returns (bool) { return bed; }
    function consumeFood(address, uint256, uint256) external view { require(msg.sender == address(game)); }

    function _expect(uint256 energy, uint256 food, bool asleep, uint256 fullAt) private view {
        (uint256 e, uint256 f, bool sleeping, uint256 end,,) = game.vitals(address(this));
        require(e == energy, "stamina");
        require(f == food, "satiety");
        require(sleeping == asleep, "sleep state");
        require(end == fullAt, "full time");
    }

    function testVersionAndDefaults() public view {
        require(game.staminaVersion() == 5);
        (uint32[42] memory r, uint64 rev) = game.vitalityRules();
        require(rev == 1 && r[2] == 90 && r[3] == 12);
        require(r[13] == 12500 && r[14] == 15000);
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
        _expect(9900, 9999, false, 0);
        game.interrupt(address(this), type(uint256).max);
        vm.warp(T + 1 days + 1800);
        _expect(8000, 9975, false, 0);
        game.sleep(0, 1);
        vm.warp(T + 1 days + 1812);
        game.interrupt(address(this), type(uint256).max);
        _expect(8100, 9975, false, 0);
    }

    function testIdleBeforeFirstActionThenWaterAndStayAwake() public {
        vm.warp(T + 7 days);
        _expect(10000, 10000, false, 0);
        (bool started,,,,) = game.satietyClock(address(this));
        require(!started);
        require(game.work(address(this), 1, 100) == 95);
        _expect(9940, 9964, false, 0);
        vm.warp(T + 7 days + 30 minutes);
        _expect(7940, 9939, false, 0);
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
        _expect(10000, 9600, true, 0);
        game.work(address(this), 0, 100);
        _expect(9850, 9510, false, 0);
        vm.warp(T + 8 hours + 90);
        _expect(9750, 9509, false, 0);
    }

    function testTreehouseStaysAsleepAfterFullAndCarrotWakes() public {
        game.work(address(this), 0, 100);
        game.sleep(2, 1);
        vm.warp(T + 6);
        _expect(9925, 9910, true, T + 12);
        vm.warp(T + 12);
        _expect(10000, 9910, true, 0);
        vm.warp(T + 1 hours);
        _expect(10000, 9860, true, 0);
        game.eat(4001, 1, 1);
        _expect(10000, 10000, false, 0);
        vm.warp(T + 1 hours + 90);
        _expect(9900, 9999, false, 0);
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
        _expect(9850, 9909, false, 0);
        game.sleep(2, 1);
        game.interrupt(address(this), 1);
        _expect(9850, 9909, true, T + 114);
        vm.warp(T + 110);
        game.interrupt(address(this), 2);
        _expect(9950, 9909, false, 0);
        vm.warp(T + 200);
        _expect(9850, 9908, false, 0);
    }

    function testFatigueAtThirtyAndExpansionGate() public {
        game.sleep(0, 1);
        game.wake();
        vm.warp(T + 6300);
        _expect(3000, 9913, false, 0);
        require(game.work(address(this), 1, 100) == 100);
        _expect(2940, 9877, false, 0);
        game.work(address(this), 1, 100);
        _expect(2868, 9841, false, 0);
        vm.warp(T + 8100);
        vm.expectRevert(Vitality.Exhausted.selector);
        game.work(address(this), 5, 100);
        _expect(868, 9816, false, 0);
        game.work(address(this), 1, 100);
        _expect(796, 9780, false, 0);
    }

    function testSnapshotRateAndCarryAcrossRevision() public {
        game.work(address(this), 0, 100);
        (uint32[42] memory r, uint64 rev) = game.vitalityRules();
        vm.warp(T + 60);
        r[2] = 45;
        r[40] = 100;
        game.setVitalityRules(r, rev);
        vm.warp(T + 180);
        _expect(9650, 9908, false, 0);
        game.work(address(this), 1, 100);
        vm.warp(T + 270);
        _expect(9390, 9869, false, 0);
    }

    function testAWholeIntervalCrossesBothHungerThresholds() public {
        (uint32[42] memory r, uint64 rev) = game.vitalityRules();
        r[1] = 10;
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
        (uint32[42] memory r, uint64 rev) = game.vitalityRules();
        r[15] = 0;
        game.setVitalityRules(r, rev);
        for (uint256 i; i < 90; ++i) {
            vm.warp(T + i);
            game.work(address(this), 0, 0);
        }
        vm.warp(T + 90);
        _expect(9900, 9999, false, 0);
    }

    function testInvalidRulesAndStaleRevision() public {
        (uint32[42] memory r, uint64 rev) = game.vitalityRules();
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

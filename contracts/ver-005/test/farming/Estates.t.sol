// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {FarmRoster} from "../../src/FarmRoster.sol";
import {Homestead} from "../../src/Homestead.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract EstatesTest is FarmScenario {
    FarmRoster private roster;
    uint256 private constant NONE = type(uint256).max;

    function setUp() public override {
        super.setUp();
        roster = home.farmRoster();
    }

    function testZeroDoesNotAliasAnEmptyWalletAndDormantClockNeverBackfills() public {
        vm.roll(home.epochBlock() + 1800);
        _founders();
        _sow(ALICE, 0, 0);
        assert(home.farmKey(address(9)) == NONE && home.planted(address(9)) == 0);
        uint256 end = home.cropExpiresAt(ALICE, 0);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        vm.roll(vm.getBlockNumber() + 20);
        roster.dropFarm(0);
        assert(home.farmKey(ALICE) == NONE && home.plantedOn(0) == 1);
        vm.roll(vm.getBlockNumber() + 100);
        roster.addFarm(0);
        vm.roll(vm.getBlockNumber() + 20);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == (40 * 10500 + 100 * 10000));
        assert(home.cropExpiresAt(ALICE, 0) == end);
        assert(home.farmRevision(0) == 1);
        home.water(0);
        assert(home.farmRevision(0) == 2);
        vm.stopPrank();
    }

    function testSameDesignRestrictionDistinctHousesAndNoCrossWalletAssignments() public {
        _houses();
        vm.startPrank(BOB);
        game.farms().transferFrom(BOB, ALICE, 1);
        vm.stopPrank();
        vm.startPrank(CAROL);
        game.farms().transferFrom(CAROL, ALICE, 2);
        vm.stopPrank();
        vm.startPrank(ALICE);
        roster.changeHouse(0, 0);
        roster.addFarm(1);
        roster.addFarm(2);
        assert(roster.list(ALICE).length == 3);
        vm.expectRevert(FarmRoster.MissingAsset.selector);
        roster.changeHouse(2, 0);
        vm.expectRevert(FarmRoster.FarmLimit.selector);
        roster.addFarm(0);
        roster.clearHouse(0);
        roster.changeHouse(2, 0);
        game.houses().transferFrom(ALICE, BOB, 0);
        assert(roster.houseOf(ALICE, 2) == NONE);
        assert(roster.list(ALICE).length == 3);
        vm.stopPrank();
    }

    function testTwoHarvestsLockTheInitialTermsAndKeepOneDeadline() public {
        _sow(ALICE, 0, 6);
        uint256 deadline = home.cropExpiresAt(ALICE, 0);
        uint64 duration = home.duration(6, AssetRegistry.Climate.Plains);
        roster.setRegrowth(6, 1, 10000);
        vm.roll(vm.getBlockNumber() + duration);
        vm.startPrank(ALICE);
        home.harvest(0);
        (Homestead.Bed memory bed, bool ready) = home.inspect(ALICE, 0);
        assert(!ready && bed.harvestsLeft == 1 && bed.clock.duration == uint256(duration) * 5 / 4);
        assert(bed.clock.progress == 0 && home.cropExpiresAt(ALICE, 0) == deadline);
        assert(home.harvests(ALICE, 0) == 1 && home.planted(ALICE) == 1);
        vm.roll(vm.getBlockNumber() + bed.clock.duration);
        home.harvest(0);
        assert(home.harvests(ALICE, 0) == 2 && home.cropExpiresAt(ALICE, 0) == 0);
        assert(home.farmGoods().balanceOf(ALICE, 4006) == 16 && home.planted(ALICE) == 0);
        vm.stopPrank();
    }

    function testLimitsAndAdminOnlyRules() public {
        vm.startPrank(ALICE);
        vm.expectRevert(FarmRoster.Unauthorized.selector);
        roster.setRegrowth(0, 2, 10000);
        vm.expectRevert(FarmRoster.Unauthorized.selector);
        roster.setLimits(4, 2);
        vm.stopPrank();
        vm.expectRevert(FarmRoster.FarmLimit.selector);
        roster.setRegrowth(0, 8, 4999);
        vm.expectRevert(FarmRoster.FarmLimit.selector);
        roster.setLimits(0, 0);
        roster.setLimits(4, 1);
        roster.setRegrowth(0, 2, 12500);
        (uint8 n, uint16 bps) = roster.regrowth(0);
        assert(n == 2 && bps == 12500);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Wildlife} from "../src/Wildlife.sol";
import {Bestiary} from "../src/Bestiary.sol";
import {Homestead, IWildlife} from "../src/Homestead.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";
import {Equipment} from "../src/Equipment.sol";
import {Genesis} from "../src/Genesis.sol";
import {FarmScenario} from "./FarmScenario.sol";

contract WildlifeTest is FarmScenario {
    Wildlife private wild;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
    }

    function _scout(address player, uint256 word) private returns (uint256 id) {
        vm.startPrank(player);
        id = wild.scout();
        vm.stopPrank();
        source.answer(address(wild), id, word);
    }

    function _tame() private returns (uint256 pet) {
        _scout(ALICE, 0);
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 7999);
        pet = wild.claimPet();
        vm.stopPrank();
    }

    function testSnapshotMissAndCooldownSurviveFarmTransfer() public {
        vm.startPrank(BOB);
        vm.expectRevert(Wildlife.Ineligible.selector);
        wild.scout();
        vm.stopPrank();
        vm.startPrank(ALICE);
        uint256 id = wild.scout();
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.roll(vm.getBlockNumber() + 120);
        home.harvest(0);
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.unequip(AssetRegistry.Kind.Farm);
        source.answer(address(wild), id, 20);
        assert(wild.slotsUsed(ALICE) == 0);
        home.unequip(AssetRegistry.Kind.Farm);
        home.equip(AssetRegistry.Kind.Farm, 2000);
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.stopPrank();
    }

    function testDelayedCallbackSameIdAndNoReroll() public {
        uint256 scan = _scout(ALICE, 0);
        Wildlife.Encounter memory v = wild.encounter(ALICE);
        assert(v.species == 1 && v.deadline == vm.getBlockNumber() + 900);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        source.answer(address(wild), scan, 0);
        vm.roll(v.deadline - 1);
        vm.startPrank(ALICE);
        uint256 id = wild.feed();
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.stopPrank();
        vm.expectRevert(Wildlife.WrongSource.selector);
        wild.fulfill(id, 0);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        wild.retry(id);
        vm.roll(v.deadline + 599);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.expire(ALICE);
        wild.retry(id);
        assert(source.deliveriesRequested(address(wild), id) == 2 && wild.requestCount() == 2);
        assert(home.items().balanceOf(ALICE, 4000) == 25 && wild.slotsUsed(ALICE) == 1);
        source.answer(address(wild), id, 7999);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        source.answer(address(wild), id, 9000);
        vm.startPrank(ALICE);
        uint256 pet = wild.claimPet();
        vm.expectRevert(Wildlife.NotWon.selector);
        wild.claimPet();
        vm.stopPrank();
        (address tamer, uint32 generation, uint8 species, uint16 bonus, uint256 born) = wild.pets(pet);
        assert(tamer == ALICE && generation == 1 && species == 1 && bonus == 300 && born == vm.getBlockNumber());
        assert(wild.ownerOf(pet) == ALICE && wild.slotsUsed(ALICE) == 1);
    }

    function testThreeFailuresConsumeExactlyThreeMeals() public {
        _scout(ALICE, 0);
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            uint256 id = wild.feed();
            source.answer(address(wild), id, 8000);
        }
        assert(wild.slotsUsed(ALICE) == 0 && wild.issued() == 0 && home.items().balanceOf(ALICE, 4000) == 15);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.stopPrank();
    }

    function testExactDeadlineAndPermissionlessCleanup() public {
        _scout(ALICE, 0);
        vm.roll(wild.encounter(ALICE).deadline);
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.stopPrank();
        wild.expire(ALICE);
        assert(wild.slotsUsed(ALICE) == 0 && home.items().balanceOf(ALICE, 4000) == 30);
    }

    function testRegionalVisitorsAndWrongFood() public {
        _wheat(BOB, 10);
        _sow(BOB, 0, 2);
        _scout(BOB, 0);
        _wheat(CAROL, 10);
        _sow(CAROL, 0, 7);
        _scout(CAROL, 0);
        assert(wild.encounter(BOB).species == 11 && wild.encounter(CAROL).species == 6);
        vm.startPrank(CAROL);
        vm.expectRevert();
        wild.feed();
        assert(wild.encounter(CAROL).attempts == 0 && home.items().balanceOf(CAROL, 4000) == 30);
        vm.stopPrank();
    }

    function testPetTransferSettlesBothPlotsAndRecyclingIsFunded() public {
        _sow(BOB, 0, 0);
        uint256 start = vm.getBlockNumber();
        vm.roll(start + 20);
        uint256 pet = _tame();
        vm.roll(start + 60);
        vm.startPrank(ALICE);
        wild.transferFrom(ALICE, BOB, pet);
        vm.stopPrank();
        vm.roll(start + 80);
        (Homestead.Bed memory a,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory b,) = home.inspect(BOB, 0);
        assert(a.clock.progress == 812000 && b.clock.progress == 806000);
        vm.startPrank(BOB);
        vm.expectRevert(Wildlife.Unfunded.selector);
        wild.recycle(pet);
        assert(wild.ownerOf(pet) == BOB && wild.boost(BOB) == 300);
        vm.stopPrank();
        vm.startPrank(ALICE);
        game.seed().transfer(address(wild), 100 ether);
        vm.stopPrank();
        uint256 prior = game.seed().balanceOf(BOB);
        vm.startPrank(BOB);
        wild.recycle(pet);
        vm.stopPrank();
        assert(game.seed().balanceOf(BOB) == prior + 100 ether && wild.slotsUsed(BOB) == 0 && wild.boost(BOB) == 0);
        vm.roll(start + 90);
        (b,) = home.inspect(BOB, 0);
        assert(b.clock.progress == 906000);
        (address tamer,,,,) = wild.pets(pet);
        assert(tamer == ALICE);
    }

    function testSlotsIncludePendingAttemptAndFullWalletRejectsFourth() public {
        uint256 one = _tame();
        vm.roll(vm.getBlockNumber() + 300);
        _tame();
        vm.roll(vm.getBlockNumber() + 300);
        _tame();
        vm.roll(vm.getBlockNumber() + 300);
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.NoSlot.selector);
        wild.scout();
        wild.transferFrom(ALICE, BOB, one);
        uint256 id = wild.scout();
        source.answer(address(wild), id, 0);
        uint256 meal = wild.feed();
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert(Wildlife.NoSlot.selector);
        wild.transferFrom(BOB, ALICE, one);
        vm.stopPrank();
        source.answer(address(wild), meal, 0);
        assert(wild.slotsUsed(ALICE) == 3 && wild.balanceOf(ALICE) == 2);
        vm.startPrank(ALICE);
        wild.claimPet();
        vm.stopPrank();
        assert(wild.boost(ALICE) == 900 && wild.slotsUsed(ALICE) == 3);
        vm.startPrank(BOB);
        vm.expectRevert(Wildlife.NoSlot.selector);
        wild.safeTransferFrom(BOB, ALICE, one);
        vm.stopPrank();
    }

    function testGenerationCapturedAtScout() public {
        _scout(ALICE, 0);
        wild.nextGeneration();
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.NotOwner.selector);
        wild.nextGeneration();
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 0);
        uint256 one = wild.claimPet();
        vm.stopPrank();
        vm.roll(vm.getBlockNumber() + 300);
        uint256 two = _tame();
        (, uint32 gen1,,,) = wild.pets(one);
        (, uint32 gen2,,,) = wild.pets(two);
        assert(gen1 == 1 && gen2 == 2);
    }
}


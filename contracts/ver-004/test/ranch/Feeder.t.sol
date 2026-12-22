// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {BalanceFactory, FarmBalance} from "../../src/FarmBalance.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";

/// @dev The isolated PlanFixture chicken lays in 240 ticks. Feeding uses the
/// same clock as the public 1,800-tick chicken, independent of its period.
abstract contract FeederFixture is WorkshopFixture {
    FarmBalance internal rules;
    uint32 internal constant HUNGRY = 9_000;
    uint32 internal constant STOP = 18_000;
    uint32 internal constant CRITICAL = 540_000;
    uint32 internal constant DEATH = 1_296_000;

    function _prepare(uint8 pens, uint256 grain) internal {
        _open();
        _expandFarm(1, pens);
        rules = home.balanceRules();
        if (grain != 0) _stock(4000, grain);
    }

    function _unlock() internal {
        seed.approve(address(rules), 80 ether);
        rules.unlockFeeder(0, 80);
    }

    function _place(uint8 pos, uint8 breed) internal {
        wild.buyAnimal(breed);
        wild.stableAnimalAt(0, pos, breed);
    }

    function _quote(uint8 portion) internal view returns (bytes memory) {
        (uint16 meals, uint256 revision,) = rules.feedStock(ALICE, 0);
        return abi.encode(uint8(0), revision, meals, portion);
    }

    function _supply(uint256 units) internal {
        items.safeTransferFrom(ALICE, address(rules), 4000, units, _quote(1));
    }

    function _rejectQuote(uint256 units, bytes memory data) internal {
        vm.expectRevert();
        items.safeTransferFrom(ALICE, address(rules), 4000, units, data);
    }

    function _mask(uint8 expected) internal view {
        (,,uint8 eligible) = rules.feedStock(ALICE, 0);
        assert(eligible == expected);
    }

    function _ready(uint8 pos) internal view returns (uint256 ready) {
        (,,ready) = wild.animalAt(ALICE, 0, pos);
    }

    function _begin(uint256 grain) internal returns (uint256 start) {
        _prepare(1, grain);
        vm.startPrank(ALICE);
        _unlock();
        _place(0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        start = home.gameTick();
    }

    function _check(uint8 pos, uint8 stage, uint256 last, uint256 stock) internal view {
        (uint8 actual, uint256 fed,) = rules.feederState(ALICE, 0, pos);
        (uint16 meals,,) = rules.feedStock(ALICE, 0);
        assert(actual == stage && fed == last && meals == stock);
    }

    function _checkNext(uint8 pos, uint256 due) internal view {
        (,, uint256 next) = rules.feederState(ALICE, 0, pos);
        assert(next == due);
    }

    function _output(uint8 pos, uint256 units) internal view {
        (,, bool resolved,,uint256 output, bool dead) = wild.animalOutcome(ALICE, 0, pos);
        assert(resolved && !dead && output == units);
    }
}

contract FeederRulesTest is FeederFixture {
    function testEveryBreedHasFourSeparateCareDeadlines() public view {
        for (uint8 i; i < 11; ++i) {
            (uint32 h, uint32 s, uint32 c, uint32 d, uint16 capacity) = home.balanceRules().animalCare(i);
            assert(h == HUNGRY && s == STOP && c == CRITICAL && d == DEATH && capacity == 48);
        }
    }

    function testRevisionOrderingOwnerAndLocalProductionBound() public {
        FarmBalance b = home.balanceRules();
        vm.startPrank(ALICE);
        vm.expectRevert();
        b.setAnimalCare(0, 301, 600, 700, 800, 12, 0);
        vm.expectRevert();
        b.setFeederPrice(45, 0);
        vm.stopPrank();
        vm.expectRevert();
        b.setAnimalCare(0, 300, 600, 700, 800, 12, 0); // Highlands cycle must complete first.
        vm.expectRevert();
        b.setAnimalCare(0, 301, 600, 600, 800, 12, 0);
        vm.expectRevert();
        b.setAnimalCare(0, 301, 600, 700, 700, 12, 0);
        vm.expectRevert();
        b.setAnimalCare(0, 301, 600, 700, 31_536_001, 12, 0);
        vm.expectRevert();
        b.setAnimalCare(0, 301, 600, 700, 800, 0, 0);
        vm.expectRevert();
        b.setAnimalCare(0, 301, 600, 700, 800, 145, 0);
        vm.expectRevert();
        b.setFeederPrice(0, 0);
        vm.expectRevert();
        b.setFeederPrice(65_536, 0);
        b.setAnimalCare(0, 301, 600, 700, 800, 144, 0);
        vm.expectRevert();
        b.setFeederPrice(42, 0);
        b.setFeederPrice(42, 1);
        assert(b.balanceRevision() == 2 && b.feederPrice() == 42);
        GenesisPlan.Breed memory breed = home.plan().breed(0);
        breed.blocks = 1800;
        vm.expectRevert();
        b.setBreedRule(0, breed, 16, 1, 2);
        b.setAnimalCare(0, 4_000, 8_000, CRITICAL, DEATH, 1, 2);
        b.setBreedRule(0, breed, 16, 1, 3);
        assert(b.balanceRevision() == 4);
    }
}

contract FeederUnlockTest is FeederFixture {
    function testOneSeedPaymentPerBuiltPenExactQuoteAndNoRepeatCharge() public {
        _prepare(2, 0);
        assert(rules.feederPrice() == 80);
        uint256 funds = seed.balanceOf(ALICE);
        uint256 pool = seed.balanceOf(reserve);
        vm.startPrank(ALICE);
        vm.expectRevert();
        rules.unlockFeeder(0, 80); // No SEED approval.
        seed.approve(address(rules), 240 ether);
        vm.expectRevert();
        rules.unlockFeeder(2, 80); // Third pen not built.
        vm.expectRevert();
        rules.unlockFeeder(3, 80);
        vm.expectRevert();
        rules.unlockFeeder(0, 121);
        assert(!rules.feederUnlocked(ALICE, 0) && seed.balanceOf(ALICE) == funds);
        rules.unlockFeeder(0, 80);
        vm.expectRevert();
        rules.unlockFeeder(0, 80);
        assert(rules.feederUnlocked(ALICE, 0) && !rules.feederUnlocked(ALICE, 1));
        assert(!rules.feederUnlocked(BOB, 0) && seed.balanceOf(ALICE) == funds - 80 ether);
        assert(seed.balanceOf(reserve) == pool + 80 ether);
        vm.stopPrank();
        rules.setFeederPrice(120, 0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        rules.unlockFeeder(1, 80);
        rules.unlockFeeder(1, 120);
        assert(rules.feederUnlocked(ALICE, 1) && seed.balanceOf(reserve) == pool + 200 ether);
        assert(seed.balanceOf(ALICE) == funds - 200 ether && seed.allowance(ALICE, address(rules)) == 40 ether);
        vm.stopPrank();
    }

    function testNewThresholdsAndCapacityWaitForLastAnimalToLeave() public {
        uint256 start = _begin(8);
        vm.stopPrank();
        rules.setAnimalCare(0, 1000, 1100, 1200, 1300, 1, 0);
        vm.startPrank(ALICE);
        _place(1, 0);
        _supply(2);
        (uint32 h, uint32 s, uint32 c, uint32 d, uint16 cap) = rules.penFeeding(ALICE, 0);
        assert(h == HUNGRY && s == STOP && c == CRITICAL && d == DEATH && cap == 48);
        _advance(1300);
        _check(1, 0, start, 2);
        wild.removeAnimalAt(0, 0);
        wild.removeAnimalAt(0, 1);
        assert(items.balanceOf(ALICE, 4000) == 8 && rules.feederUnlocked(ALICE, 0));
        wild.stableAnimalAt(0, 1, 0);
        (h, s, c, d, cap) = rules.penFeeding(ALICE, 0);
        assert(h == 1000 && s == 1100 && c == 1200 && d == 1300 && cap == 1);
        _rejectQuote(2, _quote(1));
        _supply(1);
        _advance(1000);
        _check(1, 1, start + 1300, 1);
        _advance(200);
        _check(1, 0, start + 2500, 0);
        vm.stopPrank();
    }
}

contract FeederDepositTest is FeederFixture {
    function testDepositRequiresSelfCorrectTokenAndCurrentMealQuote() public {
        _prepare(1, 52);
        _stock(4001, 3);
        vm.startPrank(ALICE);
        _place(0, 0);
        uint256 start = home.gameTick();
        _rejectQuote(1, _quote(1));
        _unlock();
        _rejectQuote(1, _quote(2)); // Correct crop but incorrect units per meal.
        _rejectQuote(1, abi.encode(0, 0, start, 1, 0)); // Obsolete per-position encoding.
        _rejectQuote(49, _quote(1));
        _rejectQuote(0, _quote(1));
        bytes memory data = _quote(1);
        vm.expectRevert();
        items.safeTransferFrom(ALICE, address(rules), 4001, 1, data);
        vm.expectRevert();
        items.safeTransferFrom(ALICE, address(rules), 4000, 1, "");
        vm.expectRevert();
        tools.safeTransferFrom(ALICE, address(rules), 7002, 1, data);
        (uint16 meals, uint256 revision,) = rules.feedStock(ALICE, 0);
        _rejectQuote(1, abi.encode(0, revision, meals + 1, 1));
        _rejectQuote(1, abi.encode(0, revision + 1, meals, 1));
        uint256[] memory ids = new uint256[](2);
        uint256[] memory amounts = new uint256[](2);
        ids[0] = 4000;
        ids[1] = 4000;
        amounts[0] = 1;
        amounts[1] = 1;
        vm.expectRevert();
        items.safeBatchTransferFrom(ALICE, address(rules), ids, amounts, data);
        items.setApprovalForAll(BOB, true);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        items.safeTransferFrom(ALICE, address(rules), 4000, 1, data);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 52 && items.balanceOf(address(rules), 4000) == 0);
        vm.startPrank(ALICE);
        _supply(46);
        _supply(2);
        _rejectQuote(1, _quote(1));
        data = _quote(1);
        _advance(CRITICAL);
        _rejectQuote(1, data); // The first automatic meal invalidated this quote.
        _supply(1);
        _check(0, 0, start + CRITICAL, 48);
        assert(items.balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        rules.withdrawFeed(0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        rules.withdrawFeed(0);
        assert(items.balanceOf(address(rules), 4000) == 0 && items.balanceOf(ALICE, 4000) == 51);
        assert(items.issued(4000) == 52);
        vm.stopPrank();
    }
}

contract FeederPortionTest is FeederFixture {
    function testWholeRationsOnlyForAnimalsNeedingTwoCrops() public {
        _prepare(1, 9);
        vm.startPrank(ALICE);
        _unlock();
        _place(2, 2); // Sheep eat two wheat per meal.
        uint256 start = home.gameTick();
        bytes memory data = _quote(2);
        _rejectQuote(2, _quote(1));
        vm.expectRevert();
        items.safeTransferFrom(ALICE, address(rules), 4000, 3, data);
        items.safeTransferFrom(ALICE, address(rules), 4000, 8, data);
        _advance(2 * CRITICAL);
        _check(2, 0, start + 2 * CRITICAL, 2);
        wild.removeAnimalAt(0, 2);
        assert(items.balanceOf(ALICE, 4000) == 5 && items.balanceOf(address(rules), 4000) == 0);
        assert(items.balanceOf(ALICE, 5002) == 1 && items.issued(4000) == 9);
        vm.stopPrank();
    }

    function testOneUnlockServesThreeSpotsSharingOneLimitAndNoFreeProduction() public {
        uint256 start = _begin(52);
        _place(1, 0);
        _place(2, 0);
        _mask(7);
        _supply(20);
        _supply(28);
        _rejectQuote(1, _quote(1));
        _advance(CRITICAL + STOP);
        for (uint8 i; i < 3; ++i) {
            _check(i, 2, start + CRITICAL, 45);
            _checkNext(i, start + 2 * CRITICAL);
            assert(_ready(i) == 0);
            vm.expectRevert();
            wild.collectAt(0, i);
        }
        wild.removeAnimalAt(0, 2);
        wild.removeAnimalAt(0, 1);
        _check(0, 2, start + CRITICAL, 45);
        assert(items.balanceOf(ALICE, 4000) == 4 && items.balanceOf(address(rules), 4000) == 45);
        wild.removeAnimalAt(0, 0);
        _mask(0);
        _rejectQuote(1, _quote(1));
        assert(items.balanceOf(ALICE, 4000) == 49 && items.balanceOf(address(rules), 4000) == 0);
        assert(items.balanceOf(ALICE, 6000) == 0 && items.balanceOf(ALICE, 5000) == 3);
        vm.stopPrank();
    }
}

contract FeederSharingTest is FeederFixture {
    function testEarlierDeadlineWinsAndARefillNeverPaysForAMissedMeal() public {
        uint256 start = _begin(12);
        _advance(10);
        _place(2, 0);
        wild.feedAnimalAt(0, 2);
        _advance(10);
        _place(1, 0);
        wild.feedAnimalAt(0, 1);
        _supply(3);
        // First, second, third due meals go to positions 2, 1, 2. None remains for the idle bird.
        _checkNext(0, 0);
        _checkNext(2, start + HUNGRY + 10);
        _checkNext(1, start + HUNGRY + 20);
        _advance(2 * HUNGRY);
        _check(1, 1, start + HUNGRY + 20, 0);
        _check(2, 0, start + 2 * HUNGRY + 10, 0);
        _mask(5);
        _supply(3);
        _checkNext(1, 0);
        _checkNext(2, start + 3 * HUNGRY + 10);
        _advance(HUNGRY);
        _check(0, 2, start, 2);
        _check(1, 2, start + HUNGRY + 20, 2);
        _check(2, 0, start + 3 * HUNGRY + 10, 2);
        _output(1, 0);
        _output(2, 1);
        wild.collectAt(0, 1);
        _mask(7);
        rules.withdrawFeed(0);
        assert(items.balanceOf(ALICE, 4000) == 6 && items.balanceOf(address(rules), 4000) == 0);
        vm.stopPrank();
    }

    function _restartAll() private {
        for (uint8 i; i < 3; ++i) {
            wild.collectAt(0, i);
            wild.feedAnimalAt(0, i);
        }
    }

    function testShortageRotatesAfterLastServedAndAFullMealDoesNotResetPriority() public {
        uint256 start = _begin(24);
        _place(1, 0);
        _place(2, 0);
        for (uint8 i; i < 3; ++i) wild.feedAnimalAt(0, i);
        _supply(2);
        _checkNext(0, start + HUNGRY);
        _checkNext(1, start + HUNGRY);
        _checkNext(2, 0);
        _advance(HUNGRY);
        _mask(3);
        _check(2, 1, start, 0);
        _restartAll();
        _supply(4);
        _advance(HUNGRY);
        _checkNext(0, 0);
        _checkNext(1, 0);
        _checkNext(2, start + 3 * HUNGRY);
        _advance(HUNGRY);
        _mask(4);
        _check(2, 0, start + 3 * HUNGRY, 0);
        _restartAll();
        _supply(1);
        _advance(HUNGRY);
        _mask(1);
        _check(0, 0, start + 4 * HUNGRY, 0);
        _check(1, 1, start + 3 * HUNGRY, 0);
        _check(2, 1, start + 3 * HUNGRY, 0);
        assert(items.balanceOf(ALICE, 4000) == 8);
        vm.stopPrank();
    }

    function testMissedIdleDeadlineNeedsManualFeedingEvenWithOtherHealthyOccupants() public {
        uint256 start = _begin(10);
        _advance(1);
        _place(2, 0);
        _advance(CRITICAL - 1);
        _mask(4);
        _supply(3);
        _checkNext(0, 0);
        _checkNext(2, start + CRITICAL + 1);
        _advance(1);
        _check(0, 3, start, 2);
        _check(2, 0, start + CRITICAL + 1, 2);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimalAt(0, 0);
        _mask(5);
        _checkNext(0, start + CRITICAL + 1 + HUNGRY);
        _checkNext(2, 0);
        _advance(HUNGRY);
        _check(0, 0, start + CRITICAL + 1 + HUNGRY, 1);
        vm.stopPrank();
    }
}

contract FeederScheduleTest is FeederFixture {
    // Reference schedule for two active chickens and one idle chicken. A shortage is the
    // final event in an uninterrupted projection. Ties can therefore start at position 0.
    function testFuzzSharedStockMatchesChronologicalMeals(uint8 raw, uint32 span) public {
        home.balanceRules().setAnimalCare(0, 400, 500, 600, 700, 144, 0);
        uint256 count = uint256(raw) % 144 + 1;
        uint256 start = _begin(count + 2);
        _place(1, 0);
        _place(2, 0);
        wild.feedAnimalAt(0, 1);
        wild.feedAnimalAt(0, 2);
        _supply(count);
        uint256 elapsed = uint256(span) % (count * 160 + 1200);
        _advance(elapsed);
        uint256[3] memory due = [uint256(600), 400, 400];
        uint256[3] memory last;
        uint256[3] memory next;
        uint256 remaining = count;
        for (uint256 n; n < count; ++n) {
            uint8 pos = due[0] <= due[1] ? 0 : 1;
            if (due[2] < due[pos]) pos = 2;
            if (due[pos] <= elapsed) {
                last[pos] = due[pos];
                --remaining;
            } else if (next[pos] == 0) next[pos] = start + due[pos];
            due[pos] += pos == 0 ? 600 : 400;
        }
        uint8 mask;
        for (uint8 i; i < 3; ++i) {
            uint256 age = elapsed - last[i];
            uint8 stage = age < 400 ? 0 : age < 500 ? 1 : age < 600 ? 2 : age < 700 ? 3 : 4;
            _check(i, stage, start + last[i], remaining);
            _checkNext(i, next[i]);
            if (age < (i == 0 ? 600 : 400)) mask |= uint8(1 << i);
        }
        _mask(mask);
        if (remaining != 0) {
            rules.withdrawFeed(0);
            assert(items.balanceOf(ALICE, 4000) == remaining && items.balanceOf(address(rules), 4000) == 0);
        }
        vm.stopPrank();
    }
}

contract FeederCareTest is FeederFixture {
    function testAllStageBoundariesAndEmergencyManualRecovery() public {
        uint256 start = _begin(4);
        _advance(HUNGRY - 1);
        _check(0, 0, start, 0);
        _advance(1);
        _check(0, 1, start, 0);
        _supply(1);
        _check(0, 1, start, 1);
        rules.withdrawFeed(0);
        _advance(STOP - HUNGRY);
        _check(0, 2, start, 0);
        _advance(CRITICAL - STOP);
        _check(0, 3, start, 0);
        _rejectQuote(1, _quote(1));
        _advance(DEATH - CRITICAL - 1);
        _check(0, 3, start, 0);
        // The feeder does not replace a bucket, even in an emergency.
        vm.expectRevert();
        wild.feedAnimalAt(0, 0);
        _check(0, 3, start, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimalAt(0, 0);
        _advance(1);
        _check(0, 0, start + DEATH - 1, 0);
        assert(items.balanceOf(ALICE, 4000) == 3);
        _advance(DEATH - 1);
        _check(0, 4, start + DEATH - 1, 0);
        _rejectQuote(1, _quote(1));
        assert(items.balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
    }

    function testStoredFoodProtectsExactlyOneCycleAndManualFeedingResetsDeadline() public {
        uint256 start = _begin(8);
        wild.feedAnimalAt(0, 0);
        _supply(5);
        _advance(3 * HUNGRY + 100);
        _check(0, 0, start + 3 * HUNGRY, 2);
        _output(0, 1);
        wild.collectAt(0, 0);
        _check(0, 0, start + 3 * HUNGRY, 2);
        _checkNext(0, start + 3 * HUNGRY + CRITICAL);
        assert(items.balanceOf(ALICE, 6000) == 1);
        vm.expectRevert();
        wild.collectAt(0, 0);
        uint256 manual = home.gameTick();
        wild.feedAnimalAt(0, 0);
        _check(0, 0, manual, 2);
        _checkNext(0, manual + HUNGRY);
        _advance(HUNGRY - 1);
        _check(0, 0, manual, 2);
        _advance(1);
        _check(0, 0, manual + HUNGRY, 1);
        wild.collectAt(0, 0);
        wild.removeAnimalAt(0, 0);
        assert(items.balanceOf(ALICE, 4000) == 2 && items.balanceOf(ALICE, 6000) == 2);
        assert(items.balanceOf(address(rules), 4000) == 0);
        vm.stopPrank();
    }
}

contract FeederTransitionTest is FeederFixture {
    function testQuoteExpiresOnRosterOrStockChangeEvenWithSameMealCount() public {
        _begin(5);
        bytes memory quote = _quote(1);
        _place(1, 0);
        _rejectQuote(1, quote);
        quote = _quote(1);
        wild.removeAnimalAt(0, 1);
        _rejectQuote(1, quote);
        quote = _quote(1);
        _supply(1);
        rules.withdrawFeed(0);
        _rejectQuote(1, quote);
        _supply(2);
        quote = _quote(1);
        rules.withdrawFeed(0);
        _supply(2);
        _rejectQuote(1, quote);
        assert(items.balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
    }

    function testRejectStaleRevisionAtBothTransitionsEvenIfLastMealDidNotChange() public {
        uint256 start = _begin(7);
        _supply(1);
        _checkNext(0, start + CRITICAL);
        bytes memory quote = _quote(1);
        wild.feedAnimalAt(0, 0);
        uint256 ready = _ready(0);
        _checkNext(0, start + HUNGRY);
        _rejectQuote(1, quote);
        _supply(1);
        _advance(ready - start);
        quote = _quote(1);
        wild.collectAt(0, 0);
        _rejectQuote(1, quote);
        _supply(1);
        _checkNext(0, start + CRITICAL);
        _advance(CRITICAL - (ready - start) - 1);
        _check(0, 2, start, 3);
        _advance(1);
        _check(0, 0, start + CRITICAL, 2);
        rules.withdrawFeed(0);
        assert(items.balanceOf(ALICE, 4000) == 5 && items.balanceOf(ALICE, 6000) == 1);
        vm.stopPrank();
    }

    function testCollectOnMealDeadlineSettlesOnceThenIdleSpendsNothingUntilCritical() public {
        uint256 start = _begin(9);
        wild.feedAnimalAt(0, 0);
        _supply(6);
        _advance(2 * HUNGRY);
        wild.collectAt(0, 0);
        uint256 fed = start + 2 * HUNGRY;
        _check(0, 0, fed, 4);
        _checkNext(0, fed + CRITICAL);
        assert(items.balanceOf(address(rules), 4000) == 4 && _ready(0) == 0);
        _advance(CRITICAL - 1);
        _check(0, 2, fed, 4);
        _advance(1);
        _check(0, 0, fed + CRITICAL, 3);
        rules.withdrawFeed(0);
        _check(0, 0, fed + CRITICAL, 0);
        _checkNext(0, 0);
        assert(items.balanceOf(ALICE, 4000) == 5 && items.balanceOf(address(rules), 4000) == 0);
        assert(items.balanceOf(ALICE, 6000) == 1);
        vm.stopPrank();
    }

    function testDepositCannotReviveExpiredOutputEvenAfterWithdrawalAndCollection() public {
        uint256 start = _begin(8);
        wild.feedAnimalAt(0, 0);
        _advance(HUNGRY);
        _mask(0);
        _rejectQuote(1, _quote(1));
        _advance(STOP - HUNGRY);
        _check(0, 2, start, 0);
        _output(0, 0);
        _rejectQuote(1, _quote(1));
        wild.collectAt(0, 0);
        _supply(3);
        _checkNext(0, start + CRITICAL);
        _advance(CRITICAL - STOP);
        _check(0, 0, start + CRITICAL, 2);
        rules.withdrawFeed(0);
        assert(_ready(0) == 0 && items.balanceOf(ALICE, 6000) == 0);
        assert(items.balanceOf(ALICE, 4000) == 6);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimalAt(0, 0);
        _advance(240);
        wild.collectAt(0, 0);
        assert(items.balanceOf(ALICE, 6000) == 1);
        vm.stopPrank();
    }
}

contract FeederIdleTest is FeederFixture {
    function testIdleStockCanStartBeforeCriticalThenExhaustsAndStopsDrinking() public {
        uint256 start = _begin(2);
        _advance(STOP + 1);
        _supply(2);
        _check(0, 2, start, 2);
        _checkNext(0, start + CRITICAL);
        // At 10x, an idle animal still has both meals after 24 hours.
        uint256 dailyCheck = 24 hours * 5;
        _advance(dailyCheck - STOP - 1);
        _check(0, 2, start, 2);
        _advance(CRITICAL - dailyCheck - 1);
        _check(0, 2, start, 2);
        _advance(1);
        _check(0, 0, start + CRITICAL, 1);
        _checkNext(0, start + 2 * CRITICAL);
        _advance(CRITICAL);
        _check(0, 0, start + 2 * CRITICAL, 0);
        _advance(DEATH - 1);
        _check(0, 3, start + 2 * CRITICAL, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        uint256 cap = station.TROUGH_CAPACITY();
        _advance(3);
        _check(0, 4, start + 2 * CRITICAL, 0);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        assert(rate == 0 && level == cap - 3 - 2 * station.EVAPORATION());
        wild.clearDeadAnimalAt(0, 0, 2 ether);
        assert(items.balanceOf(address(rules), 4000) == 0 && items.balanceOf(ALICE, 4000) == 0);
        assert(rules.feederUnlocked(ALICE, 0));
        vm.stopPrank();
    }
}

contract FeederDeathTest is FeederFixture {
    function _economyHome() internal pure override returns (string memory) {
        return "WaterAfterDeath.t.sol:LostProductionHome";
    }

    function testWeatherCasualtyNeverTakesItsNeighboursFood() public {
        uint256 start = _begin(7);
        _place(1, 0);
        wild.feedAnimalAt(0, 0);
        _supply(5);
        _advance(CRITICAL);
        _mask(2);
        _check(0, 4, start, 4);
        _checkNext(0, 0);
        _check(1, 0, start + CRITICAL, 4);
        wild.clearDeadAnimalAt(0, 0, 2 ether);
        assert(items.balanceOf(ALICE, 4000) == 1 && items.balanceOf(address(rules), 4000) == 4);
        wild.removeAnimalAt(0, 1);
        assert(items.balanceOf(ALICE, 4000) == 5 && items.balanceOf(address(rules), 4000) == 0);
        vm.stopPrank();
    }

    function testWeatherDeathBeforeFirstMealReturnsAllUnusedRations() public {
        uint256 start = _begin(7);
        wild.feedAnimalAt(0, 0);
        _supply(5);
        _advance(DEATH + 2 * HUNGRY);
        (,, bool resolved,,, bool dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(resolved && dead);
        _check(0, 4, start, 5);
        _checkNext(0, 0);
        _mask(0);
        _rejectQuote(1, _quote(1));
        wild.clearDeadAnimalAt(0, 0, 2 ether);
        assert(items.balanceOf(ALICE, 4000) == 6 && items.balanceOf(address(rules), 4000) == 0);
        assert(items.balanceOf(ALICE, 6000) == 0 && items.balanceOf(ALICE, 5000) == 0);
        vm.stopPrank();
    }
}

contract FeederOfflineTest is FeederFixture {
    function testFuzzOfflineRationsAndRefundConserveSupply(uint8 raw, uint32 span, uint8 scenario) public {
        // Cross up to 144 meal boundaries in a single read, with no online keeper.
        home.balanceRules().setAnimalCare(0, 400, 500, 600, 700, 144, 0);
        uint256 count = uint256(raw) % 144 + 1;
        bool producing = scenario % 2 != 0;
        uint256 grain = producing ? count + 1 : count;
        uint256 start = _begin(grain);
        if (producing) wild.feedAnimalAt(0, 0);
        _supply(count);
        uint256 period = producing ? 400 : 600;
        uint256 elapsed = uint256(span) % (count * period + 1500);
        _advance(elapsed);
        uint256 used = elapsed / period;
        if (used > count) used = count;
        uint256 last = start + used * period;
        uint256 age = elapsed - used * period;
        uint8 stage = age < 400 ? 0 : age < 500 ? 1 : age < 600 ? 2 : age < 700 ? 3 : 4;
        _check(0, stage, last, count - used);
        _checkNext(0, used < count ? last + period : 0);
        if (stage == 4) wild.clearDeadAnimalAt(0, 0, 2 ether);
        else if (producing) rules.withdrawFeed(0);
        else wild.removeAnimalAt(0, 0);
        assert(items.balanceOf(ALICE, 4000) + used == count && items.balanceOf(address(rules), 4000) == 0);
        assert(items.issued(4000) == grain && items.balanceOf(ALICE, 6000) == 0);
        vm.stopPrank();
    }

    function testHungryReducesActualYieldAndStopDropsPendingOutput() public {
        _prepare(1, 2);
        GenesisPlan.Breed memory breed = home.plan().breed(0);
        breed.blocks = 1800;
        breed.plains = 10;
        breed.coast = 10;
        rules.setBreedRule(0, breed, 16, 4, 0);
        vm.startPrank(ALICE);
        _place(0, 0);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAnimalAt(0, 0);
        _advance(HUNGRY - 1);
        _output(0, 4);
        _advance(1);
        _output(0, 3); // 75% neglect multiplier without rounding.
        _advance(STOP - HUNGRY);
        _output(0, 0);
        wild.collectAt(0, 0);
        wild.feedAnimalAt(0, 0);
        _check(0, 0, home.gameTick(), 0);
        _advance(1800);
        _output(0, 4);
        vm.stopPrank();
    }
}

contract FeederSnowSettlementTest is FeederFixture {
    function _economyHome() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function testLastHighlandAnimalKeepsAdaptationDuringFinalRationSettlement() public {
        _prepare(0, 8);
        _draw(BOB, Genesis.Category.Farm, 67);
        vm.startPrank(BOB);
        game.farms().safeTransferFrom(BOB, ALICE, 2);
        vm.stopPrank();
        uint8 season = uint8(((home.gameTick() - home.epochBlock()) / 900 + 1) % 360 / 90);
        rules.setWeights(3, season, 0, 0, 100, 0);
        // Force distinct outcomes for adapted snow (mode 5) and generic snow (mode 4).
        rules.setProductionRates(5, 10_000, 10_000, 1);
        rules.setProductionRates(4, 10_000, 0, 2);
        vm.roll(home.epochBlock() + ((home.gameTick() - home.epochBlock()) / 900 + 1) * 900);
        vm.startPrank(ALICE);
        home.unequip(AssetRegistry.Kind.Farm);
        home.equip(AssetRegistry.Kind.Farm, 2);
        home.equip(AssetRegistry.Kind.House, 0);
        vm.stopPrank();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        _unlock();
        _place(0, 2); // Sheep have the adapted highland factor of 8.
        // Keep the full-water precondition independent of the fixture addresses.
        (uint256 water,) = station.trough(ALICE, 0);
        (,,uint32 cap,) = station.penCare(ALICE, 0);
        if (water < cap) {
            station.drawWater(7003);
            station.fillTrough(0);
        }
        (water,) = station.trough(ALICE, 0);
        assert(water == cap);
        wild.feedAnimalAt(0, 0);
        uint256 start = home.gameTick();
        items.safeTransferFrom(ALICE, address(rules), 4000, 6, _quote(2));
        _advance(2 * HUNGRY);
        _check(0, 4, start, 3);
        wild.clearDeadAnimalAt(0, 0, wild.disposalFee(2));
        assert(items.balanceOf(ALICE, 4000) == 6 && items.balanceOf(address(rules), 4000) == 0);
        vm.stopPrank();
    }
}

contract FeederInitializationTest is FeederFixture {
    function owner() external view returns (address) {
        return address(this);
    }

    function _defaults(FarmBalance b) private view {
        assert(b.balanceRevision() == 0 && b.weatherRevision() == 0 && b.feederPrice() == 80);
        assert(b.wellRecovery() == 10800 && b.encounterRate() == 2000);
        (uint8 plains, uint8 coast, uint8 highlands) = b.starterCounts();
        assert(plains == 6 && coast == 4 && highlands == 3);
        (uint32 cap, uint16 evaporation) = b.troughRule();
        assert(cap == 1036800 && evaporation == 8);
        (uint16 bps, uint16 low, uint16 high) = b.disposalRule();
        assert(bps == 500 && low == 2 && high == 10);
    }

    function testAtomicCloneInitializationAndPerHomeIsolation() public {
        BalanceFactory factory = BalanceFactory(vm.deployCode("FarmBalance.sol:BalanceFactory", abi.encode(vm.deployCode("FarmSupport.sol:FarmSupport", abi.encode(vm.deployCode("EstateFactory.sol:EstateFactory", ""))))));
        FarmBalance implementation = FarmBalance(address(factory.implementation()));
        GenesisPlan sourcePlan = home.plan();
        FarmBalance a = factory.create(sourcePlan);
        FarmBalance b = factory.create(sourcePlan);
        assert(address(a) != address(b) && address(a) != address(implementation));
        assert(address(a.home()) == address(this) && address(b.home()) == address(this));
        assert(address(home.balanceRules().home()) == address(home));
        _defaults(a);
        _defaults(b);
        _defaults(home.balanceRules());
        vm.startPrank(ALICE);
        vm.expectRevert();
        a.initialize(sourcePlan, ALICE);
        vm.expectRevert();
        implementation.initialize(sourcePlan, ALICE);
        vm.expectRevert();
        a.setFeederPrice(5, 0);
        vm.stopPrank();
        a.setFeederPrice(5, 0);
        assert(a.balanceRevision() == 1 && a.feederPrice() == 5);
        _defaults(b);
        _defaults(home.balanceRules());
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AnimalLifecycleFixture} from "./AnimalLifecycle.t.sol";
import {AnimalAppraisal} from "../../src/AnimalAppraisal.sol";
import {Traits} from "../../src/Traits.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";

/// Real Genesis, LaunchMarket, NPC board, store and shared treasury. The inherited
/// chicken costs 20 SEED, yields one egg in 240 ticks, and has a 6,048,000 tick life.
abstract contract AnimalBuybackFixture is AnimalLifecycleFixture {
    Traits.Category internal constant HERD = Traits.Category.Livestock;

    function _rates() internal pure returns (uint16[4] memory) {
        return [uint16(5000), 3500, 2000, 500];
    }

    function _checkQuote(uint256 id, uint256 whole, uint8 expectedGrade) internal view {
        (uint256 amount,, uint8 grade, uint8 reason) = shop.animalQuote(id);
        assert(amount == whole * 1 ether && grade == expectedGrade && reason == 0);
    }

    function _reason(uint256 id, uint8 expected) internal view {
        (,,, uint8 reason) = shop.animalQuote(id);
        assert(reason == expected);
    }

    function _usage(uint8 breed, uint256 count, uint256 total) internal view {
        (,,,, uint256 used, uint256 spent) = shop.animalTerms(breed);
        assert(used == count && spent == total);
    }

    function _sell(address player, uint256 id, uint256 whole, uint64 version) internal {
        uint256 poolBefore = seed.balanceOf(reserve);
        uint256 userBefore = seed.balanceOf(player);
        vm.startPrank(player);
        shop.sellAnimalAt(1, id, whole * 1 ether, version);
        vm.stopPrank();
        assert(seed.balanceOf(reserve) == poolBefore - whole * 1 ether);
        assert(seed.balanceOf(player) == userBefore + whole * 1 ether);
        assert(policy.animalView(id).owner == address(0));
        _reason(id, 1);
    }

    function _reject(uint256 id, uint64 version) internal {
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.sellAnimalAt(1, id, 1 ether, version);
        vm.stopPrank();
        assert(livestock.ownerOf(id) == ALICE);
    }
}

contract AnimalBuybackTermsTest is AnimalBuybackFixture {
    function testDefaultsAndOwnerCheckedTerms() public {
        assert(address(ctrl.store()) == address(shop) && seed.reservePool() == address(shop.pool()));
        assert(shop.categoryBudget(HERD) == 3000 ether);
        uint16[4] memory rates = _rates();
        for (uint8 i; i < 11; ++i) {
            (uint16[4] memory r, uint16 units, uint32 budget, uint64 version, uint256 used, uint256 spent) =
                shop.animalTerms(i);
            assert(keccak256(abi.encode(r)) == keccak256(abi.encode(rates)));
            assert(units == 12 && budget == 600 && version == 0 && used == 0 && spent == 0);
        }
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.setAnimalTerms(0, rates, 1, 10, 0);
        vm.expectRevert();
        shop.setBudgetChecked(HERD, 1 ether, 3000 ether);
        vm.stopPrank();
        vm.expectRevert();
        shop.setAnimalTerms(11, rates, 1, 10, 0);
        vm.expectRevert();
        shop.setAnimalTerms(0, [uint16(10001), 3000, 2000, 0], 1, 10, 0);
        vm.expectRevert();
        shop.setAnimalTerms(0, [uint16(5000), 5000, 2000, 0], 1, 10, 0);
        vm.expectRevert();
        shop.setAnimalTerms(0, [uint16(5000), 1000, 2000, 0], 1, 10, 0);
        vm.expectRevert();
        shop.setAnimalTerms(0, [uint16(5000), 3000, 2000, 2000], 1, 10, 0);
        shop.setAnimalTerms(10, [uint16(10000), 3000, 2000, 0], 1, 10, 0);
        vm.expectRevert();
        shop.setAnimalTerms(10, rates, 1, 10, 0);
        (uint16[4] memory revised,,, uint64 v,,) = shop.animalTerms(10);
        assert(v == 1 && revised[0] == 10000 && revised[3] == 0);
        (,,, v,,) = shop.animalTerms(0);
        assert(v == 0);
    }

    function testZeroLimitsPauseAndEditingTermsDoesNotEraseUsageUntilUtcMidnight() public {
        _prepareFarm(2);
        _adopt(0, LIFE);
        _adopt(1, LIFE);
        shop.setAnimalTerms(0, _rates(), 0, 600, 0);
        _reason(1, 5);
        _reject(1, 1);
        shop.setAnimalTerms(0, _rates(), 12, 0, 1);
        _reason(1, 5);
        _reject(1, 2);
        shop.setAnimalTerms(0, _rates(), 1, 600, 2);
        _sell(ALICE, 1, 10, 3);
        _usage(0, 1, 10);
        _reason(2, 5);
        _reject(2, 3);
        shop.setAnimalTerms(0, _rates(), 2, 19, 3);
        _usage(0, 1, 10);
        _reason(2, 5);
        _reject(2, 4);
        assert(wild.penCount(ALICE, 0) == 1 && policy.serialAt(ALICE, 0, 1) == 2);
        assert(items.balanceOf(address(policy), 5000) == 1);
        // Advancing only block height must not reset UTC usage.
        vm.roll(vm.getBlockNumber() + 100000);
        _usage(0, 1, 10);
        uint256 nowUtc = clock.getBlockTimestamp();
        clock.warp((nowUtc / 1 days + 1) * 1 days);
        _usage(0, 0, 0);
        (uint256 amount, uint64 v,, uint8 reason) = shop.animalQuote(2);
        assert(reason == 0 && v == 4 && amount > 0 && amount % 1 ether == 0);
        _sell(ALICE, 2, amount / 1 ether, v);
        _usage(0, 1, amount / 1 ether);
        assert(wild.penCount(ALICE, 0) == 0 && items.balanceOf(address(policy), 5000) == 0);
    }

    function testTwoBreedsShareCategoryBudgetInWei() public {
        _one();
        shop.setBudgetChecked(HERD, 39 ether, 3000 ether);
        _sell(ALICE, 1, 10, 0);
        vm.startPrank(ALICE);
        seed.approve(address(wild), 60 ether);
        wild.buyAnimalAtPrice(1, 60 ether);
        items.safeTransferFrom(ALICE, address(policy), 5001, 1, abi.encode(uint8(0), uint8(0), LIFE));
        vm.stopPrank();
        _reason(2, 5);
        _reject(2, 0);
        _usage(0, 1, 10);
        _usage(1, 0, 0);
        vm.expectRevert();
        shop.setBudgetChecked(HERD, 40 ether, 3000 ether);
        shop.setBudgetChecked(HERD, 40 ether, 39 ether);
        _checkQuote(2, 30, 0);
        _sell(ALICE, 2, 30, 0);
        _usage(1, 1, 30);
        (,, uint256 spent) = shop.categoryUsage(HERD);
        assert(spent == 40 ether);
    }
}

contract AnimalBuybackSettlementTest is AnimalBuybackFixture {
    function testOwnerAndOperatorCannotForgeRetirementOrHealthyCollections() public {
        _one();
        vm.startPrank(ALICE);
        livestock.approve(BOB,1);
        vm.expectRevert();
        market.retireForStore(1,ALICE);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        market.retireForStore(1,ALICE);
        vm.expectRevert();
        home.observeCare(ALICE,0,0,3);
        vm.stopPrank();
        AnimalAppraisal book = home.animalAppraisal();
        vm.expectRevert();
        book.observe(ALICE,0,0,3);
        _checkQuote(1,10,0);
        assert(livestock.ownerOf(1) == ALICE && items.balanceOf(address(policy),5000) == 1);
        _usage(0,0,0);
    }

    function testDirectSaleChecksOwnerNpcPauseMinimumAndVersionThenRetiresBothTokens() public {
        _one();
        _reason(999, 1);
        _checkQuote(1, 10, 0);
        assert(livestock.getApproved(1) == address(0) && !livestock.isApprovedForAll(ALICE, address(shop)));
        uint256 initial = seed.balanceOf(reserve);
        vm.startPrank(BOB);
        vm.expectRevert();
        shop.sellAnimalAt(1, 1, 10 ether, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.sellAnimalAt(3, 1, 10 ether, 0);
        vm.expectRevert();
        shop.sellAnimalAt(1, 1, 11 ether, 0);
        vm.stopPrank();
        market.setPaused(4, true);
        _reject(1, 0);
        market.setPaused(4, false);
        shop.setAnimalTerms(0, _rates(), 15, 900, 0);
        _reject(1, 0);
        _usage(0, 0, 0);
        assert(seed.balanceOf(reserve) == initial && items.balanceOf(address(policy), 5000) == 1);
        assert(policy.serialAt(ALICE, 0, 0) == 1);
        _sell(ALICE, 1, 10, 1);
        _usage(0, 1, 10);
        _assertRetired();
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.sellAnimalAt(1, 1, 10 ether, 1);
        vm.stopPrank();
        _usage(0, 1, 10);
        assert(seed.balanceOf(reserve) == initial - 10 ether);
    }

    function testOfficialBuybackNeverConsumesReservedTaskRewards() public {
        _one();
        NpcBoard board = market.launchBoard();
        NpcBoard.Task memory t = board.dailyTask(1);
        vm.startPrank(ALICE);
        board.accept(1, t.day);
        vm.stopPrank();
        uint256 free = seed.availableReserve();
        vm.startPrank(address(shop));
        shop.pool().pay(BOB, free - 9 ether);
        vm.stopPrank();
        assert(seed.balanceOf(reserve) == t.reward + 9 ether && seed.availableReserve() == 9 ether);
        _reason(1, 6);
        _reject(1, 0);
        _usage(0, 0, 0);
        assert(items.balanceOf(address(policy), 5000) == 1 && policy.serialAt(ALICE, 0, 0) == 1);
        vm.startPrank(BOB);
        seed.transfer(reserve, 1 ether);
        vm.stopPrank();
        _sell(ALICE, 1, 10, 0);
        assert(seed.availableReserve() == 0 && seed.balanceOf(reserve) == t.reward);
        assert(board.reservedRewards() == t.reward);
    }

    function testCancelOrExpireBeforeBuybackAndOnlyAfterSellerCollects() public {
        _one();
        _list();
        _reason(1, 2);
        _reject(1, 0);
        vm.startPrank(ALICE);
        policy.cancelAnimal(1);
        vm.stopPrank();
        _checkQuote(1, 10, 0);
        _list();
        (, uint64 expiry,,) = policy.animalSale(1);
        vm.roll(expiry);
        _checkQuote(1, 10, 0);
        _stock(4000, 1);
        _fill();
        vm.startPrank(ALICE);
        wild.feedAnimalAt(0, 0);
        vm.stopPrank();
        _reason(1, 3);
        _reject(1, 0);
        _ticks(240);
        _reason(1, 3);
        _reject(1, 0);
        vm.startPrank(ALICE);
        wild.collectAt(0, 0);
        vm.stopPrank();
        _checkQuote(1, 9, 0);
        _sell(ALICE, 1, 9, 0);
        assert(items.balanceOf(ALICE, 6000) == 1 && items.balanceOf(address(shop), 6000) == 0);
    }
}

contract AnimalBuybackValueTest is AnimalBuybackFixture {
    function _ranchPrice(uint16 cost) private {
        FarmBalance rules = home.balanceRules();
        GenesisPlan.Breed memory b = home.plan().breed(0);
        // Updated breeds must meet the public minimum period and thirst.
        b.blocks = 1800;
        b.cost = cost;
        rules.setBreedRule(0, b, 8, 1, rules.balanceRevision());
    }

    function _shopPrice(uint128 cost) private {
        shop.setPrice(HERD, 1, 5000, cost * 1 ether, 1 ether, false, 0, 0);
    }

    function testCheapestOfIntakeCurrentRanchAndStoreSurvivesBackpackTransfer() public {
        _prepareFarm(1); // Bought for 20. The adoption price, not this price, is pinned.
        _ranchPrice(18);
        _adopt(0, LIFE);
        _ranchPrice(36);
        _shopPrice(42);
        _checkQuote(1, 9, 0);
        _ranchPrice(16);
        _checkQuote(1, 8, 0);
        _shopPrice(12);
        _checkQuote(1, 6, 0);
        vm.startPrank(ALICE);
        policy.withdrawAnimal(1);
        livestock.transferFrom(ALICE, BOB, 1);
        vm.stopPrank();
        _shopPrice(26);
        _ranchPrice(30);
        _checkQuote(1, 9, 0);
        _sell(BOB, 1, 9, 0);
        _assertRetired();
    }

    function testOnlyOneRoundingUsesPinnedLifetimeAndNoMinimumPayout() public {
        policy.setMaxLifespan(5000, 1000, 0);
        _one();
        policy.setMaxLifespan(5000, 2000, 1);
        shop.setAnimalTerms(0, [uint16(5900), 3500, 2000, 500], 12, 600, 0);
        _checkQuote(1, 11, 0);
        _ticks(100);
        // floor(20 * .59 * .90) = 10, but flooring 11.8 before age gives 9.
        _checkQuote(1, 10, 0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.sellAnimalAt(1, 1, 11 ether, 1);
        vm.stopPrank();
        _ticks(810);
        _checkQuote(1, 1, 0);
        _ticks(10);
        _reason(1, 4);
        _reject(1, 1);
        _ticks(80);
        assert(policy.animalView(1).stage == 4);
        _reason(1, 1);
        _reject(1, 1);
        _usage(0, 0, 0);
    }

    function testNeglectAndStarvationWhileOutOfThePen() public {
        _one();
        vm.startPrank(ALICE);
        policy.withdrawAnimal(1);
        vm.stopPrank();
        _ticks(8999);
        _checkQuote(1, 9, 0);
        _ticks(1);
        _checkQuote(1, 6, 1);
        _ticks(9000);
        _checkQuote(1, 3, 2);
        _ticks(CRITICAL - 18000);
        // The fixture's critical rate (5% of 20) falls below one after aging.
        _reason(1, 4);
        shop.setAnimalTerms(0, [uint16(5000), 3500, 2000, 1500], 12, 600, 0);
        _checkQuote(1, 2, 3);
        _ticks(STARVE - CRITICAL);
        _reason(1, 1);
        _reject(1, 1);
        assert(policy.animalView(1).stage == 4);
        assert(items.balanceOf(address(policy), 5000) == 1);
    }
}

contract AnimalBuybackHealthTest is AnimalBuybackFixture {
    function _feed() private {
        vm.startPrank(ALICE);
        wild.feedAnimalAt(0, 0);
        vm.stopPrank();
    }

    function _collectEggs(uint256 expected) private {
        vm.startPrank(ALICE);
        wild.collectAt(0, 0);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 6000) == expected);
    }

    function _stockFeeder(uint256 units) private {
        FarmBalance rules = home.balanceRules();
        vm.startPrank(ALICE);
        seed.approve(address(rules), 120 ether);
        rules.unlockFeeder(0, 120);
        (uint16 available, uint256 revision,) = rules.feedStock(ALICE, 0);
        items.safeTransferFrom(ALICE, address(rules), 4000, units, abi.encode(uint8(0), revision, available, uint8(1)));
        vm.stopPrank();
    }

    function testFeedingAloneCannotRecoverGradeAndEachHealthyYieldRecoversOnlyOne() public {
        _one();
        _stock(4000, 4);
        _ticks(CRITICAL);
        _fill();
        _feed();
        assert(policy.animalView(1).stage == 0);
        // Let the first cycle lapse. A zero-output collection cannot improve grade.
        _ticks(18000);
        _collectEggs(0);
        _reason(1, 4);
        _feed();
        _ticks(240);
        _collectEggs(1);
        _checkQuote(1, 3, 2);
        vm.startPrank(ALICE);
        policy.withdrawAnimal(1);
        vm.stopPrank();
        _checkQuote(1, 3, 2);
        vm.startPrank(ALICE);
        policy.restable(1, 0, 0);
        vm.stopPrank();
        _checkQuote(1, 3, 2);
        _feed();
        _ticks(240);
        _collectEggs(2);
        _checkQuote(1, 6, 1);
        _feed();
        _ticks(240);
        _collectEggs(3);
        _checkQuote(1, 9, 0);
    }

    function testPlayerSalePreservesGradeAfterOneRecoveryEvenWhenCurrentlyHealthy() public {
        _one();
        _stock(4000, 1);
        _ticks(18000);
        _fill();
        _feed();
        _ticks(240);
        _collectEggs(1);
        assert(policy.animalView(1).stage == 0);
        _checkQuote(1, 6, 1);
        uint256 nonce = _list();
        vm.startPrank(BOB);
        seed.approve(address(policy), 10 ether);
        policy.buyAnimal(1, nonce, 0, 10 ether, 1);
        vm.stopPrank();
        assert(policy.animalView(1).slot == 3 && items.balanceOf(ALICE, 6000) == 1);
        _checkQuote(1, 6, 1);
        _sell(BOB, 1, 6, 0);
        _assertRetired();
    }

    function testIdleMealStopsCriticalButPreservesStoppedGradeAndRefundsOtherRations() public {
        _one();
        _stock(4000, 2);
        _stockFeeder(2);
        // No intermediate checkpoint before this read. The feeder projects the meal.
        _ticks(CRITICAL);
        assert(policy.animalView(1).stage == 0);
        _checkQuote(1, 3, 2);
        _sell(ALICE, 1, 3, 0);
        assert(items.balanceOf(ALICE, 4000) == 1 && items.balanceOf(address(home.balanceRules()), 4000) == 0);
        _assertRetired();
    }

    function testProductionMealBeforeHungerPreservesHealthyGrade() public {
        _one();
        _stock(4000, 2);
        _stockFeeder(1);
        _fill();
        _feed();
        _ticks(9000);
        assert(policy.animalView(1).stage == 0);
        _collectEggs(1);
        _checkQuote(1, 9, 0);
    }
}

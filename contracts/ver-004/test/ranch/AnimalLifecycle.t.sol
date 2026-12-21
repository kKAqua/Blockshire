// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {LaunchMarket} from "../../src/Launch.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";

interface IAnimalClock {
    function getBlockTimestamp() external view returns (uint256);
    function warp(uint256 timestamp) external;
}

/// Static result tuple, named here to make the two different clocks explicit.
interface IAnimalPolicy {
    struct View {
        address owner;
        uint8 breed;
        uint8 slot;
        uint8 position;
        uint256 born;
        uint256 lastFed;
        uint256 expiresAt;
        uint8 stage;
        uint256 ready;
        uint256 nonce;
    }

    function animalNFT() external view returns (address);
    function maxLifespan(uint256 token) external view returns (uint32);
    function setMaxLifespan(uint256 token, uint32 ticks, uint64 revision) external;
    function liveCount() external view returns (uint256);
    function animalView(uint256 id) external view returns (View memory);
    function serialAt(address player, uint8 slot, uint8 position) external view returns (uint256);
    function restable(uint256 id, uint8 slot, uint8 position) external;
    function withdrawAnimal(uint256 id) external;
    function disposeAnimal(uint256 id, uint256 expectedFee) external;
    function listAnimal(uint256 id, uint256 price, uint64 expiry, uint256 expectedFeeBps) external;
    function cancelAnimal(uint256 id) external;
    function animalSale(uint256 id) external view returns (uint256 price, uint64 expiry, uint16 bps, uint256 nonce);
    function buyAnimal(uint256 id, uint256 nonce, uint8 expectedStage, uint256 maxTotal, uint256 minTicksLeft) external;
}

abstract contract AnimalLifecycleFixture is WorkshopFixture {
    IAnimalClock internal constant clock = IAnimalClock(address(vm));
    uint32 internal constant LIFE = 6_048_000;
    uint32 internal constant CRITICAL = 540_000;
    uint32 internal constant STARVE = 1_296_000;
    LaunchMarket internal market;
    IAnimalPolicy internal policy;
    IERC721 internal livestock;

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        market = LaunchMarket(vm.deployCode("Launch.sol:LaunchMarket", abi.encode(game, uint8(1))));
        policy = IAnimalPolicy(address(market.launchPolicy()));
        game.configureRound(address(policy), address(market.launchBoard()));
        assert(address(game.policy()) == address(market));
        livestock = IERC721(policy.animalNFT());
        assert(address(livestock).code.length > 0);
    }

    // The legacy PlanFixture chicken costs 20 SEED. Its Plains cycle takes
    // 240 ticks and its Highlands cycle, the longest permitted, takes 300.
    function _prepareFarm(uint8 vouchers) internal {
        assert(seed.balanceOf(ALICE) == 0 && seed.balanceOf(BOB) == 0);
        _open();
        // The market buyer needs an independent, eligible character. Activation
        // alone leaves both wallets empty even in the live lifecycle fixture.
        _firstEquip(BOB);
        assert(seed.balanceOf(BOB) == home.balanceRules().starterGrant());
        vm.startPrank(ALICE);
        station.claimTool(7005);
        (uint256 cost,) = station.expansionCost(true, 0);
        seed.approve(address(station), cost);
        station.unlockPen(0, cost);
        seed.approve(address(wild), uint256(vouchers) * 20 ether);
        for (uint8 i; i < vouchers; ++i) wild.buyAnimalAtPrice(0, 20 ether);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 5000) == vouchers);
    }

    function _adopt(uint8 pos, uint32 expected) internal {
        vm.startPrank(ALICE);
        items.safeTransferFrom(ALICE, address(policy), 5000, 1, abi.encode(uint8(0), pos, expected));
        vm.stopPrank();
    }

    function _one() internal {
        _prepareFarm(1);
        _adopt(0, policy.maxLifespan(5000));
        assert(policy.serialAt(ALICE, 0, 0) == 1 && livestock.ownerOf(1) == ALICE);
    }

    function _ticks(uint256 n) internal {
        // At 1x each tick spans two seconds. Only explicit vm.roll calls
        // change block height, so a clock mix-up cannot pass unnoticed.
        uint256 beforeTick = home.gameTick();
        clock.warp(clock.getBlockTimestamp() + 2 * n);
        assert(home.gameTick() == beforeTick + n);
    }

    function _fill() internal {
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.fillTrough(0);
        vm.stopPrank();
    }

    function _list() internal returns (uint256 nonce) {
        uint64 end = uint64(vm.getBlockNumber() + 500);
        vm.startPrank(ALICE);
        policy.listAnimal(1, 10 ether, end, 200);
        vm.stopPrank();
        (uint256 price, uint64 expiry, uint16 bps, uint256 n) = policy.animalSale(1);
        assert(price == 10 ether && expiry == end && bps == 200);
        return n;
    }

    function _assertRetired() internal {
        assert(policy.animalView(1).owner == address(0) && policy.liveCount() == 1);
        assert(policy.serialAt(ALICE, 0, 0) == 0 && wild.penCount(ALICE, 0) == 0);
        assert(items.balanceOf(address(policy), 5000) == 0 && items.balanceOf(ALICE, 5000) == 0);
        assert(items.balanceOf(BOB, 5000) == 0 && livestock.balanceOf(BOB) == 0);
        (uint256 price,,,) = policy.animalSale(1);
        assert(price == 0 && seed.totalSupply() == 160_000 ether);
        vm.expectRevert();
        livestock.ownerOf(1);
    }
}

contract AnimalIdentityTest is AnimalLifecycleFixture {
    function testDefaultLifetimesAndOwnerRevisionBounds() public {
        assert(policy.maxLifespan(5000) == LIFE && policy.maxLifespan(3000) == 864_000);
        vm.startPrank(ALICE);
        vm.expectRevert();
        policy.setMaxLifespan(5000, 600, 0);
        vm.stopPrank();
        vm.expectRevert();
        policy.setMaxLifespan(5000, 300, 0);
        vm.expectRevert();
        policy.setMaxLifespan(3000, 148_500, 0); // Highlands wheat, 99,000 × 1.5.
        vm.expectRevert();
        policy.setMaxLifespan(5000, 31_536_001, 0);
        policy.setMaxLifespan(5000, 600, 0);
        vm.expectRevert();
        policy.setMaxLifespan(5000, 1200, 0);
        assert(policy.maxLifespan(5000) == 600 && policy.maxLifespan(5001) == LIFE);
    }

    function testStaleIntakeQuoteRollsBackVoucherAndExistingAgeIsPinned() public {
        _prepareFarm(2);
        policy.setMaxLifespan(5000, 600, 0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        items.safeTransferFrom(ALICE, address(policy), 5000, 1, abi.encode(uint8(0), uint8(0), LIFE));
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 5000) == 2 && policy.liveCount() == 0);
        _adopt(0, 600);
        policy.setMaxLifespan(5000, 1200, 1);
        _ticks(599);
        assert(policy.animalView(1).stage == 0);
        _ticks(1);
        assert(policy.animalView(1).stage == 4);
        assert(items.balanceOf(ALICE, 5000) == 1);
        _adopt(1, 1200);
        IAnimalPolicy.View memory next = policy.animalView(2);
        assert(next.slot == 0 && next.position == 1 && next.born == home.gameTick());
        assert(next.expiresAt == next.born + 1200 && next.stage == 0);
    }

    function testRoundTripsKeepOneIdentityOneVoucherAndOriginalAge() public {
        _prepareFarm(2);
        uint256 issued = items.issued(5000);
        vm.startPrank(ALICE);
        vm.expectRevert();
        wild.stableAnimalAt(0, 0, 0);
        vm.stopPrank();
        _adopt(0, LIFE);
        IAnimalPolicy.View memory first = policy.animalView(1);
        assert(first.owner == ALICE && first.breed == 0 && first.born == home.gameTick());
        assert(first.lastFed == first.born && first.expiresAt == first.born + LIFE);
        vm.startPrank(BOB);
        vm.expectRevert();
        policy.withdrawAnimal(1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert();
        wild.removeAnimalAt(0, 0);
        for (uint8 i; i < 10; ++i) {
            policy.withdrawAnimal(1);
            assert(policy.animalView(1).slot == 3 && wild.penCount(ALICE, 0) == 0);
            assert(policy.serialAt(ALICE, 0, i % 3) == 0);
            _ticks(900);
            policy.restable(1, 0, (i + 1) % 3);
            assert(policy.serialAt(ALICE, 0, (i + 1) % 3) == 1);
        }
        vm.stopPrank();
        IAnimalPolicy.View memory last = policy.animalView(1);
        assert(last.born == first.born && last.lastFed == first.lastFed && last.expiresAt == first.expiresAt);
        assert(last.stage == 1 && policy.liveCount() == 1 && livestock.ownerOf(1) == ALICE);
        assert(items.balanceOf(ALICE, 5000) == 1 && items.balanceOf(address(policy), 5000) == 1);
        assert(items.issued(5000) == issued);
    }

    function testOrdinaryVoucherSaleNeverStartsAnAnimalClock() public {
        _prepareFarm(1);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), true);
        uint256 offer = market.listAtFee(address(items), 5000, 1, 10 ether, uint64(vm.getBlockNumber() + 500), 200);
        vm.stopPrank();
        _ticks(LIFE + 1);
        vm.startPrank(BOB);
        seed.approve(address(market), 10 ether);
        market.buy(offer, 1, 10 ether, BOB);
        vm.stopPrank();
        assert(items.balanceOf(BOB, 5000) == 1 && policy.liveCount() == 0);
        assert(items.balanceOf(address(policy), 5000) == 0 && livestock.balanceOf(BOB) == 0);
    }
}

contract AnimalMarketTest is AnimalLifecycleFixture {
    function testAnimalOrdersRequirePositiveWholePriceAndPositiveSellerNet() public {
        _one();
        uint64 end = uint64(vm.getBlockNumber() + 500);
        vm.startPrank(ALICE);
        vm.expectRevert();
        policy.listAnimal(1, 0, end, 200);
        vm.expectRevert();
        policy.listAnimal(1, 10 ether + 1, end, 200);
        vm.expectRevert();
        policy.listAnimal(1, 1 ether, end, 200);
        vm.expectRevert();
        policy.listAnimal(1, 2 ether, end, 300);
        (uint256 price,,,) = policy.animalSale(1);
        assert(price == 0);
        policy.listAnimal(1, 2 ether, end, 200);
        vm.stopPrank();
        (,,, uint256 nonce) = policy.animalSale(1);
        uint256 beforeSeller = seed.balanceOf(ALICE);
        uint256 beforePool = seed.balanceOf(reserve);
        vm.startPrank(BOB);
        seed.approve(address(policy), 2 ether);
        policy.buyAnimal(1, nonce, 0, 2 ether, 1);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == beforeSeller + 1 ether && seed.balanceOf(reserve) == beforePool + 1 ether);
        assert(livestock.ownerOf(1) == BOB);
    }

    function testIndividualOrderLocksItsFeeEvenAfterMarketRateChanges() public {
        _one();
        uint64 end = uint64(vm.getBlockNumber() + 500);
        vm.startPrank(ALICE);
        policy.listAnimal(1, 101 ether, end, 200);
        vm.stopPrank();
        market.setFee(500, 0);
        (uint256 price,, uint16 bps, uint256 nonce) = policy.animalSale(1);
        assert(bps == 200 && market.FEE_BPS() == 500 && price == 101 ether);
        uint256 beforeSeller = seed.balanceOf(ALICE);
        uint256 beforePool = seed.balanceOf(reserve);
        uint256 beforeBuyer = seed.balanceOf(BOB);
        vm.startPrank(BOB);
        seed.approve(address(policy), price);
        policy.buyAnimal(1, nonce, 0, price, 1);
        vm.stopPrank();
        // ceil(101 * 2%) = 3. The new 5% rate applies only to new listings.
        assert(seed.balanceOf(reserve) == beforePool + 3 ether && seed.balanceOf(ALICE) == beforeSeller + 98 ether);
        assert(seed.balanceOf(BOB) == beforeBuyer - 101 ether && seed.allowance(BOB, address(policy)) == 0);
    }

    function testTradingPauseStillAllowsAnOwnerToCancelWithoutChargingAnyone() public {
        _one();
        uint256 nonce = _list();
        uint256 beforeBuyer = seed.balanceOf(BOB);
        uint256 beforeSeller = seed.balanceOf(ALICE);
        uint256 beforePool = seed.balanceOf(reserve);
        uint64 end = uint64(vm.getBlockNumber() + 500);
        market.setPaused(3, true);
        vm.startPrank(BOB);
        seed.approve(address(policy), 10 ether);
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 0, 10 ether, 1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        policy.cancelAnimal(1);
        vm.expectRevert();
        policy.listAnimal(1, 10 ether, end, 200);
        vm.stopPrank();
        (uint256 price,,,) = policy.animalSale(1);
        assert(price == 0 && livestock.ownerOf(1) == ALICE && seed.balanceOf(reserve) == beforePool);
        assert(seed.balanceOf(BOB) == beforeBuyer && seed.balanceOf(ALICE) == beforeSeller);
        assert(seed.allowance(BOB, address(policy)) == 10 ether);
        market.setPaused(3, false);
        assert(_list() != nonce);
    }

    function testBackpackOrderProtectsStageAndRemainingLifeAndTransfersOnlyTheAnimal() public {
        _one();
        vm.startPrank(ALICE);
        policy.withdrawAnimal(1);
        vm.stopPrank();
        uint256 nonce = _list();
        IAnimalPolicy.View memory original = policy.animalView(1);
        uint256 beforePool = seed.balanceOf(reserve);
        uint256 beforeSeller = seed.balanceOf(ALICE);
        uint256 beforeBuyer = seed.balanceOf(BOB);
        _ticks(9_000);
        assert(policy.animalView(1).stage == 1);
        vm.startPrank(BOB);
        seed.approve(address(policy), 10 ether);
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 0, 10 ether, 1);
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 1, 10 ether, LIFE);
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 1, 9 ether, 1);
        assert(seed.allowance(BOB, address(policy)) == 10 ether && seed.balanceOf(reserve) == beforePool);
        assert(livestock.ownerOf(1) == ALICE && seed.balanceOf(ALICE) == beforeSeller);
        policy.buyAnimal(1, nonce, 1, 10 ether, 1);
        vm.stopPrank();
        IAnimalPolicy.View memory moved = policy.animalView(1);
        assert(moved.owner == BOB && moved.slot == 3 && moved.stage == 1 && livestock.ownerOf(1) == BOB);
        assert(moved.born == original.born && moved.lastFed == original.lastFed && moved.expiresAt == original.expiresAt);
        assert(seed.balanceOf(BOB) == beforeBuyer - 10 ether && seed.balanceOf(ALICE) == beforeSeller + 9 ether);
        assert(seed.balanceOf(reserve) == beforePool + 1 ether && seed.allowance(BOB, address(policy)) == 0);
        assert(items.balanceOf(address(policy), 5000) == 1 && items.balanceOf(BOB, 5000) == 0);
        (uint256 price,,,) = policy.animalSale(1);
        assert(price == 0);
    }

    function testCancelRelistAndBlockExpiryCannotFillAStaleQuote() public {
        _one();
        uint256 first = _list();
        vm.startPrank(BOB);
        vm.expectRevert();
        policy.cancelAnimal(1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        policy.cancelAnimal(1);
        vm.stopPrank();
        uint256 second = _list();
        assert(second != first);
        (uint256 price, uint64 end,,) = policy.animalSale(1);
        uint256 tick = home.gameTick();
        vm.startPrank(BOB);
        seed.approve(address(policy), price);
        vm.expectRevert();
        policy.buyAnimal(1, first, 0, price, 1);
        vm.roll(end);
        vm.expectRevert();
        policy.buyAnimal(1, second, 0, price, 1);
        vm.stopPrank();
        assert(livestock.ownerOf(1) == ALICE && seed.allowance(BOB, address(policy)) == price);
        assert(home.gameTick() == tick && policy.animalView(1).stage == 0);
    }

    function testProductionSalePaysFinishedOutputToSellerBeforeDelivery() public {
        _one();
        _stock(4000, 1);
        _fill();
        vm.startPrank(ALICE);
        wild.feedAnimalAt(0, 0);
        vm.stopPrank();
        uint256 ready = policy.animalView(1).ready;
        assert(ready > home.gameTick());
        uint256 nonce = _list();
        vm.startPrank(ALICE);
        vm.expectRevert();
        policy.withdrawAnimal(1);
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(policy), 10 ether);
        _ticks(ready - home.gameTick());
        policy.buyAnimal(1, nonce, 0, 10 ether, 1);
        vm.stopPrank();
        assert(seed.allowance(BOB, address(policy)) == 0);
        assert(items.balanceOf(ALICE, 6000) == 1 && policy.animalView(1).ready == 0);
        assert(items.balanceOf(BOB, 6000) == 0 && policy.animalView(1).owner == BOB);
        assert(policy.serialAt(ALICE, 0, 0) == 0 && wild.penCount(ALICE, 0) == 0);
    }

    function testListedAnimalCanStillEatAndNaturallyExpireDuringProduction() public {
        policy.setMaxLifespan(5000, 600, 0);
        _one();
        _stock(4000, 1);
        _fill();
        _list();
        _ticks(100);
        vm.startPrank(ALICE);
        wild.feedAnimalAt(0, 0);
        vm.stopPrank();
        IAnimalPolicy.View memory fed = policy.animalView(1);
        assert(fed.ready > fed.lastFed && fed.lastFed == fed.born + 100 && fed.expiresAt == fed.born + 600);
        _ticks(500);
        assert(policy.animalView(1).stage == 4);
        vm.startPrank(ALICE);
        vm.expectRevert();
        wild.collectAt(0, 0);
        vm.stopPrank();
        (uint256 price,,,uint256 nonce) = policy.animalSale(1);
        assert(price == 10 ether);
        _deadSale(nonce);
        assert(items.balanceOf(ALICE, 6000) == 0);
    }

    function _deadSale(uint256 nonce) private {
        uint256 beforeSeller = seed.balanceOf(ALICE);
        uint256 beforeBuyer = seed.balanceOf(BOB);
        uint256 beforePool = seed.balanceOf(reserve);
        assert(wild.disposalFee(0) == 2 ether);
        vm.startPrank(BOB);
        seed.approve(address(policy), 12 ether);
        // An ordinary live order and an outdated total must both fail, even
        // when the wallet has enough funds and approved the full amount.
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 0, 12 ether, 0);
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 4, 9 ether, 0);
        assert(livestock.ownerOf(1) == ALICE && seed.balanceOf(BOB) == beforeBuyer);
        assert(seed.balanceOf(reserve) == beforePool && seed.allowance(BOB, address(policy)) == 12 ether);
        policy.buyAnimal(1, nonce, 4, 12 ether, 0);
        vm.expectRevert();
        policy.buyAnimal(1, nonce, 4, 12 ether, 0);
        // The dead individual is delivered, with its voucher still escrowed.
        assert(policy.animalView(1).owner == BOB && policy.animalView(1).stage == 4);
        assert(policy.animalView(1).slot == 3 && items.balanceOf(address(policy), 5000) == 1);
        assert(seed.balanceOf(BOB) == beforeBuyer - 10 ether && seed.balanceOf(reserve) == beforePool + 1 ether);
        assert(seed.allowance(BOB, address(policy)) == 2 ether);
        policy.disposeAnimal(1, 2 ether);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == beforeSeller + 9 ether && seed.balanceOf(BOB) == beforeBuyer - 12 ether);
        assert(seed.balanceOf(reserve) == beforePool + 3 ether && seed.allowance(BOB, address(policy)) == 0);
        _assertRetired();
    }

    function testStarvedBackpackOrderRequiresExplicitDeadQuote() public {
        _one();
        vm.startPrank(ALICE);
        policy.withdrawAnimal(1);
        vm.stopPrank();
        uint256 nonce = _list();
        _ticks(CRITICAL - 1);
        assert(policy.animalView(1).stage == 2);
        _ticks(1);
        assert(policy.animalView(1).stage == 3);
        _ticks(STARVE - CRITICAL - 1);
        assert(policy.animalView(1).stage == 3);
        _ticks(1);
        assert(policy.animalView(1).stage == 4);
        vm.startPrank(ALICE);
        vm.expectRevert();
        livestock.transferFrom(ALICE, BOB, 1);
        vm.stopPrank();
        _deadSale(nonce);
    }
}

contract AnimalCareTest is AnimalLifecycleFixture {
    function testAutomaticMealsStopAtNaturalDeathAndRefundUnusedWheat() public {
        policy.setMaxLifespan(5000, 18_000, 0);
        _one();
        _stock(4000, 4);
        _fill();
        FarmBalance rules = home.balanceRules();
        vm.startPrank(ALICE);
        seed.approve(address(rules), 120 ether);
        rules.unlockFeeder(0, 120);
        wild.feedAnimalAt(0, 0);
        (uint16 available, uint256 revision,) = rules.feedStock(ALICE, 0);
        items.safeTransferFrom(ALICE, address(rules), 4000, 3, abi.encode(uint8(0), revision, available, uint8(1)));
        vm.stopPrank();
        uint256 start = home.gameTick();
        _ticks(9_000);
        IAnimalPolicy.View memory fed = policy.animalView(1);
        assert(fed.stage == 0 && fed.lastFed == start + 9_000 && fed.expiresAt == start + 18_000);
        _ticks(9_000);
        (uint16 left,,) = rules.feedStock(ALICE, 0);
        assert(left == 2 && policy.animalView(1).stage == 4);
        vm.startPrank(ALICE);
        vm.expectRevert();
        wild.feedAnimalAt(0, 0);
        seed.approve(address(policy), 2 ether);
        policy.disposeAnimal(1, 2 ether);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 2 && items.balanceOf(address(rules), 4000) == 0);
        _assertRetired();
    }

    function testDisposalRequiresDeathExactQuoteAndApprovalAndCannotRepeat() public {
        _one();
        uint256 pool = seed.balanceOf(reserve);
        vm.startPrank(ALICE);
        seed.approve(address(policy), 2 ether);
        vm.expectRevert();
        policy.disposeAnimal(1, 2 ether);
        _ticks(STARVE);
        vm.expectRevert();
        wild.clearDeadAnimalAt(0, 0, 2 ether);
        policy.withdrawAnimal(1);
        assert(policy.animalView(1).slot == 3 && policy.animalView(1).stage == 4);
        vm.expectRevert();
        policy.disposeAnimal(1, 3 ether);
        seed.approve(address(policy), 0);
        vm.expectRevert();
        policy.disposeAnimal(1, 2 ether);
        assert(policy.serialAt(ALICE, 0, 0) == 0 && seed.balanceOf(reserve) == pool);
        seed.approve(address(policy), 2 ether);
        policy.disposeAnimal(1, 2 ether);
        vm.expectRevert();
        policy.disposeAnimal(1, 2 ether);
        vm.stopPrank();
        assert(seed.balanceOf(reserve) == pool + 2 ether && seed.allowance(ALICE, address(policy)) == 0);
        _assertRetired();
    }
}

contract IndividualTransferTest is AnimalLifecycleFixture {
    function testOnlyUnlistedAnimalsInBagCanTransferAndNeverRefreshTheirClocks() public {
        _one();
        IAnimalPolicy.View memory birth = policy.animalView(1);
        vm.startPrank(ALICE);
        vm.expectRevert();
        livestock.transferFrom(ALICE, BOB, 1);
        policy.withdrawAnimal(1);
        vm.stopPrank();
        _list();
        _ticks(9000);
        vm.startPrank(ALICE);
        vm.expectRevert();
        livestock.transferFrom(ALICE, BOB, 1);
        policy.cancelAnimal(1);
        livestock.safeTransferFrom(ALICE, BOB, 1);
        vm.stopPrank();
        IAnimalPolicy.View memory nowOwned = policy.animalView(1);
        assert(nowOwned.owner == BOB && nowOwned.stage == 1 && nowOwned.born == birth.born);
        assert(nowOwned.lastFed == birth.lastFed && nowOwned.expiresAt == birth.expiresAt);
        _ticks(STARVE);
        vm.startPrank(BOB);
        livestock.transferFrom(BOB, ALICE, 1);
        vm.stopPrank();
        assert(policy.animalView(1).owner == ALICE && policy.animalView(1).stage == 4);
        assert(policy.animalView(1).born == birth.born && policy.animalView(1).lastFed == birth.lastFed);
    }

    function testVoucherCannotSilentlyRedeemOrOverwriteAnOccupiedSpot() public {
        _prepareFarm(2);
        _adopt(0,LIFE);
        vm.startPrank(ALICE);
        vm.expectRevert();
        items.safeTransferFrom(ALICE,address(policy),5000,1,"");
        vm.expectRevert();
        items.safeTransferFrom(ALICE,address(policy),5000,1,abi.encode(uint8(0),uint8(0),LIFE));
        vm.expectRevert();
        items.safeTransferFrom(ALICE,address(policy),5000,1,abi.encode(uint8(0),uint8(3),LIFE));
        vm.stopPrank();
        assert(policy.liveCount()==1 && items.balanceOf(ALICE,5000)==1 && items.balanceOf(address(policy),5000)==1);
    }
}

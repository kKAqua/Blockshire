// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {NpcFixture} from "./NpcBoard.t.sol";
import {LaunchMarket} from "../../src/Launch.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {Traits} from "../../src/Traits.sol";
import {WishingPool} from "../../src/WishingPool.sol";

/// Track the same balances across admission, quests, both markets and wishes.
/// The only SEED holders in these scenarios are the three players, the pool
/// and, while a paid wish is pending, the wishing contract.
contract ReserveFlowTest is NpcFixture {
    address private constant CAROL = address(0xCA001);
    uint256 private constant WHEAT = 4000;
    Traits.Category private constant CROP = Traits.Category.Crop;
    LaunchMarket private market;
    NpcBoard private board;
    WishingPool private well;

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        market = LaunchMarket(vm.deployCode("Launch.sol:LaunchMarket", abi.encode(game, uint8(100))));
        board = market.launchBoard();
        game.configureRound(address(market), address(board));
        well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game)));
        game.bindWishingPool(address(well));
    }

    function _cash(uint256 pool, uint256 locked, uint256 escrow) private view {
        assert(seed.totalSupply() == 160_000 ether && seed.reservePool() == reserve);
        assert(seed.balanceOf(reserve) == pool && board.reservedRewards() == locked);
        assert(seed.availableReserve() + locked == pool);
        assert(seed.balanceOf(address(well)) == escrow && well.reserveBalance() == pool + escrow);
        uint256 wallets = seed.balanceOf(ALICE) + seed.balanceOf(BOB) + seed.balanceOf(CAROL);
        assert(wallets + pool + escrow == seed.totalSupply());
    }

    function _inventory(uint256 listed, uint256 free, uint256 price) private view {
        (uint256 held, uint256 onSale,) = shop.stock(address(items), WHEAT);
        assert(held == listed && onSale == listed && items.balanceOf(address(shop), WHEAT) == held);
        (, uint256 count, uint256 value, uint256 available) = well.treasury();
        assert(count == held && value == price * count && available == free);
        assert(available + well.reserved() == count);
    }

    function _usage(uint256 sold, uint256 paid) private view {
        (,, uint256 units, uint256 spent, uint256 categorySpent) = shop.pricing(CROP, 1, WHEAT);
        assert(units == sold && spent == paid && categorySpent == paid);
    }

    function _accept(uint256 extra) private returns (NpcBoard.Task memory t) {
        t = _find(board, WHEAT);
        _stock(WHEAT, t.units + extra);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(shop), true);
        items.setApprovalForAll(address(market), true);
        board.acceptAtTerms(t.npcId, t.day, t.units, t.reward);
        vm.stopPrank();
    }

    function _repurchase(uint256 units, uint256 amount, uint64 version) private {
        vm.startPrank(ALICE);
        shop.sellAt(3, address(items), WHEAT, units, amount, version);
        vm.stopPrank();
    }

    function _tradeOne(uint128 offered) private returns (uint256 id) {
        uint64 end = uint64(vm.getBlockNumber() + 1000);
        vm.startPrank(ALICE);
        id = market.listAtFee(address(items), WHEAT, offered, 50 ether, end, 200);
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 50 ether);
        market.buy(id, 1, 50 ether, BOB);
        vm.stopPrank();
        assert(seed.balanceOf(address(market)) == 0 && seed.allowance(BOB, address(market)) == 0);
    }

    function testListedWheatBacksWishesWhileTradingAndQuestDeliveryConserveCashAndStock() public {
        _open();
        _firstEquip(BOB);
        vm.roll(game.activationBlock(BOB) + 271); // Strictly older than 27,000 wish ticks at 100x.
        NpcBoard.Task memory t = _accept(6);
        (,, OfficialStore.Price memory p) = shop.quote(address(items), WHEAT);
        uint256 pool = seed.balanceOf(reserve);
        _cash(pool, t.reward, 0);
        _repurchase(3, 3 * p.buyback, p.version);
        pool -= 3 * p.buyback;
        uint256 order = _tradeOne(2);
        pool += 1 ether;
        assert(market.status(order) == Marketplace.Status.Open);
        _cash(pool, t.reward, 0);

        vm.startPrank(BOB);
        seed.approve(address(well), 5 ether);
        uint256 wish = well.wish(5);
        seed.approve(address(shop), p.sale);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        shop.buyAt(3, address(items), WHEAT, 1, p.sale, p.version);
        vm.stopPrank();
        vm.expectRevert(WishingPool.InvalidStock.selector);
        shop.burnProduce(WHEAT, 1, 3, 3);
        // Only one draw is reserved. All three snapshot units must stay backed.
        _inventory(3, 2, p.sale);
        _cash(pool, t.reward, 5 ether);
        _usage(3, 3 * p.buyback);

        // Two later deposits can leave independently. Neither exit restores quota.
        _repurchase(2, 2 * p.buyback, p.version);
        pool -= 2 * p.buyback;
        assert(market.status(order) == Marketplace.Status.Moved);
        vm.startPrank(BOB);
        shop.buyAt(3, address(items), WHEAT, 1, p.sale, p.version);
        vm.stopPrank();
        pool += p.sale;
        shop.burnProduce(WHEAT, 1, 4, 4);
        _inventory(3, 2, p.sale);
        _usage(5, 5 * p.buyback);
        _cash(pool, t.reward, 5 ether);

        source.deliver(game, (uint256(1) << 255) | wish, 0);
        if (well.resolved() < wish) well.settle();
        if (well.unclaimed() != 0) well.claim(wish);
        pool += 5 ether;
        _inventory(2, 2, p.sale);
        _cash(pool, t.reward, 0);
        uint256 free = seed.availableReserve();
        vm.startPrank(ALICE);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        _cash(pool - t.reward, 0, 0);
        assert(seed.availableReserve() == free);
        _usage(5, 5 * p.buyback);
        uint256 bob = items.balanceOf(BOB, WHEAT);
        assert(bob == 3 && items.balanceOf(ALICE, WHEAT) == 0);
        assert(items.issued(WHEAT) == bob + shop.listed(address(items), WHEAT) + 1 + t.units);
        assert(seed.balanceOf(ALICE) == 1000 ether + 5 * p.buyback + 49 ether + t.reward);
        assert(seed.balanceOf(BOB) == 1000 ether - 50 ether - p.sale - 5 ether);
    }

    function testMarketFeeFundsDeferredGrantWhileQuestSurvivesUtcResetUntilGameExpiry() public {
        _open();
        _firstEquip(BOB);
        uint256 midnight = (clock.getBlockTimestamp() / 1 days + 1) * 1 days;
        clock.warp(midnight - 1);
        NpcBoard.Task memory t = _accept(3);
        (,, OfficialStore.Price memory p) = shop.quote(address(items), WHEAT);
        // Exercise a near-empty reserve using only the real shop payment path.
        // One temporary, high-value purchase leaves the next grant short by one.
        uint128 payout = uint128(seed.availableReserve() - 999 ether);
        shop.setCategoryBudget(CROP, payout);
        shop.setPrice(CROP, 1, WHEAT, payout, payout, true, 1, payout);
        _repurchase(1, payout, p.version + 1);
        _cash(t.reward + 999 ether, t.reward, 0);
        _usage(1, payout);
        usdc.faucet(CAROL, 1e6);
        vm.startPrank(CAROL);
        usdc.approve(address(game), 1e6);
        game.activateAtGrant(usdc, 1e6, 1, 1000 ether);
        vm.stopPrank();
        assert(game.active(CAROL) && usdc.balanceOf(CAROL) == 0 && seed.balanceOf(CAROL) == 0);
        _firstEquip(CAROL);
        assert(game.paidDraw().pendingGrant(CAROL) == 1000 ether && seed.balanceOf(CAROL) == 0);
        _cash(t.reward + 999 ether, t.reward, 0);

        _tradeOne(1);
        _cash(t.reward + 1000 ether, t.reward, 0);
        vm.startPrank(CAROL);
        game.paidDraw().claimGrant();
        vm.stopPrank();
        assert(game.paidDraw().pendingGrant(CAROL) == 0);
        assert(seed.balanceOf(CAROL) == 1000 ether && usdc.balanceOf(CAROL) == 0);
        _cash(t.reward, t.reward, 0);
        shop.setPrice(CROP, 1, WHEAT, p.sale, p.buyback, true, p.dailyUnits, p.dailyBudget);
        shop.setCategoryBudget(CROP, 50_000 ether);
        _usage(1, payout);
        clock.warp(midnight);
        _usage(0, 0);
        _cash(t.reward, t.reward, 0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.sellAt(3, address(items), WHEAT, 1, p.buyback, p.version + 2);
        vm.stopPrank();
        _usage(0, 0);
        _inventory(1, 1, p.sale);
        _cash(t.reward, t.reward, 0);

        clock.warp(midnight + board.TASK_DAYS() * DAY);
        _cash(t.reward, 0, 0);
        _repurchase(1, p.buyback, p.version + 2);
        _cash(t.reward - p.buyback, 0, 0);
        _inventory(2, 2, p.sale);
        _usage(1, p.buyback);
        assert(items.balanceOf(ALICE, WHEAT) == t.units && items.balanceOf(BOB, WHEAT) == 1);
        assert(seed.totalSupply() == 160_000 ether);
    }
}

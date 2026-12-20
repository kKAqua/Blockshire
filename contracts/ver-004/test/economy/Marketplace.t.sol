// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MarketScenario, Marketplace} from "../MarketScenario.sol";
import {EconomyFixture} from "./Economy.t.sol";
import {WishingPool} from "../../src/WishingPool.sol";

interface EventCheck {
    function expectEmit(bool, bool, bool, bool, address) external;
}

contract MarketplaceTest is MarketScenario {
    event log_named_uint(string key, uint256 val);
    event Filled(
        uint256 indexed id,
        address indexed seller,
        address indexed buyer,
        address recipient,
        uint128 units,
        uint256 paid,
        uint256 fee,
        uint128 remaining
    );

    function testWhitePaperWheatTrade() public {
        _wheat(ALICE, 34);
        uint256 id = _offer(4000, 100, 3 ether);
        assert(market.status(id) == Marketplace.Status.Open && items.balanceOf(ALICE, 4000) == 102);
        assert(items.balanceOf(address(market), 4000) == 0);
        (uint256 paid, uint256 fee, uint256 proceeds) = market.quote(id, 40);
        assert(paid == 120 ether && fee == 2.4 ether && proceeds == 117.6 ether);
        uint256 saleStart = seed.balanceOf(ALICE);
        uint256 treasuryStart = seed.balanceOf(treasury);
        _allow(BOB, paid);
        vm.startPrank(BOB);
        EventCheck(address(vm)).expectEmit(true, true, true, true, address(market));
        emit Filled(id, ALICE, BOB, BOB, 40, 120 ether, 2.4 ether, 60);
        market.buy(id, 40, paid, BOB);
        vm.stopPrank();
        assert(seed.balanceOf(BOB) == 880 ether && seed.balanceOf(ALICE) == 947.6 ether);
        assert(seed.balanceOf(ALICE) == saleStart + proceeds && seed.balanceOf(treasury) == treasuryStart + fee);
        assert(items.balanceOf(BOB, 4000) == 40 && items.balanceOf(ALICE, 4000) == 62);
        assert(market.order(id).remaining == 60 && market.status(id) == Marketplace.Status.Open);
        assert(seed.balanceOf(address(market)) == 0 && seed.allowance(BOB, address(market)) == 0);
        emit log_named_uint("Wheat delivered", items.balanceOf(BOB, 4000));
        emit log_named_uint("Buyer paid (milli-SEED)", paid / 1e15);
        emit log_named_uint("Seller received (milli-SEED)", proceeds / 1e15);
        emit log_named_uint("Treasury fee (milli-SEED)", fee / 1e15);
        emit log_named_uint("Remainder before cancellation", market.order(id).remaining);
        vm.startPrank(ALICE);
        market.cancel(id);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Cancelled && market.order(id).remaining == 60);
        vm.startPrank(BOB);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(id, 1, 3 ether, BOB);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 62);
    }

    function testTwoBuyersAndGiftDelivery() public {
        _wheat(ALICE, 2);
        uint256 id = _offer(4000, 6, 1 ether);
        _allow(BOB, 3 ether);
        _allow(CAROL, 3 ether);
        vm.startPrank(BOB);
        market.buy(id, 3, 3 ether, CAROL);
        vm.stopPrank();
        vm.startPrank(CAROL);
        vm.expectRevert(Marketplace.InvalidQuantity.selector);
        market.buy(id, 4, 4 ether, CAROL);
        market.buy(id, 3, 3 ether, CAROL);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Filled && market.order(id).remaining == 0);
        assert(items.balanceOf(CAROL, 4000) == 6 && items.balanceOf(BOB, 4000) == 0);
        vm.startPrank(ALICE);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.cancel(id);
        vm.stopPrank();
    }

    function testRejectUnapprovedUnknownInvalidAndDuplicateListing() public {
        _wheat(ALICE, 1);
        uint64 end = _expiry();
        uint64 nowBlock = uint64(vm.getBlockNumber());
        vm.expectRevert(Marketplace.Inactive.selector);
        market.list(address(items), 4000, 1, 50, end);
        vm.startPrank(ALICE);
        vm.expectRevert(Marketplace.UnknownAsset.selector);
        market.list(address(seed), 4000, 1, 50, end);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(items), 4000, 0, 50, end);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(items), 4000, 1, 0, end);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(items), 4000, 1, 50, nowBlock);
        vm.expectRevert(Marketplace.InsufficientInventory.selector);
        market.list(address(items), 4000, 4, 50, end);
        vm.expectRevert(Marketplace.MissingApproval.selector);
        market.list(address(items), 4000, 1, 50, end);
        items.setApprovalForAll(address(market), true);
        uint256 id = market.list(address(items), 4000, 1, 50, end);
        vm.expectRevert(Marketplace.AlreadyListed.selector);
        market.list(address(items), 4000, 1, 51, end);
        assert(market.orderCount() == 1 && market.latest(ALICE, address(items), 4000) == id);
        vm.stopPrank();
    }

    function testBuyerLimitsAndSellerOnlyCancellation() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 3, 3 ether);
        vm.expectRevert(Marketplace.Inactive.selector);
        market.buy(id, 1, 3 ether, BOB);
        vm.startPrank(BOB);
        vm.expectRevert(Marketplace.NotSeller.selector);
        market.cancel(id);
        vm.expectRevert(Marketplace.InvalidQuantity.selector);
        market.buy(id, 0, 3 ether, BOB);
        vm.expectRevert(Marketplace.PriceLimit.selector);
        market.buy(id, 1, 3 ether - 1, BOB);
        vm.expectRevert(Marketplace.InvalidRecipient.selector);
        market.buy(id, 1, 3 ether, address(0));
        vm.expectRevert(Marketplace.InvalidRecipient.selector);
        market.buy(id, 1, 3 ether, ALICE);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(Marketplace.InvalidRecipient.selector);
        market.buy(id, 1, 3 ether, BOB);
        vm.stopPrank();
        assert(market.order(id).remaining == 3 && items.balanceOf(ALICE, 4000) == 3);
    }

    function testSecondPaymentFailureRollsBackFirstPayment() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 1, 100 ether);
        _allow(BOB, 98 ether);
        vm.startPrank(BOB);
        vm.expectRevert();
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        assert(seed.allowance(BOB, address(market)) == 98 ether && seed.balanceOf(BOB) == 1000 ether);
        assert(seed.balanceOf(ALICE) == 995 ether && seed.balanceOf(treasury) == 5 ether);
        assert(market.order(id).remaining == 1 && market.status(id) == Marketplace.Status.Open);
        assert(items.balanceOf(ALICE, 4000) == 3);
    }

    function testExactExpiryAndRelistWithNewId() public {
        _wheat(ALICE, 1);
        uint256 first = _offer(4000, 3, 1 ether);
        uint64 expiry = market.order(first).expiry;
        _allow(BOB, 3 ether);
        vm.startPrank(BOB);
        vm.roll(expiry - 1);
        market.buy(first, 1, 1 ether, BOB);
        vm.roll(expiry);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(first, 1, 1 ether, BOB);
        vm.stopPrank();
        uint256 second = _offer(4000, 2, 2 ether);
        assert(first + 1 == second && market.status(first) == Marketplace.Status.Expired);
        assert(market.order(first).remaining == 2 && market.order(second).unitPrice == 2 ether);
    }

    function testSellerRevocationStopsBuysAndAllowsCancellation() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 2, 1 ether);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), false);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Unapproved);
        vm.startPrank(BOB);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(id, 1, 1 ether, BOB);
        vm.stopPrank();
        vm.startPrank(ALICE);
        market.cancel(id);
        items.setApprovalForAll(address(market), true);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Cancelled);
    }

    function testConsumedOrReturnedInventoryCannotReviveOrder() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 3, 1 ether);
        vm.startPrank(ALICE);
        items.safeTransferFrom(ALICE, BOB, 4000, 1, "");
        vm.stopPrank();
        vm.startPrank(BOB);
        items.safeTransferFrom(BOB, ALICE, 4000, 1, "");
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(id, 1, 1 ether, BOB);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Moved && items.balanceOf(ALICE, 4000) == 3);
        uint256 next = _offer(4000, 3, 1 ether);
        game.treasury().withdraw(seed, address(home), 2 ether);
        vm.startPrank(ALICE);
        home.redeem(0, 1);
        vm.stopPrank();
        assert(market.status(next) == Marketplace.Status.Moved);
    }

    function testBoundedOrderPagesIncludeHistory() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 3, 1 ether);
        vm.startPrank(ALICE);
        market.cancel(id);
        vm.stopPrank();
        _offer(4000, 2, 2 ether);
        (Marketplace.Order[] memory rows, Marketplace.Status[] memory states) = market.page(1, 50);
        assert(rows.length == 2 && states[0] == Marketplace.Status.Cancelled && states[1] == Marketplace.Status.Open);
        assert(rows[1].quantity == 2 && rows[1].seller == ALICE);
        (rows, states) = market.page(3, 1);
        assert(rows.length == 0 && states.length == 0 && market.status(0) == Marketplace.Status.Unknown);
        vm.expectRevert(Marketplace.InvalidPage.selector);
        market.page(1, 51);
        vm.expectRevert(Marketplace.InvalidPage.selector);
        market.page(0, 1);
        vm.expectRevert(Marketplace.InvalidPage.selector);
        market.page(1, 0);
    }

    function testFuzzPartialFillsPreserveExactCumulativeFee(uint96 rawPrice, uint8 split) public {
        uint128 price = uint128(uint256(rawPrice) % (100 ether - 49)) + 50;
        uint128 part = uint128(split % 5) + 1;
        _wheat(ALICE, 2);
        uint256 id = _offer(4000, 6, price);
        uint256 total = uint256(price) * 6;
        _allow(BOB, total);
        vm.startPrank(BOB);
        market.buy(id, part, total, BOB);
        market.buy(id, 6 - part, total, BOB);
        vm.stopPrank();
        assert(seed.balanceOf(treasury) == 10 ether + total / 50);
        assert(seed.balanceOf(ALICE) == 990 ether + total - total / 50);
        assert(seed.balanceOf(BOB) == 1000 ether - total);
        assert(seed.balanceOf(address(market)) == 0 && market.status(id) == Marketplace.Status.Filled);
    }

    function testEveryUnitMustPayTheTreasuryAtItsLockedRate() public {
        _wheat(ALICE, 1);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.setFee(0, 0);
        assert(market.FEE_BPS() == 200 && market.feeRevision() == 0);
        uint64 end = _expiry();
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), true);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(items), 4000, 1, 1, end);
        // A batch that earns a fee as a whole must still be safe to split.
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.listAtFee(address(items), 4000, 3, 49, end, 200);
        uint256 id = market.list(address(items), 4000, 3, 50, end);
        vm.stopPrank();
        market.setFee(1, 0);
        (, uint256 fee,) = market.quote(id, 1);
        assert(fee == 1 && market.orderFeeBps(id) == 200);
        vm.startPrank(ALICE);
        market.cancel(id);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(items), 4000, 1, 9999, end);
        id = market.listAtFee(address(items), 4000, 1, 10000, end, 1);
        vm.stopPrank();
        (, fee,) = market.quote(id, 1);
        assert(fee == 1 && market.orderFeeBps(id) == 1);
    }

    function testFeeRoundingAtOneSmallestSeedUnit() public {
        _wheat(ALICE, 17);
        uint256 id = _offer(4000, 51, 51);
        _allow(BOB, 2601);
        vm.startPrank(BOB);
        market.buy(id, 49, 2499, BOB);
        assert(seed.balanceOf(treasury) == 85 ether + 49);
        (uint256 cost, uint256 fee, uint256 net) = market.quote(id, 1);
        assert(cost == 51 && fee == 2 && net == 49);
        market.buy(id, 1, 51, BOB);
        (, fee, net) = market.quote(id, 1);
        assert(fee == 1 && net == 50);
        market.buy(id, 1, 51, BOB);
        vm.stopPrank();
        assert(seed.balanceOf(treasury) == 85 ether + 52 && seed.balanceOf(ALICE) == 915 ether + 2549);
        assert(seed.balanceOf(BOB) == 1000 ether - 2601 && market.status(id) == Marketplace.Status.Filled);
    }

    function testRevocationIsAPauseUnlessSellerCancels() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 3, 2 ether);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), false);
        assert(market.status(id) == Marketplace.Status.Unapproved);
        items.setApprovalForAll(address(market), true);
        assert(market.status(id) == Marketplace.Status.Open);
        market.cancel(id);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Cancelled);
    }
}

contract MarketplaceTreasuryTest is EconomyFixture {
    WishingPool well;

    function _beforeOpen() internal override {
        _configureRound(10);
        well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game)));
        game.bindWishingPool(address(well));
    }

    function testOneHundredSeedTradeUpdatesThePlazaTreasury() public {
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        _grantStock(items, ALICE, 4000, 1);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), true);
        uint256 id = market.listAtFee(address(items), 4000, 1, 100 ether, uint64(block.number + 500), 200);
        vm.stopPrank();
        (uint256 beforeTotal,,,) = well.treasury();
        uint256 beforeVault = seed.balanceOf(address(game.treasury()));
        uint256 beforeSeller = seed.balanceOf(ALICE);
        uint256 beforeBuyer = seed.balanceOf(BOB);
        vm.startPrank(BOB);
        seed.approve(address(market), 100 ether);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        (uint256 afterTotal,,,) = well.treasury();
        assert(seed.balanceOf(BOB) == beforeBuyer - 100 ether && items.balanceOf(BOB, 4000) == 1);
        assert(seed.balanceOf(ALICE) == beforeSeller + 98 ether);
        assert(seed.balanceOf(address(game.treasury())) == beforeVault + 2 ether);
        assert(afterTotal == beforeTotal + 2 ether && seed.balanceOf(address(market)) == 0);
    }
}

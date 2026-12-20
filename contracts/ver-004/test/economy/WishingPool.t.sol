// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {WishingPool} from "../../src/WishingPool.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {Genesis} from "../../src/Genesis.sol";

contract WishRecipient {
    bool public accepts;
    function enable() external { accepts = true; }
    function onERC721Received(address, address, uint256, bytes calldata) external view returns (bytes4) {
        require(accepts);
        return this.onERC721Received.selector;
    }
}

contract WishingPoolTest is EconomyFixture {
    WishingPool well;
    RoundPolicy policy;
    uint256 constant FLAG = 1 << 255;
    address houses;
    address actors;

    function _beforeOpen() internal override {
        (policy,) = _configureRound(10);
        well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game)));
        game.bindWishingPool(address(well));
        houses = address(home.houses());
        actors = address(home.characters());
    }

    function _fund(address player, uint8 amount) private {
        vm.startPrank(player);
        seed.approve(address(well), uint256(amount) * 1 ether);
        vm.stopPrank();
    }

    function _submit(address player, uint8 amount) private returns (uint256 id) {
        _fund(player, amount);
        vm.startPrank(player);
        id = well.wish(amount);
        vm.stopPrank();
        assert(source.requested(address(game), FLAG | id));
    }

    function _age() private {
        vm.roll(game.activationBlock(ALICE) + 2701);
    }

    function _house() private {
        ctrl.mintStock(HOUSE, 1, 0);
        shop.allocateWishes(houses, 0, 1);
    }

    function testStrictMonthAcrossSpeedChangesAndInactiveAccounts() public {
        _house();
        uint256 start = game.activationBlock(ALICE);
        vm.roll(start + 2000);
        policy.setSpeed(5, 0);
        vm.roll(start + 3400);
        (bool active, uint256 age,,) = well.status(ALICE);
        assert(active && age == 27000);
        vm.startPrank(ALICE);
        vm.expectRevert(WishingPool.Ineligible.selector);
        well.wish(1);
        vm.stopPrank();
        vm.roll(start + 3401);
        vm.startPrank(address(123));
        vm.expectRevert(WishingPool.Ineligible.selector);
        well.wish(1);
        vm.stopPrank();
        uint256 id = _submit(ALICE, 1);
        source.deliver(game, FLAG | id, 0);
        assert(home.houses().balanceOf(ALICE, 0) == 1);
        assert(seed.balanceOf(reserve) == 160001 ether);
    }

    function testNoPaymentForInvalidAmountsMissingStockPauseOrFailedApproval() public {
        _age();
        _fund(ALICE, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(WishingPool.InvalidAmount.selector);
        well.wish(2);
        vm.expectRevert(WishingPool.Unavailable.selector);
        well.wish(5);
        vm.stopPrank();
        _house();
        policy.setPaused(4, true);
        vm.startPrank(ALICE);
        vm.expectRevert();
        well.wish(1);
        vm.stopPrank();
        policy.setPaused(4, false);
        vm.startPrank(ALICE);
        vm.expectRevert();
        well.wish(10);
        vm.stopPrank();
        assert(seed.balanceOf(reserve) == 160000 ether && well.available() == 1 && well.requested() == 0);
    }

    function testPricingSnapshotAndFifoAcrossReverseCallbacks() public {
        _age();
        _house();
        ctrl.mintStock(CHARACTER, 1, 0);
        shop.allocateWishes(actors, 0, 1);
        shop.setPrice(CHARACTER, 1, 0, 20 ether, 1 ether, false, 0, 0);
        (uint256 balance, uint256 count, uint256 value, uint256 available) = well.treasury();
        assert(balance == 160000 ether && count == 2 && value == 21 ether && available == 2);
        uint256 first = _submit(ALICE, 5);
        vm.startPrank(ALICE);
        vm.expectRevert(WishingPool.Ineligible.selector);
        well.wish(5);
        vm.stopPrank();
        uint256 second = _submit(BOB, 10);
        assert(well.available() == 0);
        shop.setPrice(CHARACTER, 1, 0, 1 ether, 1 ether, false, 0, 0);
        assert(well.snapshotPrice(first, 1) == 20 ether);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        well.returnStock(0, houses, 0, 1);
        source.deliver(game, FLAG | second, 0);
        assert(well.resolved() == 0 && well.received(second));
        policy.setPaused(4, true);
        // 0.25e18 modulo (0.2e18 + 1e36 / 24e18) lands on the house
        // at the original price. At the edited price it would land on the actor.
        source.deliver(game, FLAG | first, 25e16);
        assert(well.resolved() == 2 && home.characters().ownerOf(0) == BOB);
        assert(home.houses().balanceOf(ALICE, 0) == 1);
        assert(seed.balanceOf(reserve) == 160015 ether);
        vm.expectRevert(WishingPool.NotReady.selector);
        source.deliver(game, FLAG | first, 0);
        vm.expectRevert(WishingPool.NotReady.selector);
        well.claim(second);
        (, count, value, available) = well.treasury();
        assert(count == 0 && value == 0 && available == 0);
    }

    function testListedStockTreasuryPagesAndReturnToStore() public {
        ctrl.mintStock(HOUSE, 1, 0);
        ctrl.mintStock(HOUSE, 1, 0);
        shop.list(houses, 0, 1);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.allocateWishes(houses, 0, 2);
        shop.allocateWishes(houses, 0, 1);
        (uint256 count, uint256 value, uint256 next) = well.inventoryPage(0, 14);
        assert(count == 2 && value == 2 ether && next == 14);
        (count, value, next) = well.inventoryPage(next, 200);
        assert(count == 0 && value == 0 && next == 0);
        well.returnStock(0, houses, 0, 1);
        assert(home.houses().balanceOf(address(shop), 0) == 2 && shop.listed(houses, 0) == 1);
        assert(well.available() == 0);
    }

    function testRetryOneOriginalAwardAfterReceiverRefusal() public {
        WishRecipient receiver = new WishRecipient();
        _activate(address(receiver));
        _age();
        ctrl.mintStock(CHARACTER, 1, 0);
        shop.allocateWishes(actors, 0, 1);
        uint256 id = _submit(address(receiver), 10);
        source.deliver(game, FLAG | id, 0);
        (,, uint256 pending, bool claimable) = well.status(address(receiver));
        assert(pending == id && claimable && well.available() == 0);
        (, uint256 count,,) = well.treasury();
        assert(count == 0 && well.assigned(actors, 0) == 1);
        receiver.enable();
        well.claim(id);
        assert(home.characters().ownerOf(0) == address(receiver) && well.assigned(actors, 0) == 0);
        assert(source.deliveriesRequested(address(game), FLAG | id) == 1);
    }

    function testPriceAndPledgeMonotonicityAndAuthentication() public {
        uint256 cheap = well.weight(1 ether, 1);
        uint256 rare = well.weight(100 ether, 1);
        assert(rare < cheap && well.weight(100 ether, 10) < well.weight(1 ether, 10));
        assert(well.weight(100 ether, 5) * cheap > well.weight(1 ether, 5) * rare);
        assert(well.weight(100 ether, 10) * well.weight(1 ether, 5) > well.weight(100 ether, 5) * well.weight(1 ether, 10));
        vm.expectRevert(Genesis.Unavailable.selector);
        game.bindWishingPool(address(well));
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestWish(1);
        vm.expectRevert(WishingPool.Unauthorized.selector);
        well.fulfill(1, 0);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {WishingPool} from "../../src/WishingPool.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {MintController} from "../../src/MintController.sol";
import {Traits} from "../../src/Traits.sol";

import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";

interface WishVM {
    function mockCall(address target, bytes calldata data, bytes calldata result) external;
}

contract WishRecipient is ERC1155Holder {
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
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
        houses = address(home.houses());
        actors = address(home.characters());
    }

    // Keep the founder pool untouched for tests awarding founder #0.
    function _afterOpen() internal override {
        _earn(ALICE, 1000 ether);
        _earn(BOB, 1000 ether);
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

    function _receiveHouse(uint256 id, address player, uint256 token) private {
        (address winner,, uint8 state, address asset, uint256 serial,) = well.wishes(id);
        assert(winner == player && asset == houses && serial == token);
        if (state == 2) {
            assert(well.assigned(houses, token) == 1 && home.houses().ownerOf(token) == address(well));
            well.claim(id);
        } else assert(state == 3);
        assert(home.houses().ownerOf(token) == player && well.assigned(houses, token) == 0);
        uint256 copies = home.houses().balanceOf(player);
        assert(well.furniture().worn(player, 1001) == copies && well.furniture().worn(player, 1002) == copies);
    }

    function _house() private {
        ctrl.mintStock(HOUSE, 1, 0);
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
        _receiveHouse(id, ALICE, 0);
        assert(home.houses().balanceOf(ALICE) == 1);
        assert(seed.balanceOf(reserve) == 158001 ether);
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
        assert(seed.balanceOf(reserve) == 158000 ether && well.available() == 1 && well.requested() == 0);
    }

    function testPricingSnapshotAndFifoAcrossReverseCallbacks() public {
        _age();
        _house();
        ctrl.mintStock(CHARACTER, 1, 0);
        shop.setPrice(HOUSE, 1, 0, 1 ether, 1 ether, false, 0, 0);
        shop.setPrice(CHARACTER, 1, 0, 20 ether, 1 ether, false, 0, 0);
        (uint256 balance, uint256 count, uint256 value, uint256 available) = well.treasury();
        assert(balance == 158000 ether && count == 2 && value == 21 ether && available == 2);
        uint256 first = _submit(ALICE, 5);
        vm.startPrank(ALICE);
        vm.expectRevert(WishingPool.Ineligible.selector);
        well.wish(5);
        vm.stopPrank();
        uint256 second = _submit(BOB, 10);
        assert(well.available() == 0);
        shop.setPrice(CHARACTER, 1, 0, 1 ether, 1 ether, false, 0, 0);
        assert(well.snapshotPrice(first, 0) == 20 ether);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        well.checkOutflow(houses, 0, 1);
        source.deliver(game, FLAG | second, 0);
        assert(well.resolved() == 0 && well.received(second));
        policy.setPaused(4, true);
        // The original character weight is below 0.1e18, the edited one above it.
        source.deliver(game, FLAG | first, 1e17);
        assert(well.resolved() == second);
        _receiveHouse(first, ALICE, 0);
        if (well.assigned(actors, 0) == 1) well.claim(second);
        assert(well.resolved() == 2 && home.characters().ownerOf(0) == BOB);
        assert(home.houses().balanceOf(ALICE) == 1);
        assert(seed.balanceOf(reserve) == 158015 ether);
        vm.expectRevert(WishingPool.NotReady.selector);
        source.deliver(game, FLAG | first, 0);
        vm.expectRevert(WishingPool.NotReady.selector);
        well.claim(second);
        (, count, value, available) = well.treasury();
        assert(count == 0 && value == 0 && available == 0);
    }

    function testListedStockTreasuryPagesAndAutomaticDelisting() public {
        _age();
        ctrl.mintStock(HOUSE, 1, 0);
        ctrl.mintStock(HOUSE, 1, 0);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.list(houses, 0, 2);
        shop.list(houses, 0, 1);
        shop.list(houses, 1, 1);
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.releaseWish(houses, 0);
        (uint256 count, uint256 value, uint256 next) = well.inventoryPage(0, 14);
        assert(count == 1 && value == 1000 ether && next == 14);
        (count, value, next) = well.inventoryPage(next, 200);
        assert(count == 1 && value == 1000 ether && next == 0);
        uint256 id = _submit(ALICE, 10);
        source.deliver(game, FLAG | id, 0);
        _receiveHouse(id, ALICE, 0);
        assert(home.houses().ownerOf(1) == address(shop) && shop.listed(houses, 1) == 1);
        assert(shop.listed(houses, 0) == 0 && home.houses().ownerOf(0) == ALICE);
        assert(home.houses().balanceOf(ALICE) == 1 && well.available() == 1);
    }

    function testAllFiveTreasuryAddressesCountPhysicalUnitsAtCurrentSalePrice() public {
        // Direct transfers to the two currency treasuries bypass receiver hooks.
        // Both must be valued and eligible without any administrator action.
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.Character, 1);
        address fees = address(game.treasury());
        vm.startPrank(ALICE);
        home.characters().transferFrom(ALICE, fees, 0);
        seed.transfer(fees, 3 ether);
        seed.transfer(reserve, 2 ether);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.characters().transferFrom(BOB, reserve, 1);
        vm.stopPrank();
        shop.setPrice(CHARACTER, 1, 0, 50 ether, 1 ether, false, 0, 0);
        shop.setPrice(CHARACTER, 1, 1, 80 ether, 1 ether, false, 0, 0);
        // Five logical routes, one physical vault. Deposits must not multiply
        // by the number of role names, even with buybacks disabled.
        for (uint8 i; i < 4; ++i) {
            assert(ctrl.vault(Traits.Category(i)) == ctrl.vault(ITEM));
            _grantStock(items, address(ctrl.vault(Traits.Category(i))), 4000, 2);
        }
        _grantStock(items, address(ctrl.vault(ITEM)), 4000, 2);
        _grantStock(items, address(well), 4000, 1);
        shop.setPrice(Traits.Category.Crop, 1, 4000, 3 ether, 1 ether, false, 0, 0);

        _house();
        ctrl.mintStock(HOUSE, 1, 0);
        shop.list(houses, 0, 1);
        shop.setPrice(HOUSE, 1, 0, 5 ether, 1 ether, false, 0, 0);
        (uint256 balance, uint256 count, uint256 value, uint256 free) = well.treasury();
        assert(balance == 158005 ether);
        assert(count == 15 && value == 173 ether && free == 15);
        // Moving a lot between vaults leaves the total intact. Changing an
        // official sale price updates every unit, even if it cannot be drawn.
        ctrl.vault(ITEM).forward(address(items), 4000, 2);
        shop.setPrice(Traits.Category.Crop, 1, 4000, 4 ether, 1 ether, false, 0, 0);
        (, count, value, free) = well.treasury();
        assert(count == 15 && value == 184 ether && free == 15);
        _age();
        uint256 id = _submit(ALICE, 1);
        source.deliver(game, FLAG | id, 0);
        assert(home.characters().ownerOf(0) == ALICE);
        id = _submit(BOB, 1);
        source.deliver(game, FLAG | id, 0);
        assert(home.characters().ownerOf(1) == BOB);
    }

    function testRecipeStockCanWinAndOnlyExcessCanLeaveStore() public {
        _age();
        _grantStock(items, address(ctrl.vault(ITEM)), 4000, 1);
        uint256 id = _submit(ALICE, 1);
        source.deliver(game, FLAG | id, 0);
        assert(items.balanceOf(ALICE, 4000) == 1 && well.available() == 0);
        vm.startPrank(address(home));
        items.issue(address(shop), 4000, 1, Inventory.Route.OfficialStock);
        vm.stopPrank();
        id = _submit(BOB, 5);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        shop.burnProduce(4000, 1, 1, 0);
        vm.startPrank(address(home));
        items.issue(address(shop), 4000, 1, Inventory.Route.OfficialStock);
        vm.stopPrank();
        shop.burnProduce(4000, 1, 2, 0);
        source.deliver(game, FLAG | id, 0);
        assert(items.balanceOf(BOB, 4000) == 1);
    }

    function _relayHeight(uint256 id, uint256 height) private {
        WishVM cheat = WishVM(address(vm));
        cheat.mockCall(address(source), abi.encodeWithSignature("vrfId(address,uint256)",address(game), FLAG | id), abi.encode(id));
        cheat.mockCall(address(source), abi.encodeWithSignature("receivedBlock(uint256)",id), abi.encode(height));
    }

    function testLateWordRefundAndOnTimeCachedWordCannotBeDiscarded() public {
        _age();
        _house();
        uint256 id = _submit(ALICE, 5);
        uint256 end = vm.getBlockNumber() + 1800;
        vm.roll(end + 1);
        _relayHeight(id, end + 1);
        assert(well.expired(id));
        well.settle();
        source.deliver(game, FLAG | id, 0);
        assert(seed.balanceOf(ALICE) == 1000 ether && well.available() == 1 && well.resolved() == id);
        id = _submit(BOB, 10);
        end = vm.getBlockNumber() + 1800;
        _relayHeight(id, end);
        vm.roll(end + 20);
        assert(!well.expired(id));
        vm.expectRevert(WishingPool.NotReady.selector);
        well.settle();
        source.deliver(game, FLAG | id, 0);
        _receiveHouse(id, BOB, 0);
        assert(home.houses().balanceOf(BOB) == 1);
    }

    function testPagedSnapshotIncludesMoreThanThirtyTwoLotsBeforeRequestingRandomness() public {
        _age();
        vm.startPrank(address(home));
        for (uint256 i; i < 16; ++i) {
            items.issue(address(shop), 3000+i, 1, Inventory.Route.OfficialStock);
            items.issue(address(shop), 4000+i, 1, Inventory.Route.OfficialStock);
            if (i < 11) {
                items.issue(address(shop), 5000+i, 1, Inventory.Route.OfficialStock);
                items.issue(address(shop), 6000+i, 1, Inventory.Route.OfficialStock);
            }
        }
        for (uint256 i; i < 3; ++i) home.items().issue(address(shop), 7000+i, 1, Inventory.Route.OfficialStock);
        vm.stopPrank();
        _fund(ALICE, 1);
        vm.startPrank(ALICE);
        uint256 id = well.wish(1);
        vm.stopPrank();
        assert(well.needsSnapshot(id) && !source.requested(address(game), FLAG | id));
        well.settle();
        assert(!well.needsSnapshot(id) && source.requested(address(game), FLAG | id));
        assert(well.snapshotPrice(id, 56) > 0);
        source.deliver(game, FLAG | id, 0);
        if (well.resolved() < id) well.settle();
        assert(well.resolved() == id && well.available() == 56);
    }

    function testRetryOneOriginalAwardAfterReceiverRefusal() public {
        WishRecipient receiver = new WishRecipient();
        _activate(address(receiver));
        _earn(address(receiver), 10 ether);
        _age();
        ctrl.mintStock(CHARACTER, 1, 0);
        uint256 id = _submit(address(receiver), 10);
        source.deliver(game, FLAG | id, 0);
        (,, uint256 pending, bool claimable) = well.status(address(receiver));
        assert(pending == id && claimable && well.available() == 0);
        (, uint256 count, uint256 value, uint256 free) = well.treasury();
        assert(count == 1 && value == 8000 ether && free == 0 && well.assigned(actors, 0) == 1);
        vm.expectRevert();
        well.claim(id);
        assert(well.assigned(actors, 0) == 1 && home.characters().ownerOf(0) == address(well));
        receiver.enable();
        well.claim(id);
        assert(home.characters().ownerOf(0) == address(receiver) && well.assigned(actors, 0) == 0);
        assert(well.wardrobe().worn(address(receiver), 3) == 1);
        (, count, value, free) = well.treasury();
        assert(count == 0 && value == 0 && free == 0);
        assert(source.deliveriesRequested(address(game), FLAG | id) == 1);
    }

    function testAllPledgesShareOneSlotAcrossSpeedChangesAndResetAtBoundary() public {
        _age();
        _house();
        _house();
        (uint256 period, uint256 left, uint256 used, uint256 limit, uint256 issued, uint256 cap) = well.quota(ALICE);
        assert(period == 1 && left == 26990 && used == 0 && limit == 1 && issued == 0 && cap == 13);
        uint256 id = _submit(ALICE, 1);
        source.deliver(game, FLAG | id, 0);
        _receiveHouse(id, ALICE, 0);
        policy.setSpeed(5, 0);
        vm.roll(vm.getBlockNumber() + left / 5 - 1);
        (period, left, used,, issued,) = well.quota(ALICE);
        assert(period == 1 && left == 5 && used == 1 && issued == 1);
        _fund(ALICE, 10);
        vm.startPrank(ALICE);
        vm.expectRevert(WishingPool.MonthlyLimit.selector);
        well.wish(10);
        vm.stopPrank();
        assert(well.requested() == 1 && seed.balanceOf(ALICE) == 999 ether);
        vm.roll(vm.getBlockNumber() + 1);
        (period, left, used,, issued,) = well.quota(ALICE);
        assert(period == 2 && left == 27000 && used == 0 && issued == 0);
        id = _submit(ALICE, 10);
        source.deliver(game, FLAG | id, 0);
        _receiveHouse(id, ALICE, 1);
        assert(well.monthlyTotal(1) == 1 && well.monthlyTotal(2) == 1);
    }

    function testOwnerLimitsApplyToPendingAndKeepPriorUsage() public {
        _age();
        _house();
        _house();
        vm.startPrank(BOB);
        vm.expectRevert(RoundPolicy.Unauthorized.selector);
        policy.setWishLimits(2, 1, 0);
        vm.stopPrank();
        vm.expectRevert(RoundPolicy.InvalidWishLimit.selector);
        policy.setWishLimits(0, 1, 0);
        policy.setWishLimits(2, 1, 0);
        vm.expectRevert(RoundPolicy.StaleWishLimits.selector);
        policy.setWishLimits(2, 0, 0);
        uint256 id = _submit(ALICE, 1);
        _fund(BOB, 5);
        vm.startPrank(BOB);
        vm.expectRevert(WishingPool.MonthlyLimit.selector);
        well.wish(5);
        vm.stopPrank();
        policy.setWishLimits(2, 0, 1);
        source.deliver(game, FLAG | id, 0);
        _receiveHouse(id, ALICE, 0);
        id = _submit(ALICE, 5);
        policy.setWishLimits(1, 1, 2);
        source.deliver(game, FLAG | id, 0);
        _receiveHouse(id, ALICE, 1);
        assert(well.monthlyUsage(1, ALICE) == 2 && well.monthlyTotal(1) == 2);
        assert(home.houses().balanceOf(ALICE) == 2 && seed.balanceOf(BOB) == 1000 ether);
    }

    function testTimeoutReleasesOnlyOriginalPeriod() public {
        vm.roll(game.activationBlock(ALICE) + 5399);
        _house();
        _house();
        uint256 id = _submit(ALICE, 5);
        _relayHeight(id, 0);
        vm.roll(vm.getBlockNumber() + 1801);
        uint256 second = _submit(BOB, 10);
        well.settle();
        assert(well.monthlyTotal(1) == 0 && well.monthlyUsage(1, ALICE) == 0);
        assert(well.monthlyTotal(2) == 1 && seed.balanceOf(ALICE) == 1000 ether);
        source.deliver(game, FLAG | second, 0);
        assert(well.available() == 1);
    }

    function testEmptyLaterPageAndRevokedApprovalNeverChargeOrConsumeQuota() public {
        _age();
        WishVM(address(vm)).mockCall(actors, abi.encodeWithSignature("nextCharacter()"), abi.encode(uint256(150)));
        for (uint256 pass; pass < 2; ++pass) {
            if (pass == 1) _house();
            _fund(ALICE, 5);
            vm.startPrank(ALICE);
            uint256 id = well.wish(5);
            if (pass == 1) seed.approve(address(well), 0);
            vm.stopPrank();
            assert(well.needsSnapshot(id) && seed.balanceOf(ALICE) == 1000 ether);
            well.settle();
            (,uint8 paid,uint8 state,,,) = well.wishes(id);
            assert(paid == 0 && state == 4 && well.reserved() == 0);
            assert(!source.requested(address(game), FLAG | id) && well.monthlyTotal(1) == 0);
            assert(seed.balanceOf(ALICE) == 1000 ether && seed.balanceOf(address(well)) == 0);
        }
    }

    function testLimitedStockIsTransferredNeverReissued() public {
        _age();
        reg.setGeneration(ITEM, 2);
        reg.setDesignCapacity(ITEM, 1);
        uint256 token = reg.registerItem(2);
        _noCost(ITEM, 2, token, 1, 0, true);
        ctrl.mintStock(ITEM, 2, token);
        bytes32 key = shop.keyOf(ITEM, 2, token);
        assert(shop.price(key).sale == 1000 ether && !shop.price(key).enabled);
        shop.setPrice(ITEM, 2, token, 7500 ether, 1 ether, false, 0, 0);
        uint256 id = _submit(ALICE, 1);
        assert(well.snapshotPrice(id, 0) == 7500 ether);
        source.deliver(game, FLAG | id, 0);
        assert(ctrl.minted(key) == 1 && home.items().balanceOf(ALICE, token) == 1 && well.available() == 0);
        vm.expectRevert(MintController.AtLimit.selector);
        ctrl.mintStock(ITEM, 2, token);
        Inventory gear = home.items();
        vm.startPrank(ALICE);
        gear.safeTransferFrom(ALICE, address(shop), token, 1, "");
        vm.stopPrank();
        assert(well.available() == 1 && ctrl.minted(key) == 1);
        id = _submit(BOB, 5);
        source.deliver(game, FLAG | id, 0);
        assert(ctrl.minted(key) == 1 && gear.balanceOf(BOB, token) == 1);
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

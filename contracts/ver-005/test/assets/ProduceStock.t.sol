// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "../economy/Economy.t.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {Traits} from "../../src/Traits.sol";

interface StockEvents {
    function expectEmit(bool, bool, bool, bool, address) external;
}

abstract contract ProduceFixture is EconomyFixture {
    Traits.Category constant CROP = Traits.Category.Crop;
    Traits.Category constant PRODUCT = Traits.Category.Product;

    function _expectStock(uint256 id, uint256 inventory, uint256 forSale) internal view {
        (uint256 held, uint256 listed,) = shop.stock(address(items), id);
        assert(held == inventory && listed == forSale);
        assert(listed <= held && held == items.balanceOf(address(shop), id));
    }
}

contract ProduceStockTest is ProduceFixture {
    function _tradeThroughNpc(Traits.Category category, uint256 npc, uint256 id) private {
        address asset = address(items);
        uint256 start = seed.balanceOf(reserve);
        uint256 balanceAlice = seed.balanceOf(ALICE);
        uint256 balanceBob = seed.balanceOf(BOB);
        _grantStock(items, ALICE, id, 4);
        ctrl.mintStock(category, 1, id);
        ctrl.mintStock(category, 1, id);
        shop.list(asset, id, 1); // Leave one existing unit off the shelf.
        (bytes32 key,, OfficialStore.Price memory p) = shop.quote(asset, id);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(shop), true);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.sellAt(npc == 1 ? 3 : 1, asset, id, 3, p.buyback * 3, p.version);
        StockEvents(address(vm)).expectEmit(true, true, true, true, address(shop));
        emit OfficialStore.Listed(asset, id, 4);
        shop.sellAt(npc, asset, id, 3, p.buyback * 3, p.version);
        vm.stopPrank();
        _expectStock(id, 5, 4);
        assert(items.balanceOf(ALICE, id) == 1 && seed.balanceOf(ALICE) == balanceAlice + 3 * p.buyback);
        assert(seed.balanceOf(reserve) == start - 3 * p.buyback);
        vm.startPrank(BOB);
        seed.approve(address(shop), 5 * p.sale);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.buyAt(npc, asset, id, 5, 5 * p.sale, p.version);
        shop.buyAt(npc, asset, id, 2, 2 * p.sale, p.version);
        shop.buy(asset, id, 2, 2 * p.sale, p.version);
        vm.stopPrank();
        _expectStock(id, 1, 0);
        assert(items.balanceOf(BOB, id) == 4 && seed.balanceOf(BOB) == balanceBob - 4 * p.sale);
        assert(seed.balanceOf(reserve) == start - 3 * p.buyback + 4 * p.sale);
        assert(items.issued(id) == 6 && ctrl.minted(key) == 2);
        (,, uint256 n, uint256 paid, uint256 groupPaid) = shop.pricing(category, 1, id);
        assert(n == 3 && paid == 3 * p.buyback && groupPaid == paid);
    }

    function testProduceVendorAndTavernRelistOnlyRepurchasesAndAllowImmediateResale() public {
        _fundedEquip(BOB);
        _configureRound(10);
        _tradeThroughNpc(CROP, 3, 4000);
        _tradeThroughNpc(PRODUCT, 1, 6002);
    }

    function testDirectSalesListEveryGenesisCropAndAnimalProduct() public {
        _configureRound(10);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(shop), true);
        vm.stopPrank();
        for (uint256 i; i < 27; ++i) {
            uint256 id = i < 16 ? 4000 + i : 6000 + i - 16;
            _grantStock(items, ALICE, id, 1);
            (,, OfficialStore.Price memory p) = shop.quote(address(items), id);
            vm.startPrank(ALICE);
            shop.sell(address(items), id, 1, p.buyback, p.version);
            vm.stopPrank();
            _expectStock(id, 1, 1);
            assert(items.issued(id) == 1);
        }
    }
}

contract ProduceBurnTest is ProduceFixture {
    function testFuzzBurnKeepsMaximumBackedListing(uint16 amount, uint16 shelf, uint16 remove) public {
        uint256 held = uint256(amount) + 1;
        uint256 listed = shelf % (held + 1);
        uint256 units = 1 + remove % held;
        vm.startPrank(address(home));
        items.issue(address(shop), 4000, held, Inventory.Route.OfficialStock);
        vm.stopPrank();
        shop.list(address(items), 4000, listed);
        shop.burnProduce(4000, units, held, listed);
        uint256 remaining = held - units;
        _expectStock(4000, remaining, remaining < listed ? remaining : listed);
        assert(items.issued(4000) == held);
    }

    function testBurnConsumesUnlistedFirstThenReducesListingsAndNeverPaysOrResetsBudget() public {
        _configureRound(10);
        _grantStock(items, ALICE, 6000, 6);
        (bytes32 key,, OfficialStore.Price memory p) = shop.quote(address(items), 6000);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(shop), true);
        items.safeTransferFrom(ALICE, address(shop), 6000, 2, "");
        shop.sellAt(1, address(items), 6000, 3, p.buyback * 3, p.version);
        vm.stopPrank();
        uint256 funds = seed.balanceOf(reserve);
        uint256 player = seed.balanceOf(ALICE);
        uint256 supply = seed.totalSupply();
        _expectStock(6000, 5, 3);
        StockEvents(address(vm)).expectEmit(true, true, true, true, address(shop));
        emit OfficialStore.ProduceBurned(6000, 1, 4);
        shop.burnProduce(6000, 1, 5, 3);
        _expectStock(6000, 4, 3);
        StockEvents(address(vm)).expectEmit(true, true, true, true, address(shop));
        emit OfficialStore.Listed(address(items), 6000, 1);
        shop.burnProduce(6000, 3, 4, 3);
        _expectStock(6000, 1, 1);
        shop.burnProduce(6000, 1, 1, 1);
        _expectStock(6000, 0, 0);
        assert(items.balanceOf(ALICE, 6000) == 1 && items.issued(6000) == 6 && ctrl.minted(key) == 0);
        assert(seed.balanceOf(reserve) == funds && seed.balanceOf(ALICE) == player && seed.totalSupply() == supply);
        (,, uint256 n, uint256 paid, uint256 groupPaid) = shop.pricing(PRODUCT, 1, 6000);
        assert(n == 3 && paid == 3 * p.buyback && groupPaid == paid);
        vm.startPrank(BOB);
        seed.approve(address(shop), p.sale);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.buyAt(1, address(items), 6000, 1, p.sale, p.version);
        vm.stopPrank();
    }

    function testOnlyCurrentHomeOwnerCanBurnAndStaleStockMustBeReviewedAgain() public {
        ctrl.mintStock(CROP, 1, 4001);
        shop.list(address(items), 4001, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.burnProduce(4001, 1, 1, 1);
        vm.stopPrank();
        ctrl.mintStock(CROP, 1, 4001);
        vm.expectRevert(OfficialStore.StaleQuote.selector);
        shop.burnProduce(4001, 1, 1, 1);
        shop.list(address(items), 4001, 2);
        vm.expectRevert(OfficialStore.StaleQuote.selector);
        shop.burnProduce(4001, 1, 2, 1);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.burnProduce(4001, 0, 2, 2);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.burnProduce(4001, 3, 2, 2);
        _expectStock(4001, 2, 2);
        home.transferOwnership(BOB);
        vm.startPrank(BOB);
        home.acceptOwnership();
        vm.stopPrank();
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.burnProduce(4001, 1, 2, 2);
        vm.startPrank(BOB);
        shop.burnProduce(4001, 1, 2, 2);
        vm.stopPrank();
        _expectStock(4001, 1, 1);
        assert(items.issued(4001) == 2 && ctrl.minted(shop.keyOf(CROP, 1, 4001)) == 2);
    }
}

contract NonProduceStockTest is EconomyFixture {
    function testNonProduceCannotUseStockBurnAndKeepsExistingBuybackPolicy() public {
        _fundedEquip(BOB);
        vm.startPrank(BOB);
        seed.transfer(reserve, 10 ether);
        vm.stopPrank();
        _nonProduce(items, Traits.Category.Seed, 3000);
        _nonProduce(items, Traits.Category.Livestock, 5000);
        _nonProduce(home.items(), Traits.Category.Feed, 7001);
    }

    function _nonProduce(Inventory token, Traits.Category category, uint256 id) private {
        ctrl.mintStock(category, 1, id);
        shop.list(address(token), id, 1);
        if (address(token) == address(items)) vm.expectRevert(OfficialStore.Unavailable.selector);
        else vm.expectRevert(); // IDs on the other token contract are not farm goods.
        shop.burnProduce(id, 1, 1, 1);
        _grantStock(token, ALICE, id, 1);
        shop.setPrice(category, 1, id, 2 ether, 1 ether, true, 1, 1 ether);
        shop.setCategoryBudget(category, 1 ether);
        (,, OfficialStore.Price memory p) = shop.quote(address(token), id);
        vm.startPrank(ALICE);
        token.setApprovalForAll(address(shop), true);
        shop.sell(address(token), id, 1, 1 ether, p.version);
        vm.stopPrank();
        assert(token.balanceOf(ALICE, id) == 0 && token.balanceOf(address(shop), id) == 1);
        assert(shop.listed(address(token), id) == 1);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "../economy/Economy.t.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {MintController} from "../../src/MintController.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {Traits} from "../../src/Traits.sol";

contract OfficialInventoryTest is EconomyFixture {
    function _stock(Inventory token, Traits.Category c, uint256 id) private {
        Inventory.Route route = token.mintRoute(id);
        assert(ctrl.mintStock(c, 1, id) == id);
        assert(token.mintRoute(id) == route && token.issued(id) == 1);
        assert(token.balanceOf(address(this), id) == 0);
        (uint256 held, uint256 listed, bytes32 key) = shop.stock(address(token), id);
        assert(held == 1 && listed == 0 && key == shop.keyOf(c, 1, id));
        assert(ctrl.minted(key) == 1 && ctrl.walletMints(key, address(this)) == 0);
        assert(seed.candidateIndex(address(token), id) != 0);
    }

    function testEveryFarmAndItemsGenesisDesignGoesToStockAndCountsOnce() public {
        Inventory tools = home.items();
        for (uint256 i; i < 16; ++i) {
            _stock(items, Traits.Category.Seed, 3000 + i);
            _stock(items, Traits.Category.Crop, 4000 + i);
            if (i < 11) {
                _stock(items, Traits.Category.Livestock, 5000 + i);
                _stock(items, Traits.Category.Product, 6000 + i);
            }
        }
        _stock(tools, Traits.Category.Fertilizer, 7000);
        _stock(tools, Traits.Category.Feed, 7001);
        _stock(tools, Traits.Category.WateringCan, 7002);
        _stock(tools, Traits.Category.Bucket, 7003);
        _stock(tools, Traits.Category.Hoe, 7004);
        _stock(tools, Traits.Category.Hammer, 7005);
        _stock(tools, Traits.Category.Sickle, 7006);
        assert(items.genesisMints() == 54 && items.genesisDesignsMinted() == 54);
        assert(tools.genesisMints() == 7 && tools.genesisDesignsMinted() == 7);
        ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        assert(items.issued(4000) == 2 && items.genesisDesignsMinted() == 54);
        assert(seed.candidateCount() == 61);
    }

    function testNoUnregisteredStockOrPrivateRecipient() public {
        vm.startPrank(ALICE);
        vm.expectRevert(MintController.Unauthorized.selector);
        ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        vm.expectRevert(MintController.Unavailable.selector);
        ctrl.mint(Traits.Category.Crop, 1, 4000, 0);
        vm.stopPrank();
        vm.expectRevert();
        ctrl.mintStock(Traits.Category.Crop, 1, 4016);
        vm.expectRevert(OfficialStore.InvalidTerms.selector);
        ctrl.mintStock(Traits.Category.Crop, 2, 4000);
        vm.expectRevert(OfficialStore.InvalidTerms.selector);
        ctrl.mintStock(Traits.Category.Product, 1, 4000);
        vm.startPrank(address(ctrl));
        vm.expectRevert(Inventory.InvalidInventory.selector);
        home.controllerItem(ALICE, 4000);
        vm.expectRevert(Inventory.InvalidInventory.selector);
        home.controllerItem(address(this), 7002);
        vm.stopPrank();
        assert(items.genesisMints() == 0 && home.items().genesisMints() == 0 && seed.candidateCount() == 0);
    }

    function testPropertyLimitsAndPetCustodyRemainInForce() public {
        ctrl.mintStock(CHARACTER, 1, 2);
        ctrl.mintStock(HOUSE, 1, 2);
        assert(home.characters().ownerOf(2) == address(shop) && home.houses().ownerOf(0) == address(shop) && home.houses().designOf(0) == 2);
        for (uint256 i; i < 13; ++i) {
            assert(ctrl.mintStock(FARM, 1, 2) == i && home.farms().designOf(i) == 2);
        }
        vm.expectRevert(AttributeRegistry.SoldOut.selector);
        ctrl.mintStock(FARM, 1, 2);
        assert(ctrl.minted(shop.keyOf(FARM, 1, 2)) == 13 && home.farms().balanceOf(address(shop)) == 13);
        for (uint256 i = 1; i <= 15; ++i) {
            uint256 id = ctrl.mintStock(PET, 1, i);
            assert(wild.ownerOf(id) == address(shop) && reg.petDesignOf(id) == i);
        }
        assert(wild.boost(address(shop)) == 0 && wild.boost(address(this)) == 0);
        assert(wild.habitat().holdings(address(shop)).length == 0);
    }

    function testLaterItemStockAndPlayerMintsShareFrozenCap() public {
        reg.setGeneration(ITEM, 2);
        reg.setDesignCapacity(ITEM, 1);
        uint256 id = reg.registerItem(2);
        _noCost(ITEM, 2, id, 2, 1, true);
        ctrl.mintStock(ITEM, 2, id);
        vm.startPrank(ALICE);
        ctrl.mint(ITEM, 2, id, 1);
        vm.stopPrank();
        vm.expectRevert(MintController.AtLimit.selector);
        ctrl.mintStock(ITEM, 2, id);
        assert(reg.edition(ITEM, 2).totalMints == 2);
        assert(home.items().genesisMints() == 0 && home.items().issued(id) == 2);
        assert(home.items().balanceOf(ALICE, id) == 1 && home.items().balanceOf(address(shop), id) == 1);
    }
}

contract OfficialServiceTest is EconomyFixture {
    Traits.Category constant CROP = Traits.Category.Crop;

    function _offer() private {
        _fundedEquip(ALICE);
        for (uint256 i; i < 3; ++i) {
            ctrl.mintStock(CROP, 1, 4000);
        }
        shop.setPrice(CROP, 1, 4000, 10 ether, 4 ether, true, 3, 12 ether);
        shop.setCategoryBudget(CROP, 4 ether);
        shop.list(address(items), 4000, 3);
        vm.startPrank(ALICE);
        seed.approve(address(shop), 30 ether);
        items.setApprovalForAll(address(shop), true);
        vm.stopPrank();
    }

    function testNpcCategoryActionRemovalAndSharedBudget() public {
        (, NpcBoard board) = _configureRound(1);
        _offer();
        uint256 funding = seed.balanceOf(reserve);
        address asset = address(items);
        assert(funding == 159_000 ether);
        board.removeNpc(3);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.buy(asset, 4000, 1, 10 ether, 2);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.buyAt(3, asset, 4000, 1, 10 ether, 2);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.buyAt(1, asset, 4000, 1, 10 ether, 2);
        vm.stopPrank();
        board.editNpc(1, "Market", "market", uint16(1) << uint8(CROP), 1, true);
        vm.startPrank(ALICE);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.buyAt(0, asset, 4000, 1, 10 ether, 2);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.buyAt(1, asset, 4000, 1, 10 ether, 1);
        shop.buyAt(1, asset, 4000, 2, 20 ether, 2);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.sellAt(1, asset, 4000, 1, 4 ether, 2);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.sell(asset, 4000, 1, 4 ether, 2);
        vm.stopPrank();
        board.editNpc(1, "Market", "market", uint16(1) << uint8(CROP), 2, true);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        shop.buyAt(1, asset, 4000, 1, 10 ether, 2);
        shop.sellAt(1, asset, 4000, 1, 4 ether, 2);
        vm.stopPrank();
        board.editNpc(2, "Counter", "counter", uint16(1) << uint8(CROP), 2, true);
        vm.startPrank(ALICE);
        vm.expectRevert(OfficialStore.Limit.selector);
        shop.sellAt(2, asset, 4000, 1, 4 ether, 2);
        vm.stopPrank();
        assert(shop.listed(asset, 4000) == 2 && items.balanceOf(ALICE, 4000) == 1);
        assert(items.balanceOf(address(shop), 4000) == 2 && seed.balanceOf(reserve) == funding + 16 ether);
    }

    function testPausesCoverPlayerStockAndBothShopEntryPoints() public {
        (RoundPolicy policy,) = _configureRound(1);
        uint256 id = _farm();
        _noCost(FARM, 2, id, 1, 1, true);
        policy.setPaused(2, true);
        vm.expectRevert();
        ctrl.mintStock(CROP, 1, 4000);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ctrl.mint(FARM, 2, id, 1);
        vm.stopPrank();
        assert(ctrl.walletMints(shop.keyOf(FARM, 2, id), ALICE) == 0 && items.issued(4000) == 0);
        policy.setPaused(2, false);
        _offer();
        uint256 funding = seed.balanceOf(reserve);
        address asset = address(items);
        vm.startPrank(ALICE);
        shop.buy(asset, 4000, 1, 10 ether, 2);
        vm.stopPrank();
        policy.setPaused(4, true);
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.buy(asset, 4000, 1, 10 ether, 2);
        vm.expectRevert();
        shop.buyAt(3, asset, 4000, 1, 10 ether, 2);
        vm.expectRevert();
        shop.sell(asset, 4000, 1, 4 ether, 2);
        vm.expectRevert();
        shop.sellAt(3, asset, 4000, 1, 4 ether, 2);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 1 && seed.balanceOf(reserve) == funding + 10 ether);
        policy.setPaused(4, false);
        vm.startPrank(ALICE);
        shop.sell(asset, 4000, 1, 4 ether, 2);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 0 && seed.balanceOf(reserve) == funding + 6 ether);
        assert(items.balanceOf(address(shop), 4000) == 3 && shop.listed(asset, 4000) == 3);
    }
}

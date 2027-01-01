// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {WishingPool} from "../../src/WishingPool.sol";

contract DiscardTest is EconomyFixture {
    WishingPool well;
    RoundPolicy policy;
    Inventory gear;

    function _beforeOpen() internal override {
        (policy,) = _configureRound(10);
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
        gear = home.items();
    }

    function _one(address asset, uint256 id, uint256 units) private pure returns (WishingPool.Discard[] memory rows) {
        rows = new WishingPool.Discard[](1);
        rows[0] = WishingPool.Discard(asset, id, units);
    }

    function _pet() private returns (uint256 id) {
        id = ctrl.mintStock(PET, 1, 5);
        vm.startPrank(address(shop));
        wild.transferFrom(address(shop), ALICE, id);
        vm.stopPrank();
    }

    function testMixedDiscardAddsUnlistedWishStockWithoutSeedOrQuota() public {
        uint256 pet = _pet();
        _grantStock(items, ALICE, 4000, 3);
        _grantStock(gear, ALICE, 7000, 1);
        WishingPool.Discard[] memory rows = new WishingPool.Discard[](3);
        rows[0] = WishingPool.Discard(address(items), 4000, 2);
        rows[1] = WishingPool.Discard(address(wild), pet, 1);
        rows[2] = WishingPool.Discard(address(gear), 7000, 1);
        for (uint256 i; i < rows.length; ++i) {
            for (uint256 j = i + 1; j < rows.length; ++j) {
                if (rows[i].asset > rows[j].asset) (rows[i], rows[j]) = (rows[j], rows[i]);
            }
        }
        vm.startPrank(ALICE);
        wild.approve(address(well), pet);
        items.setApprovalForAll(address(well), true);
        gear.setApprovalForAll(address(well), true);
        well.discard(rows);
        vm.stopPrank();
        (uint256 cash, uint256 count, uint256 value, uint256 free) = well.treasury();
        require(cash == 160000 ether && seed.balanceOf(ALICE) == 0, "unexpected SEED flow");
        require(count == 4 && free == 4, "treasury or available count");
        // EconomyFixture uses Examples.load: wheat sells at 4 SEED (2 buyback),
        // independently of the Dashboard configuration used by practice.
        require(value == (50000 + 40 + 2 * 4) * 1 ether, "official valuation");
        require(well.requested() == 0 && well.monthlyTotal(0) == 0, "unexpected wish quota");
        require(shop.listed(address(items), 4000) == 0, "unexpected listing");
        require(items.balanceOf(ALICE, 4000) == 1 && items.balanceOf(address(shop), 4000) == 2, "wheat balances");
        require(gear.balanceOf(address(shop), 7000) == 1 && wild.ownerOf(pet) == address(shop), "gear or pet");
    }

    function testProtectedCollectionsAndForeignAssetsRejectedRegardlessOfQuantity() public {
        address[5] memory protectedAssets = [
            address(home.characters()), address(home.houses()), address(home.farms()), address(seed), address(this)
        ];
        vm.startPrank(ALICE);
        for (uint256 i; i < protectedAssets.length; ++i) {
            vm.expectRevert(WishingPool.InvalidDiscard.selector);
            well.discard(_one(protectedAssets[i], 0, 1));
        }
        vm.expectRevert(WishingPool.InvalidDiscard.selector);
        well.discard(new WishingPool.Discard[](0));
        vm.expectRevert(WishingPool.InvalidDiscard.selector);
        well.discard(_one(address(items), 4000, 0));
        vm.stopPrank();
    }

    function testEquipAndWalletOwnershipRecheckedAfterApproval() public {
        _openFarmFor(ALICE);
        uint256 pet = _pet();
        vm.startPrank(ALICE);
        wild.approve(address(well), pet);
        wild.habitat().setEquipped(pet, true);
        vm.expectRevert(WishingPool.EquippedPet.selector);
        well.discard(_one(address(wild), pet, 1));
        wild.habitat().setEquipped(pet, false);
        vm.expectRevert(WishingPool.InvalidDiscard.selector);
        well.discard(_one(address(wild), pet, 2));
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        well.discard(_one(address(wild), pet, 1));
        vm.stopPrank();
        assert(wild.ownerOf(pet) == ALICE);
    }

    function testAtomicRollbackWhenLastQuantityIsStaleOrRepeated() public {
        _grantStock(items, ALICE, 3000, 3);
        _grantStock(items, ALICE, 4000, 1);
        WishingPool.Discard[] memory rows = new WishingPool.Discard[](2);
        rows[0] = WishingPool.Discard(address(items), 3000, 1);
        rows[1] = WishingPool.Discard(address(items), 4000, 2);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(well), true);
        vm.expectRevert();
        well.discard(rows);
        rows[1] = rows[0];
        vm.expectRevert(WishingPool.InvalidDiscard.selector);
        well.discard(rows);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 3000) == 3 && items.balanceOf(ALICE, 4000) == 1);
        assert(well.available() == 0);
    }

    function testApprovalActivationRoundBindingAndPauseRequired() public {
        _grantStock(items, ALICE, 4000, 1);
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        WishingPool other = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        WishingPool.Discard[] memory rows = _one(address(items), 4000, 1);
        vm.startPrank(address(123));
        vm.expectRevert(WishingPool.Ineligible.selector);
        well.discard(rows);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(WishingPool.Ineligible.selector);
        other.discard(rows);
        vm.expectRevert();
        well.discard(rows);
        items.setApprovalForAll(address(well), true);
        vm.stopPrank();
        policy.setPaused(4, true);
        vm.startPrank(ALICE);
        vm.expectRevert();
        well.discard(rows);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 1);
    }

    function testDiscardInvalidatesOrderAndReturnsSameWornToolOnWish() public {
        _fundedEquip(BOB);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        _grantStock(gear, ALICE, 7006, 1);
        vm.startPrank(address(wild.workshop()));
        gear.wearTool(ALICE, 7006, 1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        gear.setApprovalForAll(address(market), true);
        uint256 order = market.list(address(gear), 7006, 1, 2 ether, uint64(block.number + 500));
        gear.setApprovalForAll(address(well), true);
        well.discard(_one(address(gear), 7006, 1));
        vm.stopPrank();
        assert(market.status(order) == Marketplace.Status.Moved);
        assert(gear.toolWear(address(shop), 7006, 0) == 1);
        vm.roll(game.activationBlock(BOB) + 2701);
        vm.startPrank(BOB);
        seed.approve(address(well), 1 ether);
        uint256 id = well.wish(1);
        vm.stopPrank();
        source.deliver(game, (1 << 255) | id, 0);
        if (well.unclaimed() != 0) well.claim(id);
        assert(gear.balanceOf(BOB, 7006) == 1 && gear.toolWear(BOB, 7006, 0) == 1);
        assert(gear.issued(7006) == 1 && well.available() == 0);
    }
}

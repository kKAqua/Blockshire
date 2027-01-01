// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {NpcFixture, NpcBoard} from "../economy/NpcBoard.t.sol";
import {Traits} from "../../src/Traits.sol";
import {WishingPool} from "../../src/WishingPool.sol";
import {BuybackTreasury} from "../../src/OfficialStore.sol";
import {RecipeVault} from "../../src/MintController.sol";
import {PropertyCollection} from "../../src/GenesisAssets.sol";

contract TreasuryExitsTest is NpcFixture {
    function testOnlyFreeWholeSeedMayLeaveAndReservedTaskCanStillPay() public {
        (, NpcBoard board) = _start();
        _stock(4000, 5);
        NpcBoard.Task memory t = _find(board, 4000);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        vm.stopPrank();

        BuybackTreasury bank = shop.pool();
        uint256 free = seed.availableReserve();
        assert(free != 0 && free + t.reward == seed.balanceOf(address(bank)));
        vm.startPrank(BOB);
        vm.expectRevert();
        bank.withdraw(address(seed), BOB, free);
        vm.stopPrank();
        vm.expectRevert();
        bank.withdraw(address(seed), BOB, free + 1 ether);
        vm.expectRevert();
        bank.withdraw(address(seed), BOB, 1);
        vm.expectRevert();
        bank.withdraw(address(seed), address(0), free);
        bank.withdraw(address(seed), BOB, free);
        assert(seed.availableReserve() == 0 && seed.balanceOf(address(bank)) == t.reward);
        uint256 before = seed.balanceOf(ALICE);
        vm.startPrank(ALICE);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(seed.balanceOf(address(bank)) == 0 && seed.balanceOf(ALICE) == before + t.reward);
    }

    function testWithdrawalsUpdateStockAndEveryTreasuryRejectsOtherWallets() public {
        RecipeVault vault = ctrl.vault(HOUSE);
        PropertyCollection houses = home.houses();
        uint256 id = ctrl.mintStock(HOUSE, 1, 0);
        shop.list(address(houses), id, 1);
        for (uint256 i; i < 3; ++i) ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        shop.list(address(items), 4000, 2);
        usdc.faucet(address(shop), 4e6);
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.withdraw(address(usdc), ALICE, 1e6);
        vm.expectRevert();
        shop.withdraw721(address(houses), ALICE, id);
        vm.expectRevert();
        shop.withdraw1155(address(items), ALICE, 4000, 1);
        vm.stopPrank();
        shop.withdraw(address(usdc), ALICE, 1e6);
        assert(usdc.balanceOf(ALICE) == 1e6);
        vm.expectRevert();
        shop.withdraw721(address(houses), address(this), id);
        assert(shop.listed(address(houses), id) == 1);
        shop.withdraw721(address(houses), address(vault), id);
        assert(shop.listed(address(houses), id) == 0 && houses.ownerOf(id) == address(vault));
        shop.withdraw1155(address(items), ALICE, 4000, 1);
        assert(shop.listed(address(items), 4000) == 2);
        shop.withdraw1155(address(items), address(vault), 4000, 1);
        assert(shop.listed(address(items), 4000) == 1 && items.balanceOf(address(shop), 4000) == 1);
        vm.startPrank(BOB);
        vm.expectRevert();
        vault.withdraw721(address(houses), BOB, id);
        vm.expectRevert();
        vault.withdraw1155(address(items), BOB, 4000, 1);
        vm.stopPrank();
        vault.withdraw721(address(houses), BOB, id);
        vault.withdraw1155(address(items), BOB, 4000, 1);
        assert(items.balanceOf(BOB, 4000) == 1 && houses.ownerOf(id) == BOB);
    }

    function testSecondFarmWishCannotBeWithdrawnOrDoubleListed() public {
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        WishingPool well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
        PropertyCollection farms = game.farms();
        uint256 first = ctrl.mintStock(FARM, 1, 2);
        uint256 next = ctrl.mintStock(FARM, 1, 2);
        assert(first == 0 && next == 1 && farms.designOf(first) == 2 && farms.designOf(next) == 2);
        shop.withdraw721(address(farms), BOB, first);
        shop.list(address(farms), next, 1);
        (, uint256 count, uint256 value, uint256 free) = well.treasury();
        assert(count == 1 && free == 1 && value == 1600 ether);
        _fundedEquip(ALICE);
        vm.roll(vm.getBlockNumber() + well.MONTH() + 1);
        vm.startPrank(ALICE);
        seed.approve(address(well), 1 ether);
        uint256 wishId = well.wish(1);
        vm.stopPrank();
        vm.expectRevert(WishingPool.InvalidStock.selector);
        shop.withdraw721(address(farms), BOB, next);
        assert(shop.listed(address(farms), next) == 1);
        source.deliver(game, (1 << 255) | wishId, 0);
        if (well.unclaimed() != 0) well.claim(wishId);
        assert(farms.ownerOf(next) == ALICE && farms.ownerOf(first) == BOB);
        assert(shop.listed(address(farms), next) == 0 && well.reserved() == 0);
    }

    function testRecipeVaultCannotBypassOutstandingWish() public {
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        WishingPool well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
        RecipeVault vault = ctrl.vault(ITEM);
        ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        shop.withdraw1155(address(items), address(vault), 4000, 1);
        _fundedEquip(ALICE);
        vm.roll(vm.getBlockNumber() + well.MONTH() + 1);
        vm.startPrank(ALICE);
        seed.approve(address(well), 1 ether);
        uint256 wishId = well.wish(1);
        vm.stopPrank();
        vm.expectRevert(WishingPool.InvalidStock.selector);
        vault.withdraw1155(address(items), BOB, 4000, 1);
        vault.forward(address(items), 4000, 1);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        shop.withdraw1155(address(items), BOB, 4000, 1);
        source.deliver(game, (1 << 255) | wishId, 0);
        if (well.unclaimed() != 0) well.claim(wishId);
        assert(items.balanceOf(ALICE, 4000) == 1 && well.reserved() == 0);
    }
}

interface WishRelayVm {
    function mockCall(address target, bytes calldata data, bytes calldata result) external;
}

/// Force an award into the claim queue, then accept the same asset on retry.
contract DelayedReceiver {
    bool private ready;

    function enable() external {
        ready = true;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external view returns (bytes4) {
        require(ready);
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external view returns (bytes4) {
        require(ready);
        return this.onERC1155Received.selector;
    }
}

contract PoolSurplusTest is NpcFixture {
    uint256 private constant FLAG = 1 << 255;

    function _pool() private returns (WishingPool well) {
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
    }

    function _wish(WishingPool well, address player) private returns (uint256 id) {
        vm.roll(vm.getBlockNumber() + well.MONTH() + 1);
        vm.startPrank(player);
        seed.approve(address(well), 5 ether);
        id = well.wish(5);
        vm.stopPrank();
        assert(well.escrowedSeed() == 5 ether);
    }

    function testDirectPoolDepositsOwnerOnlyAndEscrowRemainsRefundable() public {
        WishingPool well = _pool();
        _fundedEquip(ALICE);
        _fundedEquip(BOB);
        usdc.faucet(address(well), 2e6);
        PropertyCollection farms = game.farms();
        uint256 farm = ctrl.mintStock(FARM, 1, 0);
        shop.withdraw721(address(farms), address(well), farm);
        ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        shop.withdraw1155(address(items), address(well), 4000, 1);
        vm.startPrank(BOB);
        seed.transfer(address(well), 2 ether);
        vm.expectRevert(WishingPool.Unauthorized.selector);
        well.withdraw(address(usdc), BOB, 2e6);
        vm.expectRevert(WishingPool.Unauthorized.selector);
        well.withdraw721(address(farms), BOB, farm);
        vm.expectRevert(WishingPool.Unauthorized.selector);
        well.withdraw1155(address(items), BOB, 4000, 1);
        vm.stopPrank();

        uint256 id = _wish(well, ALICE);
        vm.expectRevert(WishingPool.InvalidAmount.selector);
        well.withdraw(address(seed), BOB, 1);
        vm.expectRevert(WishingPool.InvalidAmount.selector);
        well.withdraw(address(seed), BOB, 3 ether);
        well.withdraw(address(seed), BOB, 2 ether);
        well.withdraw(address(usdc), BOB, 2e6);
        assert(seed.balanceOf(address(well)) == 5 ether && usdc.balanceOf(BOB) == 2e6);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        well.withdraw721(address(farms), BOB, farm);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        well.withdraw1155(address(items), BOB, 4000, 1);

        vm.roll(vm.getBlockNumber() + well.TIMEOUT() + 1);
        WishRelayVm cheat = WishRelayVm(address(vm));
        cheat.mockCall(address(source), abi.encodeWithSignature("vrfId(address,uint256)", address(game), FLAG | id), abi.encode(id));
        cheat.mockCall(address(source), abi.encodeWithSignature("receivedBlock(uint256)", id), abi.encode(0));
        well.settle();
        assert(well.escrowedSeed() == 0 && seed.balanceOf(ALICE) == 1000 ether);
        well.withdraw721(address(farms), BOB, farm);
        well.withdraw1155(address(items), BOB, 4000, 1);
        assert(farms.ownerOf(farm) == BOB && items.balanceOf(BOB, 4000) == 1);
    }

    function testAssignedERC721IsClaimableEvenAfterLastWishResolved() public {
        WishingPool well = _pool();
        DelayedReceiver holder = new DelayedReceiver();
        _activate(address(holder));
        _earn(address(holder), 5 ether);
        PropertyCollection farms = game.farms();
        uint256 farm = ctrl.mintStock(FARM, 1, 1);
        uint256 id = _wish(well, address(holder));
        source.deliver(game, FLAG | id, 0);
        assert(well.resolved() == id && well.assigned(address(farms), farm) == 1 && well.escrowedSeed() == 0);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        well.withdraw721(address(farms), BOB, farm);
        holder.enable();
        well.claim(id);
        assert(farms.ownerOf(farm) == address(holder) && well.reserved() == 0);
    }

    function testOnlyUnassignedCopiesOfERC1155CanLeavePool() public {
        WishingPool well = _pool();
        DelayedReceiver holder = new DelayedReceiver();
        _activate(address(holder));
        _earn(address(holder), 5 ether);
        ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        uint256 id = _wish(well, address(holder));
        source.deliver(game, FLAG | id, 0);
        assert(well.resolved() == id && well.assigned(address(items), 4000) == 1 && well.escrowedSeed() == 0);
        ctrl.mintStock(Traits.Category.Crop, 1, 4000);
        shop.withdraw1155(address(items), address(well), 4000, 1);
        vm.expectRevert(WishingPool.InvalidStock.selector);
        well.withdraw1155(address(items), BOB, 4000, 2);
        well.withdraw1155(address(items), BOB, 4000, 1);
        holder.enable();
        well.claim(id);
        assert(items.balanceOf(address(holder), 4000) == 1 && items.balanceOf(BOB, 4000) == 1);
    }
}

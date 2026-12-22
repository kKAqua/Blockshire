// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "./Workshop.t.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {Traits} from "../../src/Traits.sol";
import {Workshop} from "../../src/Workshop.sol";

contract ToolDurabilityTest is WorkshopFixture {
    uint256 constant CAN = 7002;
    uint256 constant BUCKET = 7003;

    function testLastBucketUseFillsTroughAndBurnsOneUnit() public {
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 0, 0);
        for (uint256 i; i < 99; ++i) {
            station.drawWater(BUCKET);
            station.fillTrough(0);
            _advance(8640);
        }
        assert(station.wear(ALICE, BUCKET) == 990000 && tools.balanceOf(ALICE, BUCKET) == 1);
        station.drawWater(BUCKET);
        station.fillTrough(0);
        (uint256 level,) = station.trough(ALICE, 0);
        assert(level == station.TROUGH_CAPACITY());
        assert(station.wear(ALICE, BUCKET) == 0 && tools.balanceOf(ALICE, BUCKET) == 0);
        assert(station.usesLeft(ALICE, BUCKET) == 0 && tools.balanceOf(ALICE, CAN) == 1);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.drawWater(BUCKET);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimToolAt(2, BUCKET);
        vm.stopPrank();
    }

    function testFinalFractionCountsAndDoesNotRefillSpare() public {
        _open();
        _expandFarm(2, 0);
        // Prepare a can with one basis point of durability remaining via the trusted hook.
        vm.startPrank(address(station));
        for (uint256 i; i < 99; ++i) {
            tools.wearTool(ALICE, CAN, 10000);
        }
        tools.wearTool(ALICE, CAN, 9999);
        vm.stopPrank();
        vm.startPrank(ALICE);
        assert(station.wear(ALICE, CAN) == 999999);
        vm.expectRevert(Inventory.NotIssuer.selector);
        tools.wearTool(ALICE, CAN, 1);
        seed.approve(address(station), 20 ether);
        station.buyTool(CAN, 20 ether, 1);
        assert(station.wear(ALICE, CAN) == 999999 && tools.balanceOf(ALICE, CAN) == 2);
        home.buy(3000, 2);
        home.plant(0, 0);
        home.plant(1, 0);
        station.drawWater(CAN);
        uint8[] memory plots = new uint8[](2);
        plots[1] = 1;
        vm.expectRevert(Workshop.UnavailableTool.selector);
        home.waterPlots(plots);
        assert(station.wear(ALICE, CAN) == 999999 && station.usesLeft(ALICE, CAN) == 3);
        assert(tools.balanceOf(ALICE, CAN) == 2);
        home.water(0);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.watered && tools.balanceOf(ALICE, CAN) == 1 && station.wear(ALICE, CAN) == 0);
        assert(station.usesLeft(ALICE, CAN) == 0);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        home.water(1);
        station.drawWater(CAN);
        home.water(1);
        assert(station.wear(ALICE, CAN) == 10000);
        vm.stopPrank();
    }

    function testPriceVersionMaximumAndIndependentClaims() public {
        _open();
        _fundedEquip(BOB);
        shop.setPrice(Traits.Category.WateringCan, 1, CAN, 4 ether, 1 ether, false, 0, 0);
        uint256 before = seed.balanceOf(BOB);
        uint256 budget = seed.balanceOf(reserve);
        vm.expectRevert(Workshop.Forbidden.selector);
        station.buyTool(CAN, 4 ether, 2);
        vm.startPrank(BOB);
        vm.expectRevert();
        station.buyTool(CAN, 4 ether, 2);
        seed.approve(address(station), 4 ether);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.buyTool(CAN, 4 ether, 1);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.buyToolAt(2, CAN, 4 ether - 1, 2);
        vm.expectRevert(Workshop.Forbidden.selector);
        station.buyTool(7001, 4 ether, 1);
        assert(seed.balanceOf(BOB) == before && tools.balanceOf(BOB, CAN) == 0);
        station.buyToolAt(2, CAN, 4 ether, 2);
        assert(seed.balanceOf(BOB) == before - 4 ether && seed.balanceOf(reserve) == budget + 4 ether);
        assert(!station.claimed(BOB, CAN) && tools.balanceOf(BOB, CAN) == 1);
        station.claimToolAt(2, CAN);
        station.claimTool(BUCKET);
        assert(tools.balanceOf(BOB, CAN) == 2 && tools.balanceOf(BOB, BUCKET) == 1);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(CAN);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.InvalidRecipe.selector);
        station.craftAt(2, CAN);
        vm.stopPrank();
    }

}

contract ToolTransferTest is WorkshopFixture {
    uint256 constant CAN = 7002;
    uint256 constant BUCKET = 7003;

    function testWearOrderSurvivesGiftsBatchAndRepeatedIds() public {
        _open();
        _expandFarm(3, 0);
        vm.startPrank(BOB);
        station.claimTool(CAN);
        vm.stopPrank();
        vm.startPrank(ALICE);
        seed.approve(address(station), 20 ether);
        station.buyTool(CAN, 20 ether, 1);
        home.buy(3000, 3);
        for (uint8 i; i < 3; ++i) {
            home.plant(i, 0);
        }
        station.drawWater(CAN);
        home.water(0);
        tools.safeTransferFrom(ALICE, BOB, CAN, 0, "");
        tools.safeTransferFrom(ALICE, ALICE, CAN, 1, "");
        assert(station.usesLeft(ALICE, CAN) == 2 && station.wear(ALICE, CAN) == 10000);
        tools.safeTransferFrom(ALICE, BOB, CAN, 1, "");
        assert(station.usesLeft(ALICE, CAN) == 0);
        assert(station.wear(ALICE, CAN) == 0 && station.wear(BOB, CAN) == 0);
        assert(tools.toolWear(BOB, CAN, 1) == 10000);
        station.drawWater(CAN);
        home.water(1);
        home.water(2);
        tools.safeTransferFrom(ALICE, BOB, CAN, 1, "");
        assert(tools.toolWear(BOB, CAN, 2) == 20000);
        vm.stopPrank();
        uint256[] memory ids = new uint256[](3);
        uint256[] memory amounts = new uint256[](3);
        ids[0] = ids[1] = ids[2] = CAN;
        amounts[0] = 1;
        amounts[2] = 2;
        vm.startPrank(BOB);
        tools.safeBatchTransferFrom(BOB, ALICE, ids, amounts, "");
        vm.stopPrank();
        vm.startPrank(ALICE);
        assert(tools.toolWear(ALICE, CAN, 1) == 10000 && tools.toolWear(ALICE, CAN, 2) == 20000);
        tools.safeTransferFrom(ALICE, BOB, CAN, 1, "");
        assert(station.wear(ALICE, CAN) == 10000);
        tools.safeTransferFrom(ALICE, BOB, CAN, 1, "");
        assert(station.wear(ALICE, CAN) == 20000 && tools.toolWear(BOB, CAN, 1) == 10000);
        vm.stopPrank();
    }

    function testWearInvalidatesStaleOrderAndMarketDeliversActualCondition() public {
        _open();
        _fundedEquip(BOB);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        vm.startPrank(ALICE);
        tools.setApprovalForAll(address(market), true);
        market.list(address(tools), CAN, 1, 2 ether, uint64(block.number + 500));
        home.buy(3000, 1);
        home.plant(0, 0);
        station.drawWater(CAN);
        home.water(0);
        assert(market.status(1) == Marketplace.Status.Moved && station.usesLeft(ALICE, CAN) == 2);
        market.list(address(tools), CAN, 1, 2 ether, uint64(block.number + 500));
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 2 ether);
        market.buy(2, 1, 2 ether, BOB);
        assert(station.wear(BOB, CAN) == 10000 && station.wear(ALICE, CAN) == 0);
        assert(station.usesLeft(BOB, CAN) == 0 && station.usesLeft(ALICE, CAN) == 0);
        vm.stopPrank();
    }

    function testBuybackBurnsIncomingWornUnitAndPreservesFreshStock() public {
        _open();
        _fundedEquip(BOB);
        _expandFarm(1, 1);
        shop.setPrice(Traits.Category.Bucket, 1, BUCKET, 2 ether, 1 ether, true, 1, 1 ether);
        shop.setCategoryBudget(Traits.Category.Bucket, 1 ether);
        vm.startPrank(BOB);
        station.claimTool(BUCKET);
        tools.safeTransferFrom(BOB, address(shop), BUCKET, 1, "");
        seed.transfer(reserve, 1 ether);
        vm.stopPrank();
        vm.startPrank(ALICE);
        station.drawWater(BUCKET);
        station.fillTrough(0);
        assert(station.wear(ALICE, BUCKET) == 10000);
        tools.setApprovalForAll(address(shop), true);
        shop.sell(address(tools), BUCKET, 1, 1 ether, 2);
        assert(tools.balanceOf(address(shop), BUCKET) == 1 && station.wear(address(shop), BUCKET) == 0);
        assert(tools.toolWear(address(shop), BUCKET, 1) == 0 && station.wear(ALICE, BUCKET) == 0);
        vm.stopPrank();
    }
}

contract ToolServiceTest is WorkshopFixture {
    function testFullWearReductionSpendsWaterAndKeepsExistingWear() public {
        _open();
        _expandFarm(2, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        home.plant(1, 0);
        station.drawWater(7002);
        home.water(0);
        vm.stopPrank();
        reg.talents().setTalent(HOUSE, 1, 0, Traits.Effect.WearReduction, 10000);
        vm.startPrank(ALICE);
        home.water(1);
        assert(station.wear(ALICE, 7002) == 10000 && station.usesLeft(ALICE, 7002) == 1);
        vm.stopPrank();
    }

    function testDefaultAndExplicitNpcRequireMatchingCategoryAndAction() public {
        (, NpcBoard board) = _configureRound(1);
        _open();
        _fundedEquip(BOB);
        _stock(6001, 1);
        board.removeNpc(2);
        uint256 seller = board.addNpc("Tool seller", "", uint16(1) << uint8(Traits.Category.WateringCan), 1);
        uint256 maker = board.addNpc("Gardener", "", uint16(1) << uint8(Traits.Category.Fertilizer), 4);
        vm.startPrank(BOB);
        seed.approve(address(station), 20 ether);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.claimTool(7002);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.buyTool(7002, 20 ether, 1);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.claimToolAt(seller, 7003);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.buyToolAt(maker, 7002, 20 ether, 1);
        station.claimToolAt(seller, 7002);
        station.buyToolAt(seller, 7002, 20 ether, 1);
        assert(tools.balanceOf(BOB, 7002) == 2 && !station.claimed(BOB, 7003));
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.craft(6001);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.craftAt(seller, 6001);
        station.craftAt(maker, 6001);
        assert(items.balanceOf(ALICE, 6001) == 0 && tools.balanceOf(ALICE, 7000) == 1);
        vm.stopPrank();
    }

    function testIssuanceAndCommercePausesPreserveExistingEquipment() public {
        (RoundPolicy policy,) = _configureRound(1);
        _open();
        _fundedEquip(BOB);
        _expandFarm(1, 1);
        _stock(6001, 1);
        policy.setPaused(2, true);
        vm.startPrank(BOB);
        seed.approve(address(station), 20 ether);
        vm.expectRevert();
        station.claimTool(7003);
        vm.expectRevert();
        station.buyToolAt(2, 7003, 20 ether, 1);
        assert(!station.claimed(BOB, 7003) && tools.balanceOf(BOB, 7003) == 0);
        vm.stopPrank();
        policy.setPaused(2, false);
        policy.setPaused(4, true);
        vm.startPrank(BOB);
        vm.expectRevert();
        station.buyTool(7003, 20 ether, 1);
        assert(seed.allowance(BOB, address(station)) == 20 ether);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert();
        station.craftAt(2, 6001);
        assert(items.balanceOf(ALICE, 6001) == 1);
        station.drawWater(7003);
        station.fillTrough(0);
        assert(station.wear(ALICE, 7003) == 10000);
        vm.stopPrank();
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "./Workshop.t.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {Traits} from "../../src/Traits.sol";
import {Workshop} from "../../src/Workshop.sol";

contract ExpansionToolsTest is WorkshopFixture {
    uint256 constant HOE = 7004;
    uint256 constant HAMMER = 7005;
    uint256 constant SICKLE = 7006;

    function testGenesisMetadataAndWorkshopPermissions() public {
        (, NpcBoard board) = _configureRound(10);
        _open();
        assert(reg.nextItem() == 7007 && reg.edition(ITEM, 1).registered == 7);
        for (uint256 id = HOE; id <= SICKLE; ++id) {
            Traits.Category c = id == HOE ? Traits.Category.Hoe
                : id == HAMMER ? Traits.Category.Hammer : Traits.Category.Sickle;
            Traits.Data memory t = tools.traits(id);
            assert(t.category == c && t.typeId == id && t.generation == 1 && reg.itemGeneration(id) == 1);
            assert(t.wellCostBps == 0 && t.usesPerFill == 0 && tools.mintRoute(id) == Inventory.Route.ToolClaim);
            (string memory name, string memory attributes) = game.engine().displayAttributes(c, 0, 0, 0, 0);
            assert(keccak256(bytes(name)) == keccak256(bytes(id == HOE ? "Hoe" : id == HAMMER ? "Hammer" : "Sickle")));
            string memory expected = id != HAMMER
                ? ',{"trait_type":"Durability","value":100}'
                : ',{"trait_type":"Durability","value":1}';
            assert(keccak256(bytes(attributes)) == keccak256(bytes(expected)) && bytes(tools.uri(id)).length > 100);
        }

        board.editNpc(2, "Builder", "", uint16(1) << uint8(Traits.Category.Hoe), 1, true);
        vm.startPrank(ALICE);
        station.claimToolAt(2, HOE);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.claimTool(HAMMER);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        station.claimTool(SICKLE);
        assert(!station.claimed(ALICE, HAMMER) && !station.claimed(ALICE, SICKLE));
        vm.expectRevert();
        station.drawWater(HOE);
        vm.expectRevert(Inventory.NotIssuer.selector);
        tools.wearTool(ALICE, HOE, 1);
        vm.stopPrank();
    }

    function testHammerAlwaysBreaksAndReplacementCostsSeed() public {
        _open();
        vm.startPrank(ALICE);
        station.claimTool(HAMMER);
        vm.stopPrank();
        vm.startPrank(address(station));
        vm.expectRevert(Inventory.InvalidInventory.selector);
        tools.wearTool(ALICE, HAMMER, 0);
        vm.expectRevert(Inventory.InvalidInventory.selector);
        tools.wearTool(ALICE, HAMMER, 2);
        assert(tools.wearTool(ALICE, HAMMER, 1) == 1);
        assert(tools.balanceOf(ALICE, HAMMER) == 0 && tools.toolWear(ALICE, HAMMER, 0) == 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(HAMMER);
        (,, OfficialStore.Price memory p) = shop.quote(address(tools), HAMMER);
        assert(p.sale == 80 ether);
        uint256 before = seed.balanceOf(ALICE);
        seed.approve(address(station), p.sale);
        vm.expectRevert(Workshop.UnavailableTool.selector);
        station.buyTool(HAMMER, p.sale - 1, p.version);
        station.buyTool(HAMMER, p.sale, p.version);
        assert(seed.balanceOf(ALICE) == before - p.sale && tools.balanceOf(ALICE, HAMMER) == 1);
        vm.stopPrank();
    }

    function testHoeWearFollowsRepeatedBatchIdsAndInsufficientStackRollsBack() public {
        _open();
        vm.startPrank(ALICE);
        station.claimTool(HOE);
        vm.stopPrank();
        vm.startPrank(BOB);
        station.claimTool(HOE);
        vm.stopPrank();
        vm.startPrank(address(station));
        tools.wearTool(ALICE, HOE, 80);
        tools.wearTool(BOB, HOE, 95);
        vm.stopPrank();
        vm.startPrank(ALICE);
        tools.safeTransferFrom(ALICE, BOB, HOE, 1, "");
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(HOE);
        vm.stopPrank();
        uint256[] memory ids = new uint256[](2);
        uint256[] memory amounts = new uint256[](2);
        ids[0] = ids[1] = HOE;
        amounts[0] = amounts[1] = 1;
        vm.startPrank(BOB);
        tools.safeBatchTransferFrom(BOB, ALICE, ids, amounts, "");
        vm.stopPrank();

        uint256 version = tools.outflow(ALICE, HOE);
        vm.startPrank(address(station));
        vm.expectRevert(Inventory.InvalidInventory.selector);
        tools.wearTool(ALICE, HOE, 26);
        assert(tools.balanceOf(ALICE, HOE) == 2 && tools.outflow(ALICE, HOE) == version);
        assert(tools.toolWear(ALICE, HOE, 0) == 95 && tools.toolWear(ALICE, HOE, 1) == 80);
        assert(tools.wearTool(ALICE, HOE, 15) == 90);
        assert(tools.balanceOf(ALICE, HOE) == 1 && tools.toolWear(ALICE, HOE, 0) == 90);
        assert(tools.wearTool(ALICE, HOE, 10) == 100 && tools.balanceOf(ALICE, HOE) == 0);
        vm.stopPrank();
    }

    function testHoeListingIsInvalidatedByExpansionAndNewOrderTransfersWear() public {
        _open();
        _fundedEquip(BOB);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        vm.startPrank(ALICE);
        station.claimTool(HOE);
        tools.setApprovalForAll(address(market), true);
        market.list(address(tools), HOE, 1, 2 ether, uint64(block.number + 500));
        seed.approve(address(station), 500 ether);
        station.unlockPlot(1, 500 ether);
        assert(market.status(1) == Marketplace.Status.Moved);
        market.list(address(tools), HOE, 1, 2 ether, uint64(block.number + 500));
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 2 ether);
        market.buy(2, 1, 2 ether, BOB);
        assert(station.wear(BOB, HOE) == 5 && station.wear(ALICE, HOE) == 0);
        assert(!station.claimed(BOB, HOE) && station.claimed(ALICE, HOE));
        vm.stopPrank();
    }
}

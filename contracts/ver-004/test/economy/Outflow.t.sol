// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {Genesis} from "../../src/Genesis.sol";
import {GenesisCharacters, PropertyCollection, Inventory} from "../../src/GenesisAssets.sol";
import {Equipment} from "../../src/Equipment.sol";

contract OutflowTest is FarmScenario {
    function testSeparatePerOwnerAndIdIgnoreInboundSelfAndZero() public {
        Inventory items = home.farmGoods();
        _wheat(ALICE, 1);
        assert(items.outflow(ALICE, 3000) == 1 && items.outflow(ALICE, 4000) == 0);
        vm.startPrank(ALICE);
        items.safeTransferFrom(ALICE, ALICE, 4000, 3, "");
        items.safeTransferFrom(ALICE, BOB, 4000, 0, "");
        assert(items.outflow(ALICE, 4000) == 0);
        uint256[] memory ids = new uint256[](2);
        ids[0] = 4000;
        ids[1] = 4000;
        uint256[] memory units = new uint256[](2);
        units[0] = 1;
        units[1] = 1;
        items.safeBatchTransferFrom(ALICE, BOB, ids, units, "");
        vm.stopPrank();
        assert(items.outflow(ALICE, 4000) == 2 && items.outflow(BOB, 4000) == 0);
        vm.startPrank(BOB);
        items.safeTransferFrom(BOB, ALICE, 4000, 2, "");
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 3 && items.outflow(ALICE, 4000) == 2);
    }

    function testRejectedFarmTransferDoesNotChangeVersion() public {
        PropertyCollection property = game.farms();
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        property.safeTransferFrom(ALICE, address(this), 0);
        vm.stopPrank();
        assert(property.outflow(ALICE, 0) == 0 && property.ownerOf(0) == ALICE && home.planted(ALICE) == 1);
    }

    function testFounderZeroTransferOutAndBack() public {
        GenesisCharacters actors = game.characters();
        vm.startPrank(ALICE);
        uint256 id = game.requestDraw(Genesis.Category.Character);
        source.deliver(game, id, 0);
        game.settleCharacters();
        game.claim(Genesis.Category.Character);
        actors.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        actors.transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        assert(actors.ownerOf(0) == ALICE && actors.outflow(ALICE, 0) == 1 && actors.outflow(BOB, 0) == 1);
    }
}

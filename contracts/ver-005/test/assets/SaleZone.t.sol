// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {HomeMetadataFixture} from "./InteractionMetadata.t.sol";
import {SaleZone} from "../../src/SaleZone.sol";
import {SaleBundle} from "../../src/SaleBundle.sol";
import {Genesis} from "../../src/Genesis.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

contract SaleZoneTest is HomeMetadataFixture {
    function _afterOpen() internal override {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
    }

    function _exercise(address token, SaleBundle ledger) private {
        SaleZone zone = room.saleZone();
        uint256 end = block.timestamp + 1 days;
        bytes32 digest = ledger.saleDigest(0);
        SaleZone.Parameters memory p;
        p.offerer = ALICE;
        p.fulfiller = BOB;
        p.endTime = end;
        p.offer = new SaleZone.Spent[](1);
        p.offer[0] = SaleZone.Spent(2, token, 0, 1);
        p.zoneHash = digest;
        vm.expectRevert();
        zone.authorizeOrder(p);
        vm.startPrank(ALICE);
        ledger.lockSale(0, digest, end);
        p.zoneHash = bytes32(uint256(9));
        vm.expectRevert();
        zone.authorizeOrder(p);
        p.zoneHash = digest;
        p.endTime++;
        vm.expectRevert();
        zone.authorizeOrder(p);
        p.endTime = end;
        p.offer[0].token = address(game.farms());
        vm.expectRevert();
        zone.authorizeOrder(p);
        p.offer[0].token = token;
        require(zone.authorizeOrder(p) == zone.authorizeOrder.selector);
        vm.expectRevert();
        zone.validateOrder(p);
        IERC721(token).transferFrom(ALICE, BOB, 0);
        require(zone.validateOrder(p) == zone.validateOrder.selector);
        p.zoneHash = bytes32(uint256(99));
        vm.expectRevert();
        zone.validateOrder(p);
        vm.stopPrank();
    }

    function testRestrictedHouseAndCharacterOrders() public {
        _exercise(address(game.houses()), room);
        _exercise(address(game.characters()), closet);
    }
}

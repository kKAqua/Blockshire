// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {WardrobeFixture, CharacterOnlyWallet} from "./Wardrobe.t.sol";
import {Workshop} from "../../src/Workshop.sol";
import {ShopCollection} from "../../src/ShopCollection.sol";
import {Genesis} from "../../src/Genesis.sol";

contract StarterReceiver is ERC1155Holder, CharacterOnlyWallet {}

contract StarterDeliveryTest is WardrobeFixture {
    function testContractWalletAutomaticallyReceivesAllBoundItems() public {
        _bind();
        address player = address(new StarterReceiver());
        _activate(player);
        vm.startPrank(player);
        game.drawGenesisBundle(7);
        vm.stopPrank();
        _hasTools(player);
        source.deliver(game, 3, 0);
        source.deliver(game, 2, 0);
        source.deliver(game, 1, 3);
        assert(home.canPlay(player));
        assert(actors.ownerOf(3) == player && room.issued(3));
        assert(room.look(3).bindOutfit && room.look(3).bindHeadwear);
        _stock(player, 1, 1, 1);
        _stock(player, 103, 1, 1);
        uint256 house = game.houses().tokenOfOwnerByIndex(player, 0);
        assert(decor.issued(house) && decor.hasBed(house) && decor.hasWardrobe(player));
        (uint256 version, uint32[] memory props) = decor.layout(house);
        assert(version == 1 && props.length == 2);
        for (uint256 i; i < props.length; ++i) {
            uint256 id = 1000 + uint256(uint8(props[i]));
            assert(props[i] >> 31 == 1 && decor.worn(player, id) == 1 && decor.balanceOf(player, id) == 1);
        }
        vm.startPrank(player);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        room.claim(3);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        decor.claim(house);
        vm.expectRevert(ShopCollection.Unauthorized.selector);
        room.issueOriginal(player, 3);
        vm.expectRevert(ShopCollection.Unauthorized.selector);
        decor.issueOriginal(player, house);
        vm.stopPrank();
        _hasTools(player);
    }

    function testToolGrantsReuseExistingClaimsAndCannotBeReplayedAfterTransfer() public {
        _bind();
        Workshop work = wild.workshop();
        vm.expectRevert(Workshop.Forbidden.selector);
        work.issueStarterTools(ALICE);
        vm.startPrank(ALICE);
        work.claimTool(7002);
        game.drawGenesisBundle(7);
        _hasTools(ALICE);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        work.claimTool(7004);
        home.items().safeTransferFrom(ALICE, BOB, 7002, 1, "");
        vm.stopPrank();
        vm.startPrank(address(game));
        work.issueStarterTools(ALICE);
        vm.stopPrank();
        assert(home.items().balanceOf(ALICE, 7002) == 0 && home.items().balanceOf(BOB, 7002) == 1);
        for (uint256 id = 7003; id <= 7006; ++id) assert(home.items().balanceOf(ALICE, id) == 1);
    }

    function _hasTools(address player) private view {
        Workshop work = wild.workshop();
        for (uint256 id = 7002; id <= 7006; ++id) {
            assert(work.claimed(player, id));
            assert(home.items().balanceOf(player, id) == 1 && work.wear(player, id) == 0);
        }
    }
}

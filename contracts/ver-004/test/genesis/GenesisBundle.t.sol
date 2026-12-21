// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "../economy/Economy.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Equipment} from "../../src/Equipment.sol";

contract GenesisBundleTest is EconomyFixture {
    function testSingleSubmissionWithReverseCallbacksAndZeroIds() public {
        vm.startPrank(ALICE);
        game.drawGenesisBundle(7);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.drawGenesisBundle(1);
        vm.stopPrank();
        assert(game.requestCount() == 3 && game.seatsLeft() == 12);
        for (uint256 id = 1; id <= 3; ++id) {
            assert(game.bundled(id) && source.deliveriesRequested(address(game), id) == 1);
        }
        for (uint256 id = 3; id > 0; --id) {
            assert(!home.canPlay(ALICE));
            source.deliver(game, id, 0);
            assert(game.status(ALICE, Genesis.Category(id - 1)) == Genesis.State.Minted);
        }
        assert(home.canPlay(ALICE));
        (bool c, uint256 actor, uint256 house, uint256 farm, bool h, bool f) = home.equipped(ALICE);
        assert(c && h && f && actor == 0 && house == 0 && farm == 0);
        vm.expectRevert(Genesis.InvalidCallback.selector);
        source.deliver(game, 1, 0);
    }

    function testStaleLastPoolRollsBackTwoEarlierRequestsAndAllowsPartialRetry() public {
        _draw(ALICE, Genesis.Category.Farm, 0);
        assert(!game.bundled(1));
        vm.startPrank(ALICE);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.drawGenesisBundle(7);
        assert(game.requestCount() == 1 && game.seatsLeft() == 13);
        assert(!source.requested(address(game), 2));
        (,, uint256 houses) = reg.genesisAvailability(HOUSE);
        assert(houses == 39 && game.paidDraw().starterLeft(1) == 13);
        game.drawGenesisBundle(3);
        vm.stopPrank();
        source.deliver(game, 2, 0);
        source.deliver(game, 3, 0);
        assert(!home.canPlay(ALICE));
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 0);
        vm.stopPrank();
        assert(home.canPlay(ALICE));
    }

    function testNoSilentFallbackWhenCharacterSoldOut() public {
        for (uint256 i; i < 13; ++i) ctrl.mintStock(CHARACTER, 1, i);
        vm.startPrank(BOB);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.drawGenesisBundle(7);
        game.drawGenesisBundle(6);
        vm.stopPrank();
        source.deliver(game, 2, 0);
        source.deliver(game, 1, 0);
        (bool c,,,, bool h, bool f) = home.equipped(BOB);
        assert(!c && h && f && !home.canPlay(BOB));
    }

    function testRejectInvalidMasksInactiveAndForeignAutoEquip() public {
        vm.startPrank(address(42));
        vm.expectRevert(Genesis.Unavailable.selector);
        game.drawGenesisBundle(7);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.drawGenesisBundle(0);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.drawGenesisBundle(8);
        vm.expectRevert(Equipment.InvalidHook.selector);
        home.equipStarter(BOB, AssetRegistry.Kind.Character, 0);
        vm.stopPrank();
        assert(game.requestCount() == 0);
    }

    function testLaterArrivalNeverReplacesAnEquippedGift() public {
        _draw(BOB, Genesis.Category.Character, 0);
        vm.startPrank(ALICE);
        game.drawGenesisBundle(1);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.characters().transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        vm.stopPrank();
        source.deliver(game, 2, 0);
        (bool c, uint256 hero,,,,) = home.equipped(ALICE);
        assert(c && hero == 0 && home.characters().balanceOf(ALICE) == 2);
    }
}

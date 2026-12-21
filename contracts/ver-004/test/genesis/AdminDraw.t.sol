// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture, RejectOnce} from "../economy/Economy.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {Traits} from "../../src/Traits.sol";

/// @dev Production admission and mint paths with deterministic asynchronous callbacks.
contract AdminDrawTest is EconomyFixture {
    RoundPolicy private policy;
    Genesis.Category private constant ACTOR = Genesis.Category.Character;
    Genesis.Category private constant HOME = Genesis.Category.House;

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        (policy,) = _configureRound(1);
    }

    function _owner(address next) private {
        game.transferOwnership(next);
        vm.startPrank(next);
        game.acceptOwnership();
        vm.stopPrank();
    }

    function testActivationAndFirstDrawCannotBeSkipped() public {
        address next = address(0xCA11);
        _owner(next);
        vm.startPrank(next);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestAdminDraw(ACTOR);
        vm.stopPrank();
        _activate(next);
        vm.startPrank(next);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestAdminDraw(ACTOR);
        uint256 first = game.requestDraw(ACTOR);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestAdminDraw(ACTOR);
        source.deliver(game, first, 0);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestDraw(ACTOR);
        policy.setPaused(2, true);
        vm.expectRevert();
        game.requestAdminDraw(ACTOR);
        assert(game.requestOf(next, ACTOR) == first && game.seatsLeft() == 12);
        policy.setPaused(2, false);
        uint256 second = game.requestAdminDraw(ACTOR);
        policy.setPaused(2, true);
        source.deliver(game, second, 0);
        vm.stopPrank();
        assert(game.characters().balanceOf(next) == 2 && game.seatsLeft() == 11);
        assert(seed.balanceOf(next) == 0 && game.admitted() == 3);
    }

    function testOwnershipMovesOnlyTheRightToStartFutureDraws() public {
        _draw(ALICE, ACTOR, 0);
        _draw(BOB, ACTOR, 0);
        _owner(ALICE);
        vm.startPrank(ALICE);
        uint256 second = game.requestAdminDraw(ACTOR);
        game.transferOwnership(BOB);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        game.requestAdminDraw(ACTOR);
        game.acceptOwnership();
        uint256 third = game.requestAdminDraw(ACTOR);
        vm.stopPrank();
        source.deliver(game, third, 0);
        assert(game.status(BOB, ACTOR) == Genesis.State.Pending);
        vm.startPrank(BOB);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestAdminDraw(ACTOR);
        vm.stopPrank();
        source.deliver(game, second, 0);
        assert(game.characters().balanceOf(ALICE) == 2 && game.characters().balanceOf(BOB) == 2);
        assert(game.requestOf(ALICE, ACTOR) == second && game.requestOf(BOB, ACTOR) == third);
        vm.startPrank(ALICE);
        vm.expectRevert();
        game.requestAdminDraw(ACTOR);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestDraw(ACTOR);
        vm.stopPrank();
        assert(game.assigned() == 4);
    }

    function testDeferredResultMustBeDeliveredBeforeAnotherRequest() public {
        RejectOnce receiver = new RejectOnce();
        address who = address(receiver);
        _activate(who);
        _owner(who);
        vm.startPrank(who);
        uint256 founder = game.requestDraw(ACTOR);
        uint256 first = game.requestDraw(HOME);
        source.deliver(game, first, 0);
        assert(game.status(who, HOME) == Genesis.State.Fulfilled);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestAdminDraw(HOME);
        assert(game.requestOf(who, HOME) == first);
        receiver.accept();
        game.claim(HOME);
        source.deliver(game, founder, 1);
        source.deliver(game, game.requestAdminDraw(ACTOR), 2);
        uint256 next = game.requestAdminDraw(HOME);
        vm.expectRevert(Genesis.InvalidCallback.selector);
        source.deliver(game, first, 99);
        source.deliver(game, next, 0);
        vm.stopPrank();
        assert(game.houses().balanceOf(who) == 2);
        (address player, Genesis.Category pool, Genesis.State state,,, uint256 token) = game.draws(first);
        assert(player == who && pool == HOME && state == Genesis.State.Minted && token == 0);
        assert(game.requestOf(who, HOME) == next && game.status(who, HOME) == Genesis.State.Minted);
    }

    function testAllPoolsShareTheirCapsWithPlayersAndOfficialStock() public {
        ctrl.mintStock(CHARACTER, 1, 2);
        ctrl.mintStock(HOUSE, 1, 2);
        ctrl.mintStock(FARM, 1, 2);
        _owner(ALICE);
        for (uint8 i; i < 3; ++i) {
            Genesis.Category pool = Genesis.Category(i);
            _draw(ALICE, pool, 0);
            _draw(BOB, pool, 0);
            vm.startPrank(BOB);
            vm.expectRevert();
            game.requestAdminDraw(pool);
            vm.stopPrank();
            vm.startPrank(ALICE);
            for (uint256 j; j < 10; ++j) {
                uint256 request = game.requestAdminDraw(pool);
                assert(source.deliveriesRequested(address(game), request) == 1);
                source.deliver(game, request, 0);
                assert(game.status(ALICE, pool) == Genesis.State.Minted);
            }
            vm.expectRevert(Genesis.Unavailable.selector);
            game.requestAdminDraw(pool);
            vm.stopPrank();
            assert(reg.edition(Traits.Category(i), 1).totalMints == 13);
        }
        assert(game.seatsLeft() == 0 && game.characters().balanceOf(ALICE) == 11);
        assert(game.characters().ownerOf(2) == address(shop) && game.requestCount() == 36);
        uint64[3] memory homes = [uint64(12), 0, 0];
        uint64[3] memory farms = [uint64(12), 0, 0];
        for (uint256 i; i < 3; ++i) {
            assert(reg.drawPrize(HOUSE, 1, i).claimed == homes[i]);
            assert(reg.drawPrize(FARM, 1, i).claimed == farms[i]);
        }
    }
}

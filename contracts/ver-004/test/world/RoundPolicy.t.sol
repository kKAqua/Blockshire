// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {Habitat} from "../../src/Wildlife.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";

/// @dev Use the production Genesis and the production order of operations.
contract RoundPolicyTest is WorkshopFixture {
    RoundPolicy private control;
    NpcBoard private board;

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        vm.expectRevert(Genesis.InvalidHomestead.selector);
        game.setPrice(usdc, 1e6);
        (control, board) = _configureRound(1);
    }

    function testPolicyAndRewardAuthorityAreBoundOnce() public {
        assert(game.npcBoard() == address(board) && game.policy() == control && control.speed() == 1);
        vm.expectRevert(Genesis.InvalidHomestead.selector);
        game.configureRound(address(control), address(board));
        vm.expectRevert(RoundPolicy.InvalidModule.selector);
        control.setPaused(7, true);
        vm.startPrank(ALICE);
        vm.expectRevert(RoundPolicy.Unauthorized.selector);
        control.setPaused(1, true);
        vm.expectRevert();
        seed.rewardQuest(ALICE, 1 ether);
        vm.expectRevert();
        items.burnForQuest(BOB, 4000, 1);
        vm.stopPrank();
        assert(seed.totalSupply() == 160_000 ether && seed.balanceOf(reserve) == 160_000 ether);
        assert(home.shop() == reserve);
        vm.expectRevert();
        seed.fundBuybacks(ALICE);
    }

    function testStopNewActivationsOrDrawsWithoutTrappingPendingOwners() public {
        address carol = address(0xCA11);
        control.setPaused(1, true);
        usdc.faucet(carol, 1e6);
        vm.startPrank(carol);
        usdc.approve(address(game), 1e6);
        vm.expectRevert();
        game.activate(usdc, 1e6, 1);
        vm.stopPrank();
        assert(!game.active(carol) && usdc.balanceOf(carol) == 1e6);
        vm.startPrank(ALICE);
        uint256 id = game.requestDraw(Genesis.Category.Character);
        vm.stopPrank();
        control.setPaused(2, true);
        vm.startPrank(BOB);
        vm.expectRevert();
        game.requestDraw(Genesis.Category.Character);
        vm.stopPrank();
        source.deliver(game, id, 0);
        assert(game.characters().ownerOf(0) == ALICE);
        control.setPaused(1, false);
        vm.startPrank(carol);
        game.activate(usdc, 1e6, 1);
        vm.stopPrank();
        assert(game.active(carol) && seed.balanceOf(carol) == 0);
        assert(game.paidDraw().grantAmount(carol) == 1_000 ether);
    }

    function testTradingPauseStillAllowsCancellation() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        _firstEquip(BOB);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        address nft = address(game.characters());
        vm.startPrank(ALICE);
        game.characters().approve(address(market), 0);
        uint256 order = market.list(nft, 0, 1, 2 ether, uint64(block.number + 200));
        vm.stopPrank();
        control.setPaused(3, true);
        vm.startPrank(BOB);
        seed.approve(address(market), 2 ether);
        vm.expectRevert();
        market.buy(order, 1, 2 ether, BOB);
        vm.stopPrank();
        vm.startPrank(ALICE);
        market.cancel(order);
        assert(market.status(order) == Marketplace.Status.Cancelled);
        vm.expectRevert();
        market.list(nft, 0, 1, 2 ether, uint64(block.number + 200));
        vm.stopPrank();
        assert(game.characters().ownerOf(0) == ALICE && seed.balanceOf(BOB) == 1_000 ether);
    }

    function testProductionContinuesWhileStoreAndScoutingPause() public {
        _open();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        vm.stopPrank();
        control.setPaused(4, true);
        control.setPaused(6, true);
        vm.startPrank(ALICE);
        vm.expectRevert();
        home.buy(3000, 1);
        vm.expectRevert();
        wild.buyAnimal(0);
        address habitat = address(wild.habitat());
        seed.approve(habitat, 100 ether);
        vm.expectRevert();
        Habitat(habitat).repair(1, 100);
        vm.expectRevert();
        wild.scout();
        home.plant(0, 0);
        station.drawWater(7002);
        home.water(0);
        vm.stopPrank();
        assert(station.usesLeft(ALICE, 7002) == 2);
    }
}

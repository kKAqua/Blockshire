// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {PaidDraw} from "../../src/PaidDraw.sol";
import {NpcFixture} from "./NpcBoard.t.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {BuybackTreasury} from "../../src/OfficialStore.sol";
import {Treasury} from "../../src/Admission.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";

contract FixedSupplyTest is NpcFixture {
    function testLiveClaimSurvivesEmptyPoolAndDeferredGrant() public {
        (, NpcBoard board) = _start();
        NpcBoard.Task memory t = _find(board, 4000);
        _stock(4000, t.units);
        _equipBob();
        assert(t.reward == 25 ether && seed.FIXED_SUPPLY() == 160_000 ether);
        assert(seed.totalSupply() == seed.FIXED_SUPPLY() && seed.reservePool() == reserve);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        vm.stopPrank();
        assert(board.reservedRewards() == t.reward);
        uint256 free = seed.availableReserve();
        assert(free + t.reward == seed.balanceOf(reserve));
        // Exercise the same reserve payment gate as an official buyback.
        BuybackTreasury pool = shop.pool();
        vm.startPrank(address(shop));
        pool.pay(BOB, free);
        vm.expectRevert();
        pool.pay(BOB, 1 ether);
        vm.stopPrank();
        assert(seed.availableReserve() == 0 && seed.balanceOf(reserve) == t.reward);
        vm.startPrank(BOB);
        vm.expectRevert(NpcBoard.BudgetExceeded.selector);
        board.accept(t.npcId, t.day);
        vm.stopPrank();

        PaidDraw rewards = game.paidDraw();
        address newcomer = address(0xC002);
        usdc.faucet(newcomer, 1e6);
        vm.startPrank(newcomer);
        usdc.approve(address(game), 1e6);
        game.activateAtGrant(usdc, 1e6, 1, 1000 ether);
        vm.stopPrank();
        assert(game.active(newcomer) && usdc.balanceOf(newcomer) == 0 && game.admitted() == 3);
        assert(seed.balanceOf(newcomer) == 0 && game.paidDraw().pendingGrant(newcomer) == 0);
        uint256 id = _firstEquip(newcomer);
        assert(game.paidDraw().characterGranted(id));
        assert(game.paidDraw().pendingGrant(newcomer) == 1000 ether && seed.balanceOf(newcomer) == 0);
        vm.startPrank(newcomer);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        rewards.claimGrant();
        vm.stopPrank();
        assert(board.reservedRewards() == t.reward && seed.balanceOf(reserve) == t.reward);

        board.setBudgets(0, 0);
        uint256 before = seed.balanceOf(ALICE);
        vm.startPrank(ALICE);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == before + t.reward && seed.balanceOf(reserve) == 0);
        assert(board.reservedRewards() == 0 && seed.totalSupply() == 160_000 ether);

        vm.startPrank(BOB);
        assert(seed.transfer(reserve, 1000 ether));
        vm.stopPrank();
        vm.startPrank(newcomer);
        rewards.claimGrant();
        vm.expectRevert(PaidDraw.NotReady.selector);
        rewards.claimGrant();
        vm.stopPrank();
        assert(rewards.pendingGrant(newcomer) == 0);
        assert(seed.balanceOf(newcomer) == 1000 ether && seed.availableReserve() == 0);
        assert(seed.totalSupply() == 160_000 ether);
    }

    function testExpiryFreesReserveAndOnlyOwnerMayWithdraw() public {
        (, NpcBoard board) = _start();
        NpcBoard.Task memory t = board.dailyTask(1);
        uint256 free = seed.availableReserve();
        vm.startPrank(ALICE);
        board.accept(1, t.day);
        seed.transfer(address(game.treasury()), 2 ether);
        vm.stopPrank();
        assert(seed.availableReserve() == free - t.reward);
        clock.warp(clock.getBlockTimestamp() + 7 * DAY);
        assert(board.reservedRewards() == 0 && seed.availableReserve() == free);
        Treasury treasury = game.treasury();
        BuybackTreasury pool = shop.pool();
        vm.expectRevert();
        pool.pay(ALICE, 1 ether);
        vm.startPrank(ALICE);
        vm.expectRevert();
        treasury.withdraw(seed, ALICE, 2 ether);
        vm.stopPrank();
        assert(seed.balanceOf(address(treasury)) == 2 ether);
        uint256 before = seed.balanceOf(ALICE);
        treasury.withdraw(seed, ALICE, 1 ether);
        treasury.withdraw(seed, reserve, 1 ether);
        assert(seed.availableReserve() == free + 1 ether && seed.balanceOf(ALICE) == before + 1 ether);
    }

    function testRewardLimitsAndWholeUnitRounding() public {
        (, NpcBoard board) = _start();
        FarmBalance balance = FarmBalance(address(home.balanceRules()));
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        balance.setStarterGrant(1001 ether, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        balance.setStarterGrant(1 ether + 1, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        balance.setStarterGrant(0, 0);
        vm.expectRevert(NpcBoard.InvalidQuestTerms.selector);
        board.setBudgets(5001 ether, 100 ether);
        vm.expectRevert(NpcBoard.InvalidQuestTerms.selector);
        board.setBudgets(5000 ether, 101 ether);
        vm.expectRevert(NpcBoard.InvalidQuestTerms.selector);
        board.setBudgets(5000 ether - 1, 100 ether);
        board.setQuestScale(1, 0);
        assert(board.dailyTask(1).reward == 1 ether);
        board.setQuestScale(5555, 1);
        NpcBoard.Task memory wheat = _find(board, 4000);
        assert(wheat.reward == 13 ether);
    }
}

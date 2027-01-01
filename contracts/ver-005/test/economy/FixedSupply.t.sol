// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {PaidDraw} from "../../src/PaidDraw.sol";
import {NpcFixture} from "./NpcBoard.t.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {BuybackTreasury} from "../../src/OfficialStore.sol";
import {Treasury} from "../../src/Admission.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";

contract FixedSupplyTest is NpcFixture {
    function testLiveClaimSurvivesEmptyPoolAndStarterEquipment() public {
        (, NpcBoard board) = _start();
        NpcBoard.Task memory t = _find(board, 4000);
        _stock(4000, t.units);
        _equipBob();
        assert(t.reward == 25 ether );
        assert(seed.totalSupply() == 160_000 ether && seed.reservePool() == reserve);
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
        game.activate(usdc, 1e6, 1);
        vm.stopPrank();
        assert(game.active(newcomer) && usdc.balanceOf(newcomer) == 0 && game.admitted() == 3);
        assert(seed.balanceOf(newcomer) == 0);
        uint256 id = _firstEquip(newcomer);
        assert(rewards.everEquipped(id) && seed.balanceOf(newcomer) == 0);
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
        assert(seed.balanceOf(newcomer) == 0 && seed.availableReserve() == 1000 ether);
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
        balance.setStarterCounts(13, 4, 3, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        balance.setStarterCounts(6, 13, 3, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        balance.setStarterCounts(6, 4, 13, 0);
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

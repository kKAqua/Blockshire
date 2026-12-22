// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {NpcFixture} from "./NpcBoard.t.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";

contract QuestFundingTest is NpcFixture {
    MonetaryPolicy private economy;
    NpcBoard private board;

    function _beforeGenesis() internal override {
        source.enableProductionSeed();
    }

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _economyHome() internal pure override returns (string memory) {
        return "Fixtures.sol:BaselineHomestead";
    }

    function _beforeOpen() internal override {
        (, board) = _configureRound(100);
        economy = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy", abi.encode(seed, shop)));
        seed.bindMonetary(address(economy));
        economy.initialize();
        GenesisPlan.Crop memory wheat = home.plan().crop(0);
        wheat.baseBlocks = 2250;
        wheat.units = 5;
        home.balanceRules().setCropRule(0, wheat, 1, home.balanceRules().balanceRevision());
    }

    function _afterOpen() internal override {
        _firstEquip(ALICE);
        _draw(ALICE, Genesis.Category.Farm, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        wild.workshop().claimTool(7006);
        vm.stopPrank();
    }

    function _produce() private {
        vm.startPrank(ALICE);
        home.plant(0, 0);
        clock.warp(clock.getBlockTimestamp() + 40);
        home.harvest(0);
        vm.stopPrank();
    }

    function testPolicyDefaultsAndPreExistingStockNeverCompleteAnOrder() public {
        assert(board.globalBudget() == 100 ether && board.walletBudget() == 36 ether);
        (uint16 count, uint16 cap) = board.questTerms(0);
        assert(count == 3 && cap == 6);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.snapshotDefaults();
        _produce();
        assert(economy.produced(ALICE, 4000) == 5 && seed.balanceOf(ALICE) == 0);
        NpcBoard.Task memory t = _find(board, 4000);
        uint256 prior = seed.availableReserve();
        assert(t.reward == 20 ether && t.units == 5);
        vm.startPrank(ALICE);
        board.acceptAtTerms(t.npcId, t.day, 5, t.reward);
        assert(board.activeTasks(ALICE)[0].progress == 0);
        vm.expectRevert();
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(seed.availableReserve() + t.reward == prior && items.balanceOf(ALICE, 4000) == 5);
        board.setQuestTerms(4000, 1, 1, board.questRevision());
        _produce();
        vm.startPrank(ALICE);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(economy.used(ALICE, 4000) == 10 && items.balanceOf(ALICE, 4000) == 5);
        assert(seed.balanceOf(ALICE) == t.reward && board.reservedRewards() == 0);
        uint256 d = clock.getBlockTimestamp() / 1 days;
        assert(economy.activeFarms(d) == 1 && economy.activePlots(d) == 1);
    }

    function testTwoOrdersCannotReuseOneProductionBatch() public {
        _produce();
        board.setBudgets(100 ether, 60 ether);
        NpcBoard.Task memory first = _find(board, 4000);
        NpcBoard.Task memory second;
        for (uint256 i = 0; i < 256; ++i) {
            uint256 next = board.addNpc("Farmer", "", 0, 0);
            second = board.dailyTask(next);
            if (second.item == 4000) break;
        }
        assert(second.item == 4000);
        vm.startPrank(ALICE);
        board.accept(first.npcId, first.day);
        board.accept(second.npcId, second.day);
        vm.stopPrank();
        _produce();
        vm.startPrank(ALICE);
        assert(board.activeTasks(ALICE)[0].progress == 5);
        board.deliver(second.npcId, second.day);
        assert(board.activeTasks(ALICE)[0].progress == 0);
        vm.expectRevert();
        board.deliver(first.npcId, first.day);
        vm.stopPrank();
        assert(board.reservedRewards() == first.reward && items.balanceOf(ALICE, 4000) == 5);
        _produce();
        vm.startPrank(ALICE);
        board.deliver(first.npcId, first.day);
        vm.stopPrank();
        assert(board.reservedRewards() == 0 && seed.balanceOf(ALICE) == first.reward + second.reward);
    }

    function testWaterProgressIsExclusiveAndSurvivesADayGap() public {
        NpcBoard.Task memory first = _find(board, 0);
        NpcBoard.Task memory second;
        for (uint256 i; i < 256; ++i) {
            uint256 next = board.addNpc("Gardener", "", 0, 0);
            second = board.dailyTask(next);
            if (second.item == 0) break;
        }
        assert(second.item == 0 && second.npcId != 0);
        vm.startPrank(ALICE);
        board.accept(first.npcId, first.day);
        board.accept(second.npcId, second.day);
        vm.stopPrank();
        // Isolate the same authenticated callback used by manual and rain watering.
        vm.startPrank(address(home));
        board.recordWater(ALICE);
        board.recordWater(ALICE);
        clock.warp(clock.getBlockTimestamp() + 2 * DAY);
        board.recordWater(ALICE);
        NpcBoard.Task[] memory active = board.activeTasks(ALICE);
        assert(active[0].progress == 2 && active[1].progress == 0);
        clock.warp(clock.getBlockTimestamp() + DAY);
        board.recordWater(ALICE);
        vm.stopPrank();
        vm.startPrank(ALICE);
        board.deliver(first.npcId, first.day);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == 6 ether && board.reservedRewards() == 6 ether);
    }

    function testCraftedFeedCountsOnceWithoutAddingAnActiveFarm() public {
        _grantStock(items, ALICE, 4000, 4);
        NpcBoard.Task memory t = _find(board, 7001);
        assert(t.units == 2 && t.reward != 0 && t.reward <= 16 ether);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        wild.workshop().craft(4000);
        wild.workshop().craft(4000);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(economy.used(ALICE, 7001) == 2 && seed.balanceOf(ALICE) == t.reward);
        assert(economy.activeFarms(clock.getBlockTimestamp() / 1 days) == 0);
    }
}

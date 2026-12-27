// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";

/// Exercise the production policy binding. Legacy fixtures without a policy
/// intentionally retain their original unbound limits.
contract QuestDefaultsTest is EconomyFixture {
    MonetaryPolicy private ledger;
    NpcBoard private board;

    function _beforeGenesis() internal override {
        source.enableProductionSeed();
    }

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        (, board) = _configureRound(1);
        ledger = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy", abi.encode(seed, shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
    }

    function _equip() private {
        _firstEquip(ALICE);
        for (uint8 i = 2; i > 0; --i) {
            Genesis.Category kind = Genesis.Category(i);
            _draw(ALICE, kind, 0);
            (,,,,, uint256 id) = game.draws(game.requestOf(ALICE, kind));
            vm.startPrank(ALICE);
            home.equip(AssetRegistry.Kind(i), id);
            vm.stopPrank();
        }
        assert(home.canPlay(ALICE));
    }

    function _offer(uint256 item) private returns (NpcBoard.Task memory t) {
        for (uint256 id = 1; id <= 512; ++id) {
            if (id > board.npcCount()) board.addNpc("Resident", "", 0, 0);
            t = board.dailyTask(id);
            if (t.item == item) return t;
        }
        revert("Missing task template");
    }

    function _accept(NpcBoard.Task memory t) private {
        vm.startPrank(ALICE);
        board.acceptAtTerms(t.npcId, t.day, t.units, t.reward);
        vm.stopPrank();
    }

    function _deliver(NpcBoard.Task memory t) private {
        _grantStock(items, ALICE, t.item, t.units);
        vm.startPrank(address(items));
        ledger.recordProduction(1, ALICE, t.item, t.units);
        vm.stopPrank();
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(board), true);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
    }

    function _check(uint256 spent, uint256 held, uint256 global, uint256 wallet) private view {
        (,,, uint256 allPaid, uint256 paid) = board.budget(ALICE);
        (uint256 allHeld, uint256 reserved, uint256 allFree, uint256 free) = board.availability(ALICE);
        assert(allPaid == spent && paid == spent && allHeld == held && reserved == held);
        assert(allFree == global && free == wallet);
    }

    function testPolicyDefaultsAndExistingPaymentsSurviveAnAdminChange() public {
        assert(board.globalBudget() == 78 ether && board.walletBudget() == 72 ether);
        assert(ledger.questCash() == 1400 ether);
        _check(0, 0, 78 ether, 72 ether);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.snapshotDefaults();
        _equip();
        uint256 supply = seed.totalSupply();
        uint256 balance = seed.balanceOf(ALICE);
        NpcBoard.Task memory wheat = _offer(4000);
        NpcBoard.Task memory potato = _offer(4002);
        NpcBoard.Task memory water = _offer(0);
        assert(wheat.reward == 20 ether && potato.reward == 14 ether && water.reward == 6 ether);
        _accept(wheat);
        _accept(potato);
        _deliver(wheat);
        _check(20 ether, 14 ether, 44 ether, 38 ether);

        // Reproduce the RC7 refusal. Changing the caps must not erase either ledger.
        board.setBudgets(65 ether, 36 ether);
        _check(20 ether, 14 ether, 31 ether, 2 ether);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.BudgetExceeded.selector);
        board.acceptAtTerms(water.npcId, water.day, water.units, water.reward);
        vm.stopPrank();
        assert(!board.accepted(ALICE, water.npcId, water.day));
        board.setBudgets(78 ether, 72 ether);
        _accept(water);
        _check(20 ether, 20 ether, 38 ether, 32 ether);

        // Even a complete pause on new rewards cannot revoke an existing one.
        board.setBudgets(0, 0);
        _deliver(potato);
        _check(34 ether, 6 ether, 0, 0);
        assert(seed.totalSupply() == supply && seed.balanceOf(ALICE) == balance + 34 ether);
        assert(ledger.questCash() == 1366 ether);
    }
}

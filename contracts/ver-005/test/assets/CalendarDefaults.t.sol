// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {FarmVM} from "../FarmScenario.sol";

/// @dev Keep the original tables independent of the packed production constants.
contract CalendarDefaultsTest {
    FarmVM private constant vm = FarmVM(address(uint160(uint256(keccak256("hevm cheat code")))));

    // Minimal round, clock and seed for the real board. Only advance the game tick.
    address public immutable homestead = address(this);
    address public immutable seed = address(this);
    address public immutable monetary = address(this);
    address public immutable owner = address(this);
    address public constant farmGoods = address(1);
    address public constant items = address(2);
    uint32 public constant BLOCKS_PER_DAY = 900;
    uint256 public constant epochBlock = 100;
    uint256 public gameTick = epochBlock;
    NpcBoard private board;

    function setUp() public {
        board = NpcBoard(vm.deployCode("NpcBoard.sol:NpcBoard", abi.encode(address(this))));
    }

    function testAllGenesisRaceNamesAndBoundary() public {
        GenesisPlan plan = GenesisPlan(vm.deployCode("GenesisPlan.sol:GenesisPlan", abi.encode(address(this))));
        string[13] memory names = [
            "Human", "Elf", "Drakari", "Lunari", "Flugel", "Vampire", "Dwarf",
            "Maridian", "Wildkin", "Floralis", "Automata", "Nivara", "Aetherborn"
        ];
        for (uint8 i; i < names.length; ++i) {
            assert(keccak256(bytes(plan.raceName(i))) == keccak256(bytes(names[i])));
        }
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        plan.raceName(13);
    }

    function testEveryDailyTicketUsesItsOriginalItem() public {
        uint16[16] memory ids = [uint16(0), 0, 0, 0, 4000, 4000, 4000, 6000, 6000, 7001, 7001, 7000, 4001, 4002, 6001, 4004];
        uint256 seen;
        for (uint256 day; day < 512 && seen != 0xffff; ++day) {
            gameTick = epochBlock + day * BLOCKS_PER_DAY;
            uint256 npc = 1 + day % 3;
            uint256 ticket = uint256(keccak256(abi.encode(block.chainid, address(board), npc, day))) % 16;
            NpcBoard.Task memory task = board.dailyTask(npc);
            assert(task.day == day && task.expiresDay == day + 7 && task.item == ids[ticket]);
            if (task.item == 0) {
                assert(task.kind == NpcBoard.Kind.Water && task.asset == address(0));
            } else {
                assert(task.kind == NpcBoard.Kind.Inventory && task.asset == (task.item >= 7000 ? items : farmGoods));
            }
            seen |= 1 << ticket;
        }
        assert(seen == 0xffff);
    }

    function testBoardAndPilotDefaults() public {
        assert(board.npcCount() == 3 && board.MAX_ACTIVE() == 5 && board.TASK_DAYS() == 7);
        assert(board.globalBudget() == 5000 ether && board.walletBudget() == 100 ether);
        _checkTerms([uint16(12), 25, 36, 20, 48, 16, 20, 44, 10]);
        board.snapshotDefaults();
        assert(board.globalBudget() == 65 ether && board.walletBudget() == 36 ether);
        _checkTerms([uint16(6), 20, 30, 16, 36, 12, 14, 36, 8]);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.snapshotDefaults();
    }

    function _checkTerms(uint16[9] memory rewards) private view {
        uint16[9] memory ids = [uint16(0), 4000, 6000, 7001, 7000, 4001, 4002, 6001, 4004];
        uint16[9] memory units = [uint16(3), 5, 3, 2, 2, 2, 2, 1, 1];
        assert(board.questScale() == 10000 && board.questRevision() == 0);
        for (uint256 i; i < ids.length; ++i) {
            (uint16 count, uint16 reward) = board.questTerms(ids[i]);
            assert(count == units[i] && reward == rewards[i]);
        }
    }

    function testSnapshotPreservesEditedUnitsAndRevision() public {
        board.setQuestTerms(4004, 17, 91, 0);
        board.snapshotDefaults();
        (uint16 count, uint16 reward) = board.questTerms(4004);
        assert(count == 17 && reward == 8 && board.questRevision() == 1);
    }
}

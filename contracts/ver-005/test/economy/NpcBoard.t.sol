// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Traits} from "../../src/Traits.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead} from "../../src/Homestead.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";

interface INpcTimeVm {
    function warp(uint256 timestamp) external;
    function getBlockTimestamp() external view returns (uint256);
}

abstract contract NpcFixture is WorkshopFixture {
    INpcTimeVm internal constant clock = INpcTimeVm(address(vm));
    uint256 internal constant DAY = 18; // 900 game ticks at 100x

    function _start() internal returns (RoundPolicy policy, NpcBoard board) {
        (policy, board) = _configureRound(100);
        _open();
    }

    // Extend the directory until the desired public offer comes up. Never override the task.
    // Item zero selects a watering task. Caller, addresses and chain ID can vary between runs.
    function _find(NpcBoard board, uint256 item) internal returns (NpcBoard.Task memory t) {
        for (uint256 id = 1; id <= 256; ++id) {
            if (id > board.npcCount()) board.addNpc("Villager", "", 0, 0);
            t = board.dailyTask(id);
            if (t.item == item) return t;
        }
        revert("Missing template");
    }

    function _equipBob() internal {
        _earn(BOB, 1000 ether);
        for (uint8 i; i < 3; ++i) {
            Genesis.Category category = Genesis.Category(i == 0 ? 0 : 3 - i);
            _draw(BOB, category, 0);
            (,,,,, uint256 id) = game.draws(game.requestOf(BOB, category));
            vm.startPrank(BOB);
            home.equip(AssetRegistry.Kind(uint8(category)), id);
            vm.stopPrank();
        }
    }
}

contract NpcDirectoryTest is NpcFixture {
    function testAllTemplateRewardsIncludeCorrectQuantityAndRarity() public {
        (, NpcBoard board) = _configureRound(10);
        uint8[16] memory expected = [uint8(12), 12, 12, 12, 25, 25, 25, 36, 36, 20, 20, 48, 16, 20, 44, 10];
        uint256 seen;
        for (uint256 id = 1; id <= 512 && seen != 0xffff; ++id) {
            if (id > board.npcCount()) board.addNpc("Villager", "", 0, 0);
            NpcBoard.Task memory t = board.dailyTask(id);
            uint256 ticket = uint256(keccak256(abi.encode(block.chainid, address(board), id, t.day))) % 16;
            assert(t.reward / 1 ether == expected[ticket]);
            seen |= 1 << ticket;
        }
        assert(seen == 0xffff);
    }

    function testServicesAndAuthority() public {
        (, NpcBoard board) = _configureRound(1);
        assert(board.game() == address(game) && board.npcCount() == 3);
        board.requireService(0, 7, 0);
        board.requireService(1, 7, 1);
        board.requireService(0, 5, 1);
        (,, uint16 mask,,) = board.npcs(2);
        assert(mask == 0xff00);
        for (uint8 c = 8; c <= uint8(Traits.Category.Sickle); ++c) {
            board.requireService(0, c, 0);
            board.requireService(2, c, 1);
            board.requireService(2, c, 2);
        }
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(3, 5, 2);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(0, 4, 0);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(2, 255, 0);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(1, 7, 255);

        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.addNpc("Guest", "", 0, 0);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.editNpc(1, "Guest", "", 1, 1, true);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.removeNpc(2);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.setBudgets(0, 0);
        vm.stopPrank();

        vm.expectRevert(NpcBoard.InvalidNpc.selector);
        board.addNpc("", "", 0, 0);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(2, 16, 0);
        vm.expectRevert(NpcBoard.InvalidNpc.selector);
        board.addNpc("Guest", "", 1, 8);
        uint256 id = board.addNpc("Guest", "guest", 0, 0);
        assert(id == 4);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(id, 7, 1);
        NpcBoard.Task memory beforeEdit = board.dailyTask(id);
        board.editNpc(id, "Trader", "trader", 1 << 4, 2, true);
        board.requireService(id, 4, 1);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(id, 4, 0);
        assert(keccak256(abi.encode(beforeEdit)) == keccak256(abi.encode(board.dailyTask(id))));
        board.editNpc(id, "Trader", "trader", 1 << 4, 2, false);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(id, 4, 1);
        vm.expectRevert(NpcBoard.InvalidNpc.selector);
        board.dailyTask(id);
        board.removeNpc(id);
        vm.expectRevert(NpcBoard.InvalidNpc.selector);
        board.editNpc(id, "Trader", "trader", 1 << 4, 2, true);
        assert(board.addNpc("Next", "", 0xffff, 7) == id + 1);
        board.requireService(id + 1, 15, 0);
        uint256 sickleSeller = board.addNpc("Sickle seller", "", 0x8000, 1);
        board.requireService(sickleSeller, 15, 0);
        vm.expectRevert(NpcBoard.ServiceUnavailable.selector);
        board.requireService(sickleSeller, 14, 0);
    }

    function testSharedOfferAndLazyExpiry() public {
        (, NpcBoard board) = _start();
        board.setBudgets(1000 ether, 100 ether);
        board.setQuestScale(3000, 0);
        NpcBoard other = NpcBoard(vm.deployCode("NpcBoard.sol:NpcBoard", abi.encode(address(game))));
        uint256 start = clock.getBlockTimestamp();
        NpcBoard.Task memory t = board.dailyTask(1);
        assert(t.day == 0 && t.expiresDay == 7);
        vm.startPrank(BOB);
        vm.expectRevert(NpcBoard.Inactive.selector);
        board.accept(1, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        other.accept(1, 0);
        for (uint256 id = 1; id <= 3; ++id) {
            board.accept(id, 0);
        }
        vm.expectRevert(NpcBoard.AlreadyAccepted.selector);
        board.accept(1, 0);
        vm.stopPrank();

        _stock(4000, 100);
        vm.roll(vm.getBlockNumber() + 90_000);
        clock.warp(start + DAY - 1);
        vm.startPrank(BOB);
        assert(keccak256(abi.encode(t)) == keccak256(abi.encode(board.dailyTask(1))));
        vm.stopPrank();
        clock.warp(start + DAY);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.StaleDay.selector);
        board.accept(1, 0);
        board.accept(1, 1);
        board.accept(2, 1);
        vm.expectRevert(NpcBoard.TooManyTasks.selector);
        board.accept(3, 1);
        assert(board.activeTasks(ALICE).length == 5 && !board.accepted(ALICE, 3, 1));
        clock.warp(start + 7 * DAY - 1);
        assert(board.activeTasks(ALICE).length == 5);
        clock.warp(start + 7 * DAY);
        assert(board.activeTasks(ALICE).length == 2);
        vm.expectRevert(NpcBoard.NoActiveTask.selector);
        board.deliver(1, 0);
        board.accept(1, 7);
        assert(board.activeTasks(ALICE).length == 3);
        clock.warp(start + 8 * DAY);
        assert(board.activeTasks(ALICE).length == 1);
        vm.stopPrank();
    }
}

contract NpcSettlementTest is NpcFixture {
    function testRealHarvestAndCraftedFeedDelivery() public {
        (, NpcBoard board) = _start();
        _expandFarm(3, 0);
        uint256 start = clock.getBlockTimestamp();
        uint256 duration = home.duration(0, AssetRegistry.Climate.Plains) * DAY / home.BLOCKS_PER_DAY();
        vm.startPrank(ALICE);
        home.buy(3000, 3);
        for (uint8 i; i < 3; ++i) {
            home.plant(i, 0);
        }
        clock.warp(start + duration * 2 / 5);
        station.drawWater(7002);
        for (uint8 i; i < 3; ++i) {
            home.water(i);
        }
        clock.warp(start + duration);
        station.claimTool(7006);
        for (uint8 i; i < 3; ++i) {
            home.harvest(i);
        }
        assert(tools.toolWear(ALICE, 7006, 0) == 3);
        station.craft(4000);
        station.craft(4000);
        vm.stopPrank();
        uint256 remaining = uint256(home.plan().crop(0).units) * 3 - 4;
        assert(items.balanceOf(ALICE, 4000) == remaining && tools.balanceOf(ALICE, 7001) == 2);
        NpcBoard.Task memory wheat = _find(board, 4000);
        NpcBoard.Task memory feed = _find(board, 7001);
        assert(wheat.asset == address(items) && wheat.units == 5 && wheat.reward / 1 ether == 25);
        assert(feed.asset == address(tools) && feed.units == 2 && feed.reward / 1 ether == 20);
        uint256 supply = seed.totalSupply();
        uint256 balance = seed.balanceOf(ALICE);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.NoActiveTask.selector);
        board.deliver(wheat.npcId, wheat.day);
        board.accept(wheat.npcId, wheat.day);
        board.accept(feed.npcId, feed.day);
        board.deliver(wheat.npcId, wheat.day);
        vm.expectRevert(NpcBoard.NoActiveTask.selector);
        board.deliver(wheat.npcId, wheat.day);
        vm.expectRevert(NpcBoard.AlreadyAccepted.selector);
        board.accept(wheat.npcId, wheat.day);
        board.deliver(feed.npcId, feed.day);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == remaining - 5 && tools.balanceOf(ALICE, 7001) == 0);
        assert(seed.totalSupply() == supply);
        assert(seed.balanceOf(ALICE) == balance + wheat.reward + feed.reward);
        assert(board.activeTasks(ALICE).length == 0);
    }

    function testAcceptancePauseAndSnapshotAfterRemoval() public {
        (RoundPolicy policy, NpcBoard board) = _start();
        NpcBoard.Task memory t = _find(board, 4000);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        vm.expectRevert();
        board.deliver(t.npcId, t.day); // no wheat yet
        vm.stopPrank();
        (,,, uint256 globalSpent, uint256 walletSpent) = board.budget(ALICE);
        assert(globalSpent == 0 && walletSpent == 0 && board.activeTasks(ALICE).length == 1);
        _stock(4000, 5);
        vm.startPrank(ALICE);
        vm.expectRevert();
        items.burnForQuest(ALICE, 4000, 5);
        vm.expectRevert();
        seed.rewardQuest(ALICE, t.reward);
        vm.expectRevert();
        seed.deliver(0, 0); // no legacy route around the board
        vm.stopPrank();

        board.editNpc(t.npcId, "Closed", "", 0, 0, false);
        board.removeNpc(t.npcId);
        policy.setPaused(5, true);
        clock.warp(clock.getBlockTimestamp() + DAY);
        assert(keccak256(abi.encode(board.activeTasks(ALICE)[0])) == keccak256(abi.encode(t)));
        vm.startPrank(ALICE);
        vm.expectRevert();
        board.accept(t.npcId == 1 ? 2 : 1, t.day + 1);
        home.unequip(AssetRegistry.Kind.House);
        vm.expectRevert(NpcBoard.Inactive.selector);
        board.deliver(t.npcId, t.day);
        home.equip(AssetRegistry.Kind.House, 0);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 0 && board.activeTasks(ALICE).length == 0);
        assert(seed.balanceOf(ALICE) == 1000 ether + t.reward);
    }
}

contract NpcBudgetTest is NpcFixture {
    function _check(
        NpcBoard board,
        address player,
        uint256 globalReserved,
        uint256 walletReserved,
        uint256 globalAvailable,
        uint256 walletAvailable
    ) private view {
        (uint256 g, uint256 w, uint256 ga, uint256 wa) = board.availability(player);
        assert(g == globalReserved && w == walletReserved && ga == globalAvailable && wa == walletAvailable);
    }

    function testWalletAndGlobalReservationsSurviveMidnightAndBudgetCut() public {
        (, NpcBoard board) = _start();
        _equipBob();
        uint256 midnight = (clock.getBlockTimestamp() / 1 days + 2) * 1 days;
        clock.warp(midnight - DAY - 1);
        NpcBoard.Task memory t = _find(board, 4000);
        NpcBoard.Task memory more = _find(board, 7001);
        uint256 reward = t.reward;
        _stock(4000, 5);
        _grantStock(items, BOB, 4000, 5);
        board.setBudgets(2 * reward, reward);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        // Another player has global headroom, but Alice's entire budget is held.
        _check(board, ALICE, reward, reward, reward, 0);
        _check(board, BOB, reward, 0, reward, reward);
        vm.expectRevert(NpcBoard.BudgetExceeded.selector);
        board.accept(more.npcId, more.day);
        vm.stopPrank();
        board.setBudgets(2 * reward - 1 ether, reward);
        vm.startPrank(BOB);
        vm.expectRevert(NpcBoard.BudgetExceeded.selector);
        board.accept(t.npcId, t.day);
        assert(!board.accepted(BOB, t.npcId, t.day));
        vm.stopPrank();

        board.setBudgets(2 * reward, reward);
        vm.startPrank(BOB);
        board.accept(t.npcId, t.day);
        vm.stopPrank();
        clock.warp(midnight - 1);
        assert(board.currentDay() == t.day + 1);
        _check(board, BOB, 2 * reward, reward, 0, 0);
        vm.startPrank(ALICE);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        _check(board, ALICE, reward, 0, 0, 0);
        (,,, uint256 globalSpent, uint256 walletSpent) = board.budget(ALICE);
        assert(globalSpent == reward && walletSpent == reward);
        clock.warp(midnight);
        (,,, globalSpent, walletSpent) = board.budget(ALICE);
        assert(globalSpent == 0 && walletSpent == 0);
        _check(board, ALICE, reward, 0, reward, reward);
        _check(board, BOB, reward, reward, reward, 0);
        board.setBudgets(0, 0);
        _check(board, BOB, reward, reward, 0, 0);
        vm.startPrank(BOB);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        _check(board, BOB, 0, 0, 0, 0);
        (,,, globalSpent, walletSpent) = board.budget(BOB);
        assert(globalSpent == reward && walletSpent == reward);
        assert(seed.balanceOf(BOB) == 1000 ether + reward && items.balanceOf(BOB, 4000) == 0);
    }

    function testRejectedDeliveryKeepsReservationAndExpiryReleasesItWithoutKeeper() public {
        (, NpcBoard board) = _start();
        NpcBoard.Task memory t = _find(board, 4000);
        board.setBudgets(t.reward, t.reward);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        vm.expectRevert();
        board.deliver(t.npcId, t.day); // insufficient inventory
        vm.stopPrank();
        _check(board, ALICE, t.reward, t.reward, 0, 0);
        uint256 expires = clock.getBlockTimestamp() + 7 * DAY;
        clock.warp(expires - 1);
        _check(board, BOB, t.reward, 0, 0, t.reward);
        clock.warp(expires);
        _check(board, BOB, 0, 0, t.reward, t.reward);
        _check(board, ALICE, 0, 0, t.reward, t.reward);

        // The new offer reuses both the old global bucket and the same player's slot.
        NpcBoard.Task memory next = _find(board, 4000);
        board.setBudgets(next.reward, next.reward);
        vm.startPrank(ALICE);
        board.accept(next.npcId, next.day);
        vm.stopPrank();
        _check(board, ALICE, next.reward, next.reward, 0, 0);
        _stock(4000, 5);
        vm.startPrank(ALICE);
        board.deliver(next.npcId, next.day);
        vm.stopPrank();
        _check(board, ALICE, 0, 0, 0, 0);
    }
}

contract NpcWaterTest is NpcFixture {
    function testRealWateringStreakCountsDaysAndSurvivesNpcDisable() public {
        (, NpcBoard board) = _start();
        // Three pineapples use three measures each. Give this streak fixture
        // nine measures per fill so the two-plot atomic batch remains valid.
        home.talentLogic().setFill(7002, 1000, 9, 0);
        _expandFarm(3, 0);
        home.balanceRules().setCropCare(9, 80, 5000, 7500, 1, home.balanceRules().balanceRevision());
        NpcBoard.Task memory t = _find(board, 0);
        assert(t.kind == NpcBoard.Kind.Water && t.units == 3 && t.asset == address(0));
        uint256 start = clock.getBlockTimestamp() + 1;
        clock.warp(start);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.recordWater(ALICE);
        home.buy(3009, 3);
        for (uint8 i; i < 3; ++i) {
            home.plant(i, 9);
        }
        station.drawWater(7002);
        home.water(0);
        board.accept(t.npcId, t.day);
        assert(board.activeTasks(ALICE)[0].progress == 0); // earlier watering is ineligible
        home.water(1);
        home.water(2);
        assert(board.activeTasks(ALICE)[0].progress == 1);
        vm.stopPrank();
        board.editNpc(t.npcId, "Closed", "", 0, 0, false);

        vm.startPrank(ALICE);
        clock.warp(start + DAY);
        station.drawWater(7002);
        uint8[] memory batch = new uint8[](2);
        vm.expectRevert();
        home.waterPlots(batch); // repeated plot reverts the whole batch
        assert(board.activeTasks(ALICE)[0].progress == 1);
        batch[1] = 1;
        home.waterPlots(batch);
        home.water(2);
        assert(board.activeTasks(ALICE)[0].progress == 2);
        clock.warp(start + 3 * DAY); // skipped day 2
        assert(board.activeTasks(ALICE)[0].progress == 0);
        station.drawWater(7002);
        home.water(0);
        assert(board.activeTasks(ALICE)[0].progress == 1);
        clock.warp(start + 4 * DAY);
        home.water(0);
        vm.expectRevert(NpcBoard.Incomplete.selector);
        board.deliver(t.npcId, t.day);
        clock.warp(start + 5 * DAY);
        home.water(0);
        assert(board.activeTasks(ALICE)[0].progress == 3);
        uint256 beforeReward = seed.balanceOf(ALICE);
        clock.warp(start + 6 * DAY);
        board.deliver(t.npcId, t.day);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == beforeReward + t.reward && board.activeTasks(ALICE).length == 0);
    }
}

contract NpcRainTest is NpcFixture {
    // Use the production forecast and equipped farm, independent of this test's deployment address.
    function _economyHome() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function _until(NpcBoard board, WorldClock.Weather wanted) private {
        uint256 start = board.currentDay();
        uint256 day = start;
        while (home.weatherForDay(AssetRegistry.Climate.Plains, day) != wanted) ++day;
        clock.warp(clock.getBlockTimestamp() + (day - start) * DAY);
    }

    function testRainAdvancesAcceptedWaterTaskWithoutToolOrManualBonus() public {
        (, NpcBoard board) = _start();
        _until(board, WorldClock.Weather.Rain);
        NpcBoard.Task memory t = _find(board, 0);
        vm.startPrank(BOB);
        vm.expectRevert(NpcBoard.Inactive.selector);
        board.recordRain();
        vm.stopPrank();

        vm.startPrank(ALICE);
        tools.safeTransferFrom(ALICE, BOB, 7002, 1, "");
        vm.expectRevert(NpcBoard.RainUnavailable.selector);
        board.recordRain();
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.expectRevert(NpcBoard.NoActiveTask.selector);
        board.recordRain();
        board.accept(t.npcId, t.day);
        clock.warp(clock.getBlockTimestamp() + 1);
        (Homestead.Bed memory before,) = home.inspect(ALICE, 0);
        board.recordRain();
        (Homestead.Bed memory afterRain,) = home.inspect(ALICE, 0);
        assert(!afterRain.watered && afterRain.hydratedAt == home.gameTick());
        assert(keccak256(abi.encode(before)) == keccak256(abi.encode(afterRain)));
        assert(board.activeTasks(ALICE)[0].progress == 1);
        vm.expectRevert(NpcBoard.NoActiveTask.selector);
        board.recordRain();
        vm.stopPrank();
        vm.startPrank(address(home));
        board.recordWater(ALICE);
        vm.stopPrank();
        assert(board.activeTasks(ALICE)[0].progress == 1);
    }

    function testStormQualifiesButDryWeatherAndFinishedCropsDoNot() public {
        (, NpcBoard board) = _start();
        _until(board, WorldClock.Weather.Clear);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.expectRevert(NpcBoard.RainUnavailable.selector);
        board.recordRain();
        clock.warp(clock.getBlockTimestamp() + home.duration(0, AssetRegistry.Climate.Plains) * DAY / 900 + DAY);
        _until(board, WorldClock.Weather.Thunderstorm);
        vm.expectRevert(NpcBoard.RainUnavailable.selector);
        board.recordRain();
        station.claimTool(7006);
        home.harvest(0);
        home.plant(0, 0);
        vm.stopPrank();
        NpcBoard.Task memory t = _find(board, 0);
        vm.startPrank(ALICE);
        board.accept(t.npcId, t.day);
        board.recordRain();
        vm.stopPrank();
        assert(board.activeTasks(ALICE)[0].progress == 1);
    }
}

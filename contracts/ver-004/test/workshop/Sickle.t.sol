// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {Traits} from "../../src/Traits.sol";
import {Workshop} from "../../src/Workshop.sol";
import {WorkshopFixture} from "./Workshop.t.sol";

contract SickleTest is WorkshopFixture {
    uint256 private constant SICKLE = 7006;

    function _grow(uint8 count) private {
        uint256 duration = home.duration(0, AssetRegistry.Climate.Plains);
        home.buy(3000, count);
        for (uint8 i; i < count; ++i) home.plant(i, 0);
        _advance(duration * 2 / 5);
        station.drawWater(7002);
        for (uint8 i; i < count; ++i) home.water(i);
        _advance(duration * 3 / 5);
    }

    function testMissingSickleRollsBackThenOneDebitForAllYield() public {
        _open();
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        reg.talents().setTalent(HOUSE, 1, 0, Traits.Effect.WearReduction, 10000);
        vm.startPrank(ALICE);
        _grow(1);
        vm.expectRevert(Inventory.InvalidInventory.selector);
        home.harvest(0);
        (, bool mature) = home.inspect(ALICE, 0);
        assert(mature && home.planted(ALICE) == 1 && home.harvests(ALICE, 0) == 0);
        assert(items.issued(4000) == 0);
        station.claimTool(SICKLE);
        vm.expectRevert();
        station.drawWater(SICKLE);
        tools.setApprovalForAll(address(market), true);
        market.list(address(tools), SICKLE, 1, 1 ether, uint64(vm.getBlockNumber() + 100));
        home.harvest(0);
        assert(home.planted(ALICE) == 0 && home.harvests(ALICE, 0) == 1);
        assert(items.balanceOf(ALICE, 4000) == 3 && station.wear(ALICE, SICKLE) == 1);
        assert(market.status(1) == Marketplace.Status.Moved);
        vm.expectRevert(Homestead.NotMature.selector);
        home.harvest(0);
        tools.safeTransferFrom(ALICE, BOB, SICKLE, 1, "");
        assert(tools.toolWear(BOB, SICKLE, 0) == 1 && station.wear(ALICE, SICKLE) == 0);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(SICKLE);
        vm.stopPrank();
    }

    function testDroughtCleanupRequiresOnePointWithoutYieldOrHarvestCredit() public {
        _open();
        _expandFarm(2, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        home.plant(1, 0);
        _advance(home.duration(0, AssetRegistry.Climate.Plains));
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.dead);
        vm.expectRevert();
        home.harvest(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.dead && home.planted(ALICE) == 2);
        station.claimTool(SICKLE);
        home.harvest(0);
        assert(home.planted(ALICE) == 1 && station.wear(ALICE, SICKLE) == 1);
        vm.expectRevert();
        home.harvest(0);
        home.harvest(1);
        assert(home.planted(ALICE) == 0 && station.wear(ALICE, SICKLE) == 2);
        assert(items.issued(4000) == 0 && home.harvests(ALICE, 0) == 0);
        vm.stopPrank();
    }

    /// @dev Simulates the two calls from one atomic player wallet batch.
    function harvestPair() external {
        require(msg.sender == address(this));
        vm.startPrank(ALICE);
        home.harvest(0);
        home.harvest(1);
        vm.stopPrank();
    }

    function testLastPointBatchRollbackThenBuyReplacement() public {
        _open();
        _expandFarm(2, 0);
        vm.startPrank(ALICE);
        station.claimTool(SICKLE);
        _grow(2);
        vm.stopPrank();
        // Exercise the trusted harvest route 99 times, then settle two real plots.
        vm.startPrank(address(home));
        for (uint8 i; i < 99; ++i) items.issue(ALICE, 4000, 1, Inventory.Route.Harvest);
        vm.stopPrank();
        assert(station.wear(ALICE, SICKLE) == 99);
        vm.expectRevert(Inventory.InvalidInventory.selector);
        this.harvestPair();
        assert(station.wear(ALICE, SICKLE) == 99 && tools.balanceOf(ALICE, SICKLE) == 1);
        assert(home.planted(ALICE) == 2 && items.issued(4000) == 99 && home.harvests(ALICE, 0) == 0);
        vm.startPrank(ALICE);
        home.harvest(0);
        assert(tools.balanceOf(ALICE, SICKLE) == 0 && items.issued(4000) == 102);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(SICKLE);
        (,, OfficialStore.Price memory quote) = shop.quote(address(tools), SICKLE);
        assert(quote.sale == 20 ether);
        uint256 budget = seed.balanceOf(reserve);
        seed.approve(address(station), quote.sale);
        station.buyTool(SICKLE, quote.sale, quote.version);
        assert(seed.balanceOf(reserve) == budget + 20 ether && station.wear(ALICE, SICKLE) == 0);
        home.harvest(1);
        assert(station.wear(ALICE, SICKLE) == 1 && items.issued(4000) == 105);
        assert(home.planted(ALICE) == 0 && home.harvests(ALICE, 0) == 2);
        vm.stopPrank();
    }
}

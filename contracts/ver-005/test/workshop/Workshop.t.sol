// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "../economy/Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {Workshop} from "../../src/Workshop.sol";
import {Traits} from "../../src/Traits.sol";
import {MintController} from "../../src/MintController.sol";
import {TriggerRegistry} from "../../src/TriggerRegistry.sol";

abstract contract WorkshopFixture is EconomyFixture {
    Workshop station;
    Inventory tools;

    /// @dev Keep depletion and manual action boundaries independent of random rain.
    /// ExpansionRainTest separately exercises rain, storms and dry transitions.
    function _economyHome() internal pure virtual override returns (string memory) {
        return "Fixtures.sol:DryHomestead";
    }

    function _open() internal {
        _earn(ALICE, 1000 ether); // Existing earnings for purchases and expansion.
        station = wild.workshop();
        tools = home.items();
        for (uint8 k; k < 3; ++k) {
            _draw(ALICE, Genesis.Category(k), 0);
        }
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        seed.approve(address(home), type(uint256).max);
        seed.approve(address(wild), type(uint256).max);
        station.claimTool(7002);
        station.claimTool(7003);
        vm.stopPrank();
    }

    function _advance(uint256 n) internal {
        vm.roll(vm.getBlockNumber() + n);
    }

    function _stock(uint256 id, uint256 n) internal {
        _grantStock(items, ALICE, id, n);
    }
}

contract WaterTest is WorkshopFixture {
    function testAllGenesisIntervalsAndIdentities() public {
        _open();
        assert(address(tools) != address(items) && address(items) != address(home.farms()));
        for (uint256 i; i < 16; ++i) {
            Traits.Data memory grain = items.traits(3000 + i);
            uint256 base = home.plan().crop(uint8(i)).baseBlocks;
            assert(grain.waterPerBlock == 1 && grain.waterCapacity == (base + 3) / 4);
            assert(grain.generation == 1 && items.traits(4000 + i).generation == 1);
        }
        for (uint256 i; i < 11; ++i) {
            Traits.Data memory animal = items.traits(5000 + i);
            assert(animal.waterPerBlock > 0 && animal.waterCapacity == station.TROUGH_CAPACITY());
            assert(animal.generation == 1 && items.traits(6000 + i).generation == 1);
        }
        assert(tools.traits(7002).wellCostBps == 1000 && tools.traits(7003).wellCostBps == 2000);
        assert(tools.traits(7002).usesPerFill == 3 && tools.traits(7003).usesPerFill == 1);
        for (uint256 i = 7000; i < 7007; ++i) {
            assert(tools.traits(i).generation == 1);
        }
        vm.expectRevert();
        tools.traits(4000);
        vm.expectRevert();
        items.traits(7000);
        vm.expectRevert();
        items.issue(ALICE, 4000, 1, Inventory.Route.Harvest);
        vm.expectRevert();
        tools.issue(ALICE, 7000, 1, Inventory.Route.Craft);
    }

    function testWateringConsumesThreeChargesAndNoReroll() public {
        _open();
        _expandFarm(4, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 4);
        for (uint8 i; i < 4; ++i) {
            home.plant(i, 0);
        }
        vm.expectRevert(Workshop.UnavailableTool.selector);
        home.water(0);
        station.drawWater(7002);
        vm.expectRevert();
        station.drawWater(7002);
        vm.expectRevert();
        home.water(6);
        home.water(0);
        vm.expectRevert();
        home.water(0);
        assert(station.usesLeft(ALICE, 7002) == 2);
        uint8[] memory batch = new uint8[](2);
        batch[0] = 1;
        batch[1] = 1;
        vm.expectRevert();
        home.waterPlots(batch);
        assert(station.usesLeft(ALICE, 7002) == 2);
        batch[1] = 2;
        home.waterPlots(batch);
        assert(station.wellLevel(ALICE) == 9_720);
        assert(station.usesLeft(ALICE, 7002) == 0 && tools.balanceOf(ALICE, 7002) == 1);
        vm.expectRevert();
        home.water(3);
        station.drawWater(7002);
        home.water(3);
        _advance(19_800); // First wheat refill window.
        home.water(0);
        assert(station.usesLeft(ALICE, 7002) == 1);
        vm.stopPrank();
    }

    function testRechargeNoResetAndTransferCannotReuseWater() public {
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        station.drawWater(7002);
        station.drawWater(7003);
        home.unequip(AssetRegistry.Kind.House);
        vm.expectRevert();
        station.fillTrough(0);
        home.equip(AssetRegistry.Kind.House, 0);
        assert(station.wellLevel(ALICE) == 7_560);
        tools.safeTransferFrom(ALICE, BOB, 7002, 1, "");
        assert(station.usesLeft(ALICE, 7002) == 0 && station.usesLeft(BOB, 7002) == 0);
        vm.expectRevert();
        station.claimTool(7002);
        vm.stopPrank();
        vm.startPrank(BOB);
        tools.safeTransferFrom(BOB, ALICE, 7002, 1, "");
        vm.stopPrank();
        assert(station.usesLeft(ALICE, 7002) == 0);
        _advance(1_080);
        assert(station.wellLevel(ALICE) == 8_640);
        _advance(10_800);
        assert(station.wellLevel(ALICE) == 10_800);
    }

    function testEmptyWellRecoveryAndRollback() public {
        _open();
        _expandFarm(1, 3);
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            wild.buyAnimal(0);
            wild.stableAnimalAt(i, 0, 0);
            station.drawWater(7003);
            station.fillTrough(i);
        }
        station.drawWater(7003);
        vm.expectRevert();
        station.fillTrough(3);
        vm.expectRevert();
        station.fillTrough(0);
        assert(station.usesLeft(ALICE, 7003) == 1);
        _advance(1);
        station.fillTrough(0);
        station.drawWater(7003);
        assert(station.wellLevel(ALICE) == 1);
        vm.expectRevert(Workshop.LowWater.selector);
        station.drawWater(7002);
        _advance(1_079);
        station.drawWater(7002);
        assert(station.wellLevel(ALICE) == 0);
        _advance(10_800);
        assert(station.wellLevel(ALICE) == 10_800);
        vm.stopPrank();
    }

    function testPenRateChangesAtActualArrivalAndDeparture() public {
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.buyAnimal(0);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 0, 0);
        _advance(100);
        wild.stableAnimalAt(0, 1, 0);
        _advance(50);
        wild.removeAnimalAt(0, 0);
        _advance(10);
        wild.removeAnimalAt(0, 1);
        _advance(400);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        uint256 used = 210 * items.traits(5000).waterPerBlock + 400 * station.EVAPORATION();
        assert(level == station.TROUGH_CAPACITY() - used && rate == 0);
        wild.buyAnimal(1);
        wild.stableAnimalAt(0, 1, 1);
        _advance(2);
        (uint256 next, uint256 current) = station.trough(ALICE, 0);
        assert(current == items.traits(5001).waterPerBlock && next == level - 2 * current);
        (next, current) = station.trough(ALICE, 1);
        assert(next == 0 && current == 0);
        vm.stopPrank();
    }
}

contract SupplyTest is WorkshopFixture {
    function testOfficialStockCannotBypassCategoryOrPlayerIssuanceRoutes() public {
        _open();
        for (uint8 i = 4; i <= uint8(Traits.Category.Sickle); ++i) {
            if (i == uint8(Traits.Category.Fertilizer)) continue;
            vm.expectRevert();
            ctrl.mintStock(Traits.Category(i), 1, 7000);
        }
        ctrl.mintStock(Traits.Category.Fertilizer, 1, 7000);
        assert(tools.balanceOf(address(shop), 7000) == 1 && tools.balanceOf(ALICE, 7000) == 0);
        vm.startPrank(address(home));
        vm.expectRevert(Inventory.InvalidInventory.selector);
        tools.issue(ALICE, 7001, 1, Inventory.Route.ToolClaim);
        vm.expectRevert(Inventory.InvalidInventory.selector);
        items.issue(ALICE, 4000, 1, Inventory.Route.SeedShop);
        vm.stopPrank();
        vm.expectRevert();
        home.makeSupply(ALICE, 7002, 0, 0);
        vm.expectRevert();
        home.giveItem(ALICE, 6001, 1);
        vm.expectRevert();
        home.controllerItem(ALICE, 7003);
        vm.expectRevert();
        station.claimTool(7003);
        vm.startPrank(ALICE);
        vm.expectRevert();
        home.buy(7000, 1);
        vm.expectRevert();
        station.claimTool(7003);
        vm.expectRevert();
        station.claimTool(7001);
        vm.expectRevert();
        station.craft(6002);
        vm.expectRevert();
        station.craft(4000);
        vm.stopPrank();
        vm.startPrank(BOB);
        station.claimTool(7003);
        vm.expectRevert();
        station.drawWater(7003);
        vm.stopPrank();
    }

    function testOnlyRecipesConsumeExactInputsAndUseOnce() public {
        _open();
        _expandFarm(1, 1);
        _stock(6000, 2);
        _stock(6001, 1);
        _stock(4000, 3);
        _stock(4004, 1);
        vm.startPrank(ALICE);
        station.craft(6000);
        station.craft(6001);
        station.craft(4000);
        station.craft(4004);
        assert(items.balanceOf(ALICE, 6000) == 0 && items.balanceOf(ALICE, 6001) == 0);
        assert(items.balanceOf(ALICE, 4000) == 1 && items.balanceOf(ALICE, 4004) == 0);
        assert(tools.balanceOf(ALICE, 7000) == 2 && tools.balanceOf(ALICE, 7001) == 2);
        home.buy(3000, 1);
        home.plant(0, 0);
        home.fertilize(0);
        vm.expectRevert();
        home.fertilize(0);
        assert(tools.balanceOf(ALICE, 7000) == 1);
        wild.buyAnimal(0);
        wild.stableAnimalAt(0, 1, 0);
        vm.expectRevert(Workshop.LowWater.selector);
        wild.feedAcceleratedAt(0, 1);
        assert(items.balanceOf(ALICE, 4000) == 1 && tools.balanceOf(ALICE, 7001) == 2);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.feedAcceleratedAt(0, 1);
        (,, uint256 ready) = wild.animalAt(ALICE, 0, 1);
        assert(ready == vm.getBlockNumber() + 192);
        vm.expectRevert();
        wild.feedAcceleratedAt(0, 1);
        assert(tools.balanceOf(ALICE, 7001) == 1 && items.balanceOf(ALICE, 4000) == 0);
        vm.stopPrank();
    }

    function testToolsTradeAndActivationAreIndependent() public {
        _open();
        _fundedEquip(BOB);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), true);
        vm.expectRevert();
        market.list(address(tools), 7003, 1, 2 ether, uint64(block.number + 500));
        tools.setApprovalForAll(address(market), true);
        market.list(address(tools), 7003, 1, 2 ether, uint64(block.number + 500));
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 2 ether);
        market.buy(1, 1, 2 ether, BOB);
        station.claimTool(7003);
        assert(tools.balanceOf(BOB, 7003) == 2);
        vm.stopPrank();
    }
}

contract InventoryIntegrationTest is WorkshopFixture {
    function testBuybackBurnsBucketButCannotRestoreClaimOrWater() public {
        _open();
        _fundedEquip(BOB);
        shop.setPrice(Traits.Category.Bucket, 1, 7003, 1 ether, 1 ether, true, 1, 1 ether);
        shop.setCategoryBudget(Traits.Category.Bucket, 1 ether);
        vm.startPrank(BOB);
        seed.transfer(reserve, 1 ether);
        vm.stopPrank();
        vm.startPrank(ALICE);
        station.drawWater(7003);
        tools.setApprovalForAll(address(shop), true);
        uint256 prior = seed.balanceOf(ALICE);
        shop.sell(address(tools), 7003, 1, 1 ether, 2);
        assert(seed.balanceOf(ALICE) == prior + 1 ether);
        assert(tools.balanceOf(ALICE, 7003) == 0 && tools.balanceOf(address(shop), 7003) == 0);
        assert(station.usesLeft(ALICE, 7003) == 0 && station.wellLevel(ALICE) == 8_640);
        assert(tools.issued(7003) == 1);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(7003);
        vm.stopPrank();
    }

    function testLaterItemRequiresExactGenesisCollectionAndCannotShadowTool() public {
        _open();
        reg.setGeneration(ITEM, 2);
        reg.setDesignCapacity(ITEM, 1);
        uint256 design = reg.registerItem(2);
        assert(design == 7007 && tools.mintRoute(design) == Inventory.Route.LaterItem);
        TriggerRegistry.Rules memory rules;
        rules.inventory = address(items);
        rules.item = 7002;
        rules.minUnits = 1;
        MintController.Terms memory terms = MintController.Terms(0, 0, true, false, false);
        MintController.Ingredient[] memory empty = new MintController.Ingredient[](0);
        vm.expectRevert();
        ctrl.configure(ITEM, 2, design, terms, rules, empty);
        rules.inventory = address(tools);
        ctrl.configure(ITEM, 2, design, terms, rules, empty);
        vm.startPrank(BOB);
        vm.expectRevert(MintController.ConditionsNotMet.selector);
        ctrl.mint(ITEM, 2, design, 1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        ctrl.mint(ITEM, 2, design, 1);
        assert(tools.genesisMints() == 2 && tools.issued(design) == 1);
        assert(tools.traits(7002).generation == 1 && tools.traits(design).generation == 2);
        vm.stopPrank();
    }
}

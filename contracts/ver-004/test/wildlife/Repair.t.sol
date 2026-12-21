// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {Wildlife, Habitat} from "../../src/Wildlife.sol";
import {IWildlife} from "../../src/Homestead.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract RouteRepairTest is FarmScenario {
    Wildlife private wild;
    Habitat private gate;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        gate = wild.habitat();
    }

    function testCannotBypassRepairWithDirectScoutOrApproval() public {
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
        (,,,,,, uint8 eligible) = wild.conditions(ALICE);
        assert(eligible > 0 && gate.repairPrice() == 100);
        uint256 balance = game.seed().balanceOf(ALICE);
        uint256 reserve = game.seed().balanceOf(home.shop());
        vm.startPrank(ALICE);
        game.seed().approve(address(gate), 100 ether);
        vm.expectRevert(Habitat.RepairRequired.selector);
        wild.scout();
        assert(wild.requestCount() == 0 && wild.slotsUsed(ALICE) == 0);
        gate.repair(1, 100);
        assert(gate.repaired(ALICE, 1) && !gate.repaired(BOB, 1));
        assert(game.seed().allowance(ALICE, address(gate)) == 0);
        assert(game.seed().balanceOf(home.shop()) == reserve + 100 ether);
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.repair(1, 100);
        uint256 id = wild.scout();
        source.answer(address(wild), id, 20);
        vm.roll(wild.cooldown(ALICE));
        wild.scout();
        vm.stopPrank();
        assert(game.seed().balanceOf(ALICE) == balance - 100 ether);
    }

    function testOnlyEquippedRegionAndNoUnlockOnFailedPayment() public {
        vm.startPrank(ALICE);
        vm.expectRevert();
        gate.repair(1, 100);
        assert(!gate.repaired(ALICE, 1));
        game.seed().approve(address(gate), 200 ether);
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.repair(2, 100);
        gate.repair(1, 100);
        vm.stopPrank();
        _repairRoute(wild, CAROL);
        vm.startPrank(CAROL);
        game.farms().safeTransferFrom(CAROL, ALICE, 1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 1);
        assert(gate.repaired(ALICE, 2) && !gate.repaired(CAROL, 2));
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.repair(2, 100);
        assert(gate.repairedFarm(0) && gate.repairedFarm(1) && !gate.repairedFarm(2));
        vm.stopPrank();
        _repairRoute(wild, BOB);
        assert(gate.repaired(BOB, 3));
    }

    function testAdminPriceRevisionAndPlayerQuote() public {
        vm.startPrank(BOB);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        gate.setRepairPrice(9, 0);
        vm.stopPrank();
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.setRepairPrice(0, 0);
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.setRepairPrice(10000, 0);
        gate.setRepairPrice(75, 0);
        vm.expectRevert(Habitat.StalePetRule.selector);
        gate.setRepairPrice(76, 0);
        vm.startPrank(BOB);
        game.seed().approve(address(gate), 100 ether);
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.repair(3, 100);
        gate.repair(3, 75);
        vm.stopPrank();
        gate.setRepairPrice(9999, 1);
        assert(gate.repaired(BOB, 3) && gate.petRevision() == 2 && game.seed().balanceOf(BOB) == 925 ether);
    }
}

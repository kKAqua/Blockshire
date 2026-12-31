// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {Wildlife, Habitat} from "../../src/Wildlife.sol";
import {IWildlife} from "../../src/Homestead.sol";
import {InteractionChecks} from "../assets/InteractionMetadata.t.sol";
import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract RouteGrantTest is FarmScenario {
    Wildlife private wild;
    Habitat private gate;
    uint8 private constant ROUTE = 4;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        gate = wild.habitat();
    }

    function testBridgeGrantUnlocksRouteOnlyAndRejectsDuplicatePayment() public {
        vm.startPrank(ALICE);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, ROUTE, 0, 0, 1);
        vm.expectRevert();
        gate.applyUnlock(0, 0, 1);
        vm.stopPrank();
        vm.expectRevert();
        home.grantUnlock(BOB, 0, ROUTE, 0, 0, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, ROUTE, 1, 0, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, ROUTE, 0, 0, 2);
        require(!gate.repairedFarm(0));

        uint256 balance = game.seed().balanceOf(ALICE);
        uint256 reserve = game.seed().balanceOf(home.shop());
        require(game.seed().allowance(ALICE, address(gate)) == 0);
        home.grantUnlock(ALICE, 0, ROUTE, 0, 0, 1);
        require(game.seed().balanceOf(ALICE) == balance && game.seed().balanceOf(home.shop()) == reserve);
        require(gate.repaired(ALICE, 1) && !gate.repaired(ALICE, 2) && !gate.repairedFarm(1));
        require(gate.repairPrice() == 100 && gate.petRevision() == 0);
        require(wild.requestCount() == 0 && wild.cooldown(ALICE) == 0);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, ROUTE, 0, 0, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(Habitat.InvalidRepair.selector);
        gate.repair(1, 100);
        vm.stopPrank();

        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        wild.scout();
        vm.stopPrank();
        require(wild.requestCount() == 1);
    }

    function testUnequippedSkiffFollowsFarmAndHighlandsBridgeStaysIndependent() public {
        vm.startPrank(CAROL);
        game.farms().transferFrom(CAROL, ALICE, 2);
        vm.stopPrank();
        vm.expectRevert();
        home.grantUnlock(CAROL, 2, ROUTE, 0, 0, 1);
        home.grantUnlock(ALICE, 2, ROUTE, 0, 0, 1);
        require(gate.repairedFarm(2) && !gate.repairedFarm(0) && home.farmKey(ALICE) == 0);
        vm.startPrank(ALICE);
        game.farms().transferFrom(ALICE, CAROL, 2);
        vm.stopPrank();
        vm.startPrank(CAROL);
        home.equip(AssetRegistry.Kind.Farm, 2);
        vm.stopPrank();
        require(gate.repaired(CAROL, 2) && !gate.repaired(CAROL, 1));
        home.grantUnlock(BOB, 1, ROUTE, 0, 0, 1);
        require(gate.repaired(BOB, 3) && !gate.repairedFarm(0));
        _repairRoute(wild, ALICE);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, ROUTE, 0, 0, 1);
    }
}

contract RouteGrantPolicyTest is WorkshopFixture, InteractionChecks {
    function testGrantRespectsScoutPauseAndPublishesRepairedMetadata() public {
        (RoundPolicy policy,) = _configureRound(1);
        _open();
        policy.setPaused(6, true);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 4, 0, 0, 1);
        require(!wild.habitat().repairedFarm(0));
        policy.setPaused(6, false);
        logsVm.recordLogs();
        home.grantUnlock(ALICE, 0, 4, 0, 0, 1);
        _updated(address(home.farms()), 0);
        _label(_decode(home.farms().tokenURI(0)), "Route", "Repaired");
    }
}

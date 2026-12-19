// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {Workshop} from "../../src/Workshop.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";
import {Homestead} from "../../src/Homestead.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract FarmBalanceTest is WorkshopFixture {
    function testAdminOnlyBoundedAndStaleRevisions() public {
        FarmBalance rules = home.balanceRules();
        (GenesisPlan.Crop memory c,) = rules.cropRule(0);
        vm.startPrank(ALICE);
        vm.expectRevert(FarmBalance.Unauthorized.selector);
        rules.setCropRule(0, c, 1, 0);
        vm.stopPrank();
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        rules.setCropRule(0, c, 4, 0);
        c.plains = 0;
        c.coast = 0;
        c.highlands = 0;
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        rules.setCropRule(0, c, 1, 0);
        c.plains = 8;
        c.baseBlocks = 100;
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        rules.setCropRule(0, c, 1, 0);
        c.baseBlocks = 2250;
        rules.setCropRule(0, c, 1, 0);
        vm.expectRevert(FarmBalance.StaleRevision.selector);
        rules.setCropRule(0, c, 1, 0);
        assert(rules.balanceRevision() == 1);
    }

    function testLiveSeedQuoteAndSnapshotSurviveTuning() public {
        _open();
        _expandFarm(2, 0);
        FarmBalance rules = home.balanceRules();
        bytes32 original = home.plan().digest();
        (GenesisPlan.Crop memory c, uint8 water) = rules.cropRule(0);
        assert(c.units == 3 && water == 1);
        vm.startPrank(ALICE);
        home.buyAtPrice(3000, 1, 5 ether);
        home.plant(0, 0);
        vm.stopPrank();
        c.seedCost = 9;
        c.units = 7;
        c.baseBlocks = 2250;
        c.plains = 10;
        rules.setCropRule(0, c, 2, 0);
        assert(home.plan().digest() == original && home.plan().crop(0).seedCost == 5);
        assert(items.traits(3000).waterCapacity == 563);
        assert(home.waterInterval(0, AssetRegistry.Climate.Plains) == 563);
        vm.startPrank(ALICE);
        uint256 before = seed.balanceOf(ALICE);
        vm.expectRevert();
        home.buyAtPrice(3000, 1, 5 ether);
        assert(before == seed.balanceOf(ALICE));
        home.buyAtPrice(3000, 1, 9 ether);
        home.plant(1, 0);
        (Homestead.Bed memory first,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory second,) = home.inspect(ALICE, 1);
        assert(first.waterCost == 1 && first.cropUnits == 3 && first.cropFactor == 8 && first.clock.duration == 79200);
        assert(second.waterCost == 2 && second.cropUnits == 7 && second.cropFactor == 10 && second.clock.duration == 2250);
        station.drawWater(7002);
        home.water(0);
        home.water(1);
        assert(station.usesLeft(ALICE, 7002) == 0 && station.wear(ALICE, 7002) == 20000);
        vm.stopPrank();
        c.units = 1;
        rules.setCropRule(0, c, 3, 1);
        vm.startPrank(ALICE);
        _advance(900);
        station.drawWater(7002);
        home.water(1);
        assert(station.usesLeft(ALICE, 7002) == 1);
        _advance(900);
        vm.expectRevert();
        home.water(1);
        station.drawWater(7002);
        home.water(1);
        _advance(450);
        station.claimTool(7006);
        home.harvest(1);
        assert(items.balanceOf(ALICE, 4000) == 7);
        vm.stopPrank();
    }

    function testHighDemandChargesOnceAndBatchRevertsAtomically() public {
        _open();
        _expandFarm(2, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.buy(3005, 1);
        home.plant(0, 0);
        home.plant(1, 5);
        station.drawWater(7002);
        uint8[] memory ids = new uint8[](2);
        ids[1] = 1;
        vm.expectRevert();
        home.waterPlots(ids);
        assert(station.usesLeft(ALICE, 7002) == 3 && station.wear(ALICE, 7002) == 0);
        home.water(1);
        assert(station.usesLeft(ALICE, 7002) == 0 && station.wear(ALICE, 7002) == 10000);
        vm.stopPrank();
    }
}

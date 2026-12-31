// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FeederFixture} from "../ranch/Feeder.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract PenGrantTest is FeederFixture {
    function testGrantExpandsOnlyNewPensAndPreservesOccupantsFoodAndWater() public {
        _begin(8);
        _supply(5);
        vm.stopPrank();
        uint256 ready = _ready(0);
        (uint256 level, uint256 rate) = station.trough(ALICE, 0);
        require(level > 0 && rate > 0);
        uint256 balance = seed.balanceOf(ALICE);
        uint256 wear = station.wear(ALICE, 7005);
        home.grantUnlock(ALICE, 0, 2, 0, 1, 3);
        require(station.unlockedPens(ALICE) == 3 && station.unlockedPlots(ALICE) == 1);
        require(seed.balanceOf(ALICE) == balance && station.wear(ALICE, 7005) == wear);
        require(_ready(0) == ready && rules.settledMeals(0, 0) == 5);
        (uint256 afterLevel, uint256 afterRate) = station.trough(ALICE, 0);
        require(afterLevel == level && afterRate == rate);
        for (uint8 i = 1; i < 3; ++i) {
            (uint256 total, uint256 stored, uint256 tick) = station.waterRecord(0, i);
            require(total == 3 && stored == 0 && tick == home.gameTick());
            require(!rules.feederOn(0, i));
        }
        vm.startPrank(ALICE);
        wild.buyAnimal(0);
        wild.stableAnimalAt(2, 0, 0);
        vm.stopPrank();
    }

    function testClosedListAndPenBoundsOnInactiveFarm() public {
        _open();
        vm.startPrank(ALICE);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 0, 0, 0, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 5, 0, 0, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 2, 1, 0, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 2, 0, 0, 4);
        home.grantUnlock(ALICE, 0, 2, 0, 0, 2);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 2, 0, 0, 3);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 2, 0, 2, 1);
        require(home.farmKey(ALICE) == type(uint256).max);
        (uint8 plots, uint8 pens) = station.expansionOf(0);
        require(plots == 1 && pens == 2);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 0);
        vm.stopPrank();
        require(station.unlockedPens(ALICE) == 2);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FeederFixture} from "../ranch/Feeder.t.sol";
import {InteractionChecks} from "../assets/InteractionMetadata.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract FeederGrantTest is FeederFixture, InteractionChecks {
    uint8 private constant FEEDER = 3;

    function testFeederGrantRequiresOwnerAndBuiltPenAndCannotRepeatOrChargeAgain() public {
        _prepare(2, 0);
        uint256 key = home.farmKey(ALICE);
        vm.expectRevert();
        rules.applyUnlock(key, 0, 1); // Even the admin must go through Homestead.
        vm.startPrank(ALICE);
        vm.expectRevert();
        home.grantUnlock(ALICE, key, FEEDER, 0, 0, 1);
        vm.stopPrank();
        vm.expectRevert();
        home.grantUnlock(BOB, key, FEEDER, 0, 0, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, key, FEEDER, 2, 0, 1); // No third pen.
        vm.expectRevert();
        home.grantUnlock(ALICE, key, FEEDER, 0, 0, 2);
        uint256 funds = seed.balanceOf(ALICE);
        uint256 pool = seed.balanceOf(reserve);
        require(seed.allowance(ALICE, address(rules)) == 0);
        home.grantUnlock(ALICE, key, FEEDER, 1, 0, 1);
        require(!rules.feederOn(key, 0) && rules.feederUnlocked(ALICE, 1));
        require(rules.settledMeals(key, 1) == 0 && !rules.feederOn(key, 2));
        vm.expectRevert();
        home.grantUnlock(ALICE, key, FEEDER, 1, 0, 1);
        vm.startPrank(ALICE);
        seed.approve(address(rules), 160 ether);
        vm.expectRevert();
        rules.unlockFeeder(1, 80);
        require(seed.balanceOf(ALICE) == funds && seed.balanceOf(reserve) == pool);
        rules.unlockFeeder(0, 80);
        vm.stopPrank();
        require(seed.balanceOf(ALICE) == funds - 80 ether && seed.balanceOf(reserve) == pool + 80 ether);
        vm.expectRevert();
        home.grantUnlock(ALICE, key, FEEDER, 0, 0, 1);
    }

    function testDetachedFarmGetsOnlyItsOwnFeederAndMetadataUpdate() public {
        _configureRound(10);
        _prepare(1, 0);
        uint256 key = home.farmKey(ALICE);
        vm.startPrank(ALICE);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
        uint256 previous = home.farmRevision(key);
        logsVm.recordLogs();
        home.grantUnlock(ALICE, key, FEEDER, 0, 0, 1);
        _updated(address(home.farms()), key);
        require(home.farmRevision(key) == previous + 1);
        require(home.farmKey(ALICE) == type(uint256).max && rules.feederOn(key, 0));
        _number(_decode(home.farms().tokenURI(key)), "Automatic Feeders", 1);
        vm.startPrank(ALICE);
        home.farms().transferFrom(ALICE, BOB, key);
        vm.stopPrank();
        require(home.farms().ownerOf(key) == BOB && rules.feederOn(key, 0));
    }
}

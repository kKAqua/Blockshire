// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {Wildlife, Habitat} from "../../src/Wildlife.sol";
import {IWildlife} from "../../src/Homestead.sol";
import {Bestiary} from "../../src/Bestiary.sol";

contract PetBalanceTest is FarmScenario {
    Wildlife private wild;
    Habitat private habitat;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        habitat = wild.habitat();
    }

    function _arrive() private {
        _repairRoute(wild, ALICE);
        vm.startPrank(ALICE);
        uint256 request = wild.scout();
        vm.stopPrank();
        source.answer(address(wild), request, 0);
    }

    function testMealAndChanceLockAtArrivalIncludingPendingVRF() external {
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
        habitat.setPetRule(1, Bestiary.Recipe(0, 3, 0, 0), 123, 4000, 35 ether, 0);
        _arrive();
        uint256 deadline = vm.getBlockNumber() + 123;
        assert(wild.encounter(ALICE).deadline == deadline);
        habitat.setPetRule(1, Bestiary.Recipe(0, 6, 0, 0), 80, 10000, 36 ether, 1);
        assert(wild.recipe(1).units == 6 && wild.encounter(ALICE).deadline == deadline);
        (Bestiary.Recipe memory food, uint16 chance) = habitat.visitMeal(ALICE);
        assert(food.crop == 0 && food.units == 3 && chance == 4000);
        vm.startPrank(ALICE);
        uint256 request = wild.feed();
        vm.stopPrank();
        assert(home.farmGoods().balanceOf(ALICE, 4000) == 27);
        (food, chance) = habitat.visitMeal(ALICE);
        assert(food.units == 3 && chance == 4000);
        source.answer(address(wild), request, 4000);
        assert(wild.encounter(ALICE).stage == Wildlife.Stage.Visiting);
        vm.startPrank(ALICE);
        request = wild.feed();
        vm.stopPrank();
        habitat.setPetRule(1, Bestiary.Recipe(0, 2, 0, 0), 20, 0, 37 ether, 2);
        source.answer(address(wild), request, 3999);
        assert(wild.encounter(ALICE).stage == Wildlife.Stage.Won);
        (food, chance) = habitat.visitMeal(ALICE);
        assert(food.units == 0 && chance == 0);
        vm.startPrank(ALICE);
        uint256 token = wild.claimPet();
        assert(wild.ownerOf(token) == ALICE);
        game.seed().transfer(address(wild), 37 ether);
        uint256 before = game.seed().balanceOf(ALICE);
        wild.recycle(token);
        assert(game.seed().balanceOf(ALICE) == before + 37 ether);
        vm.stopPrank();
        vm.roll(vm.getBlockNumber() + 300);
        _arrive();
        (food, chance) = habitat.visitMeal(ALICE);
        assert(food.units == 2 && chance == 0 && wild.encounter(ALICE).deadline == vm.getBlockNumber() + 20);
    }

    function testRulesFollowCurrentHomeOwnerAndRejectStalePreview() external {
        (Bestiary.Recipe memory f, uint16 window, uint16 chance, uint256 price) = habitat.petRule(15);
        assert(f.crop == 14 && f.extra == 10 && window == 450 && chance == 1000 && price == 50000 ether);
        vm.startPrank(ALICE);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        habitat.setPetRule(15, f, window, chance, price, 0);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        habitat.arrive(BOB, 1);
        vm.stopPrank();
        home.transferOwnership(ALICE);
        vm.startPrank(ALICE);
        home.acceptOwnership();
        habitat.setPetRule(15, f, 40, 10000, 1 ether, 0);
        vm.expectRevert(Habitat.StalePetRule.selector);
        habitat.setPetRule(15, f, window, chance, price, 0);
        vm.stopPrank();
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        habitat.setPetRule(15, f, window, chance, price, 1);
        assert(habitat.petRevision() == 1);
        (,window,chance,price) = habitat.petRule(15);
        assert(window == 40 && chance == 10000 && price == 1 ether);
        (,window,chance,price) = habitat.petRule(5);
        assert(window == 450 && chance == 1000 && price == 50000 ether);
    }

    function testInvalidVisitorTermsRollBack() external {
        Bestiary.Recipe memory f = Bestiary.Recipe(0, 1, 1, 1);
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(0, f, 1, 0, 1 ether, 0);
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(16, f, 1, 0, 1 ether, 0);
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 0, 0, 1 ether, 0);
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 1, 10001, 1 ether, 0);
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 1, 10000, 1 ether + 1, 0);
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 1, 10000, 1000001 ether, 0);
        f.units = 0;
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 1, 0, 1 ether, 0);
        f.units = 1;
        f.crop = 1;
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 1, 0, 1 ether, 0);
        f.crop = 16;
        vm.expectRevert(Habitat.InvalidPetRule.selector);
        habitat.setPetRule(1, f, 1, 0, 1 ether, 0);
        assert(habitat.petRevision() == 0);
    }
}

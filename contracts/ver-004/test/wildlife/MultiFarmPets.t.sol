// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {Wildlife, Habitat} from "../../src/Wildlife.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

contract MultiFarmPetsTest is FarmScenario {
    Wildlife private wild;
    Habitat private camp;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        camp = wild.habitat();
        _repairRoute(wild, ALICE);
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
        vm.startPrank(BOB);
        game.farms().safeTransferFrom(BOB, ALICE, 2);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.farmRoster().addFarm(2);
        home.farmRoster().select(0);
        vm.stopPrank();
    }

    function testVisitCannotSwitchOriginWhileWaitingOrFeeding() public {
        vm.startPrank(ALICE);
        (,,uint256 count,,,,) = wild.conditions(ALICE);
        assert(count == 10);
        uint256 search = wild.scout();
        assert(camp.visitFarm(ALICE) == 0);
        vm.roll(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains));
        home.harvest(0);
        home.farmRoster().select(2);
        (,,count,,,,) = wild.conditions(ALICE);
        assert(count == 0 && !wild.locked(ALICE));
        source.answer(address(wild), search, 0);
        assert(wild.encounter(ALICE).species == 1);
        vm.expectRevert(Habitat.WrongFarm.selector);
        wild.feed();
        assert(wild.encounter(ALICE).attempts == 0);
        home.farmRoster().select(0);
        assert(wild.locked(ALICE));
        uint256 feed = wild.feed();
        home.farmRoster().select(2);
        source.answer(address(wild), feed, 0);
        uint256 pet = wild.claimPet();
        (,,uint8 species,,) = wild.pets(pet);
        assert(species == 1 && wild.cooldown(ALICE) > home.gameTick());
        vm.stopPrank();
    }

    function testPartyCapacitySharedButBonusesAndPastGrowthStayLocal() public {
        camp.setEquipLimit(1, camp.petRevision());
        vm.startPrank(ALICE);
        source.answer(address(wild), wild.scout(), 0);
        source.answer(address(wild), wild.feed(), 0);
        uint256 pet = wild.claimPet();
        camp.setEquipped(pet, true);
        assert(wild.boost(ALICE) == 300 && camp.equippedForFarm(ALICE).length == 1);
        home.farmRoster().select(2);
        assert(wild.slotsUsed(ALICE) == 1 && wild.boost(ALICE) == 0);
        assert(camp.equipped(ALICE).length == 1 && camp.equippedForFarm(ALICE).length == 0);
        vm.expectRevert(Habitat.InvalidLoadout.selector);
        camp.setEquipped(pet, true);
        vm.roll(vm.getBlockNumber() + 10);
        camp.setEquipped(pet, false);
        camp.atFarm(2, abi.encodeCall(camp.setEquipped, (pet, true)));
        assert(camp.petFarm(pet) == 2 && wild.boost(ALICE) == 300);
        vm.roll(vm.getBlockNumber() + 10);
        home.farmRoster().select(0);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 203000 && wild.boost(ALICE) == 0);
        wild.transferFrom(ALICE, BOB, pet);
        assert(wild.slotsUsed(ALICE) == 0 && wild.slotsUsed(BOB) == 0);
        home.farmRoster().select(2);
        assert(wild.boost(ALICE) == 0);
        vm.stopPrank();
    }
}

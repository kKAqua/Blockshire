// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmBalance} from "../../src/FarmBalance.sol";
import {Traits} from "../../src/Traits.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";

import {Wildlife, Habitat} from "../../src/Wildlife.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Equipment} from "../../src/Equipment.sol";

import {FarmScenario} from "../FarmScenario.sol";

contract SelectiveReceiver is ERC1155Holder {
    address private immutable pets;
    bool public accepts;

    constructor(address collection) {
        pets = collection;
    }

    function allow() external {
        accepts = true;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external view returns (bytes4) {
        return msg.sender != pets || accepts ? this.onERC721Received.selector : bytes4(0);
    }
}

contract WildlifeTest is FarmScenario {
    Wildlife private wild;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        _repairRoute(wild, ALICE);
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
    }

    function _scout(address player, uint256 word) private returns (uint256 id) {
        _repairRoute(wild, player);
        vm.startPrank(player);
        id = wild.scout();
        vm.stopPrank();
        source.answer(address(wild), id, word);
    }

    function _tame() private returns (uint256 pet) {
        _scout(ALICE, 0);
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 7999);
        pet = wild.claimPet();
        if (wild.slotsUsed(ALICE) < 3) wild.habitat().setEquipped(pet, true);
        vm.stopPrank();
    }

    function testSnapshotMissAndCooldownSurviveFarmTransfer() public {
        vm.startPrank(BOB);
        vm.expectRevert(Wildlife.Ineligible.selector);
        wild.scout();
        vm.stopPrank();
        vm.startPrank(ALICE);
        uint256 id = wild.scout();
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.roll(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains));
        home.harvest(0);
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.unequip(AssetRegistry.Kind.Farm);
        source.answer(address(wild), id, 20);
        assert(wild.slotsUsed(ALICE) == 0);
        home.unequip(AssetRegistry.Kind.Farm);
        home.equip(AssetRegistry.Kind.Farm, 0);
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.stopPrank();
    }

    function testDelayedCallbackSameIdAndNoReroll() public {
        uint256 scan = _scout(ALICE, 0);
        Wildlife.Encounter memory v = wild.encounter(ALICE);
        assert(v.species == 1 && v.deadline == vm.getBlockNumber() + 900);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        source.answer(address(wild), scan, 0);
        vm.roll(v.deadline - 1);
        vm.startPrank(ALICE);
        uint256 id = wild.feed();
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.stopPrank();
        vm.expectRevert(Wildlife.WrongSource.selector);
        wild.fulfill(id, 0);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        wild.retry(id);
        vm.roll(v.deadline + 599);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.expire(ALICE);
        wild.retry(id);
        assert(source.deliveriesRequested(address(wild), id) == 2 && wild.requestCount() == 2);
        assert(home.farmGoods().balanceOf(ALICE, 4000) == 25 && wild.slotsUsed(ALICE) == 0);
        source.answer(address(wild), id, 7999);
        vm.expectRevert(Wildlife.InvalidRequest.selector);
        source.answer(address(wild), id, 9000);
        vm.startPrank(ALICE);
        uint256 pet = wild.claimPet();
        vm.expectRevert(Wildlife.NotWon.selector);
        wild.claimPet();
        vm.stopPrank();
        (address tamer, uint32 generation, uint8 species, uint16 bonus, uint256 born) = wild.pets(pet);
        assert(tamer == ALICE && generation == 1 && species == 1 && bonus == 300 && born == vm.getBlockNumber());
        assert(wild.ownerOf(pet) == ALICE && wild.slotsUsed(ALICE) == 0);
    }

    function testThreeFailuresConsumeExactlyThreeMeals() public {
        _scout(ALICE, 0);
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            uint256 id = wild.feed();
            source.answer(address(wild), id, 8000);
        }
        assert(wild.slotsUsed(ALICE) == 0 && wild.issued() == 0 && home.farmGoods().balanceOf(ALICE, 4000) == 15);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.stopPrank();
    }

    function testExactDeadlineAndPermissionlessCleanup() public {
        _scout(ALICE, 0);
        vm.roll(wild.encounter(ALICE).deadline);
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.stopPrank();
        wild.expire(ALICE);
        assert(wild.slotsUsed(ALICE) == 0 && home.farmGoods().balanceOf(ALICE, 4000) == 30);
    }

    function testRegionalVisitorsAndWrongFood() public {
        _wheat(BOB, 10);
        _sow(BOB, 0, 2);
        _scout(BOB, 0);
        _wheat(CAROL, 10);
        _sow(CAROL, 0, 7);
        _scout(CAROL, 0);
        assert(wild.encounter(BOB).species == 11 && wild.encounter(CAROL).species == 6);
        vm.startPrank(CAROL);
        vm.expectRevert();
        wild.feed();
        assert(wild.encounter(CAROL).attempts == 0 && home.farmGoods().balanceOf(CAROL, 4000) == 30);
        vm.stopPrank();
    }

    function testPetTransferSettlesBothPlotsAndRecyclingIsFunded() public {
        _sow(BOB, 0, 0);
        uint256 start = vm.getBlockNumber();
        vm.roll(start + 20);
        uint256 pet = _tame();
        vm.roll(start + 60);
        vm.startPrank(ALICE);
        wild.transferFrom(ALICE, BOB, pet);
        vm.stopPrank();
        assert(wild.boost(BOB) == 0);
        vm.startPrank(BOB);
        wild.habitat().setEquipped(pet, true);
        vm.stopPrank();
        vm.roll(start + 80);
        (Homestead.Bed memory a,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory b,) = home.inspect(BOB, 0);
        assert(a.clock.progress == 812000 && b.clock.progress == 806000);
        vm.startPrank(BOB);
        vm.expectRevert(Wildlife.Unfunded.selector);
        wild.recycle(pet);
        assert(wild.ownerOf(pet) == BOB && wild.boost(BOB) == 300);
        vm.stopPrank();
        vm.startPrank(ALICE);
        game.seed().transfer(address(wild), 100 ether);
        vm.stopPrank();
        uint256 prior = game.seed().balanceOf(BOB);
        vm.startPrank(BOB);
        wild.recycle(pet);
        vm.stopPrank();
        assert(game.attributes().edition(Traits.Category.Pet, 1).completed == 1);
        assert(game.seed().balanceOf(BOB) == prior + 100 ether && wild.slotsUsed(BOB) == 0 && wild.boost(BOB) == 0);
        vm.roll(start + 90);
        (b,) = home.inspect(BOB, 0);
        assert(b.clock.progress == 906000);
        (address tamer,,,,) = wild.pets(pet);
        assert(tamer == ALICE);
        vm.expectRevert();
        wild.traits(pet);
        vm.expectRevert();
        wild.tokenURI(pet);
        vm.expectRevert();
        game.holdsGeneration(BOB, address(wild), pet, 1);
    }

    function testSixCapturesThreeActiveAndAdminResize() public {
        Habitat camp = wild.habitat();
        assert(camp.equipLimit() == 3);
        for (uint256 i; i < 6; ++i) {
            if (i == 5) _sow(ALICE, 1, 0);
            assert(_tame() == i + 1);
            vm.roll(vm.getBlockNumber() + 300);
        }
        assert(wild.balanceOf(ALICE) == 6 && camp.holdings(ALICE).length == 6);
        assert(wild.slotsUsed(ALICE) == 3 && wild.boost(ALICE) == 900);
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.NoSlot.selector);
        camp.setEquipped(4, true);
        vm.expectRevert(Habitat.InvalidLoadout.selector);
        camp.setEquipped(1, true);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        camp.setEquipLimit(5, 0);
        camp.setEquipped(2, false);
        camp.setEquipped(4, true);
        vm.stopPrank();
        vm.expectRevert(Habitat.InvalidLoadout.selector);
        camp.setEquipLimit(6, 0);
        camp.setEquipLimit(5, 0);
        vm.expectRevert(Habitat.StalePetRule.selector);
        camp.setEquipLimit(1, 0);
        vm.startPrank(ALICE);
        camp.setEquipped(5, true);
        camp.setEquipped(6, true);
        vm.stopPrank();
        assert(wild.boost(ALICE) == 1500);
        camp.setEquipLimit(2, 1);
        assert(wild.boost(ALICE) == 600 && camp.equipped(ALICE)[1].id == 3);
        camp.setEquipLimit(5, 2);
        assert(wild.slotsUsed(ALICE) == 2);
        vm.startPrank(ALICE);
        wild.transferFrom(ALICE, BOB, 1);
        vm.expectRevert(Habitat.InvalidLoadout.selector);
        camp.setEquipped(1, true);
        camp.setEquipped(6, true);
        vm.stopPrank();
        assert(wild.boost(BOB) == 0 && wild.boost(ALICE) == 600);
    }

    function testCustomColorsAreIndependentAndPinnedBeforeCapture() public {
        uint64 v = home.balanceRules().balanceRevision();
        FarmBalance rules = home.balanceRules();
        uint112 all = uint112(10000)<<14;
        vm.startPrank(BOB);
        vm.expectRevert(FarmBalance.Unauthorized.selector);
        rules.setPalette(1,all,0x123456,v);
        vm.stopPrank();
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        rules.setPalette(1,all+1,0x123456,v);
        home.balanceRules().setPalette(1,all,0x123456,v);
        _scout(ALICE,0);
        home.balanceRules().setPalette(1,all,0x345678,v+1);
        vm.startPrank(ALICE);
        uint256 meal=wild.feed();
        source.answer(address(wild),meal,0);
        uint256 token=wild.claimPet();
        vm.stopPrank();
        (,uint64 look,,)=wild.habitat().individual(token);
        assert(look>>11==0x123456);
        assert(home.balanceRules().rollCoat(1,v+2,0)>>11==0x345678);
        assert(home.balanceRules().rollCoat(2,v+2,0)==0);
    }

    function testTalentValueBoundariesAndSkew() public {
        Habitat camp = wild.habitat();
        uint48 t = camp.petTuning();
        assert(home.plan().validCurve(camp.petOdds(),t));
        assert(home.plan().drawValue(0,t,0)==0 && home.plan().drawValue(0,t,180099)==199);
        assert(home.plan().drawValue(1,t,0)==200 && home.plan().drawValue(1,t,195149)==499);
        assert(home.plan().drawValue(2,t,0)==500 && home.plan().drawValue(2,t,125249)==999);
        assert(home.plan().drawValue(0,t,115497)==123);
        assert(!home.plan().validCurve(uint256(1000)<<112|uint256(5000)<<128,t));
        _scout(ALICE,0);
        vm.startPrank(ALICE);
        uint256 meal=wild.feed();
        source.answer(address(wild),meal,115497*100000000);
        uint256 token=wild.claimPet();
        camp.setEquipped(token,true);
        vm.stopPrank();
        (,,uint16 value,)=camp.individual(token);
        assert(value==123 && wild.boost(ALICE)==336 && wild.traits(token).bonusBps==336);
        assert(Traits.scaled(1000,123)==1123);
    }

    function testTuningReservedAndBounded() public {
        Habitat camp = wild.habitat();
        uint48 tuning = uint48(150 | 500 << 10 | 100 << 24 | 3 << 40);
        uint256 odds = (uint256(10000) << 240) | (uint256(10000) << 144) | (uint256(7000)<<112) | (uint256(2500)<<128);
        vm.startPrank(BOB);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        camp.setPetTuning(odds,tuning,0);
        vm.stopPrank();
        vm.expectRevert(Habitat.InvalidLoadout.selector);
        camp.setPetTuning(odds | 10000 | 1 << 16,tuning,0);
        vm.expectRevert(Habitat.InvalidLoadout.selector);
        camp.setPetTuning(odds,0,0);
        uint48 initial = camp.petTuning();
        camp.setPetTuning(odds,tuning,0);
        vm.expectRevert(Habitat.StalePetRule.selector);
        camp.setPetTuning(0,initial,0);
        _scout(ALICE, 0);
        camp.setPetTuning(camp.petOdds() & ((uint256(1)<<144)-1),initial,1);
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 0);
        uint256 id = wild.claimPet();
        camp.setEquipped(id,true);
        vm.stopPrank();
        (,uint64 look,uint16 power,) = camp.individual(id);
        assert(look & 257 == 257 && power == 0 && wild.boost(ALICE) == 300);
        camp.setPetTuning(odds,tuning,2);
        assert(wild.boost(ALICE) == 100);
    }

    function testPotentialUsesWinningRollAndSurvivesTransfer() public {
        _scout(ALICE, 0);
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 950000);
        uint256 id = wild.claimPet();
        Habitat camp = wild.habitat();
        (uint64 serial, uint64 seed, uint16 factor, bool caught) = camp.individual(id);
        assert(serial == 1 && factor == 500 && caught && wild.boost(ALICE) == 0);
        camp.setEquipped(id, true);
        assert(wild.boost(ALICE) == 450 && wild.traits(id).bonusBps == 450);
        wild.transferFrom(ALICE, BOB, id);
        vm.stopPrank();
        (, uint64 afterSeed,,) = camp.individual(id);
        assert(afterSeed == seed && wild.boost(ALICE) == 0);
    }

    function testRepeatPetDesignCountsOnceAndUnlimitedRosterSize() public {
        AttributeRegistry reg = game.attributes();
        _tame();
        vm.roll(vm.getBlockNumber() + 300);
        _tame();
        assert(reg.edition(Traits.Category.Pet, 1).completed == 1);
        assert(reg.edition(Traits.Category.Pet, 1).totalMints == 2);
        vm.expectRevert(AttributeRegistry.Unauthorized.selector);
        reg.recordPet(1, 2, 500, 2);
        // Populate the other 14 first-mint notifications via the authorized test double.
        vm.startPrank(address(wild));
        for (uint8 i = 2; i <= 15; ++i) {
            reg.recordPet(1, i, 1000 + i, i);
        }
        vm.stopPrank();
        vm.expectRevert(AttributeRegistry.QuantityRequired.selector);
        reg.openPetSeries(0);
        reg.openPetSeries(20);
        for (uint8 i = 1; i <= 20; ++i) {
            reg.registerPet(2, 1, 500 + i);
        }
        assert(wild.generation() == 2);
        (uint8 species,, uint32 g, uint64 design) = reg.resolvePet(2, 1, 1, 0);
        assert(species == 1 && g == 2 && design > 0 && design <= 20);
        (species,, g, design) = reg.resolvePet(2, 2, 1, 0);
        assert(species == 6 && g == 1 && design == 6);
        assert(reg.edition(Traits.Category.Pet, 2).completed == 0);
    }

    function testGenerationCapturedAtScout() public {
        _scout(ALICE, 0);
        AttributeRegistry reg = game.attributes();
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        reg.openPetSeries(2);
        // Simulate 15 prior successful notifications from this fixture's authorized Wildlife.
        vm.startPrank(address(wild));
        for (uint8 i = 1; i <= 15; ++i) {
            reg.recordPet(1, i, 1000 + i, i);
        }
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(AttributeRegistry.Unauthorized.selector);
        reg.openPetSeries(2);
        vm.stopPrank();
        assert(reg.openPetSeries(2) == 2);
        reg.registerPet(2, 1, 800);
        assert(wild.generation() == 1);
        reg.registerPet(2, 2, 900);
        assert(wild.generation() == 2);
        vm.expectRevert(AttributeRegistry.DesignLimit.selector);
        reg.registerPet(2, 3, 1000);
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 0);
        uint256 one = wild.claimPet();
        wild.habitat().setEquipped(one, true);
        vm.stopPrank();
        vm.roll(vm.getBlockNumber() + 300);
        uint256 two = _tame();
        (, uint32 gen1,,,) = wild.pets(one);
        (, uint32 gen2,,,) = wild.pets(two);
        assert(gen1 == 1 && gen2 == 2);
        game.setBaseURI(address(wild), "ipfs://pets/");
        assert(keccak256(bytes(wild.tokenURI(one))) == keccak256("ipfs://pets/1/1.json"));
        assert(keccak256(bytes(wild.tokenURI(two))) == keccak256("ipfs://pets/2/1.json"));
        assert(wild.traits(one).bonusBps == 300 && wild.traits(two).bonusBps == 800);
        assert(wild.boost(ALICE) == 1100);
        assert(reg.edition(Traits.Category.Pet, 2).completed == 1);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        reg.openPetSeries(1);
        assert(game.holdsGeneration(ALICE, address(wild), one, 1));
        assert(game.holdsGeneration(ALICE, address(wild), two, 2));
        vm.startPrank(ALICE);
        wild.transferFrom(ALICE, BOB, two);
        vm.stopPrank();
        assert(!game.holdsGeneration(ALICE, address(wild), two, 2));
        assert(game.holdsGeneration(BOB, address(wild), two, 2));
        assert(wild.boost(ALICE) == 300 && wild.boost(BOB) == 0);
        assert(keccak256(bytes(wild.traits(two).generationLabel)) == keccak256("2"));
    }

    function testRejectingReceiverRetainsWinAndCannotDuplicate() public {
        // The wallet accepts its ERC721 farm, then rejects only the pet claim.
        SelectiveReceiver wallet = new SelectiveReceiver(address(wild));
        address player = address(wallet);
        _join(player, 0);
        assert(game.farms().ownerOf(home.farmKey(player)) == player);
        vm.startPrank(BOB);
        game.seed().transfer(player, 1000 ether);
        vm.stopPrank();
        _wheat(player, 10);
        _sow(player, 0, 0);
        _scout(player, 0);
        vm.startPrank(player);
        uint256 id = wild.feed();
        source.answer(address(wild), id, 0);
        vm.expectRevert();
        wild.claimPet();
        assert(wild.encounter(player).stage == Wildlife.Stage.Won && wild.slotsUsed(player) == 0);
        assert(wild.issued() == 0 && wild.boost(player) == 0);
        assert(game.attributes().edition(Traits.Category.Pet, 1).completed == 0);
        wallet.allow();
        uint256 pet = wild.claimPet();
        assert(wild.ownerOf(pet) == player && wild.issued() == 1 && wild.boost(player) == 0);
        vm.expectRevert(Wildlife.NotWon.selector);
        wild.claimPet();
        vm.stopPrank();
    }

    function testLateFailureReleasesReservationAndDoesNotRefundFood() public {
        _scout(ALICE, 0);
        vm.startPrank(ALICE);
        uint256 id = wild.feed();
        vm.stopPrank();
        vm.roll(wild.encounter(ALICE).deadline);
        source.answer(address(wild), id, 8000);
        assert(wild.slotsUsed(ALICE) == 0 && wild.issued() == 0 && home.farmGoods().balanceOf(ALICE, 4000) == 25);
        assert(wild.cooldown(ALICE) == vm.getBlockNumber() + 300);
    }

    function testNineCropsNineAnimalsAndThreePetsCoexist() public {
        // The fixture has already planted plot zero and harvested 30 wheat.
        // Stagger the first two scouts before feeding. Chickens produce at 240
        // ticks, long before hunger begins at 9,000 ticks.
        for (uint8 i; i < 2; ++i) {
            _tame();
            vm.roll(vm.getBlockNumber() + 300);
        }
        vm.startPrank(ALICE);
        home.buy(3000, 8);
        game.seed().approve(address(wild), 180 ether);
        for (uint8 i; i < 9; ++i) {
            if (i != 0) home.plant(i, 0);
            wild.buyAnimal(0);
            wild.stableAnimalAt(i / 3, i % 3, 0);
            wild.feedAnimalAt(i / 3, i % 3);
        }
        vm.stopPrank();
        _tame();
        vm.roll(vm.getBlockNumber() + 300);
        assert(home.planted(ALICE) == 9 && wild.slotsUsed(ALICE) == 3 && wild.occupiedPens(ALICE) == 3);
        vm.startPrank(ALICE);
        for (uint8 i; i < 9; ++i) {
            wild.collectAt(i / 3, i % 3);
            wild.removeAnimalAt(i / 3, i % 3);
        }
        assert(home.farmGoods().balanceOf(ALICE, 5000) == 9 && home.farmGoods().balanceOf(ALICE, 6000) == 9);
        home.unequip(AssetRegistry.Kind.Farm);
        assert(wild.slotsUsed(ALICE) == 0 && home.plantedOn(0) == 9);
        home.equip(AssetRegistry.Kind.Farm, 0);
        vm.roll(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains));
        for (uint8 i; i < 9; ++i) {
            home.harvest(i);
        }
        assert(home.planted(ALICE) == 0 && wild.occupiedPens(ALICE) == 0 && wild.slotsUsed(ALICE) == 0);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
    }

    function testLiveRanchAndPetSlotsAreIndependent() public {
        for (uint8 i; i < 2; ++i) {
            _tame();
            vm.roll(vm.getBlockNumber() + 300);
        }
        vm.startPrank(ALICE);
        game.seed().approve(address(wild), 60 ether);
        for (uint8 i; i < 3; ++i) {
            wild.buyAnimal(0);
            wild.stableAnimal(i, 0);
        }
        wild.feedAnimal(1);
        vm.stopPrank();
        _tame();
        vm.roll(vm.getBlockNumber() + 300);
        vm.startPrank(ALICE);
        wild.collect(1);
        assert(
            home.farmGoods().balanceOf(ALICE, 6000) == 1 && wild.slotsUsed(ALICE) == 3 && wild.occupiedPens(ALICE) == 3
        );
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.unequip(AssetRegistry.Kind.Farm);
        for (uint8 i; i < 3; ++i) {
            wild.removeAnimal(i);
        }
        vm.roll(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains));
        home.harvest(0);
        home.unequip(AssetRegistry.Kind.Farm);
        assert(wild.boost(ALICE) == 0);
        vm.stopPrank();
    }
}

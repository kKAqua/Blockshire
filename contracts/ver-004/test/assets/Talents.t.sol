// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {PlanFixture} from "../PlanFixture.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {TalentBook} from "../../src/TalentBook.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Traits} from "../../src/Traits.sol";
import {MockSource} from "../Fixtures.sol";
import {FarmVM} from "../FarmScenario.sol";

contract TalentTest is WorkshopFixture {
    Traits.Effect constant GROW = Traits.Effect.Growth;
    Traits.Effect constant FERT = Traits.Effect.Fertilize;

    function testRaceInheritanceAcrossExistingEditionsAndSingleDesignOverride() public {
        _open();
        reg.setGeneration(CHARACTER, 2);
        reg.setDesignCapacity(CHARACTER, 2);
        Traits.Bonuses memory initial;
        initial.growth = 700;
        reg.registerCharacter(2, 55, 0, initial);
        _noCost(CHARACTER, 2, 55, 2, 2, false);
        vm.startPrank(BOB);
        uint256 id = ctrl.mint(CHARACTER, 2, 55, 1);
        vm.stopPrank();
        TalentBook book = reg.talents();
        book.setRaceTalent(0, FERT, 2000);
        assert(home.characters().traits(0).bonuses.fertilize == 2000);
        assert(home.characters().traits(id).bonuses.fertilize == 2000);
        assert(home.characters().traits(id).bonuses.growth == 700);
        assert(reg.profile(CHARACTER, 1, 1).bonuses.fertilize == 0);
        book.setTalent(CHARACTER, 1, 0, FERT, 3000);
        book.setRaceTalent(0, FERT, 1000);
        assert(home.characters().traits(id).bonuses.fertilize == 1000);
        (uint256 growth,,, uint256 credit,) = home.activeEffects(ALICE);
        assert(growth == 10500 && credit == 2600);
        book.setTalent(CHARACTER, 1, 0, FERT, 0);
        assert(home.characters().traits(0).bonuses.fertilize == 0);
        book.clearTalent(CHARACTER, 1, 0, FERT);
        assert(home.characters().traits(0).bonuses.fertilize == 1000);
        book.clearRaceTalent(0, FERT);
        assert(home.characters().traits(0).bonuses.fertilize == 0);
        assert(reg.profileAt(CHARACTER, 1, 0, 2).bonuses.fertilize == 3000);
        assert(home.characters().ownerOf(id) == BOB && home.characters().ownerOf(0) == ALICE);
        book.setRaceTalent(0, GROW, 850);
        reg.registerCharacter(2, 56, 0, initial);
        assert(reg.profile(CHARACTER, 2, 56).bonuses.growth == 850);
        assert(reg.profile(CHARACTER, 1, 0).bonuses.growth == 850);
        assert(reg.profile(CHARACTER, 2, 55).bonuses.growth == 850);
    }

    function testPastGrowthAndNewActions() public {
        _open();
        _expandFarm(2, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.stopPrank();
        _advance(10);
        reg.talents().setRaceTalent(0, GROW, 800);
        reg.talents().setRaceTalent(0, FERT, 2000);
        (uint256 growth,,, uint256 credit,) = home.activeEffects(ALICE);
        assert(growth == 10800 && credit == 2400);
        vm.startPrank(ALICE);
        home.plant(1, 0);
        vm.stopPrank();
        _advance(10);
        (Homestead.Bed memory first,) = home.inspect(ALICE, 0);
        (Homestead.Bed memory second,) = home.inspect(ALICE, 1);
        assert(first.clock.progress == 210000 && second.clock.progress == 108000);
        assert(first.talentVersion == 0 && second.talentVersion == 2);
        _stock(6001, 1);
        vm.startPrank(ALICE);
        station.craft(6001);
        home.fertilize(0);
        vm.stopPrank();
        (Homestead.Bed memory tended,) = home.inspect(ALICE, 0);
        assert(tended.clock.progress == first.clock.progress + uint256(first.clock.duration) * 2400);
    }

    function testPostMintEquipmentAndPetsTrackCurrentOwner() public {
        _open();
        _openFarmFor(BOB);
        TalentBook book = reg.talents();
        book.setTalent(HOUSE, 1, 0, GROW, 200);
        book.setTalent(FARM, 1, 0, GROW, 100);
        reg.setGeneration(PET, 2);
        reg.setDesignCapacity(PET, 1);
        uint64 d = reg.registerPet(2, 1, 820);
        _noCost(PET, 2, d, 10, 0, false);
        vm.startPrank(ALICE);
        uint256 id = ctrl.mint(PET, 2, d, 1);
        wild.habitat().setEquipped(id, true);
        vm.stopPrank();
        book.setTalent(PET, 2, d, GROW, 900);
        assert(wild.boost(ALICE) == 900 && wild.traits(id).bonuses.growth == 900);
        (uint256 growth,,,,) = home.activeEffects(ALICE);
        assert(growth == 11700);
        vm.startPrank(ALICE);
        wild.transferFrom(ALICE, BOB, id);
        vm.stopPrank();
        assert(wild.boost(ALICE) == 0 && wild.boost(BOB) == 0);
        vm.startPrank(BOB);
        wild.habitat().setEquipped(id, true);
        vm.stopPrank();
        assert(wild.boost(BOB) == 900);
        book.clearTalent(PET, 2, d, GROW);
        assert(wild.boost(BOB) == 820);
    }

    function testPetTypeChangesAndTerrainStacking() public {
        _open();
        reg.setGeneration(PET,2);
        reg.setDesignCapacity(PET,1);
        uint64 d=reg.registerPet(2,1,0);
        _noCost(PET,2,d,10,0,false);
        vm.startPrank(ALICE);
        uint256 id=ctrl.mint(PET,2,d,1);
        wild.habitat().setEquipped(id,true);
        vm.stopPrank();
        TalentBook b=reg.talents();
        b.setTalent(PET,2,d,Traits.Effect.PlainsGrowth,700);
        b.setTalent(PET,2,d,Traits.Effect.HighlandGrowth,900);
        b.setTalent(PET,2,d,Traits.Effect.Taming,800);
        b.setTalent(PET,2,d,FERT,1000);
        b.setTalent(PET,2,d,Traits.Effect.Encounter,1200);
        (,uint256 pets,,uint256 fertilizer,uint256 taming)=home.activeEffects(ALICE);
        assert(pets==700 && fertilizer==2200 && taming==10800);
        assert(wild.traits(id).bonuses.taming==800 && wild.traits(id).special[2]==1200);
        assert(home.talentLogic().activeAt(ALICE,type(uint64).max)[2]==1200);
        b.setTalent(PET,2,d,Traits.Effect.Taming,0);
        assert(wild.traits(id).bonuses.taming==0);
        assert(uint32(wild.habitat().partyStats(ALICE,type(uint64).max,3))==900);
    }

    function testPermissionsAndTargetValidation() public {
        TalentBook book = reg.talents();
        vm.startPrank(ALICE);
        vm.expectRevert(TalentBook.Unauthorized.selector);
        book.setRaceTalent(0, GROW, 800);
        vm.expectRevert(TalentBook.Unauthorized.selector);
        book.setTalent(CHARACTER, 1, 0, GROW, 800);
        vm.stopPrank();
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        book.setRaceTalent(13, GROW, 800);
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        book.setTalent(CHARACTER, 1, 500, GROW, 800);
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        book.setTalent(PET, 1, 1, Traits.Effect.FeedCredit, 800);
        vm.expectRevert(TalentBook.InvalidTarget.selector);
        book.setRaceTalent(0, Traits.Effect.None, 800);
        assert(book.revision() == 0);
    }
}

contract PlanTest {
    FarmVM constant vm = FarmVM(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testInitialProductionMustFinishBeforeFirstMealInEveryRegion() public {
        MockSource source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        Genesis g = Genesis(vm.deployCode("Genesis.sol:Genesis", abi.encode(address(this), source)));
        GenesisPlan plan = g.seed().plan();
        GenesisPlan.Plan memory p = PlanFixture(vm.deployCode("PlanFixture.sol:PlanFixture", "")).example();
        // Maximum factor is 10 in the highlands, so these durations straddle 9,000 ticks.
        p.breeds[0].blocks = 8999;
        plan.prepare(p);
        bytes32 digest = plan.digest();
        p.breeds[0].blocks = 9000;
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        plan.prepare(p);
        assert(plan.digest() == digest);
    }

    function testBlankDraftReviewReplaceAndPublish() public {
        MockSource source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        Genesis g = Genesis(vm.deployCode("Genesis.sol:Genesis", abi.encode(address(this), source)));
        GenesisPlan plan = g.seed().plan();
        assert(!plan.finalized() && plan.digest() == 0);
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        g.finalizeGenesis(0);
        PlanFixture provider = PlanFixture(vm.deployCode("PlanFixture.sol:PlanFixture", ""));
        GenesisPlan.Plan memory p = provider.example();
        vm.startPrank(address(1));
        vm.expectRevert(GenesisPlan.Unauthorized.selector);
        plan.prepare(p);
        vm.stopPrank();
        p.cropTags[0] = 8;
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        plan.prepare(p);
        p.cropTags[0] = 0;
        p.special[0][1] = 10001;
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        plan.prepare(p);
        p.special[0][1] = 0;
        p.races[0] = 13;
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        plan.prepare(p);
        p.races[0] = 1;
        plan.prepare(p);
        bytes32 prior = plan.digest();
        p.characters[0].taming = 777;
        p.petGrowth[0] = 880;
        plan.prepare(p);
        bytes32 digest = plan.digest();
        assert(digest == keccak256(abi.encode(p)) && digest == keccak256(abi.encode(plan.read())));
        vm.expectRevert(GenesisPlan.InvalidPlan.selector);
        g.finalizeGenesis(prior);
        g.finalizeGenesis(digest);
        assert(plan.finalized() && g.attributes().profile(Traits.Category.Character, 1, 0).bonuses.taming == 777);
        assert(g.attributes().profile(Traits.Category.Character, 1, 0).variant == 1);
        assert(g.attributes().petBonus(1, 1) == 880);
        vm.expectRevert(GenesisPlan.Locked.selector);
        g.finalizeGenesis(digest);
        vm.expectRevert(GenesisPlan.Locked.selector);
        plan.prepare(p);
    }
}

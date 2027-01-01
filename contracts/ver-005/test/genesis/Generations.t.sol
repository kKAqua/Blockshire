// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Inventory} from "../../src/GenesisAssets.sol";

import {FarmScenario} from "../FarmScenario.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {GameEngine, IGameplayModule} from "../../src/GameEngine.sol";
import {Metadata} from "../../src/Metadata.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Traits} from "../../src/Traits.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

contract GenerationReader is IGameplayModule {
    function evaluate(address game, address player, bytes calldata context) external view returns (uint256) {
        (address collection, uint256 id, uint32 generation) = abi.decode(context, (address, uint256, uint32));
        return Genesis(game).holdsGeneration(player, collection, id, generation) ? 1 : 0;
    }
}

contract GenerationsTest is FarmScenario {
    AssetRegistry.Kind private constant CHARACTER = AssetRegistry.Kind.Character;
    AssetRegistry.Kind private constant HOUSE = AssetRegistry.Kind.House;
    AssetRegistry.Kind private constant FARM = AssetRegistry.Kind.Farm;
    AttributeRegistry private reg;

    function setUp() public override {
        super.setUp();
        reg = game.attributes();
    }

    function testFuzzCanonicalGeneration(uint32 g) public {
        if (g == 0) {
            vm.expectRevert(Metadata.MissingGeneration.selector);
            game.generationLabel(g);
        } else {
            string memory expected = g == 1 ? "Genesis" : Strings.toString(g);
            assert(keccak256(bytes(game.generationLabel(g))) == keccak256(bytes(expected)));
        }
    }

    function testOnlyOneIsSpecial() public {
        assert(keccak256(bytes(game.generationLabel(1))) == keccak256("Genesis"));
        assert(keccak256(bytes(game.generationLabel(2))) == keccak256("2"));
        assert(keccak256(bytes(game.generationLabel(3))) == keccak256("3"));
        assert(keccak256(bytes(game.generationLabel(4))) == keccak256("4"));
        assert(keccak256(bytes(game.generationLabel(type(uint32).max))) == keccak256("4294967295"));
        vm.expectRevert(Metadata.MissingGeneration.selector);
        game.generationLabel(0);
    }

    function testCharacterBindingAndSameRaceDifferentTalents() public {
        vm.startPrank(ALICE);
        uint256 request = game.requestDraw(Genesis.Category.Character);
        source.deliver(game, request, 0);
        game.settleCharacters();
        game.claim(Genesis.Category.Character);
        home.equip(CHARACTER, 0);
        vm.stopPrank();
        address collection = address(home.characters());
        _founders();
        home.openSeries(CHARACTER, address(this), 2);
        Traits.Bonuses memory b;
        b.growth = 800;
        b.firstWater = 3000;
        reg.registerCharacter(2, 42, 0, b);
        b.growth = 0;
        b.firstWater = 0;
        b.fertilize = 1500;
        reg.registerCharacter(2, 43, 0, b);
        uint256 first = home.issueCharacter(ALICE, 2, 42);
        uint256 second = home.issueCharacter(ALICE, 2, 43);
        assert(first == 13 && second == 14);
        assert(home.characters().traits(first).typeId == 42);
        assert(home.characters().traits(first).bonuses.firstWater == 3000);
        assert(home.characters().traits(second).bonuses.fertilize == 1500);
        assert(game.holdsGeneration(ALICE, collection, 0, 1));
        assert(!game.holdsGeneration(ALICE, collection, first, 1));
        assert(game.holdsGeneration(ALICE, collection, first, 2));
        uint256 start = home.epochBlock() + 1800;
        vm.roll(start);
        _sow(ALICE, 0, 0);
        vm.roll(start + 10);
        vm.startPrank(ALICE);
        home.equip(CHARACTER, first);
        vm.roll(start + 20);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 105000 + 108000);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 213000 + uint256(bed.clock.duration) * 1300);
        home.equip(CHARACTER, second);
        vm.stopPrank();
        // Isolated growth math fixture. Bound rounds produce fertilizer only through Workshop.
        vm.startPrank(address(home));
        home.items().issue(ALICE, 7000, 1, Inventory.Route.Craft);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.fertilize(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 213000 + uint256(bed.clock.duration) * 3600);
        home.characters().transferFrom(ALICE, BOB, first);
        vm.stopPrank();
        assert(!game.holdsGeneration(ALICE, collection, first, 2));
        assert(game.holdsGeneration(BOB, collection, first, 2));
        assert(home.characters().traits(0).bonusBps == 500 && home.characters().traits(first).bonusBps == 800);
        vm.expectRevert(AttributeRegistry.AlreadyRegistered.selector);
        reg.registerCharacter(2, 42, 7, b);
    }

    function testTwoLaterCharactersOfSameRaceEachHaveIndependentRights() public {
        _founders();
        home.openSeries(CHARACTER, address(this), 2);
        Traits.Bonuses memory bonuses;
        reg.registerCharacter(2, 31, 0, bonuses);
        reg.registerCharacter(2, 32, 0, bonuses);
        uint256 first = home.issueCharacter(ALICE, 2, 31);
        uint256 second = home.issueCharacter(ALICE, 2, 32);
        uint256 balance = game.seed().balanceOf(ALICE);
        vm.startPrank(ALICE);
        home.equip(CHARACTER, first);
        game.paidDraw().renameCharacter(first, "Gem1");
        home.equip(CHARACTER, second);
        game.paidDraw().renameCharacter(second, "Gem2");
        home.equip(CHARACTER, first);
        vm.stopPrank();
        assert(game.seed().balanceOf(ALICE) == balance);
        assert(game.paidDraw().everEquipped(first) && game.paidDraw().everEquipped(second));
        assert(keccak256(bytes(game.paidDraw().characterName(first))) == keccak256("Gem1"));
        assert(keccak256(bytes(game.paidDraw().characterName(second))) == keccak256("Gem2"));
    }

    function testNoBypassOfRegistrationOrIssuer() public {
        Traits.Bonuses memory b;
        vm.expectRevert(AttributeRegistry.InvalidGeneration.selector);
        reg.registerCharacter(1, 0, 0, b);
        vm.expectRevert(AttributeRegistry.InvalidGeneration.selector);
        reg.registerCharacter(2, 0, 0, b);
        _founders();
        home.openSeries(CHARACTER, address(this), 1);
        vm.startPrank(ALICE);
        vm.expectRevert(AttributeRegistry.Unauthorized.selector);
        reg.registerCharacter(2, 0, 0, b);
        vm.expectRevert(AssetRegistry.NotDistributor.selector);
        home.issueCharacter(ALICE, 2, 0);
        vm.stopPrank();
        vm.expectRevert(AttributeRegistry.UnknownDesign.selector);
        home.issueCharacter(ALICE, 2, 0);
        reg.registerCharacter(2, 0, 0, b);
        vm.expectRevert(AttributeRegistry.AlreadyRegistered.selector);
        reg.registerCharacter(2, 0, 0, b);
        assert(home.issueCharacter(ALICE, 2, 0) == 13);
        assert(home.characters().traits(13).bonusBps == 0);
        vm.expectRevert(AttributeRegistry.Unauthorized.selector);
        reg.registerProperty(Traits.Category.House, 2, 0, b);
    }

    function testPropertyBonusesCheckpointAndIdentitySurvivesBaseURI() public {
        _houses();
        home.openSeries(HOUSE, address(this), 1);
        home.openSeries(FARM, address(this), 1);
        Traits.Bonuses memory b;
        b.growth = 800;
        b.taming = 1500;
        uint256 house = home.registerPropertyWithBonuses(HOUSE, 2, AssetRegistry.Climate.None, b);
        b.growth = 300;
        b.coastGrowth = 500;
        uint256 farm = home.registerPropertyWithBonuses(FARM, 2, AssetRegistry.Climate.Coast, b);
        address houses = address(home.houses());
        address farms = address(home.farms());
        assert(house == farm);
        vm.expectRevert();
        game.holdsGeneration(ALICE, houses, house, 2);
        home.issueProperty(ALICE, HOUSE, house);
        home.issueProperty(ALICE, FARM, farm);
        game.setBaseURI(houses, "ipfs://changed/");
        (uint32 gen, string memory label) = game.generationOf(houses, house);
        assert(gen == 2 && keccak256(bytes(label)) == keccak256("2"));
        assert(game.holdsGeneration(ALICE, houses, house, 2) && !game.holdsGeneration(ALICE, houses, house, 1));
        vm.startPrank(ALICE);
        home.equip(FARM, farm);
        vm.stopPrank();
        _sow(ALICE, 0, 0);
        vm.roll(1010);
        vm.startPrank(ALICE);
        home.equip(HOUSE, house);
        vm.roll(1020);
        assert(game.engine().tamingChance(ALICE, 500) == 650);
        assert(game.engine().tamingChance(ALICE, 8000) == 10000);
        home.houses().safeTransferFrom(ALICE, BOB, house);
        vm.stopPrank();
        vm.roll(1030);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 108000 + 116000 + 108000);
        assert(!game.holdsGeneration(ALICE, houses, house, 2) && game.holdsGeneration(BOB, houses, house, 2));
        assert(game.holdsGeneration(ALICE, farms, farm, 2) && !game.holdsGeneration(BOB, farms, farm, 2));
        assert(!game.holdsGeneration(address(0), farms, farm, 2));
        vm.expectRevert(Metadata.UnknownCollection.selector);
        game.holdsGeneration(ALICE, ALICE, farm, 2);
    }

    function testReadOnlyExtensionNeverReplacesCore() public {
        GameEngine engine = game.engine();
        bytes32 key = keccak256("sample.generation");
        GenerationReader module = new GenerationReader();
        vm.startPrank(ALICE);
        vm.expectRevert(GameEngine.Unauthorized.selector);
        engine.registerModule(key, address(module));
        vm.stopPrank();
        engine.registerModule(key, address(module));
        bytes memory context = abi.encode(address(home.farms()), 0, 1);
        assert(engine.moduleValue(key, ALICE, context) == 1 && engine.moduleValue(key, BOB, context) == 0);
        vm.expectRevert(GameEngine.InvalidModule.selector);
        engine.registerModule(key, address(module));
        (uint256 growth,,,,) = home.activeEffects(ALICE);
        assert(growth == 10000);
    }
}

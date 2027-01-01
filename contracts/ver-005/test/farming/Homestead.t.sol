// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Examples} from "../PlanFixture.sol";

import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {Traits} from "../../src/Traits.sol";

import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Equipment} from "../../src/Equipment.sol";
import {Homestead} from "../../src/Homestead.sol";
import {GenesisCharacters, PropertyCollection, Inventory} from "../../src/GenesisAssets.sol";
import {MockDollar, MockSource} from "../Fixtures.sol";

interface TestVM {
    function roll(uint256) external;
    function startPrank(address) external;
    function stopPrank() external;
    function expectRevert(bytes4) external;
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
}

contract HomesteadTest {
    TestVM private constant vm = TestVM(address(uint160(uint256(keccak256("hevm cheat code")))));
    AssetRegistry.Kind private constant CHARACTER = AssetRegistry.Kind.Character;
    AssetRegistry.Kind private constant HOUSE = AssetRegistry.Kind.House;
    AssetRegistry.Kind private constant FARM = AssetRegistry.Kind.Farm;
    address private constant ALICE = address(0xA11CE);
    address private constant BOB = address(0xB0B);

    Genesis private game;
    Homestead private home;
    MockDollar private dollar;
    MockSource private source;
    GenesisCharacters private characters;
    PropertyCollection private houses;
    PropertyCollection private farms;
    Inventory private items;

    function setUp() public {
        source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        game = Genesis(vm.deployCode("Fixtures.sol:FixtureGenesis", abi.encode(address(this), source)));
        Examples.load(game);
        home = Homestead(
            vm.deployCode(
                "Fixtures.sol:BaselineHomestead", abi.encode(address(this), game.seed(), game.treasury(), game)
            )
        );
        game.linkHomestead(home);
        dollar = new MockDollar("TestDollar");
        game.setPrice(dollar, 1e6);
        characters = game.characters();
        houses = game.houses();
        farms = game.farms();
        items = home.farmGoods();
        _join(ALICE, 0);
        _join(BOB, 99);
        vm.roll(1000);
    }

    function _join(address player, uint256 roll) private {
        vm.startPrank(address(game.seed()));
        game.seed().transfer(player, 1000 ether);
        vm.stopPrank();
        dollar.faucet(player, 1e6);
        vm.startPrank(player);
        dollar.approve(address(game), 1e6);
        game.activate(dollar, 1e6, 1);
        for (uint8 i; i < 3; i++) {
            Genesis.Category kind = Genesis.Category(i);
            uint256 id = game.requestDraw(kind);
            source.deliver(game, id, roll);
            if (i == 0) game.settleCharacters();
            game.claim(kind);
        }
        (,,,,,uint256 founder) = game.draws(game.requestOf(player, Genesis.Category.Character));
        home.equip(AssetRegistry.Kind.Character, founder);
        home.unequip(AssetRegistry.Kind.Character);
        game.seed().approve(address(home), 1000 ether);
        vm.stopPrank();
    }

    function _fillGenesis() private {
        for (uint160 i = 2; i < 13; ++i) {
            _join(address(100 + i), i == 2 ? 50 : 75);
        }
    }

    function _startWheat() private {
        vm.startPrank(ALICE);
        home.equip(FARM, 0);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.stopPrank();
    }

    function testMixedSeriesAndFounderZero() public {
        _fillGenesis();
        assert(home.openSeries(HOUSE, address(this), 1) == 2);
        home.registerProperty(HOUSE, 2, AssetRegistry.Climate.None);
        uint256 token = home.issueProperty(ALICE, HOUSE, 3);
        assert(token == 13 && houses.designOf(token) == 3);
        assert(home.latest(FARM) == 1 && home.latest(CHARACTER) == 1);
        vm.startPrank(ALICE);
        home.equip(CHARACTER, 0);
        home.equip(FARM, 0);
        home.equip(HOUSE, 0);
        home.equip(HOUSE, token);
        (bool occupied, uint256 id, uint256 house, uint256 farm, bool hasHouse, bool hasFarm) = home.equipped(ALICE);
        assert(hasHouse && hasFarm && occupied && id == 0 && house == 3 && farm == 0);
        houses.safeTransferFrom(ALICE, BOB, token);
        characters.transferFrom(ALICE, BOB, 0);
        (occupied,, house, farm, hasHouse, hasFarm) = home.equipped(ALICE);
        assert(!hasHouse && hasFarm && !occupied && house == 0 && farm == 0);
        vm.stopPrank();
    }

    function testRaceDomainAndSupplyCap() public {
        _fillGenesis();
        home.openSeries(CHARACTER, address(this), 1);
        AttributeRegistry reg = game.attributes();
        vm.expectRevert(AttributeRegistry.InvalidRace.selector);
        reg.registerCharacter(2, 13, 13, Examples.genesis(0));
        reg.registerCharacter(2, 12, 12, Examples.genesis(12));
        assert(home.issueCharacter(ALICE, 2, 12) == 13);
        (uint256 generation, uint256 race) = characters.identity(13);
        assert(generation == 2 && race == 12);
        assert(keccak256(bytes(home.raceName(12))) == keccak256("Aetherborn"));
        vm.expectRevert(AssetRegistry.SeriesUnavailable.selector);
        home.issueCharacter(ALICE, 2, 0);
        vm.expectRevert(AssetRegistry.InvalidSeries.selector);
        home.issueCharacter(ALICE, 1, 1);
        vm.expectRevert(AssetRegistry.NotDistributor.selector);
        home.issueFounder(ALICE, 3);
        vm.expectRevert(AssetRegistry.InvalidSeries.selector);
        home.closeSeries(CHARACTER, 1);
    }

    function testTypeBindingAndPermanentClosure() public {
        _fillGenesis();
        home.openSeries(FARM, address(this), 1);
        vm.expectRevert(AssetRegistry.InvalidSeries.selector);
        home.registerProperty(FARM, 1, AssetRegistry.Climate.Coast);
        vm.expectRevert(AssetRegistry.InvalidProperty.selector);
        home.registerProperty(FARM, 2, AssetRegistry.Climate.None);
        home.registerProperty(FARM, 2, AssetRegistry.Climate.Coast);
        vm.startPrank(ALICE);
        vm.expectRevert(AssetRegistry.NotDistributor.selector);
        home.issueProperty(ALICE, FARM, 3);
        vm.stopPrank();
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.closeSeries(FARM, 2);
        home.issueProperty(ALICE, FARM, 3);
        home.closeSeries(FARM, 2);
        vm.expectRevert(AssetRegistry.SeriesUnavailable.selector);
        home.issueProperty(ALICE, FARM, 3);
    }

    function testUnauthorizedEquipment() public {
        vm.startPrank(address(12345));
        vm.expectRevert(Equipment.Inactive.selector);
        home.equip(FARM, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(Equipment.MissingAsset.selector);
        home.equip(CHARACTER, 3);
        vm.expectRevert(Equipment.MissingAsset.selector);
        home.equip(HOUSE, 1);
        vm.expectRevert(Equipment.MissingAsset.selector);
        home.equip(FARM, 1);
        vm.expectRevert(Equipment.InvalidHook.selector);
        home.propertiesDeparted(BOB);
        vm.stopPrank();
    }

    function testOperatorTransferKeepsPlotsAndSerialsSeparate() public {
        _fillGenesis();
        home.openSeries(FARM, address(this), 2);
        home.registerProperty(FARM, 2, AssetRegistry.Climate.Coast);
        uint256 first = home.issueProperty(ALICE, FARM, 3);
        uint256 copy = home.issueProperty(ALICE, FARM, 3);
        assert(first == 13 && copy == 14 && farms.designOf(first) == 3 && farms.designOf(copy) == 3);
        vm.startPrank(ALICE);
        home.equip(FARM, first);
        home.buy(3000, 1);
        home.plant(0, 0);
        farms.setApprovalForAll(BOB, true);
        vm.stopPrank();
        vm.startPrank(BOB);
        farms.safeTransferFrom(ALICE, BOB, copy);
        assert(home.planted(ALICE) == 1 && home.plantedOn(copy) == 0);
        farms.safeTransferFrom(ALICE, BOB, first);
        assert(home.farmKey(ALICE) == type(uint256).max && home.planted(ALICE) == 0);
        vm.roll(1000 + home.duration(0, AssetRegistry.Climate.Coast));
        home.equip(FARM, first);
        home.harvest(0);
        assert(home.plantedOn(first) == 0 && items.balanceOf(BOB, 4000) == 3);
        assert(items.balanceOf(ALICE, 4000) == 0 && farms.ownerOf(copy) == BOB);
        vm.stopPrank();
    }

    function testAsterIsSettledBeforeTransferAcrossPlots() public {
        _startWheat();
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(8, 0);
        vm.roll(1020);
        home.equip(CHARACTER, 0);
        vm.roll(1060);
        characters.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        uint256 target = home.duration(0, AssetRegistry.Climate.Plains);
        vm.roll(1000 + target - 3);
        (Homestead.Bed memory bed, bool ready) = home.inspect(ALICE, 0);
        assert(!ready && bed.clock.progress == (target - 1) * 10_000);
        vm.roll(1000 + target - 2);
        (, ready) = home.inspect(ALICE, 8);
        assert(ready);
    }

    function testCareAndHarvestOnce() public {
        uint256 start = home.epochBlock() + 1800;
        vm.roll(start);
        _startWheat();
        vm.startPrank(ALICE);
        vm.stopPrank();
        // Isolated growth math fixture. Bound rounds produce fertilizer only through Workshop.
        vm.startPrank(address(home));
        home.items().issue(ALICE, 7000, 1, Inventory.Route.Craft);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.water(0);
        home.fertilize(0);
        assert(home.items().balanceOf(ALICE, 7000) == 0);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.fertilize(0);
        uint256 target = home.duration(0, AssetRegistry.Climate.Plains);
        vm.roll(start + target * 7 / 10 - 1);
        vm.expectRevert(Homestead.NotMature.selector);
        home.harvest(0);
        vm.roll(start + target * 7 / 10);
        vm.expectRevert(Homestead.AlreadyMature.selector);
        home.water(0);
        home.harvest(0);
        vm.expectRevert(Homestead.NotMature.selector);
        home.harvest(0);
        assert(home.planted(ALICE) == 0 && items.balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
    }

    function testCareTalentsAndFailedFertilizerUse() public {
        _fillGenesis();
        home.openSeries(CHARACTER, address(this), 2);
        game.attributes().registerCharacter(2, 1, 1, Examples.genesis(1));
        game.attributes().registerCharacter(2, 6, 6, Examples.genesis(6));
        home.issueCharacter(ALICE, 2, 1);
        home.issueCharacter(ALICE, 2, 6);
        vm.roll(home.epochBlock() + 1800);
        _startWheat();
        vm.startPrank(ALICE);
        home.equip(CHARACTER, 13);
        home.water(0);
        try home.fertilize(0) {
            revert("Missing fertilizer accepted");
        } catch {}
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(!bed.fertilized && bed.clock.progress == uint256(home.duration(0, AssetRegistry.Climate.Plains)) * 1200);
        home.equip(CHARACTER, 14);
        vm.stopPrank();
        // Isolated growth math fixture. Bound rounds produce fertilizer only through Workshop.
        vm.startPrank(address(home));
        home.items().issue(ALICE, 7000, 1, Inventory.Route.Craft);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.fertilize(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == uint256(home.duration(0, AssetRegistry.Climate.Plains)) * 3600);
        vm.stopPrank();
    }

    function testBuybackOnlyUsesFundedBalance() public {
        _startWheat();
        vm.roll(1000 + home.duration(0, AssetRegistry.Climate.Plains));
        vm.startPrank(ALICE);
        home.harvest(0);
        vm.expectRevert(Homestead.BudgetExhausted.selector);
        home.redeem(0, 3);
        assert(items.balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
        vm.startPrank(BOB);
        game.seed().transfer(address(home), 6 ether);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.redeem(0, 3);
        assert(items.balanceOf(ALICE, 4000) == 0 && game.seed().balanceOf(ALICE) == 1001 ether);
        assert(game.seed().totalSupply() == 160_000 ether);
        vm.stopPrank();
    }

    function testInvalidPlotsAndUnavailableCrops() public {
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        vm.expectRevert(Homestead.NoFarm.selector);
        home.plant(0, 0);
        home.equip(FARM, 0);
        vm.expectRevert(Homestead.InvalidPlot.selector);
        home.plant(9, 0);
        vm.expectRevert(Homestead.InvalidCrop.selector);
        home.plant(0, 16);
        home.plant(0, 0);
        vm.expectRevert(Homestead.Occupied.selector);
        home.plant(0, 0);
        assert(items.balanceOf(ALICE, 3000) == 1);
        vm.stopPrank();
    }

    function testSevenCropsInThreeClimates() public view {
        uint64[7] memory plains = [uint64(79200), 46800, 81000, 72000, 57600, 90000, 108000];
        uint64[7] memory coast = [uint64(99000), 87750, 121500, 90000, 72000, 135000, 108000];
        uint64[7] memory highlands = [uint64(148500), 58500, 64800, 135000, 108000, 72000, 86400];
        for (uint8 i; i < 7; i++) {
            assert(home.duration(i, AssetRegistry.Climate.Plains) == plains[i]);
            assert(home.duration(i, AssetRegistry.Climate.Coast) == coast[i]);
            assert(home.duration(i, AssetRegistry.Climate.Highlands) == highlands[i]);
        }
    }

    function testMarinaAppliesOnlyOnCoast() public {
        _fillGenesis();
        home.openSeries(CHARACTER, address(this), 1);
        game.attributes().registerCharacter(2, 7, 7, Examples.genesis(7));
        home.issueCharacter(ALICE, 2, 7);
        home.openSeries(FARM, address(this), 1);
        home.registerProperty(FARM, 2, AssetRegistry.Climate.Coast);
        uint256 first = home.issueProperty(ALICE, FARM, 3);
        vm.startPrank(ALICE);
        home.equip(CHARACTER, 13);
        home.equip(FARM, 0);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.roll(1108);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 0);
        assert(!mature && bed.clock.progress == 108 * 10000);
        vm.roll(1000 + home.duration(0, AssetRegistry.Climate.Plains));
        home.harvest(0);
        home.equip(FARM, first);
        home.plant(0, 0);
        uint256 due = block.number + (uint256(home.duration(0, AssetRegistry.Climate.Coast)) * 100 + 111) / 112;
        vm.roll(due - 1);
        (, mature) = home.inspect(ALICE, 0);
        assert(!mature);
        vm.roll(due);
        home.harvest(0);
        assert(items.balanceOf(ALICE, 4000) == 6);
        vm.stopPrank();
    }

    function testAllCropsSpendSeedsAndReturnExpectedUnits() public {
        uint256[7] memory expected = [uint256(3), 3, 4, 5, 5, 3, 8];
        vm.startPrank(ALICE);
        home.equip(FARM, 0);
        for (uint8 i; i < 7; ++i) {
            uint256 seedId = 3000 + uint256(i);
            home.buy(seedId, 1);
            home.plant(i, i);
            assert(items.balanceOf(ALICE, seedId) == 0);
        }
        assert(game.seed().balanceOf(ALICE) == 225 ether);
        vm.roll(1000 + 120 * 900);
        for (uint8 i; i < 7; ++i) {
            home.harvest(i);
            assert(items.balanceOf(ALICE, 4000 + uint256(i)) == expected[i]);
        }
        // The first six beds clear, while strawberries retain one regrowth.
        assert(home.planted(ALICE) == 1);
        (Homestead.Bed memory strawberry, bool ready) = home.inspect(ALICE, 6);
        assert(!ready && strawberry.harvestsLeft == 1);
        vm.roll(1000 + 120 * 900 + strawberry.clock.duration);
        home.harvest(6);
        assert(items.balanceOf(ALICE, 4006) == 2 * expected[6]);
        assert(home.planted(ALICE) == 0);
        vm.stopPrank();
    }

    function testNineNewCropsAndEveryClimateExclusion() public {
        uint64[9] memory plains = [uint64(324000), 81000, 108000, 0, 243000, 108000, 162000, 0, 43200];
        uint64[9] memory coast = [uint64(259200), 43200, 57600, 216000, 129600, 162000, 0, 0, 0];
        uint64[9] memory highlands = [uint64(0), 0, 0, 0, 0, 86400, 86400, 43200, 0];
        for (uint8 i; i < 9; i++) {
            _duration(i + 7, AssetRegistry.Climate.Plains, plains[i]);
            _duration(i + 7, AssetRegistry.Climate.Coast, coast[i]);
            _duration(i + 7, AssetRegistry.Climate.Highlands, highlands[i]);
        }
    }

    function _duration(uint8 crop, AssetRegistry.Climate climate, uint64 expected) private {
        if (expected == 0) {
            vm.expectRevert(Homestead.WrongClimate.selector);
            home.duration(crop, climate);
        } else {
            assert(home.duration(crop, climate) == expected);
        }
    }

    function testRegionalFeedFarmingAndTrade() public {
        vm.startPrank(ALICE);
        home.equip(FARM, 0);
        home.buy(3014, 1);
        vm.expectRevert(Homestead.WrongClimate.selector);
        home.plant(0, 14);
        assert(items.balanceOf(ALICE, 3014) == 1);
        items.safeTransferFrom(ALICE, BOB, 3014, 1, "");
        home.buy(3015, 1);
        home.plant(0, 15);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.equip(FARM, 1);
        home.plant(0, 14);
        vm.roll(block.number + home.duration(14, AssetRegistry.Climate.Highlands));
        home.harvest(0);
        items.safeTransferFrom(BOB, ALICE, 4014, 5, "");
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.harvest(0);
        assert(items.balanceOf(ALICE, 4014) == 5 && items.balanceOf(ALICE, 4015) == 5);
        assert(home.harvests(ALICE, 0) == 1 && home.harvests(BOB, 1) == 1 && home.harvests(ALICE, 1) == 1 && home.harvests(ALICE, 2) == 0);
        vm.stopPrank();
    }
}

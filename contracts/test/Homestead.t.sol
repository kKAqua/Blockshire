// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Genesis} from "../src/Genesis.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";
import {Equipment} from "../src/Equipment.sol";
import {Homestead} from "../src/Homestead.sol";
import {GenesisCharacters, GenesisProperties, FarmItems} from "../src/GenesisAssets.sol";
import {MockDollar, MockSource} from "./Fixtures.sol";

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
    GenesisProperties private properties;
    FarmItems private items;

    function setUp() public {
        source = new MockSource();
        game = Genesis(vm.deployCode("Genesis.sol:Genesis", abi.encode(address(this), source)));
        home = game.homestead();
        dollar = new MockDollar("TestDollar");
        game.setPrice(dollar, 1e6);
        characters = game.characters();
        properties = game.properties();
        items = home.items();
        _join(ALICE, 0);
        _join(BOB, 99);
        vm.roll(1000);
    }

    function _join(address player, uint256 roll) private {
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
        game.seed().approve(address(home), 1000 ether);
        vm.stopPrank();
    }

    function _startWheat() private {
        vm.startPrank(ALICE);
        home.equip(FARM, 2000);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.stopPrank();
    }

    function testMixedSeriesAndFounderZero() public {
        assert(home.openSeries(HOUSE, address(this), 1) == 2);
        home.registerProperty(1100, HOUSE, 2, AssetRegistry.Climate.None);
        home.issueProperty(ALICE, 1100);
        assert(home.latest(FARM) == 1 && home.latest(CHARACTER) == 1);
        vm.startPrank(ALICE);
        home.equip(CHARACTER, 0);
        home.equip(HOUSE, 1000);
        home.equip(HOUSE, 1100);
        home.equip(FARM, 2000);
        (bool occupied, uint256 id, uint256 house, uint256 farm) = home.equipped(ALICE);
        assert(occupied && id == 0 && house == 1100 && farm == 2000);
        properties.safeTransferFrom(ALICE, BOB, 1100, 1, "");
        characters.transferFrom(ALICE, BOB, 0);
        (occupied,, house, farm) = home.equipped(ALICE);
        assert(!occupied && house == 0 && farm == 2000);
        vm.stopPrank();
    }

    function testRaceDomainAndSupplyCap() public {
        home.openSeries(CHARACTER, address(this), 1);
        vm.expectRevert(AssetRegistry.InvalidRace.selector);
        home.issueCharacter(ALICE, 2, 13);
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
        home.openSeries(FARM, address(this), 3);
        vm.expectRevert(AssetRegistry.InvalidProperty.selector);
        home.registerProperty(2000, FARM, 2, AssetRegistry.Climate.Coast);
        vm.expectRevert(AssetRegistry.InvalidProperty.selector);
        home.registerProperty(2100, FARM, 2, AssetRegistry.Climate.None);
        home.registerProperty(2100, FARM, 2, AssetRegistry.Climate.Coast);
        vm.startPrank(ALICE);
        vm.expectRevert(AssetRegistry.NotDistributor.selector);
        home.issueProperty(ALICE, 2100);
        vm.stopPrank();
        home.closeSeries(FARM, 2);
        vm.expectRevert(AssetRegistry.SeriesUnavailable.selector);
        home.issueProperty(ALICE, 2100);
    }

    function testUnauthorizedEquipment() public {
        vm.startPrank(address(12345));
        vm.expectRevert(Equipment.Inactive.selector);
        home.equip(FARM, 2000);
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert(Equipment.MissingAsset.selector);
        home.equip(CHARACTER, 3);
        vm.expectRevert(Equipment.MissingAsset.selector);
        home.equip(HOUSE, 2000);
        vm.expectRevert(Equipment.MissingAsset.selector);
        home.equip(FARM, 2002);
        vm.expectRevert(Equipment.InvalidHook.selector);
        home.propertiesDeparted(BOB);
        vm.stopPrank();
    }

    function testLastUnitLockedEvenThroughBatchAndOperator() public {
        home.openSeries(FARM, address(this), 2);
        home.registerProperty(2100, FARM, 2, AssetRegistry.Climate.Coast);
        home.issueProperty(ALICE, 2100);
        home.issueProperty(ALICE, 2100);
        vm.startPrank(ALICE);
        home.equip(FARM, 2100);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.equip(FARM, 2000);
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.unequip(FARM);
        properties.setApprovalForAll(BOB, true);
        vm.stopPrank();
        uint256[] memory ids = new uint256[](2);
        uint256[] memory amounts = new uint256[](2);
        ids[0] = ids[1] = 2100;
        amounts[0] = amounts[1] = 1;
        vm.startPrank(BOB);
        vm.expectRevert(Equipment.FarmInUse.selector);
        properties.safeBatchTransferFrom(ALICE, BOB, ids, amounts, "");
        properties.safeTransferFrom(ALICE, BOB, 2100, 1, "");
        vm.expectRevert(Equipment.FarmInUse.selector);
        properties.safeTransferFrom(ALICE, BOB, 2100, 1, "");
        vm.stopPrank();
        assert(properties.balanceOf(ALICE, 2100) == 1);
        vm.roll(1150);
        vm.startPrank(ALICE);
        home.harvest(0);
        properties.safeTransferFrom(ALICE, BOB, 2100, 1, "");
        (,,, uint256 farm) = home.equipped(ALICE);
        assert(farm == 0 && items.balanceOf(ALICE, 4000) == 3);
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
        vm.roll(1117);
        (Homestead.Bed memory bed, bool ready) = home.inspect(ALICE, 0);
        assert(!ready && bed.clock.progress == 119 * 10_000);
        vm.roll(1118);
        (, ready) = home.inspect(ALICE, 8);
        assert(ready);
    }

    function testCareAndHarvestOnce() public {
        _startWheat();
        vm.startPrank(ALICE);
        home.buy(7000, 1);
        home.water(0);
        home.fertilize(0);
        assert(items.balanceOf(ALICE, 7000) == 0);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.fertilize(0);
        vm.roll(1083);
        vm.expectRevert(Homestead.NotMature.selector);
        home.harvest(0);
        vm.roll(1084);
        vm.expectRevert(Homestead.AlreadyMature.selector);
        home.water(0);
        home.harvest(0);
        vm.expectRevert(Homestead.NotMature.selector);
        home.harvest(0);
        assert(home.planted(ALICE) == 0 && items.balanceOf(ALICE, 4000) == 3);
        vm.stopPrank();
    }

    function testCareTalentsAndFailedFertilizerUse() public {
        home.openSeries(CHARACTER, address(this), 2);
        home.issueCharacter(ALICE, 2, 1);
        home.issueCharacter(ALICE, 2, 6);
        _startWheat();
        vm.startPrank(ALICE);
        home.equip(CHARACTER, 13);
        home.water(0);
        try home.fertilize(0) {
            revert("Missing fertilizer accepted");
        } catch {}
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(!bed.fertilized && bed.clock.progress == 120 * 1200);
        home.equip(CHARACTER, 14);
        home.buy(7000, 1);
        home.fertilize(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 120 * 3600);
        vm.stopPrank();
    }

    function testBuybackOnlyUsesFundedBalance() public {
        _startWheat();
        vm.roll(1120);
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
        assert(game.seed().totalSupply() == 2000 ether);
        vm.stopPrank();
    }

    function testInvalidPlotsAndUnavailableCrops() public {
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        vm.expectRevert(Homestead.NoFarm.selector);
        home.plant(0, 0);
        home.equip(FARM, 2000);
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
        uint64[7] memory plains = [uint64(120), 360, 900, 1440, 4320, 10800, 21600];
        uint64[7] memory coast = [uint64(150), 675, 1350, 1800, 5400, 16200, 21600];
        uint64[7] memory highlands = [uint64(225), 450, 720, 2700, 8100, 8640, 17280];
        for (uint8 i; i < 7; i++) {
            assert(home.duration(i, AssetRegistry.Climate.Plains) == plains[i]);
            assert(home.duration(i, AssetRegistry.Climate.Coast) == coast[i]);
            assert(home.duration(i, AssetRegistry.Climate.Highlands) == highlands[i]);
        }
    }

    function testMarinaAppliesOnlyOnCoast() public {
        home.openSeries(CHARACTER, address(this), 1);
        home.issueCharacter(ALICE, 2, 7);
        home.openSeries(FARM, address(this), 1);
        home.registerProperty(2100, FARM, 2, AssetRegistry.Climate.Coast);
        home.issueProperty(ALICE, 2100);
        vm.startPrank(ALICE);
        home.equip(CHARACTER, 13);
        home.equip(FARM, 2000);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.roll(1108);
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 0);
        assert(!mature && bed.clock.progress == 108 * 10000);
        vm.roll(1120);
        home.harvest(0);
        home.equip(FARM, 2100);
        home.plant(0, 0);
        vm.roll(1253);
        (, mature) = home.inspect(ALICE, 0);
        assert(!mature);
        vm.roll(1254);
        home.harvest(0);
        assert(items.balanceOf(ALICE, 4000) == 6);
        vm.stopPrank();
    }

    function testAllCropsSpendSeedsAndReturnExpectedUnits() public {
        uint256[7] memory expected = [uint256(3), 3, 4, 5, 5, 3, 8];
        vm.startPrank(ALICE);
        home.equip(FARM, 2000);
        for (uint8 i; i < 7; ++i) {
            uint256 seedId = 3000 + uint256(i);
            home.buy(seedId, 1);
            home.plant(i, i);
            assert(items.balanceOf(ALICE, seedId) == 0);
        }
        assert(game.seed().balanceOf(ALICE) == 225 ether);
        vm.roll(22600);
        for (uint8 i; i < 7; ++i) {
            home.harvest(i);
            assert(items.balanceOf(ALICE, 4000 + uint256(i)) == expected[i]);
        }
        assert(home.planted(ALICE) == 0);
        vm.stopPrank();
    }

    function testNineNewCropsAndEveryClimateExclusion() public {
        uint16[9] memory plains = [uint16(300), 900, 1800, 0, 5400, 600, 1800, 0, 1920];
        uint16[9] memory coast = [uint16(240), 480, 960, 1920, 2880, 900, 0, 0, 0];
        uint16[9] memory highlands = [uint16(0), 0, 0, 0, 0, 480, 960, 1920, 0];
        for (uint8 i; i < 9; i++) {
            _duration(i + 7, AssetRegistry.Climate.Plains, plains[i]);
            _duration(i + 7, AssetRegistry.Climate.Coast, coast[i]);
            _duration(i + 7, AssetRegistry.Climate.Highlands, highlands[i]);
        }
    }

    function _duration(uint8 crop, AssetRegistry.Climate climate, uint16 expected) private {
        if (expected == 0) {
            vm.expectRevert(Homestead.WrongClimate.selector);
            home.duration(crop, climate);
        } else {
            assert(home.duration(crop, climate) == expected);
        }
    }

    function testRegionalFeedFarmingAndTrade() public {
        vm.startPrank(ALICE);
        home.equip(FARM, 2000);
        home.buy(3014, 1);
        vm.expectRevert(Homestead.WrongClimate.selector);
        home.plant(0, 14);
        assert(items.balanceOf(ALICE, 3014) == 1);
        items.safeTransferFrom(ALICE, BOB, 3014, 1, "");
        home.buy(3015, 1);
        home.plant(0, 15);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.equip(FARM, 2002);
        home.plant(0, 14);
        vm.roll(block.number + 1920);
        home.harvest(0);
        items.safeTransferFrom(BOB, ALICE, 4014, 5, "");
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.harvest(0);
        assert(items.balanceOf(ALICE, 4014) == 5 && items.balanceOf(ALICE, 4015) == 5);
        assert(home.harvests(ALICE, 2000) == 1 && home.harvests(BOB, 2002) == 1 && home.harvests(ALICE, 2002) == 0);
        vm.stopPrank();
    }
}

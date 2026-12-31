// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "./Workshop.t.sol";
import {EconomyFixture} from "../economy/Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead} from "../../src/Homestead.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {VillageEconomy} from "../../src/VillageEconomy.sol";
import {Workshop} from "../../src/Workshop.sol";

import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {Cropland} from "../../src/Cropland.sol";

interface PlotGrantVm {
    struct Log { bytes32[] topics; bytes data; address emitter; }
    function expectRevert(bytes calldata reason) external;
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
}

contract PlotGrantTest is WorkshopFixture {
    PlotGrantVm private constant logs = PlotGrantVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testPermissionOwnershipAndBounds() public {
        _open();
        vm.expectRevert(Workshop.Forbidden.selector);
        station.applyUnlock(0, 0, 9);
        Cropland plots = home.cropland();
        vm.expectRevert();
        plots.recordUnlock(0);
        vm.startPrank(ALICE);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 1, 9);
        vm.stopPrank();
        vm.expectRevert();
        home.grantUnlock(BOB, 0, 1, 0, 1, 9);
        vm.expectRevert();
        home.grantUnlock(ALICE, 99, 1, 0, 1, 9);
        vm.expectRevert();
        home.grantUnlock(address(0), 99, 1, 0, 1, 9);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 1, 0);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 1, 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 1, 10);
        require(station.unlockedPlots(ALICE) == 1);
        home.grantUnlock(ALICE, 0, 1, 0, 1, 5);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 5, 4);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 1, 9);
        require(station.unlockedPlots(ALICE) == 5);
    }

    function testUnequippedFarmReceivesBothEventsAndKeepsItsPlotsOnTransfer() public {
        _open();
        _draw(BOB, Genesis.Category.Farm, 0);
        vm.startPrank(BOB);
        game.farms().transferFrom(BOB, ALICE, 1);
        vm.stopPrank();
        require(home.farmKey(ALICE) == 0);
        vm.expectRevert();
        home.grantUnlock(BOB, 1, 1, 0, 1, 9); // quote made before the sale
        uint256 previousRevision = home.farmRevision(1);
        uint256 otherRevision = home.farmRevision(0);
        logs.recordLogs();
        home.grantUnlock(ALICE, 1, 1, 0, 1, 9);
        PlotGrantVm.Log[] memory entries = logs.getRecordedLogs();
        uint256 grants;
        uint256 updates;
        for (uint256 i; i < entries.length; ++i) {
            PlotGrantVm.Log memory item = entries[i];
            if (item.emitter == address(home)) {
                require(item.topics.length == 4);
                require(item.topics[0] == keccak256("UnlockGranted(address,address,uint256,uint8,uint8,uint8,uint8)"));
                require(item.topics[1] == bytes32(uint256(uint160(address(this)))));
                require(item.topics[2] == bytes32(uint256(uint160(ALICE))));
                require(uint256(item.topics[3]) == 1);
                (uint8 kind, uint8 slot, uint8 previous, uint8 target) = abi.decode(item.data, (uint8, uint8, uint8, uint8));
                require(kind == 1 && slot == 0);
                require(previous == 1 && target == 9);
                ++grants;
            }
            if (item.emitter == address(game.farms())) {
                require(item.topics.length == 1 && item.topics[0] == keccak256("MetadataUpdate(uint256)"));
                require(abi.decode(item.data, (uint256)) == 1);
                ++updates;
            }
        }
        require(grants == 1 && updates == 1);
        require(home.farmRevision(1) == previousRevision + 1 && home.farmRevision(0) == otherRevision);
        require(home.farmKey(ALICE) == 0 && station.unlockedPlots(ALICE) == 1);
        vm.startPrank(ALICE);
        game.farms().transferFrom(ALICE, BOB, 1);
        vm.stopPrank();
        (uint8 plots, uint8 pens) = station.expansionOf(1);
        require(game.farms().ownerOf(1) == BOB && plots == 9 && pens == 0);
        vm.expectRevert();
        home.grantUnlock(BOB, 1, 1, 0, 9, 9);
    }

    function testPaidExpansionAndGrantCannotReplayEachOthersQuotes() public {
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        station.claimTool(7004);
        seed.approve(address(station), type(uint256).max);
        (uint256 fee, uint256 wear) = station.expansionCost(false, 1);
        station.unlockChecked(false, 1, fee, wear);
        vm.stopPrank();
        uint256 beforeSeed = seed.balanceOf(ALICE);
        uint256 beforeWear = station.wear(ALICE, 7004);
        require(beforeWear != 0 && station.unlockedPens(ALICE) == 1);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 1, 0, 1, 9);
        (fee, wear) = station.expansionCost(false, 2);
        home.grantUnlock(ALICE, 0, 1, 0, 2, 3);
        vm.startPrank(ALICE);
        vm.expectRevert(Workshop.InvalidExpansion.selector);
        station.unlockChecked(false, 2, fee, wear);
        require(seed.balanceOf(ALICE) == beforeSeed && station.wear(ALICE, 7004) == beforeWear);
        (fee, wear) = station.expansionCost(false, 3);
        station.unlockChecked(false, 3, fee, wear);
        vm.stopPrank();
        require(station.unlockedPlots(ALICE) == 4 && station.unlockedPens(ALICE) == 1);
        require(seed.balanceOf(ALICE) == beforeSeed - fee && station.wear(ALICE, 7004) == beforeWear + wear);
    }
}

/// Exercise the production policy and real sleep clock, with no player approval or hoe charge.
contract PlotGrantVitalityTest is EconomyFixture {
    VillageEconomy private village;
    RoundPolicy private policy;

    function _beforeGenesis() internal override { source.enableProductionSeed(); }
    function _gameArtifact() internal pure override returns (string memory) { return "Genesis.sol:Genesis"; }
    function _beforeOpen() internal override {
        (policy,) = _configureRound(1);
        MonetaryPolicy ledger = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy", abi.encode(seed, shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
        village = ledger.village();
    }

    function testGrantRespectsPauseAndLetsSleepingOwnerUsePlotNineWithoutPayingToExpand() public {
        _firstEquip(ALICE);
        _draw(ALICE, Genesis.Category.Farm, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        Workshop station = wild.workshop();
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        vm.expectRevert(Homestead.InvalidPlot.selector);
        home.plant(8, 0);
        village.sleep(0, 1);
        vm.stopPrank();

        policy.setPaused(4, true);
        PlotGrantVm(address(vm)).expectRevert(abi.encodeWithSelector(RoundPolicy.Paused.selector, uint8(4)));
        home.grantUnlock(ALICE, 0, 1, 0, 1, 9);
        policy.setPaused(4, false);
        uint256 balance = seed.balanceOf(ALICE);
        require(seed.allowance(ALICE, address(station)) == 0);
        home.grantUnlock(ALICE, 0, 1, 0, 1, 9);
        (uint256 energy, uint256 satiety, bool asleep,,,) = village.vitals(ALICE);
        require(energy == 10000 && satiety == 10000 && asleep);
        require(seed.balanceOf(ALICE) == balance && station.wear(ALICE, 7004) == 0);
        require(station.unlockedPlots(ALICE) == 9 && station.unlockedPens(ALICE) == 0);
        vm.startPrank(ALICE);
        home.plant(8, 0);
        vm.stopPrank();
        require(home.plantedOn(0) == 1);
    }
}

/// Cover the compact, fixed-shape readers against their authoritative ledgers.
contract GrantReaderTest is WorkshopFixture {
    function _compare(uint8 plot) private view {
        (Homestead.Bed memory bed, bool mature, WorldClock.Weather weather, uint256 units) =
            home.cropland().inspect(ALICE, plot);
        (Homestead.Bed memory shown, bool flag) = home.inspect(ALICE, plot);
        require(keccak256(abi.encode(bed, mature)) == keccak256(abi.encode(shown, flag)));
        (bool resolved, WorldClock.Weather actual, uint256 amount, bool dead) = home.cropOutcome(ALICE, plot);
        require(resolved == (bed.dead || mature) && actual == weather && amount == units);
        require(dead == (bed.dead || bed.weatherDead));
        require(home.cropExpiresAt(ALICE, plot) == home.cropland().expiration(0, plot));
        require(home.plantedOn(0) == home.cropland().planted(0));
        require(home.farmRevision(0) == home.cropland().revision(0));
        require(home.harvests(ALICE, 0) == home.cropland().harvests(0));
    }

    function testGrantKeepsExistingCropAndAllPublicReadShapes() public {
        _open();
        for (uint8 i; i < 16; ++i) {
            (GenesisPlan.Crop memory crop,) = home.balanceRules().cropRule(i);
            (bool ok, bytes memory info) = address(home).staticcall(abi.encodeCall(Homestead.crops, (i)));
            require(ok && keccak256(info) == keccak256(abi.encode(crop)));
        }
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        vm.stopPrank();
        _compare(0);
        home.grantUnlock(ALICE, 0, 1, 0, 1, 9);
        _compare(0);
        require(home.plantedOn(0) == 1);
        _advance(100000);
        _compare(0);
    }
}

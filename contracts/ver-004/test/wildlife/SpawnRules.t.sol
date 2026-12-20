// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Bestiary} from "../../src/Bestiary.sol";
import {Wildlife, Habitat} from "../../src/Wildlife.sol";
import {IWildlife} from "../../src/Homestead.sol";

interface RuleJson {
    function parseJsonString(string calldata json, string calldata key) external pure returns (string memory);
}

/// @dev No storage edits. Harvest progress, appearance rules, requests and callbacks use the public contracts.
contract SpawnRulesTest is FarmScenario {
    Wildlife private wild;
    Habitat private habitat;

    function setUp() public override {
        super.setUp();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        habitat = wild.habitat();
    }

    function _open(uint16 weight) private pure returns (Bestiary.Spawn memory s) {
        s.phases = 4095;
        s.seasons = 15;
        s.weather = 15;
        s.matureCrop = 255;
        s.weight = weight;
        s.maxFeeds = 3;
        s.enabled = true;
    }

    function _save(uint8 species, Bestiary.Spawn memory s) private {
        habitat.setSpawnRule(species, s, habitat.petRevision());
    }

    function _scout(address who) private returns (uint256 request) {
        _repairRoute(wild, who);
        vm.startPrank(who);
        request = wild.scout();
        vm.stopPrank();
    }

    function _pool(address who, uint8 mask, uint80 weights) private view {
        (uint8 seen, uint80 packed) = habitat.scoutPool(who);
        assert(seen == mask && packed == weights);
        (,,,,,, uint8 eligible) = wild.conditions(who);
        uint8 count;
        for (uint8 i; i < 5; ++i) if ((mask & (1 << i)) != 0) ++count;
        assert(eligible == count);
    }

    function testAllFifteenRegionsAndBaseRules() public view {
        uint32[5] memory scale = [uint32(1), 5, 15, 35, 70];
        uint16[5] memory times = [uint16(4095), 4095, 63, 15, 3];
        uint16[5] memory weights = [uint16(54), 25, 12, 6, 3];
        for (uint8 id = 1; id <= 15; ++id) {
            uint8 i = (id - 1) % 5;
            Bestiary.Spawn memory s = habitat.spawnRule(id);
            assert(s.harvests == scale[i] * (id <= 5 ? 10 : id <= 10 ? 8 : 6));
            assert(s.kinds == i + 1 && s.phases == times[i]);
            assert(s.clearPhases == (i == 4 ? 12 : 0) && s.seasons == 15 && s.weather == 15);
            assert(s.matureCrop == (id == 5 ? 15 : id == 10 ? 10 : id == 15 ? 14 : 255));
            assert(s.weight == weights[i] && s.maxFeeds == 3 && s.enabled);
        }
    }

    function testSparsePoolSnapshotSurvivesReweightDisableAndRetry() public {
        _save(1, _open(1));
        _save(3, _open(3));
        _pool(ALICE, 5, 1 | (uint80(3) << 32));
        uint256 request = _scout(ALICE);
        Bestiary.Spawn memory s = _open(3);
        _save(1, s);
        s.enabled = false;
        _save(3, s);
        _pool(ALICE, 1, 3);
        vm.roll(vm.getBlockNumber() + 600);
        wild.retry(request);
        source.answer(address(wild), request, 100);
        assert(wild.encounter(ALICE).species == 3 && wild.requestCount() == 1);
        vm.roll(wild.encounter(ALICE).deadline);
        wild.expire(ALICE);
        vm.roll(wild.cooldown(ALICE));
        uint256 next = _scout(ALICE);
        source.answer(address(wild), next, 100);
        assert(wild.encounter(ALICE).species == 1);
    }

    function testDisabledRuleCannotScoutOrReserveAnEmptyPool() public {
        Bestiary.Spawn memory s = _open(1);
        s.enabled = false;
        _save(1, s);
        assert(!habitat.spawnRule(1).enabled);
        _pool(ALICE, 0, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.Ineligible.selector);
        wild.scout();
        vm.stopPrank();
        assert(wild.slotsUsed(ALICE) == 0 && wild.requestCount() == 0);
    }

    function testHighLaneAndRegionalIsolation() public {
        _save(10, _open(10000));
        _save(12, _open(257));
        _pool(ALICE, 0, 0);
        _pool(CAROL, 16, uint80(10000) << 64);
        _pool(BOB, 2, uint80(257) << 16);
        uint256 a = _scout(CAROL);
        uint256 b = _scout(BOB);
        source.answer(address(wild), b, 0);
        source.answer(address(wild), a, 0);
        assert(wild.encounter(CAROL).species == 10 && wild.encounter(BOB).species == 12);
    }

    function testPhaseWeatherAndSeasonUseCurrentFarmCalendar() public {
        // The fixture alternates clear (even day indices) with rain (odd indices).
        Bestiary.Spawn memory s = _open(50);
        s.phases = 1;
        s.clearPhases = 8;
        s.weather = 1;
        s.seasons = 1;
        _save(2, s);
        uint256 dawn = home.epochBlock() + 1800;
        vm.roll(dawn);
        _pool(ALICE, 2, uint80(50) << 16);
        vm.roll(dawn + 75);
        _pool(ALICE, 0, 0);
        vm.roll(dawn + 225);
        _pool(ALICE, 2, uint80(50) << 16);
        vm.roll(dawn + 300);
        _pool(ALICE, 0, 0);
        vm.roll(dawn + 900);
        _pool(ALICE, 0, 0);
        s.weather = 2;
        _save(2, s);
        _pool(ALICE, 2, uint80(50) << 16);
        vm.roll(dawn + 900 + 225);
        _pool(ALICE, 0, 0);
        vm.roll(home.epochBlock() + 91 * 900);
        _pool(ALICE, 0, 0);
        s.seasons = 2;
        _save(2, s);
        _pool(ALICE, 2, uint80(50) << 16);
    }

    function testDistinctLivingTypesAndSpecificMatureCropIncludingWheatZero() public {
        Bestiary.Spawn memory s = _open(2);
        s.kinds = 2;
        s.matureCrop = 0;
        _save(1, s);
        _sow(ALICE, 0, 0);
        _sow(ALICE, 1, 0);
        _pool(ALICE, 0, 0);
        _sow(ALICE, 2, 1);
        _pool(ALICE, 0, 0);
        vm.roll(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains));
        _pool(ALICE, 1, 2);
        s.matureCrop = 15;
        _save(1, s);
        _pool(ALICE, 0, 0);
        s.matureCrop = 255;
        _save(1, s);
        _pool(ALICE, 1, 2);
    }

    function testFiveAttemptsLockOnArrivalAndOneOnNextVisit() public {
        _wheat(ALICE, 10);
        Bestiary.Spawn memory s = _open(1);
        _save(1, s);
        uint256 request = _scout(ALICE);
        s.maxFeeds = 5;
        _save(1, s);
        source.answer(address(wild), request, 0);
        s.maxFeeds = 1;
        _save(1, s);
        assert(habitat.visitLimit(ALICE) == 5);
        vm.startPrank(ALICE);
        for (uint256 i; i < 5; ++i) {
            uint256 meal = wild.feed();
            source.answer(address(wild), meal, 9999);
        }
        vm.expectRevert(Wildlife.OutsideWindow.selector);
        wild.feed();
        vm.stopPrank();
        assert(wild.slotsUsed(ALICE) == 0 && home.farmGoods().balanceOf(ALICE, 4000) == 5);
        vm.roll(wild.cooldown(ALICE));
        request = _scout(ALICE);
        source.answer(address(wild), request, 0);
        assert(habitat.visitLimit(ALICE) == 1);
        vm.startPrank(ALICE);
        uint256 last = wild.feed();
        source.answer(address(wild), last, 9999);
        vm.stopPrank();
        assert(wild.slotsUsed(ALICE) == 0 && home.farmGoods().balanceOf(ALICE, 4000) == 0);
    }

    function testSharedRevisionAndHomeOwnership() public {
        Bestiary.Spawn memory s = _open(1);
        vm.startPrank(ALICE);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        habitat.setSpawnRule(2, s, 0);
        vm.stopPrank();
        _save(2, s);
        (Bestiary.Recipe memory food, uint16 duration, uint16 chance, uint256 price) = habitat.petRule(2);
        vm.expectRevert(Habitat.StalePetRule.selector);
        habitat.setPetRule(2, food, duration, chance, price, 0);
        habitat.setPetRule(2, food, duration, chance, price, 1);
        vm.expectRevert(Habitat.StalePetRule.selector);
        habitat.setSpawnRule(2, s, 1);
        home.transferOwnership(BOB);
        vm.startPrank(BOB);
        home.acceptOwnership();
        habitat.setSpawnRule(2, s, 2);
        vm.stopPrank();
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        habitat.setSpawnRule(2, s, 3);
        assert(habitat.petRevision() == 3);
    }

    function _reject(uint8 species, Bestiary.Spawn memory s) private {
        vm.expectRevert();
        habitat.setSpawnRule(species, s, 0);
        assert(habitat.petRevision() == 0);
    }

    function testInvalidInputsDoNotBumpTheRevision() public {
        Bestiary.Spawn memory s = _open(1);
        _reject(0, s);
        _reject(16, s);
        s.harvests = 1000001;
        _reject(1, s);
        s.harvests = 1000000;
        s.kinds = 10;
        _reject(1, s);
        s.kinds = 9;
        s.phases = 4096;
        _reject(1, s);
        s.phases = 0;
        _reject(1, s);
        s.clearPhases = 4096;
        _reject(1, s);
        s.clearPhases = 4095;
        s.seasons = 0;
        _reject(1, s);
        s.seasons = 16;
        _reject(1, s);
        s.seasons = 15;
        s.weather = 0;
        _reject(1, s);
        s.weather = 16;
        _reject(1, s);
        s.weather = 15;
        s.matureCrop = 16;
        _reject(1, s);
        s.matureCrop = 15;
        s.weight = 0;
        _reject(1, s);
        s.weight = 10001;
        _reject(1, s);
        s.weight = 10000;
        s.maxFeeds = 0;
        _reject(1, s);
        s.maxFeeds = 6;
        _reject(1, s);
        s.maxFeeds = 5;
        _save(1, s);
        assert(habitat.petRevision() == 1);
        assert(keccak256(abi.encode(habitat.spawnRule(1))) == keccak256(abi.encode(s)));
    }

    function testCooldownLockedAtScoutAndSharedRevision() public {
        assert(habitat.scoutCooldown() == 300);
        vm.startPrank(BOB);
        vm.expectRevert(Habitat.NotPetAdmin.selector);
        habitat.setScoutCooldown(17, 0);
        vm.stopPrank();
        vm.expectRevert();
        habitat.setScoutCooldown(0, 0);
        _save(1, _open(1));
        vm.expectRevert(Habitat.StalePetRule.selector);
        habitat.setScoutCooldown(90, 0);
        habitat.setScoutCooldown(type(uint16).max, 1);
        assert(habitat.petRevision() == 2);
        uint256 a = _scout(ALICE);
        habitat.setScoutCooldown(1, 2);
        source.answer(address(wild), a, 20); // miss, counted at the prior setting
        uint256 ready = vm.getBlockNumber() + type(uint16).max;
        assert(wild.cooldown(ALICE) == ready);
        vm.roll(ready - 1);
        vm.startPrank(ALICE);
        vm.expectRevert(Wildlife.Busy.selector);
        wild.scout();
        vm.stopPrank();
        vm.roll(ready);
        uint256 b = _scout(ALICE);
        habitat.setScoutCooldown(300, 3);
        source.answer(address(wild), b, 20);
        assert(wild.cooldown(ALICE) == ready + 1 && habitat.petRevision() == 4);
    }

    function _contains(string memory value, string memory field) private pure returns (bool) {
        bytes memory data = bytes(value);
        bytes memory target = bytes(field);
        for (uint256 i; i + target.length <= data.length; ++i) {
            if (data[i] != target[0]) continue;
            uint256 j = 1;
            while (j < target.length && data[i + j] == target[j]) ++j;
            if (j == target.length) return true;
        }
        return false;
    }

    function testInlineNftAndCollectionReadCurrentSpeciesRules() public {
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
        uint256 scan = _scout(ALICE);
        source.answer(address(wild), scan, 0);
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        source.answer(address(wild), meal, 0);
        uint256 token = wild.claimPet();
        vm.stopPrank();

        string memory original = wild.tokenURI(token);
        string memory traits = habitat.petAttributes(1);
        assert(_contains(traits, "Harvests required") && _contains(traits, "Live crop types"));
        assert(_contains(traits, "Scout enabled") && _contains(traits, "Max feeds"));
        assert(_contains(traits, "Visit ticks") && _contains(traits, "Taming bps"));
        assert(_contains(traits, "Encounter weight") && _contains(traits, "Season mask"));
        assert(_contains(traits, "Weather mask"));
        string memory json = string.concat('{"attributes":[{"trait_type":"Species","value":1}', traits, ']}');
        assert(bytes(RuleJson(address(vm)).parseJsonString(json, ".attributes[1].trait_type")).length != 0);

        Bestiary.Spawn memory s = habitat.spawnRule(1);
        s.harvests = 777777;
        _save(1, s);
        string memory changed = habitat.petAttributes(1);
        assert(_contains(changed, "777777") && !_contains(habitat.petAttributes(2), "777777"));
        assert(keccak256(bytes(changed)) != keccak256(bytes(traits)));
        assert(keccak256(bytes(wild.tokenURI(token))) != keccak256(bytes(original)));
        assert(wild.ownerOf(token) == ALICE && wild.slotsUsed(ALICE) == 1);
    }
}

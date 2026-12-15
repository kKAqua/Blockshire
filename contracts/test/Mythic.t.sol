// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "./FarmScenario.sol";
import {Wildlife} from "../src/Wildlife.sol";
import {Homestead, IWildlife} from "../src/Homestead.sol";
import {Genesis} from "../src/Genesis.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";

/// @notice Full local replay. No storage edits, test-only item issuance or forged progression.
contract MythicTest is FarmScenario {
    Wildlife private wild;
    event log_named_uint(string key, uint256 val);

    function _founder(address player, uint256 word, uint256 expected) private {
        vm.startPrank(player);
        uint256 id = game.requestDraw(Genesis.Category.Character);
        source.deliver(game, id, word);
        game.settleCharacters();
        game.claim(Genesis.Category.Character);
        home.equip(AssetRegistry.Kind.Character, expected);
        vm.stopPrank();
    }

    function _progress() private {
        for (uint256 batch; batch < 20; ++batch) {
            _wheat(ALICE, 100);
            // A batch costs 500 SEED. Return that amount to the crop reserve and redeem 250 wheat.
            game.treasury().withdraw(game.seed(), address(home), 500 ether);
            vm.startPrank(ALICE);
            home.redeem(0, 250);
            vm.stopPrank();
        }
        assert(home.harvests(ALICE, 2000) == 2000 && game.seed().balanceOf(ALICE) == 1000 ether);
        emit log_named_uint("Wheat harvests", home.harvests(ALICE, 2000));
    }

    function _produce() private {
        vm.startPrank(ALICE);
        home.buy(3015, 11);
        for (uint8 i; i < 10; ++i) {
            home.plant(0, 15);
            vm.roll(vm.getBlockNumber() + 1920);
            home.harvest(0);
        }
        home.plant(0, 15);
        vm.stopPrank();
        for (uint8 i = 1; i <= 4; ++i) {
            _sow(ALICE, i, i - 1);
        }
        _sow(BOB, 0, 14);
        _sow(BOB, 1, 14);
        uint256 earliest = vm.getBlockNumber() + 1920;
        uint256 dawn = earliest + (3600 - earliest % 3600) % 3600;
        vm.roll(dawn);
        vm.startPrank(BOB);
        home.harvest(0);
        home.harvest(1);
        vm.stopPrank();
    }

    function testGaiaDragonFromTwoThousandHarvestsToVoidBoost() public {
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        _founder(ALICE, 8, 8); // Fenrir
        _founder(BOB, 8, 12); // Void moved into pool entry 8
        _progress();
        _produce();
        (,, uint256 count, uint256 level, uint8 kinds, bool mature, uint8 tier) = wild.conditions(ALICE);
        assert(count == 2010 && level == 15 && kinds == 5 && mature && tier == 5);
        vm.startPrank(ALICE);
        uint256 id = wild.scout();
        source.answer(address(wild), id, 9900);
        assert(wild.encounter(ALICE).species == 5);
        vm.expectRevert();
        wild.feed();
        assert(home.items().balanceOf(ALICE, 4015) == 50 && wild.encounter(ALICE).attempts == 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.items().safeTransferFrom(BOB, ALICE, 4014, 10, "");
        vm.stopPrank();
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        assert(home.items().balanceOf(ALICE, 4015) == 0 && home.items().balanceOf(ALICE, 4014) == 0);
        assert(wild.encounter(ALICE).chance == 575);
        emit log_named_uint("Fenrir chance in basis points", wild.encounter(ALICE).chance);
        home.unequip(AssetRegistry.Kind.Character);
        source.answer(address(wild), meal, 574);
        uint256 pet = wild.claimPet();
        assert(wild.boost(ALICE) == 2500);
        wild.transferFrom(ALICE, BOB, pet);
        vm.stopPrank();
        _sow(BOB, 0, 0);
        vm.roll(vm.getBlockNumber() + 100);
        (Homestead.Bed memory bed,) = home.inspect(BOB, 0);
        assert(bed.clock.progress == 1275000 && wild.boost(ALICE) == 0);
        emit log_named_uint("Void progress after 100 blocks in ten-thousandths", bed.clock.progress);
    }
}

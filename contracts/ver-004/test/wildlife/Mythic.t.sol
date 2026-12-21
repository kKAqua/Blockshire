// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Marketplace} from "../../src/Marketplace.sol";
import {FarmScenario} from "../FarmScenario.sol";
import {Wildlife} from "../../src/Wildlife.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {Genesis} from "../../src/Genesis.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";

/// @notice Full local replay. No storage edits, test-only item issuance or forged progression.
contract MythicTest is FarmScenario {
    Wildlife private wild;
    Marketplace private market;
    uint256 private startingTreasury;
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

    function _priorEarnings() internal pure override {}

    function _progress() private {
        // This standalone legacy farm redeems from its own balance. Ten
        // participating wallets contribute their starter funds through normal
        // activation, first equip and ERC-20 transfers, without a treasury withdrawal.
        uint256 supply = game.seed().totalSupply();
        for (uint160 i; i < 10; ++i) {
            address sponsor = address(0xF000 + i);
            dollar.faucet(sponsor, 1e6);
            vm.startPrank(sponsor);
            dollar.approve(address(game), 1e6);
            game.activate(dollar, 1e6, 1);
            uint256 draw = game.requestDraw(Genesis.Category.Character);
            source.deliver(game, draw, 0);
            game.settleCharacters();
            game.claim(Genesis.Category.Character);
            (,,,,, uint256 founder) = game.draws(draw);
            home.equip(AssetRegistry.Kind.Character, founder);
            assert(game.seed().transfer(address(home), 1000 ether));
            vm.stopPrank();
        }
        assert(game.seed().balanceOf(address(home)) == 10_000 ether);
        for (uint256 batch; batch < 20; ++batch) {
            _wheat(ALICE, 100);
            // A batch costs 500 SEED. Redeem 250 wheat against the funded farm.
            vm.startPrank(ALICE);
            home.redeem(0, 250);
            vm.stopPrank();
        }
        assert(game.seed().balanceOf(address(home)) == 0 && game.seed().totalSupply() == supply);
        assert(home.harvests(ALICE, 0) == 2000 && game.seed().balanceOf(ALICE) == 1000 ether);
        emit log_named_uint("Wheat harvests", home.harvests(ALICE, 0));
    }

    function _produce() private {
        vm.startPrank(ALICE);
        home.buy(3015, 11);
        for (uint8 i; i < 10; ++i) {
            home.plant(0, 15);
            vm.roll(vm.getBlockNumber() + home.duration(15, AssetRegistry.Climate.Plains));
            home.harvest(0);
        }
        home.plant(0, 15);
        vm.stopPrank();
        for (uint8 i = 1; i <= 4; ++i) {
            _sow(ALICE, i, i - 1);
        }
        _sow(BOB, 0, 14);
        _sow(BOB, 1, 14);
        uint256 earliest = vm.getBlockNumber() + home.duration(14, AssetRegistry.Climate.Highlands);
        uint256 epoch = home.epochBlock();
        uint256 day = (earliest - epoch + 899) / 900;
        bool found;
        for (uint256 i; i < 360; ++i) {
            (,, bool afterRain) = home.worldAt(0, epoch + (day + i) * 900);
            if (afterRain) {
                vm.roll(epoch + (day + i) * 900);
                found = true;
                break;
            }
        }
        assert(found);
        vm.startPrank(BOB);
        home.harvest(0);
        home.harvest(1);
        vm.stopPrank();
    }

    function testGaiaDragonFromTwoThousandHarvestsToVoidBoost() public {
        _replay(false);
    }

    function testMarketFromFrostFlowersToDragonSettlement() public {
        _replay(true);
    }

    function _sourceFlowers() private {
        vm.startPrank(BOB);
        home.farmGoods().setApprovalForAll(address(market), true);
        uint256 id = market.list(address(home.farmGoods()), 4014, 10, 18 ether, uint64(vm.getBlockNumber() + 150));
        vm.stopPrank();
        vm.startPrank(ALICE);
        game.seed().approve(address(market), 180 ether);
        market.buy(id, 10, 180 ether, ALICE);
        vm.stopPrank();
        assert(game.seed().balanceOf(ALICE) == 205 ether && game.seed().balanceOf(BOB) == 1096 ether);
        emit log_named_uint("Frost flowers delivered", home.farmGoods().balanceOf(ALICE, 4014));
    }

    function _tradeDragon(uint256 pet) private {
        vm.startPrank(ALICE);
        wild.approve(address(market), pet);
        uint256 id = market.list(address(wild), pet, 1, 500 ether, uint64(vm.getBlockNumber() + 150));
        vm.stopPrank();
        vm.startPrank(BOB);
        game.seed().approve(address(market), 500 ether);
        market.buy(id, 1, 500 ether, BOB);
        vm.stopPrank();
        assert(game.seed().balanceOf(ALICE) == 695 ether && game.seed().balanceOf(BOB) == 596 ether);
        assert(wild.ownerOf(pet) == BOB && wild.slotsUsed(ALICE) == 0 && wild.slotsUsed(BOB) == 0);
        assert(game.seed().balanceOf(address(game.treasury())) == startingTreasury + 709 ether);
        assert(game.seed().balanceOf(address(market)) == 0 && market.orderCount() == 2);
        emit log_named_uint(
            "Frost flower and dragon fees (SEED)",
            (game.seed().balanceOf(address(game.treasury())) - startingTreasury - 695 ether) / 1 ether
        );
    }

    function _replay(bool trade) private {
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        if (trade) market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        _founder(ALICE, 8, 8); // Fenrir
        _founder(BOB, 8, 12); // Void moved into pool entry 8
        _progress();
        startingTreasury = game.seed().balanceOf(address(game.treasury()));
        _produce();
        _repairRoute(wild, ALICE);
        (,, uint256 count, uint256 level, uint8 kinds, bool mature, uint8 tier) = wild.conditions(ALICE);
        assert(count == 2010 && level == 15 && kinds == 5 && mature && tier == 5);
        vm.startPrank(ALICE);
        uint256 id = wild.scout();
        source.answer(address(wild), id, 9900);
        assert(wild.encounter(ALICE).species == 5);
        vm.expectRevert();
        wild.feed();
        assert(home.farmGoods().balanceOf(ALICE, 4015) == 50 && wild.encounter(ALICE).attempts == 0);
        vm.stopPrank();
        if (trade) {
            _sourceFlowers();
        } else {
            vm.startPrank(BOB);
            home.farmGoods().safeTransferFrom(BOB, ALICE, 4014, 10, "");
            vm.stopPrank();
        }
        vm.startPrank(ALICE);
        uint256 meal = wild.feed();
        assert(home.farmGoods().balanceOf(ALICE, 4015) == 25 && home.farmGoods().balanceOf(ALICE, 4014) == 5);
        assert(wild.encounter(ALICE).chance == 1150);
        emit log_named_uint("Fenrir chance in basis points", wild.encounter(ALICE).chance);
        home.unequip(AssetRegistry.Kind.Character);
        source.answer(address(wild), meal, 1149);
        uint256 pet = wild.claimPet();
        wild.habitat().setEquipped(pet, true);
        assert(uint32(wild.habitat().partyStats(ALICE,type(uint64).max,1)) == 2500);
        if (!trade) wild.transferFrom(ALICE, BOB, pet);
        vm.stopPrank();
        if (trade) _tradeDragon(pet);
        vm.startPrank(BOB);
        wild.habitat().setEquipped(pet, true);
        vm.stopPrank();
        _sow(BOB, 0, 0);
        vm.roll(vm.getBlockNumber() + 100);
        (Homestead.Bed memory bed,) = home.inspect(BOB, 0);
        (uint256 rate, uint256 pets,,,) = home.activeEffects(BOB);
        assert(rate == 10000 && pets == 0 && wild.traits(pet).bonusBps == 2500);
        assert(bed.clock.progress == 1000000 && wild.boost(ALICE) == 0);
        emit log_named_uint("Void progress after 100 blocks in ten-thousandths", bed.clock.progress);
    }
}

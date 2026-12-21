// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {PaidDraw} from "../../src/PaidDraw.sol";
import {Genesis} from "../../src/Genesis.sol";
import {LaunchMarket} from "../../src/Launch.sol";
import {FarmScope} from "../../src/FarmScope.sol";
import {Workshop} from "../../src/Workshop.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {FeederFixture} from "./Feeder.t.sol";

contract MultiPensTest is FeederFixture {
    function _secondFarm() private {
        _firstEquip(BOB);
        _draw(BOB, Genesis.Category.Farm, 34);
        _draw(BOB, Genesis.Category.House, 0);
        vm.startPrank(BOB);
        game.farms().safeTransferFrom(BOB, ALICE, 1);
        game.houses().safeTransferFrom(BOB, ALICE, 1 << 32);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.farmRoster().addWithHouse(1, 1 << 32);
        home.farmRoster().select(1);
        assert(home.farmKey(ALICE) == 1);
        assert(station.unlockedPlots(ALICE) == 1 && station.unlockedPens(ALICE) == 0);
        assert(!rules.feederUnlocked(ALICE, 0) && wild.occupiedPens(ALICE) == 0);
        (uint256 water, uint256 rate) = station.trough(ALICE, 0);
        assert(water == 0 && rate == 0);
        vm.expectRevert(Workshop.AlreadyClaimed.selector);
        station.claimTool(7005);
        (,, OfficialStore.Price memory q) = shop.quote(address(tools), 7005);
        seed.approve(address(station), type(uint256).max);
        station.buyTool(7005, q.sale, q.version);
        (uint256 cost,) = station.expansionCost(true, 0);
        station.unlockPen(0, cost);
    }

    function testIndependentPensAndQuotedDepositsShareOnlyBagAndWell() public {
        _begin(8);
        _supply(2);
        bytes memory plains = _quote(1);
        uint256 well = station.wellLevel(ALICE);
        vm.stopPrank();
        _secondFarm();
        assert(station.wellLevel(ALICE) == well);
        _unlock();
        _place(0, 0);
        _supply(3);
        (uint16 meals, uint256 rev,) = rules.feedStock(ALICE, 0);
        assert(meals == 3 && rev >> 64 == 1);
        // Same player, slot, breed and nonce. A delayed Plains deposit must
        // still land on Plains, even with the Coast currently selected.
        items.safeTransferFrom(ALICE, address(rules), 4000, 1, plains);
        assert(home.farmKey(ALICE) == 0 && items.balanceOf(ALICE, 4000) == 2);
        (meals, rev,) = rules.feedStock(ALICE, 0);
        assert(meals == 3 && rev >> 64 == 0);
        _rejectQuote(1, plains);
        (uint256 water,) = station.trough(ALICE, 0);
        assert(water > 0);
        wild.atFarm(1, abi.encodeCall(wild.removeAnimalAt, (0, 0)));
        assert(wild.occupiedPens(ALICE) == 0 && items.balanceOf(ALICE, 4000) == 5);
        assert(items.balanceOf(address(rules), 4000) == 3);
        home.farmRoster().dropFarm(1);
        assert(wild.occupiedPens(ALICE) == 1 && rules.feederUnlocked(ALICE, 0));
        home.farmRoster().addWithHouse(1, 1 << 32);
        home.farmRoster().select(1);
        assert(station.unlockedPens(ALICE) == 1 && rules.feederUnlocked(ALICE, 0));
        vm.stopPrank();
    }

    function testCharacterSwapPaysFreshSerialOnceAndTransfersUnusedNameWithoutResettingRanch() public {
        uint256 start = _begin(3);
        _supply(2);
        vm.stopPrank();
        PaidDraw draw = game.paidDraw();
        _draw(BOB, Genesis.Category.Character, 0);
        (,,,,, uint256 id) = game.draws(game.requestOf(BOB, Genesis.Category.Character));
        assert(draw.characterGranted(0) && !draw.characterGranted(id));
        vm.startPrank(BOB);
        home.characters().safeTransferFrom(BOB, ALICE, id);
        vm.stopPrank();
        vm.startPrank(ALICE);
        uint256 before = seed.balanceOf(ALICE);
        vm.expectRevert();
        draw.renameCharacter(id, "NotWorn");
        home.equip(AssetRegistry.Kind.Character, id);
        assert(seed.balanceOf(ALICE) == before + draw.grantAmount(ALICE));
        _check(0, 0, start, 2);
        home.characters().safeTransferFrom(ALICE, BOB, id);
        assert(!home.canPlay(ALICE) && wild.occupiedPens(ALICE) == 1);
        home.equip(AssetRegistry.Kind.Character, 0);
        assert(seed.balanceOf(ALICE) == before + draw.grantAmount(ALICE));
        _check(0, 0, start, 2);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.equip(AssetRegistry.Kind.Character, id);
        assert(seed.balanceOf(BOB) == 0);
        vm.expectRevert();
        draw.renameCharacter(id, "No space");
        draw.renameCharacter(id, "Rancher123");
        vm.expectRevert();
        draw.renameCharacter(id, "Again");
        assert(keccak256(bytes(draw.characterName(id))) == keccak256(bytes("Rancher123")));
        vm.stopPrank();
    }

    function testNestedActionCannotChangeFocus() public {
        _prepare(1, 0);
        _secondFarm();
        bytes memory inner = abi.encodeCall(wild.atFarm, (1, abi.encodeCall(wild.buyAnimal, (0))));
        vm.expectRevert(FarmScope.NestedFarmCall.selector);
        wild.atFarm(0, inner);
        assert(home.farmKey(ALICE) == 1 && items.balanceOf(ALICE, 5000) == 0);
        vm.stopPrank();
    }

    function testSaleRemovesOnlyTheListedSerialAndRestoresSellerFocus() public {
        LaunchMarket market = LaunchMarket(vm.deployCode("Launch.sol:LaunchMarket", abi.encode(game, uint8(1))));
        game.configureRound(address(market), address(market.launchBoard()));
        _prepare(1, 4);
        _secondFarm();
        uint32 life = market.maxLifespan(5000);
        for (uint256 key; key < 2; ++key) {
            wild.buyAnimal(0);
            items.safeTransferFrom(ALICE, address(market), 5000, 1, abi.encode(0, 0, life, key));
            assert(market.serialAt(ALICE, 0, 0) == key + 1 && market.animalFarm(key + 1) == key);
        }
        market.listAnimal(1, 5 ether, uint64(vm.getBlockNumber() + 40), market.FEE_BPS());
        (,,, uint256 nonce) = market.animalSale(1);
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 5 ether);
        market.buyAnimal(1, nonce, 0, 5 ether, 1);
        vm.stopPrank();
        assert(home.farmKey(ALICE) == 1 && market.serialAt(ALICE, 0, 0) == 2);
        assert(market.animalNFT().ownerOf(1) == BOB && market.animalNFT().ownerOf(2) == ALICE);
        vm.startPrank(ALICE);
        home.farmRoster().select(0);
        assert(market.serialAt(ALICE, 0, 0) == 0 && wild.occupiedPens(ALICE) == 0);
        vm.stopPrank();
    }
}

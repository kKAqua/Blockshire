// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MarketScenario} from "../MarketScenario.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Equipment} from "../../src/Equipment.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Wildlife} from "../../src/Wildlife.sol";

contract MarketAssetsTest is MarketScenario {
    function testFounderZeroSoldMidGrowthAndNotAutoEquipped() public {
        _draw(Genesis.Category.Character);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        actors.approve(address(market), 0);
        uint64 end = _expiry();
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(actors), 0, 2, 100 ether, end);
        uint256 id = market.list(address(actors), 0, 1, 100 ether, end);
        vm.stopPrank();
        _sow(ALICE, 0, 0);
        _allow(BOB, 100 ether);
        uint256 start = vm.getBlockNumber();
        vm.roll(start + 50);
        vm.startPrank(BOB);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        assert(actors.ownerOf(0) == BOB && market.status(id) == Marketplace.Status.Filled);
        (bool first,,,,,) = home.equipped(ALICE);
        (bool second,,,,,) = home.equipped(BOB);
        assert(!first && !second);
        vm.roll(start + 100);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        assert(bed.clock.progress == 1025000);
    }

    function testResoldCharacterCannotReactivateListingOnReturn() public {
        _draw(Genesis.Category.Character);
        vm.startPrank(ALICE);
        actors.setApprovalForAll(address(market), true);
        uint256 id = market.list(address(actors), 0, 1, 100 ether, _expiry());
        actors.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        actors.transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Moved);
    }

    function testPropertyPartialFillPreservesLastWorkingFarm() public {
        address don = address(0xD04);
        _join(don, 0);
        vm.startPrank(don);
        farms.safeTransferFrom(don, ALICE, 0, 1, "");
        vm.stopPrank();
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        farms.setApprovalForAll(address(market), true);
        uint256 id = market.list(
            address(farms),
            0,
            2,
            100 ether,
            uint64(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains) + 1000)
        );
        vm.stopPrank();
        _allow(BOB, 200 ether);
        vm.startPrank(BOB);
        market.buy(id, 1, 100 ether, BOB);
        vm.expectRevert(Equipment.FarmInUse.selector);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        (,,, uint256 current,, bool mounted) = home.equipped(ALICE);
        assert(mounted && current == 0 && farms.balanceOf(ALICE, 0) == 1);
        assert(seed.balanceOf(BOB) == 900 ether && seed.balanceOf(treasury) == 7 ether);
        assert(market.order(id).remaining == 1 && seed.allowance(BOB, address(market)) == 100 ether);
        vm.roll(vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains));
        vm.startPrank(ALICE);
        home.harvest(0);
        vm.stopPrank();
        vm.startPrank(BOB);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        (,,, current,, mounted) = home.equipped(ALICE);
        assert(!mounted && current == 0 && farms.balanceOf(BOB, 0) == 2);
        assert(seed.balanceOf(BOB) == 800 ether && market.status(id) == Marketplace.Status.Filled);
    }

    function testHouseSettlementAndReceiverRejection() public {
        _draw(Genesis.Category.House);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.House, 0);
        houses.setApprovalForAll(address(market), true);
        uint256 id = market.list(address(houses), 0, 1, 50 ether, _expiry());
        vm.stopPrank();
        _allow(BOB, 50 ether);
        vm.startPrank(BOB);
        vm.expectRevert();
        market.buy(id, 1, 50 ether, address(this));
        (,, uint256 current,, bool mounted,) = home.equipped(ALICE);
        assert(mounted && current == 0 && market.status(id) == Marketplace.Status.Open);
        assert(seed.balanceOf(BOB) == 1000 ether && seed.balanceOf(treasury) == 0);
        market.buy(id, 1, 50 ether, BOB);
        vm.stopPrank();
        (,, current,, mounted,) = home.equipped(ALICE);
        assert(!mounted && current == 0 && houses.balanceOf(BOB, 0) == 1);
    }

    function testUsingLivestockInvalidatesOrderAndProduceCanTrade() public {
        _wheat(ALICE, 1);
        vm.startPrank(ALICE);
        seed.approve(address(pets), 20 ether);
        pets.buyAnimal(0);
        vm.stopPrank();
        uint256 animal = _offer(5000, 1, 30 ether);
        vm.startPrank(ALICE);
        pets.stableAnimal(0, 0);
        pets.feedAnimal(0);
        vm.roll(vm.getBlockNumber() + 240);
        pets.collect(0);
        pets.removeAnimal(0);
        vm.stopPrank();
        assert(market.status(animal) == Marketplace.Status.Moved);
        uint256 egg = _offer(6000, 1, 4 ether);
        uint256 chicken = _offer(5000, 1, 30 ether);
        _allow(BOB, 34 ether);
        vm.startPrank(BOB);
        market.buy(egg, 1, 4 ether, BOB);
        market.buy(chicken, 1, 30 ether, BOB);
        vm.stopPrank();
        assert(items.balanceOf(BOB, 6000) == 1 && items.balanceOf(BOB, 5000) == 1);
    }

    function _claim() private returns (uint256) {
        uint256 id = pets.scout();
        source.answer(address(pets), id, 0);
        id = pets.feed();
        source.answer(address(pets), id, 0);
        return pets.claimPet();
    }

    function testPetGiftChecksActualRecipientIncludingPendingSlotAndGrowth() public {
        _wheat(ALICE, 10);
        _wheat(BOB, 10);
        _sow(ALICE, 0, 0);
        _sow(BOB, 0, 0);
        _repairRoute(pets, ALICE);
        _repairRoute(pets, BOB);
        vm.startPrank(ALICE);
        for (uint8 i; i < 4; ++i) {
            uint256 pet = _claim();
            pets.transferFrom(ALICE, BOB, pet);
            vm.roll(vm.getBlockNumber() + 300);
        }
        uint256 fifth = _claim();
        pets.approve(address(market), fifth);
        uint256 id = market.list(address(pets), fifth, 1, 100 ether, _expiry());
        vm.stopPrank();
        _sow(ALICE, 1, 0);
        _sow(BOB, 1, 0);
        vm.startPrank(BOB);
        uint256 pending = pets.scout();
        vm.stopPrank();
        assert(pets.slotsUsed(BOB) == 5 && pets.balanceOf(BOB) == 4);
        _allow(CAROL, 100 ether);
        vm.startPrank(CAROL);
        vm.expectRevert(Wildlife.NoSlot.selector);
        market.buy(id, 1, 100 ether, BOB);
        assert(pets.ownerOf(fifth) == ALICE && market.status(id) == Marketplace.Status.Open);
        assert(seed.balanceOf(CAROL) == 1000 ether && seed.allowance(CAROL, address(market)) == 100 ether);
        source.answer(address(pets), pending, 20);
        vm.roll(vm.getBlockNumber() + 20);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        assert(pets.ownerOf(fifth) == BOB && pets.boost(ALICE) == 0 && pets.boost(BOB) == 1500);
        assert(pets.slotsUsed(ALICE) == 0 && pets.slotsUsed(BOB) == 5);
        vm.roll(vm.getBlockNumber() + 20);
        (Homestead.Bed memory a,) = home.inspect(ALICE, 1);
        (Homestead.Bed memory b,) = home.inspect(BOB, 1);
        assert(a.clock.progress == 406000 && b.clock.progress == 454000);
    }

    function testRecycledPetDoesNotBreakOrderHistory() public {
        _repairRoute(pets, ALICE);
        _wheat(ALICE, 10);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        uint256 pet = _claim();
        pets.approve(address(market), pet);
        uint256 id = market.list(address(pets), pet, 1, 100 ether, _expiry());
        assert(seed.transfer(address(pets), 100 ether));
        pets.recycle(pet);
        vm.stopPrank();
        assert(market.status(id) == Marketplace.Status.Moved);
        (, Marketplace.Status[] memory states) = market.page(1, 1);
        assert(states[0] == Marketplace.Status.Moved && pets.slotsUsed(ALICE) == 0);
    }
}

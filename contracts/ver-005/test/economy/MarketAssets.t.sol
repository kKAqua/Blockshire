// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {MarketScenario} from "../MarketScenario.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Equipment} from "../../src/Equipment.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Wildlife} from "../../src/Wildlife.sol";

import {InteractionChecks} from "../assets/InteractionMetadata.t.sol";

contract MarketAssetsTest is MarketScenario, InteractionChecks {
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

    function testSaleTransfersExactPlantedFarmWithoutTakingSellersOtherCopyOrHouse() public {
        address don = address(0xD04);
        _join(don, 0);
        uint256 other = home.farmKey(don);
        assert(other == 3 && farms.designOf(other) == 0);
        vm.startPrank(don);
        farms.safeTransferFrom(don, ALICE, other);
        vm.stopPrank();
        _draw(Genesis.Category.House);
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.House, 0);
        farms.setApprovalForAll(address(market), true);
        uint64 end = _expiry();
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.list(address(farms), 0, 2, 100 ether, end);
        uint256 id = market.list(address(farms), 0, 1, 100 ether, end);
        vm.stopPrank();
        uint256 beforeVault = seed.balanceOf(treasury);
        _allow(BOB, 100 ether);
        vm.roll(vm.getBlockNumber() + 55);
        vm.startPrank(BOB);
        market.buy(id, 1, 100 ether, BOB);
        assert(farms.ownerOf(0) == BOB && farms.ownerOf(other) == ALICE && houses.ownerOf(0) == ALICE);
        assert(home.farmKey(BOB) == 1 && home.planted(BOB) == 0);
        home.equip(AssetRegistry.Kind.Farm, 0);
        (Homestead.Bed memory bed,) = home.inspect(BOB, 0);
        assert(home.planted(BOB) == 1 && bed.clock.progress > 0);
        vm.stopPrank();
        (,,,, bool hasHouse, bool mounted) = home.equipped(ALICE);
        assert(!mounted && !hasHouse && farms.balanceOf(BOB) == 2);
        assert(seed.balanceOf(BOB) == 900 ether && seed.balanceOf(treasury) == beforeVault + 2 ether);
        assert(market.status(id) == Marketplace.Status.Filled);
    }

    function testInlineFarmTraitsTravelWithTheTokenIncludingRouteAndBeds() public {
        bytes32 empty = keccak256(bytes(farms.tokenURI(0)));
        _repairRoute(pets, ALICE);
        bytes32 repaired = keccak256(bytes(farms.tokenURI(0)));
        assert(empty != repaired);
        _sow(ALICE, 0, 0);
        bytes32 sown = keccak256(bytes(farms.tokenURI(0)));
        assert(repaired != sown);
        string memory beforeSale = _decode(farms.tokenURI(0));
        _label(beforeSale, "Equipped", "Yes");
        _label(beforeSale, "Route", "Repaired");
        _number(beforeSale, "Plot 1 Crop ID", 4000);
        uint256 revision = home.farmRevision(0);
        vm.startPrank(ALICE);
        farms.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        assert(farms.ownerOf(0) == BOB && home.farmKey(BOB) == 1);
        string memory afterSale = _decode(farms.tokenURI(0));
        _label(afterSale, "Token ID", "0");
        _label(afterSale, "Equipped", "No");
        _label(afterSale, "Route", "Repaired");
        _number(afterSale, "Farm Revision", revision);
        _number(afterSale, "Occupied Plots", 1);
        _number(afterSale, "Plot 1 Crop ID", 4000);
    }

    function testSellerCannotRemoveCropsAfterListingAndTakeOldPrice() public {
        _sow(ALICE, 0, 0);
        vm.startPrank(ALICE);
        farms.approve(address(market), 0);
        uint256 maturity = vm.getBlockNumber() + home.duration(0, AssetRegistry.Climate.Plains);
        uint256 id = market.list(address(farms), 0, 1, 100 ether, uint64(maturity + 1000));
        vm.roll(maturity);
        assert(market.status(id) == Marketplace.Status.Open);
        home.harvest(0);
        assert(market.status(id) == Marketplace.Status.Moved);
        vm.stopPrank();
        _allow(BOB, 100 ether);
        vm.startPrank(BOB);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        assert(farms.ownerOf(0) == ALICE && seed.balanceOf(BOB) == 1000 ether);
    }

    function testHouseSettlementAndReceiverRejection() public {
        _draw(Genesis.Category.House);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.House, 0);
        houses.setApprovalForAll(address(market), true);
        uint256 id = market.list(address(houses), 0, 1, 50 ether, _expiry());
        vm.stopPrank();
        uint256 beforeVault = seed.balanceOf(treasury);
        _allow(BOB, 50 ether);
        vm.startPrank(BOB);
        vm.expectRevert();
        market.buy(id, 1, 50 ether, address(this));
        (,, uint256 current,, bool mounted,) = home.equipped(ALICE);
        assert(mounted && current == 0 && market.status(id) == Marketplace.Status.Open);
        assert(seed.balanceOf(BOB) == 1000 ether && seed.balanceOf(treasury) == beforeVault);
        market.buy(id, 1, 50 ether, BOB);
        vm.stopPrank();
        (,, current,, mounted,) = home.equipped(ALICE);
        assert(!mounted && current == 0 && houses.ownerOf(0) == BOB);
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

    function testPetGiftDuringPendingScoutDoesNotAutoEquip() public {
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
        assert(pets.slotsUsed(BOB) == 0 && pets.balanceOf(BOB) == 4);
        _allow(CAROL, 100 ether);
        vm.startPrank(CAROL);
        market.buy(id, 1, 100 ether, BOB);
        vm.stopPrank();
        assert(pets.ownerOf(fifth) == BOB && pets.boost(BOB) == 0 && pets.balanceOf(BOB) == 5);
        source.answer(address(pets), pending, 20);
        vm.roll(vm.getBlockNumber() + 20);
        vm.startPrank(BOB);
        pets.habitat().setEquipped(fifth, true);
        vm.stopPrank();
        vm.roll(vm.getBlockNumber() + 20);
        (Homestead.Bed memory a,) = home.inspect(ALICE, 1);
        (Homestead.Bed memory b,) = home.inspect(BOB, 1);
        assert(a.clock.progress == 400000 && b.clock.progress == 406000);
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

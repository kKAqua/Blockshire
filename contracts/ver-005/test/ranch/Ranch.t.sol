// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ranch} from "../../src/Ranch.sol";
import {IHeldPets} from "../../src/TalentLogic.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {Equipment} from "../../src/Equipment.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {FarmScenario} from "../FarmScenario.sol";
import {PropertyCollection} from "../../src/GenesisAssets.sol";

/// @dev Isolate ranch inventory from encounter and pet state.
contract RanchFixture is Ranch {
    constructor(Homestead farm) Ranch(farm) {}

    function locked(address p) external view returns (bool) {
        return occupiedPens(p) != 0;
    }

    // GameEngine and TalentLogic now read the party through Wildlife.habitat().
    // This isolated ranch has no pets and therefore no bonuses.
    function habitat() external view returns (address) {
        return address(this);
    }

    function releasePets(address, uint256) external pure {}

    function partyStats(address, uint64, uint8) external pure returns (uint256) {
        return 0;
    }

    function equippedForFarm(address) external pure returns (IHeldPets.Held[] memory) {
        return new IHeldPets.Held[](0);
    }

    function boost(address) external pure returns (uint256) {
        return 0;
    }
}

contract RanchTest is FarmScenario {
    RanchFixture ranch;

    function setUp() public override {
        super.setUp();
        ranch = RanchFixture(vm.deployCode("Ranch.t.sol:RanchFixture", abi.encode(home)));
        home.linkWildlife(IWildlife(address(ranch)));
        vm.startPrank(ALICE);
        game.seed().approve(address(ranch), type(uint256).max);
        vm.stopPrank();
    }

    function _add(uint8 slot, uint8 animal) private {
        ranch.buyAnimal(animal);
        ranch.stableAnimal(slot, animal);
    }

    function _checkPen(address owner, uint8 slot, uint8 breed, uint8 count, uint256 ready) private view {
        (uint8 animal, bool occupied, uint256 due) = ranch.pens(owner, slot);
        assert(animal == breed && occupied == (count != 0) && due == ready);
        assert(ranch.penCount(owner, slot) == count);
    }

    function _checkPosition(uint8 position, uint8 breed, bool occupied, uint256 ready) private view {
        (uint8 animal, bool present, uint256 due) = ranch.animalAt(ALICE, 0, position);
        assert(animal == breed && present == occupied && due == ready);
    }

    function testBoundModuleAndInventoryAccess() public {
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.linkWildlife(IWildlife(address(ranch)));
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.giveItem(ALICE, 5000, 1);
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.takeItem(ALICE, 4000, 1);
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.checkpointPets(ALICE);
        vm.expectRevert(Ranch.NotAdmitted.selector);
        ranch.buyAnimal(0);
    }

    function testTenIdleRoundTripsKeepOneAnimalAndRecordEachReturn() public {
        vm.startPrank(ALICE);
        ranch.buyAnimal(0);
        uint256 issued = home.farmGoods().issued(5000);
        uint256 balance = game.seed().balanceOf(ALICE);
        uint256 initial = vm.getBlockNumber();
        for (uint256 i; i < 10; ++i) {
            vm.roll(initial + 100 * i);
            ranch.stableAnimal(0, 0);
            assert(home.farmGoods().balanceOf(ALICE, 5000) == 0);
            (uint256 fed, bool hungry,,,,) = ranch.animalOutcome(ALICE, 0, 0);
            // The current rules start a fresh care clock at every placement.
            assert(fed == home.gameTick() && !hungry);
            ranch.removeAnimal(0);
            assert(home.farmGoods().balanceOf(ALICE, 5000) == 1 && ranch.penCount(ALICE, 0) == 0);
        }
        assert(home.farmGoods().issued(5000) == issued + 10);
        assert(home.farmGoods().balanceOf(ALICE, 6000) == 0);
        assert(game.seed().balanceOf(ALICE) == balance && game.seed().totalSupply() == 160_000 ether);
        vm.stopPrank();
    }

    function testAnimalAndProduceOnlyCirculateOnce() public {
        PropertyCollection properties = game.farms();
        _wheat(ALICE, 1);
        vm.startPrank(ALICE);
        ranch.buyAnimal(0);
        assert(game.seed().balanceOf(address(game.treasury())) == 25 ether);
        ranch.stableAnimal(0, 0);
        assert(home.farmGoods().balanceOf(ALICE, 5000) == 0 && ranch.occupiedPens(ALICE) == 1);
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.expectRevert(Equipment.FarmInUse.selector);
        properties.safeTransferFrom(ALICE, BOB, 0);
        ranch.feedAnimal(0);
        assert(home.farmGoods().balanceOf(ALICE, 4000) == 2);
        vm.expectRevert(Ranch.CyclePending.selector);
        ranch.feedAnimal(0);
        vm.expectRevert(Ranch.CyclePending.selector);
        ranch.removeAnimal(0);
        uint256 start = vm.getBlockNumber();
        vm.roll(start + 239);
        vm.expectRevert(Ranch.NotReady.selector);
        ranch.collect(0);
        vm.roll(start + 240);
        ranch.collect(0);
        vm.expectRevert(Ranch.NotReady.selector);
        ranch.collect(0);
        assert(home.farmGoods().balanceOf(ALICE, 6000) == 1);
        ranch.removeAnimal(0);
        assert(home.farmGoods().balanceOf(ALICE, 5000) == 1);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
    }

    function testBreedCannotSelectAnExitOperation() public {
        vm.startPrank(ALICE);
        _add(0, 0);
        vm.expectRevert(Ranch.InvalidAnimal.selector);
        ranch.stableAnimalAt(0, 0, 11);
        vm.expectRevert(Ranch.InvalidAnimal.selector);
        ranch.stableAnimal(0, 12);
        _checkPosition(0, 0, true, 0);
        vm.stopPrank();
    }

    function testRanchLimitsAndEmptyPositions() public {
        vm.startPrank(ALICE);
        ranch.buyAnimal(9);
        vm.expectRevert(Ranch.WrongHabitat.selector);
        ranch.stableAnimalAt(0, 0, 9);
        assert(home.farmGoods().balanceOf(ALICE, 5009) == 1);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.feedAnimal(0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.collect(0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.removeAnimal(0);
        _add(0, 0);
        _checkPosition(0, 0, true, 0);
        _checkPosition(1, 0, false, 0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.feedAnimalAt(0, 1);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.collectAt(0, 1);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.removeAnimalAt(0, 1);
        ranch.buyAnimal(0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.stableAnimal(3, 0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.stableAnimalAt(0, 3, 0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.stableAnimalAt(0, 0, 0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.animalAt(ALICE, 0, 3);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.penCount(ALICE, 3);
        _checkPen(ALICE, 0, 0, 1, 0);
        assert(home.farmGoods().balanceOf(ALICE, 5000) == 1);
        vm.stopPrank();
    }

    function testOnlyLastRemovalUnlocksBreedAndFarm() public {
        vm.startPrank(ALICE);
        ranch.buyAnimal(0);
        _add(0, 2);
        vm.expectRevert(Ranch.BreedMismatch.selector);
        ranch.stableAnimalAt(0, 2, 0);
        _add(0, 2);
        _add(0, 2);
        ranch.buyAnimal(2);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.stableAnimal(0, 2);
        _checkPen(ALICE, 0, 2, 3, 0);
        for (uint8 left = 2; left > 0; --left) {
            ranch.removeAnimalAt(0, left);
            _checkPen(ALICE, 0, 2, left, 0);
            assert(ranch.occupiedPens(ALICE) == 1);
            vm.expectRevert(Ranch.BreedMismatch.selector);
            ranch.stableAnimal(0, 0);
            vm.expectRevert(Equipment.FarmInUse.selector);
            home.unequip(AssetRegistry.Kind.Farm);
        }
        ranch.removeAnimal(0);
        _checkPen(ALICE, 0, 0, 0, 0);
        assert(home.farmGoods().balanceOf(ALICE, 5002) == 4 && ranch.occupiedPens(ALICE) == 0);
        ranch.stableAnimal(0, 0);
        _checkPen(ALICE, 0, 0, 1, 0);
        vm.expectRevert(Ranch.BreedMismatch.selector);
        ranch.stableAnimal(0, 2);
        ranch.removeAnimal(0);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
    }

    function testThreeSheepHaveIndependentFeedAndCollectionBlocks() public {
        _wheat(ALICE, 3);
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            _add(0, 2);
        }
        uint256 start = vm.getBlockNumber();
        for (uint8 i; i < 3; ++i) {
            vm.roll(start + 10 * i);
            ranch.feedAnimalAt(0, i);
            _checkPosition(i, 2, true, start + 750 + 10 * i);
            _checkPen(ALICE, 0, 2, 3, 0);
            assert(home.farmGoods().balanceOf(ALICE, 4000) == 7 - 2 * i);
            vm.expectRevert(Ranch.CyclePending.selector);
            ranch.feedAnimalAt(0, i);
            vm.expectRevert(Ranch.CyclePending.selector);
            ranch.removeAnimalAt(0, i);
        }
        for (uint8 i; i < 3; ++i) {
            uint256 due = start + 750 + 10 * i;
            vm.roll(due - 1);
            vm.expectRevert(Ranch.NotReady.selector);
            ranch.collectAt(0, i);
            vm.roll(due);
            vm.expectRevert(Ranch.CyclePending.selector);
            ranch.removeAnimalAt(0, i);
            ranch.collectAt(0, i);
            _checkPosition(i, 2, true, 0);
            vm.expectRevert(Ranch.NotReady.selector);
            ranch.collectAt(0, i);
            assert(home.farmGoods().balanceOf(ALICE, 6002) == i + 1);
        }
        vm.stopPrank();
    }

    function testRefillingMiddlePositionDoesNotShiftOrInheritProgress() public {
        _wheat(ALICE, 2);
        vm.startPrank(ALICE);
        _add(0, 2);
        _add(0, 2);
        _add(0, 2);
        uint256 start = vm.getBlockNumber();
        ranch.feedAnimalAt(0, 0);
        vm.roll(start + 10);
        ranch.feedAnimalAt(0, 2);
        ranch.removeAnimalAt(0, 1);
        _checkPen(ALICE, 0, 2, 2, 0);
        _checkPosition(1, 0, false, 0);
        _checkPosition(2, 2, true, start + 760);
        assert(home.farmGoods().balanceOf(ALICE, 5002) == 1);
        vm.roll(start + 750);
        ranch.stableAnimal(0, 2);
        _checkPen(ALICE, 0, 2, 3, 0);
        _checkPosition(0, 2, true, start + 750);
        _checkPosition(1, 2, true, 0);
        _checkPosition(2, 2, true, start + 760);
        assert(home.farmGoods().balanceOf(ALICE, 5002) == 0);
        vm.expectRevert(Ranch.NotReady.selector);
        ranch.collectAt(0, 1);
        ranch.feedAnimalAt(0, 1);
        ranch.collectAt(0, 0);
        vm.roll(start + 760);
        ranch.collectAt(0, 2);
        _checkPosition(1, 2, true, start + 1500);
        assert(home.farmGoods().balanceOf(ALICE, 6002) == 2);
        vm.stopPrank();
    }

    function testLegacyCallsFindSoleOccupantAndRejectAmbiguousPens() public {
        _wheat(ALICE, 1);
        vm.startPrank(ALICE);
        ranch.buyAnimal(2);
        ranch.stableAnimalAt(0, 2, 2);
        ranch.feedAnimal(0);
        uint256 due = vm.getBlockNumber() + 750;
        _checkPen(ALICE, 0, 2, 1, due);
        _checkPosition(2, 2, true, due);
        _add(0, 2);
        _checkPen(ALICE, 0, 2, 2, 0);
        _checkPosition(0, 2, true, 0);
        vm.roll(due);
        vm.expectRevert(Ranch.PositionRequired.selector);
        ranch.feedAnimal(0);
        vm.expectRevert(Ranch.PositionRequired.selector);
        ranch.collect(0);
        vm.expectRevert(Ranch.PositionRequired.selector);
        ranch.removeAnimal(0);
        ranch.removeAnimalAt(0, 0);
        _checkPen(ALICE, 0, 2, 1, due);
        ranch.collect(0);
        ranch.removeAnimal(0);
        _checkPen(ALICE, 0, 0, 0, 0);
        assert(home.farmGoods().balanceOf(ALICE, 6002) == 1 && home.farmGoods().balanceOf(ALICE, 5002) == 2);
        vm.stopPrank();
    }

    function testShortInventoryLeavesPositionsUnchanged() public {
        _wheat(ALICE, 1);
        vm.startPrank(ALICE);
        _add(0, 2);
        vm.expectRevert();
        ranch.stableAnimalAt(0, 1, 2);
        _checkPen(ALICE, 0, 2, 1, 0);
        _checkPosition(1, 0, false, 0);
        _add(0, 2);
        ranch.feedAnimalAt(0, 0);
        vm.expectRevert();
        ranch.feedAnimalAt(0, 1);
        _checkPosition(0, 2, true, vm.getBlockNumber() + 750);
        _checkPosition(1, 2, true, 0);
        assert(home.farmGoods().balanceOf(ALICE, 4000) == 1);
        vm.stopPrank();
    }

    function testNineAnimalsAndIndependentWallets() public {
        _wheat(ALICE, 3);
        vm.startPrank(ALICE);
        uint256 due = vm.getBlockNumber() + 240;
        for (uint8 i; i < 3; ++i) {
            for (uint8 j; j < 3; ++j) {
                _add(i, 0);
                ranch.feedAnimalAt(i, j);
            }
            _checkPen(ALICE, i, 0, 3, 0);
        }
        assert(ranch.occupiedPens(ALICE) == 3 && home.farmGoods().balanceOf(ALICE, 4000) == 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        game.seed().approve(address(ranch), 80 ether);
        _add(0, 9);
        _checkPen(BOB, 0, 9, 1, 0);
        assert(ranch.occupiedPens(BOB) == 1);
        vm.roll(due);
        vm.expectRevert(Ranch.NotReady.selector);
        ranch.collectAt(0, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            for (uint8 j; j < 3; ++j) {
                ranch.collectAt(i, j);
                ranch.removeAnimalAt(i, j);
            }
            assert(ranch.occupiedPens(ALICE) == 2 - i);
        }
        assert(home.farmGoods().balanceOf(ALICE, 5000) == 9 && home.farmGoods().balanceOf(ALICE, 6000) == 9);
        _checkPen(BOB, 0, 9, 1, 0);
        vm.stopPrank();
    }

    function testAllElevenHabitats() public {
        uint8[11] memory a = [uint8(8), 8, 10, 8, 10, 8, 15, 10, 10, 0, 0];
        uint8[11] memory b = [uint8(8), 10, 15, 10, 8, 10, 8, 8, 0, 0, 0];
        uint8[11] memory c = [uint8(10), 10, 8, 15, 15, 0, 0, 0, 8, 8, 8];
        for (uint8 i; i < 11; ++i) {
            (, uint16 period,,,,,,) = ranch.breeds(i);
            for (uint8 j = 1; j <= 3; ++j) {
                uint256 factor = j == 1 ? a[i] : j == 2 ? b[i] : c[i];
                if (factor == 0) {
                    vm.expectRevert(Ranch.WrongHabitat.selector);
                    ranch.cycle(i, j);
                } else {
                    assert(ranch.cycle(i, j) == period * factor / 10);
                }
            }
        }
    }
}

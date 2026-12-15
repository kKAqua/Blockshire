// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ranch} from "../src/Ranch.sol";
import {Homestead, IWildlife} from "../src/Homestead.sol";
import {Equipment} from "../src/Equipment.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";
import {FarmScenario} from "./FarmScenario.sol";
import {GenesisProperties} from "../src/GenesisAssets.sol";

/// @dev Isolate ranch inventory from encounter and pet state.
contract RanchFixture is Ranch {
    constructor(Homestead farm) Ranch(farm) {}

    function locked(address p) external view returns (bool) {
        return occupiedPens[p] != 0;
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

    function testBoundModuleAndInventoryAccess() public {
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.linkWildlife(IWildlife(address(ranch)));
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.giveItem(ALICE, 5000);
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.takeItem(ALICE, 4000, 1);
        vm.expectRevert(Homestead.InvalidModule.selector);
        home.checkpointPets(ALICE);
        vm.expectRevert(Ranch.NotAdmitted.selector);
        ranch.buyAnimal(0);
    }

    function testAnimalAndProduceOnlyCirculateOnce() public {
        GenesisProperties properties = game.properties();
        _wheat(ALICE, 1);
        vm.startPrank(ALICE);
        ranch.buyAnimal(0);
        assert(game.seed().balanceOf(address(game.treasury())) == 25 ether);
        ranch.stableAnimal(0, 0);
        assert(home.items().balanceOf(ALICE, 5000) == 0 && ranch.occupiedPens(ALICE) == 1);
        vm.expectRevert(Equipment.FarmInUse.selector);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.expectRevert(Equipment.FarmInUse.selector);
        properties.safeTransferFrom(ALICE, BOB, 2000, 1, "");
        ranch.feedAnimal(0);
        assert(home.items().balanceOf(ALICE, 4000) == 2);
        vm.expectRevert(Ranch.CyclePending.selector);
        ranch.feedAnimal(0);
        vm.expectRevert(Ranch.CyclePending.selector);
        ranch.removeAnimal(0);
        uint256 start = block.number;
        vm.roll(start + 239);
        vm.expectRevert(Ranch.NotReady.selector);
        ranch.collect(0);
        vm.roll(start + 240);
        ranch.collect(0);
        vm.expectRevert(Ranch.NotReady.selector);
        ranch.collect(0);
        assert(home.items().balanceOf(ALICE, 6000) == 1);
        ranch.removeAnimal(0);
        assert(home.items().balanceOf(ALICE, 5000) == 1);
        home.unequip(AssetRegistry.Kind.Farm);
        vm.stopPrank();
    }

    function testRanchLimitsAndFailedFeed() public {
        vm.startPrank(ALICE);
        ranch.buyAnimal(9);
        vm.expectRevert(Ranch.WrongHabitat.selector);
        ranch.stableAnimal(0, 9);
        assert(home.items().balanceOf(ALICE, 5009) == 1);
        for (uint8 i; i < 3; ++i) {
            ranch.buyAnimal(i);
            ranch.stableAnimal(i, i);
        }
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.stableAnimal(3, 0);
        vm.expectRevert(Ranch.PenUnavailable.selector);
        ranch.stableAnimal(0, 0);
        vm.expectRevert();
        ranch.feedAnimal(0);
        (,, uint256 ready) = ranch.pens(ALICE, 0);
        assert(ready == 0 && ranch.occupiedPens(ALICE) == 3);
        vm.stopPrank();
    }

    function testAllElevenHabitats() public {
        uint8[11] memory a = [uint8(8), 8, 10, 8, 10, 8, 15, 10, 10, 0, 0];
        uint8[11] memory b = [uint8(8), 10, 15, 10, 8, 10, 8, 8, 0, 0, 0];
        uint8[11] memory c = [uint8(10), 10, 8, 15, 15, 0, 0, 0, 8, 8, 8];
        for (uint8 i; i < 11; ++i) {
            (, uint16 period,,,,,) = ranch.breeds(i);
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

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Examples} from "../test/PlanFixture.sol";

import {Wildlife, Habitat} from "../src/Wildlife.sol";
import {Genesis} from "../src/Genesis.sol";
import {Homestead} from "../src/Homestead.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";
import {MockDollar, MockSource} from "./Fixtures.sol";

interface FarmVM {
    function roll(uint256) external;
    function getBlockNumber() external view returns (uint256);
    function startPrank(address) external;
    function stopPrank() external;
    function expectRevert(bytes4) external;
    function expectRevert() external;
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
}

/// @dev All inputs come from normal admission, seed purchases and timed harvests.
abstract contract FarmScenario {
    FarmVM internal constant vm = FarmVM(address(uint160(uint256(keccak256("hevm cheat code")))));
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant CAROL = address(0xCA001);
    Genesis internal game;
    Homestead internal home;
    MockDollar internal dollar;
    MockSource internal source;

    function _homeArtifact() internal pure virtual returns (string memory) {
        return "Fixtures.sol:BaselineHomestead";
    }

    function setUp() public virtual {
        source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        game = Genesis(vm.deployCode("Fixtures.sol:FixtureGenesis", abi.encode(address(this), source)));
        Examples.load(game);
        home = Homestead(vm.deployCode(_homeArtifact(), abi.encode(address(this), game.seed(), game.treasury(), game)));
        game.linkHomestead(home);
        dollar = new MockDollar("MockUSDC");
        game.setPrice(dollar, 1e6);
        _join(ALICE, 0);
        _join(BOB, 99);
        _join(CAROL, 50);
        _priorEarnings();
        vm.roll(1000);
    }

    // These isolated field tests need working capital before drawing a
    // character. Model existing funds without changing supply or draw order.
    function _priorEarnings() internal virtual {
        vm.startPrank(address(game.seed()));
        game.seed().transfer(ALICE, 1000 ether);
        game.seed().transfer(BOB, 1000 ether);
        game.seed().transfer(CAROL, 1000 ether);
        vm.stopPrank();
    }

    function _join(address player, uint256 roll) internal {
        dollar.faucet(player, 1e6);
        vm.startPrank(player);
        dollar.approve(address(game), 1e6);
        game.activate(dollar, 1e6, 1);
        uint256 id = game.requestDraw(Genesis.Category.Farm);
        source.deliver(game, id, roll);
        game.claim(Genesis.Category.Farm);
        home.equip(AssetRegistry.Kind.Farm, game.farms().tokensOf(player)[0]);
        game.seed().approve(address(home), type(uint256).max);
        vm.stopPrank();
    }

    function _founders() internal {
        for (uint160 i = 0; i < 13; ++i) {
            address player = i == 0 ? ALICE : i == 1 ? BOB : i == 2 ? CAROL : address(100 + i);
            if (i >= 3) _join(player, 0);
            if (game.status(player, Genesis.Category.Character) == Genesis.State.Minted) continue;
            vm.startPrank(player);
            uint256 request = game.requestDraw(Genesis.Category.Character);
            source.deliver(game, request, 0);
            game.settleCharacters();
            game.claim(Genesis.Category.Character);
            vm.stopPrank();
        }
    }

    function _houses() internal {
        for (uint160 i = 0; i < 3; ++i) {
            address player = i == 0 ? ALICE : i == 1 ? BOB : CAROL;
            vm.startPrank(player);
            uint256 request = game.requestDraw(Genesis.Category.House);
            source.deliver(game, request, i == 0 ? 0 : i == 1 ? 80 : 99);
            game.claim(Genesis.Category.House);
            vm.stopPrank();
        }
    }

    function _repairRoute(Wildlife token, address player) internal {
        Habitat gate = token.habitat();
        (, uint8 region) = token.workshop().farmOf(player);
        if (gate.repaired(player, region)) return;
        uint256 price = gate.repairPrice();
        vm.startPrank(player);
        game.seed().approve(address(gate), price * 1 ether);
        gate.repair(region, price);
        vm.stopPrank();
    }

    function _wheat(address player, uint256 count) internal {
        vm.startPrank(player);
        home.buy(3000, count);
        for (uint256 i; i < count; ++i) {
            home.plant(0, 0);
            (,,, uint256 farm,,) = home.equipped(player);
            (,, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
            vm.roll(vm.getBlockNumber() + home.duration(0, climate));
            home.harvest(0);
        }
        vm.stopPrank();
    }

    function _sow(address player, uint8 plot, uint8 crop) internal {
        vm.startPrank(player);
        home.buy(3000 + uint256(crop), 1);
        home.plant(plot, crop);
        vm.stopPrank();
    }
}

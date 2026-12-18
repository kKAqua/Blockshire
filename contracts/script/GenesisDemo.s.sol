// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Examples} from "../test/PlanFixture.sol";

import {AssetRegistry} from "../src/AssetRegistry.sol";
import {Homestead} from "../src/Homestead.sol";
import {Genesis} from "../src/Genesis.sol";
import {MockDollar, MockSource} from "../test/Fixtures.sol";

interface Simulation {
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
    function roll(uint256 height) external;
    function startPrank(address player) external;
    function stopPrank() external;
}

/// @notice Reproducible local simulation. No private keys or RPC endpoint required.
contract GenesisDemo {
    Simulation private constant vm = Simulation(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (uint256 players, uint256 founders, uint256 seedSupply, uint256 aliceBalance) {
        require(block.chainid == 31337, "Local chain only");
        MockSource source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        address admin = address(0xAD01);
        Genesis game = Genesis(vm.deployCode("Fixtures.sol:FixtureGenesis", abi.encode(admin, source)));
        vm.startPrank(admin);
        Examples.load(game);
        vm.stopPrank();
        MockDollar usdt = new MockDollar("MockUSDT");
        MockDollar usdc = new MockDollar("MockUSDC");
        Homestead home = Homestead(
            vm.deployCode("Fixtures.sol:BaselineHomestead", abi.encode(admin, game.seed(), game.treasury(), game))
        );
        vm.startPrank(admin);
        game.linkHomestead(home);
        game.setPrice(usdt, 1e6);
        game.setPrice(usdc, 1e6);
        vm.stopPrank();
        _play(game, source, usdt, address(0xA11CE), 0);
        _play(game, source, usdc, address(0xB0B), 99);
        require(usdt.balanceOf(address(game.treasury())) == 1e6);
        require(usdc.balanceOf(address(game.treasury())) == 1e6);
        _grow(game, admin);
        return (game.admitted(), game.assigned(), game.seed().totalSupply(), game.seed().balanceOf(address(0xA11CE)));
    }

    function _grow(Genesis game, address admin) private {
        Homestead farm = game.homestead();
        address alice = address(0xA11CE);
        // Both buyers contribute shop proceeds. The treasury funds a separate redemption budget.
        vm.startPrank(alice);
        farm.plant(0, 0);
        vm.stopPrank();
        vm.startPrank(admin);
        game.treasury().withdraw(game.seed(), address(farm), 6 ether);
        vm.stopPrank();

        // Aster gives +5% on Plains wheat; calculate the exact maturity boundary.
        uint256 start = block.number;
        uint256 due = (uint256(farm.duration(0, AssetRegistry.Climate.Plains)) * 100 + 104) / 105;
        vm.roll(start + due - 1);
        (, bool ready) = farm.inspect(alice, 0);
        require(!ready);
        vm.roll(start + due);
        vm.startPrank(alice);
        farm.harvest(0);
        require(farm.farmGoods().balanceOf(alice, 4000) == 3);
        farm.redeem(0, 3);
        require(farm.farmGoods().balanceOf(alice, 4000) == 0);
        require(game.seed().balanceOf(alice) == 1_001 ether);
        vm.stopPrank();
    }

    function _play(Genesis game, MockSource source, MockDollar token, address player, uint256 word) private {
        token.faucet(player, 1e6);
        vm.startPrank(player);
        token.approve(address(game), 1e6);
        game.activate(token, 1e6, 1);
        for (uint8 i; i < 3; i++) {
            Genesis.Category category = Genesis.Category(i);
            uint256 id = game.requestDraw(category);
            source.deliver(game, id, word);
            if (category == Genesis.Category.Character) game.settleCharacters();
            game.claim(category);
            require(game.status(player, category) == Genesis.State.Minted);
        }
        require(game.seed().balanceOf(player) == 1_000 ether);
        require(game.characters().balanceOf(player) == 1);
        require(game.houses().balanceOf(player, word == 0 ? 0 : 2) == 1);
        require(game.farms().balanceOf(player, word == 0 ? 0 : 2) == 1);
        Homestead farm = game.homestead();
        (,,,,, uint256 founder) = game.draws(game.requestOf(player, Genesis.Category.Character));
        farm.equip(AssetRegistry.Kind.Character, founder);
        farm.equip(AssetRegistry.Kind.House, word == 0 ? 0 : 2);
        farm.equip(AssetRegistry.Kind.Farm, word == 0 ? 0 : 2);
        game.seed().approve(address(farm), 5 ether);
        farm.buy(3000, 1);
        vm.stopPrank();
    }
}

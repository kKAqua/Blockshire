// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Genesis} from "../src/Genesis.sol";
import {MockDollar, MockSource} from "../test/Fixtures.sol";

interface Simulation {
    function startPrank(address player) external;
    function stopPrank() external;
}

/// @notice Reproducible local simulation. No private keys or RPC endpoint required.
contract GenesisDemo {
    Simulation private constant vm = Simulation(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (uint256 players, uint256 founders, uint256 seedSupply) {
        require(block.chainid == 31337, "Local chain only");
        MockSource source = new MockSource();
        address admin = address(0xAD01);
        Genesis game = new Genesis(admin, source);
        MockDollar usdt = new MockDollar("MockUSDT");
        MockDollar usdc = new MockDollar("MockUSDC");
        vm.startPrank(admin);
        game.setPrice(usdt, 1e6);
        game.setPrice(usdc, 1e6);
        vm.stopPrank();
        _play(game, source, usdt, address(0xA11CE), 0);
        _play(game, source, usdc, address(0xB0B), 99);
        require(usdt.balanceOf(address(game.treasury())) == 1e6);
        require(usdc.balanceOf(address(game.treasury())) == 1e6);
        return (game.admitted(), game.assigned(), game.seed().totalSupply());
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
        require(game.properties().balanceOf(player, word == 0 ? 1000 : 1002) == 1);
        require(game.properties().balanceOf(player, word == 0 ? 2000 : 2002) == 1);
        vm.stopPrank();
    }
}

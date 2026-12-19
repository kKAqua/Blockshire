// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "./FarmScenario.sol";
import {IWildlife} from "../src/Homestead.sol";
import {Genesis} from "../src/Genesis.sol";
import {Seed, Inventory, PropertyCollection, GenesisCharacters} from "../src/GenesisAssets.sol";
import {Marketplace} from "../src/Marketplace.sol";
import {Wildlife} from "../src/Wildlife.sol";

abstract contract MarketScenario is FarmScenario {
    Marketplace internal market;
    Wildlife internal pets;
    Seed internal seed;
    Inventory internal items;
    PropertyCollection internal houses;
    PropertyCollection internal farms;
    GenesisCharacters internal actors;
    address internal treasury;

    function setUp() public virtual override {
        super.setUp();
        pets = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(pets)));
        market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        seed = game.seed();
        treasury = address(game.treasury());
        items = home.farmGoods();
        houses = game.houses();
        farms = game.farms();
        actors = game.characters();
    }

    function _expiry() internal view returns (uint64) {
        return uint64(vm.getBlockNumber() + 1000);
    }

    function _offer(uint256 item, uint128 amount, uint128 price) internal returns (uint256 id) {
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), true);
        id = market.list(address(items), item, amount, price, _expiry());
        vm.stopPrank();
    }

    function _allow(address buyer, uint256 amount) internal {
        vm.startPrank(buyer);
        seed.approve(address(market), amount);
        vm.stopPrank();
    }

    function _draw(Genesis.Category category) internal {
        vm.startPrank(ALICE);
        uint256 id = game.requestDraw(category);
        source.deliver(game, id, 0);
        if (category == Genesis.Category.Character) game.settleCharacters();
        game.claim(category);
        vm.stopPrank();
    }
}

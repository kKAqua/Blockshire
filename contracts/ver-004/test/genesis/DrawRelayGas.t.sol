// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Apparel} from "../../src/Apparel.sol";
import {Furniture} from "../../src/Furniture.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {PaidDraw} from "../../src/PaidDraw.sol";
import {Traits} from "../../src/Traits.sol";
import {RoundRandomness} from "../../src/testnet/RoundRandomness.sol";
import {MockDollar} from "../Fixtures.sol";
import {LocalWrapper} from "../LocalWrapper.sol";
import {Examples} from "../PlanFixture.sol";

interface IDrawVm {
    function deal(address target, uint256 amount) external;
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
    function startPrank(address player) external;
    function stopPrank() external;
}

/// Exercise the production relay and receiver gas caps. Only the external
/// wrapper and payment token are simulated, with the wrapper's job stipend
/// enforced on every individual callback.
contract DrawRelayGasTest {
    IDrawVm constant vm = IDrawVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    LocalWrapper private wrapper;
    RoundRandomness private relay;
    Genesis private game;
    Homestead private home;
    PaidDraw private draw;
    MockDollar private usdc;
    address private constant PLAYER = address(0xA100);

    function setUp() public {
        address estates = vm.deployCode("EstateFactory.sol:EstateFactory", "");
        address support = vm.deployCode("FarmSupport.sol:FarmSupport", abi.encode(estates));
        address balance = vm.deployCode("FarmBalance.sol:BalanceFactory", abi.encode(support));
        address factory = vm.deployCode("RoundFactory.sol:RoundFactory", abi.encode(balance));
        wrapper = new LocalWrapper();
        relay = RoundRandomness(payable(vm.deployCode("RoundRandomness.sol:RoundRandomness",
            abi.encode(wrapper, keccak256("draw-gas"), 1 gwei, factory))));
        game = Genesis(vm.deployCode("Genesis.sol:Genesis", abi.encode(address(this), relay)));
        Examples.load(game);
        home = Homestead(vm.deployCode("Homestead.sol:Homestead",
            abi.encode(address(this), game.seed(), game.treasury(), game)));
        game.linkHomestead(home);
        address pets = vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, relay));
        home.linkWildlife(IWildlife(pets));
        relay.bind(address(game), pets);
        vm.deal(address(relay), 65 gwei);
        game.attributes().bindEconomy(vm.deployCode("MintController.sol:MintController", abi.encode(game)));
        address policy = vm.deployCode("RoundPolicy.sol:RoundPolicy", abi.encode(game, uint8(1)));
        address board = vm.deployCode("NpcBoard.sol:NpcBoard", abi.encode(game));
        game.configureRound(policy, board);
        MonetaryPolicy economy = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy",
            abi.encode(game.seed(), game.attributes().inventory())));
        game.seed().bindMonetary(address(economy));
        economy.initialize();
        usdc = new MockDollar("MockUSDC");
        game.setPrice(usdc, 1e6);
        draw = game.paidDraw();
        for (uint160 i; i < 13; ++i) {
            address wallet = address(uint160(PLAYER) + i);
            usdc.faucet(wallet, 1e6);
            vm.startPrank(wallet);
            usdc.approve(address(game), 1e6);
            game.activate(usdc, 1e6, 1);
            game.drawGenesisBundle(7);
            vm.stopPrank();
        }
    }

    function testAllStarterWardrobesAtActualWrapperGas() public {
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        game.bindWishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        Apparel room = Apparel(game.characters().wardrobe());
        Furniture decor = Furniture(address(game.houses().furniture()));
        testThirteenStarterSetsThenTwentySixPaidFarmsAtActualWrapperGas();
        for (uint256 i; i < 13; ++i) {
            uint256 house = game.houses().tokenByIndex(i);
            address owner = game.houses().ownerOf(house);
            assert(decor.issued(house));
            assert(decor.worn(owner, 1002) == 1 && decor.balanceOf(owner, 1002) == 1);
            assert(decor.worn(owner, 1001 + 16 * uint256(uint32(house))) == 1);
            assert(room.issued(i));
            Apparel.Look memory value = room.look(i);
            address player = game.characters().ownerOf(i);
            if (value.outfit != 0) assert(value.bindOutfit && room.balanceOf(player, value.outfit) == 1);
            if (value.headwear != 0) assert(value.bindHeadwear && room.balanceOf(player, 100 + value.headwear) == 1);
        }
    }

    function testThirteenStarterSetsThenTwentySixPaidFarmsAtActualWrapperGas() public {
        _exerciseDraws(false);
    }

    function testThirteenStarterSetsThenTwentySixFurnishedHousesAtActualWrapperGas() public {
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        game.bindWishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        _exerciseDraws(true);
        Furniture decor = Furniture(address(game.houses().furniture()));
        uint256 beds;
        uint256 closets;
        for (uint160 i; i < 13; ++i) {
            address who = address(uint160(PLAYER) + i);
            beds += decor.worn(who, 1001) + decor.worn(who, 1017) + decor.worn(who, 1033);
            closets += decor.worn(who, 1002);
        }
        assert(beds == 39 && closets == 39);
    }

    function _exerciseDraws(bool houses) private {
        for (uint256 key = 1; key <= 39; ++key) {
            (, uint32 budget) = wrapper.jobs(key);
            assert(budget == (key % 3 == 1 ? relay.FOUNDER_GAS() : relay.CALLBACK_GAS()));
            wrapper.answer(key, 100);
            (, RoundRandomness.State state,,) = relay.requests(key);
            assert(state == RoundRandomness.State.Delivered);
        }
        assert(game.characters().balanceOf(PLAYER) == 1 && home.canPlay(PLAYER));
        assert(game.seed().balanceOf(PLAYER) == 0 && draw.everEquipped(100 % 13));
        assert(game.houses().totalSupply() == 13 && game.farms().totalSupply() == 13);
        assert(draw.starterLeft(0) + draw.starterLeft(1) + draw.starterLeft(2) == 0);
        assert(relay.outstanding() == 0);
        address currency = address(usdc);
        usdc.faucet(PLAYER, 26e6);
        if (houses) draw.openBatch(1, currency, 1e6, 26, [uint64(1), 1, 1]);
        else draw.openBatch(2, currency, 1e6, 26, [uint64(0), 1, 1]);
        vm.startPrank(PLAYER);
        usdc.approve(address(draw), 26e6);
        vm.stopPrank();
        for (uint256 i = 1; i <= 26; ++i) {
            vm.startPrank(PLAYER);
            uint256 ticket = draw.buyDraw(1, currency, 1e6);
            vm.stopPrank();
            uint256 key = relay.vrfId(address(game), (1 << 254) | ticket);
            (, uint32 budget) = wrapper.jobs(key);
            assert(key == i + 39 && budget == relay.CALLBACK_GAS());
            wrapper.answer(key, type(uint256).max);
            (,, uint8 state, uint256 id) = draw.tickets(ticket);
            assert(state == 4);
            if (houses) assert(game.houses().ownerOf(id) == PLAYER);
            else assert(game.farms().ownerOf(id) == PLAYER && uint32(id) != 0);
        }
        (,, uint256 left) = game.attributes().genesisAvailability(houses ? Traits.Category.House : Traits.Category.Farm);
        assert(left == 0 && (houses ? game.houses() : game.farms()).totalSupply() == 39);
        assert(usdc.balanceOf(address(game.treasury())) == 39e6 && usdc.balanceOf(PLAYER) == 0);
        assert(wrapper.count() == 65 && relay.outstanding() == 0 && draw.settled() == 26);
    }
}

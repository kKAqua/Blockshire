// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {RelayFixture, ReceiverWallet} from "./DrawRelayGas.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Workshop} from "../../src/Workshop.sol";
import {Apparel} from "../../src/Apparel.sol";
import {Furniture} from "../../src/Furniture.sol";

/// An allowance is a prerequisite for the token transfer. After the one
/// admission call, only the asynchronous wrapper sends further transactions.
contract ActivateAndDrawTest is RelayFixture {
    Apparel private clothes;
    Furniture private furniture;
    Workshop private tools;

    function setUp() public {
        _deploy();
        furniture = Furniture(vm.deployCode("Furniture.sol:Furniture", abi.encode(game.houses(), game)));
        game.bindWishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furniture)));
        clothes = Apparel(game.characters().wardrobe());
        tools = Workshop(address(home.wildlife().workshop()));
    }

    function _prepare(address player) private {
        usdc.faucet(player, 1e6);
        vm.startPrank(player);
        usdc.approve(address(game), 1e6);
        vm.stopPrank();
    }

    function _checkTools(address player, bool expected) private view {
        for (uint256 id = 7002; id <= 7006; ++id) {
            assert(tools.claimed(player, id) == expected);
            assert(home.items().balanceOf(player, id) == (expected ? 1 : 0));
        }
    }

    function _start(address player) private {
        _prepare(player);
        assert(!game.active(player));
        vm.startPrank(player);
        game.activateAndDraw(usdc, 1e6, 1);
        vm.stopPrank();
        assert(game.active(player) && game.admitted() == 1 && game.activationBlock(player) == block.number);
        assert(usdc.allowance(player, address(game)) == 0 && usdc.balanceOf(player) == 0);
        assert(usdc.balanceOf(address(game.treasury())) == 1e6);
        assert(game.requestCount() == 3 && wrapper.count() == 3 && relay.outstanding() == 3);
        for (uint8 i; i < 3; ++i) {
            assert(game.bundled(i + 1) && draw.starterLeft(i) == 12);
            assert(game.status(player, Genesis.Category(i)) == Genesis.State.Pending);
        }
        _checkTools(player, true);
    }

    function _checkDelivery(address player, uint256 first, uint256 expectedCharacter) private view {
        (,,,,, uint256 house) = game.draws(first + 1);
        (,,,,, uint256 farm) = game.draws(first + 2);
        (bool hasCharacter, uint256 character,,, bool housed, bool managed) = home.equipped(player);
        assert(hasCharacter && housed && managed && home.canPlay(player));
        assert(character == expectedCharacter && game.characters().ownerOf(character) == player);
        assert(game.houses().ownerOf(house) == player && game.farms().ownerOf(farm) == player);
        assert(home.farmKey(player) == farm && home.farmRoster().houseOf(player, farm) == house);
        (address original,,,, bool assigned) = draw.starterPlanting(character);
        assert(original == player && !assigned && bytes(draw.characterName(character)).length == 0);
        Apparel.Look memory look = clothes.look(character);
        assert(clothes.issued(character) && look.bindOutfit && look.outfit != 0);
        assert(clothes.balanceOf(player, look.outfit) > 0 && clothes.worn(player, look.outfit) > 0);
        assert(furniture.issued(house) && furniture.hasBed(house) && furniture.hasWardrobe(player));
        (uint256 version, uint32[] memory props) = furniture.layout(house);
        assert(version == 1 && props.length == 2);
        for (uint256 i; i < 2; ++i) {
            uint256 item = 1000 + uint256(uint8(props[i]));
            assert(props[i] >> 31 == 1 && furniture.balanceOf(player, item) > 0 && furniture.worn(player, item) > 0);
        }
        for (uint8 i; i < 3; ++i)
            assert(game.status(player, Genesis.Category(i)) == Genesis.State.Minted);
        _checkTools(player, true);
        assert(relay.outstanding() == 0);
    }

    function testPlayerPaysOnceAndReceivesEquippedSetInReverseOrder() public {
        _start(PLAYER);
        wrapper.answer(3, 0);
        wrapper.answer(2, 0);
        wrapper.answer(1, 12);
        _checkDelivery(PLAYER, 1, 12);
        assert(clothes.look(12).outfit == 5);
        _prepare(PLAYER);
        vm.startPrank(PLAYER);
        vm.expectRevert();
        game.activateAndDraw(usdc, 1e6, 1);
        vm.expectRevert();
        game.requestAdminBundle();
        vm.stopPrank();
        assert(usdc.balanceOf(PLAYER) == 1e6 && usdc.balanceOf(address(game.treasury())) == 1e6);
        assert(game.admitted() == 1 && wrapper.count() == 3);
    }

    function testOwnerContractWalletPaysOnceThenRedrawsWithoutDuplicatingTools() public {
        address owner = address(new ReceiverWallet());
        game.transferOwnership(owner);
        vm.startPrank(owner);
        game.acceptOwnership();
        vm.stopPrank();
        _start(owner);
        wrapper.answer(1, 3);
        wrapper.answer(2, 0);
        wrapper.answer(3, 0);
        _checkDelivery(owner, 1, 3);
        assert(clothes.look(3).bindHeadwear && clothes.worn(owner, 103) == 1);
        vm.startPrank(owner);
        game.requestAdminBundle();
        vm.stopPrank();
        wrapper.answer(6, 0);
        wrapper.answer(4, 0);
        wrapper.answer(5, 0);
        _checkDelivery(owner, 4, 0);
        assert(game.admitted() == 1 && usdc.balanceOf(address(game.treasury())) == 1e6);
        assert(game.characters().balanceOf(owner) == 2 && furniture.worn(owner, 1002) == 2);
        assert(clothes.worn(owner, 103) == 1 && clothes.look(3).bindOutfit);
    }

    function _checkNeverStarted(uint256 prior) private view {
        assert(!game.active(PLAYER) && game.activationBlock(PLAYER) == 0 && game.admitted() == prior);
        assert(game.requestCount() == prior && wrapper.count() == prior && relay.outstanding() == prior);
        assert(usdc.balanceOf(address(game.treasury())) == prior * 1e6);
        assert(draw.starterLeft(0) == 13 - prior && draw.starterLeft(1) == 13 && draw.starterLeft(2) == 13);
        for (uint8 i; i < 3; ++i) assert(game.requestOf(PLAYER, Genesis.Category(i)) == 0);
        _checkTools(PLAYER, false);
    }

    function testInsufficientAllowanceAndStaleQuoteCannotChargeOrBook() public {
        usdc.faucet(PLAYER, 1e6);
        vm.startPrank(PLAYER);
        usdc.approve(address(game), 999999);
        vm.expectRevert();
        game.activateAndDraw(usdc, 1e6, 1);
        usdc.approve(address(game), 1e6);
        vm.expectRevert();
        game.activateAndDraw(usdc, 1e6, 2);
        vm.stopPrank();
        _checkNeverStarted(0);
        assert(usdc.balanceOf(PLAYER) == 1e6 && usdc.allowance(PLAYER, address(game)) == 1e6);
    }

    function testExhaustedCharacterPoolRollsBackActivationAndPayment() public {
        for (uint160 i = 1; i <= 13; ++i) {
            address other = address(uint160(PLAYER) + i);
            _prepare(other);
            vm.startPrank(other);
            game.activate(usdc, 1e6, 1);
            game.requestDraw(Genesis.Category.Character);
            vm.stopPrank();
        }
        _prepare(PLAYER);
        vm.startPrank(PLAYER);
        vm.expectRevert();
        game.activateAndDraw(usdc, 1e6, 1);
        vm.stopPrank();
        _checkNeverStarted(13);
        assert(usdc.balanceOf(PLAYER) == 1e6 && usdc.allowance(PLAYER, address(game)) == 1e6);
    }

    function testRelayBudgetFailureRestoresPaymentAndAllReservations() public {
        _prepare(PLAYER);
        vm.deal(address(relay), 2 gwei);
        vm.startPrank(PLAYER);
        vm.expectRevert();
        game.activateAndDraw(usdc, 1e6, 1);
        vm.stopPrank();
        _checkNeverStarted(0);
        assert(usdc.balanceOf(PLAYER) == 1e6 && usdc.allowance(PLAYER, address(game)) == 1e6);
        assert(address(relay).balance == 2 gwei && address(wrapper).balance == 0);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Traits} from "../../src/Traits.sol";

contract EditionsTest is FarmScenario {
    AssetRegistry.Kind private constant CHARACTER = AssetRegistry.Kind.Character;
    AssetRegistry.Kind private constant HOUSE = AssetRegistry.Kind.House;
    AssetRegistry.Kind private constant FARM = AssetRegistry.Kind.Farm;
    AttributeRegistry private reg;

    function setUp() public override {
        super.setUp();
        reg = game.attributes();
    }

    function testGenesisRequiresActualClaimsAndIndependentQuotas() public {
        assert(reg.edition(Traits.Category.Character, 1).quantity == 13);
        assert(reg.edition(Traits.Category.Pet, 1).quantity == 15);
        assert(reg.edition(Traits.Category.House, 1).quantity == 3);
        assert(reg.edition(Traits.Category.Farm, 1).completed == 3);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.openSeries(CHARACTER, address(this), 1);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.openSeries(HOUSE, address(this), 1);
        vm.expectRevert(AttributeRegistry.QuantityRequired.selector);
        home.openSeries(FARM, address(this), 0);
        assert(home.openSeries(FARM, address(this), 2) == 2);
        assert(home.latest(HOUSE) == 1 && home.latest(CHARACTER) == 1 && reg.latest(Traits.Category.Pet) == 1);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.openSeries(FARM, address(this), 1);
        vm.expectRevert(AttributeRegistry.InvalidGeneration.selector);
        home.registerProperty(FARM, 3, AssetRegistry.Climate.Plains);
        assert(home.nextPropertyId(FARM) == 3);
        vm.startPrank(BOB);
        vm.expectRevert(AttributeRegistry.Unauthorized.selector);
        reg.recordMint(Traits.Category.Farm, 1, 0, address(game));
        vm.stopPrank();
    }

    function testRepeatDoesNotRollEditionAndFailureDoesNotConsumeSlot() public {
        home.openSeries(FARM, address(this), 2);
        uint256 a = home.registerProperty(FARM, 2, AssetRegistry.Climate.Coast);
        uint256 b = home.registerProperty(FARM, 2, AssetRegistry.Climate.Plains);
        vm.expectRevert(AttributeRegistry.DesignLimit.selector);
        home.registerProperty(FARM, 2, AssetRegistry.Climate.Highlands);
        assert(home.nextPropertyId(FARM) == 5);
        vm.expectRevert();
        home.issueProperty(address(this), FARM, a);
        assert(reg.edition(Traits.Category.Farm, 2).completed == 0);
        assert(!reg.minted(Traits.Category.Farm, 2, a));
        home.issueProperty(ALICE, FARM, a);
        uint256 copy = home.issueProperty(BOB, FARM, a);
        assert(copy == 4 && home.farms().designOf(copy) == a && home.farms().serialOf(copy) == 1);
        assert(reg.edition(Traits.Category.Farm, 2).completed == 1);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.openSeries(FARM, address(this), 4);
        home.issueProperty(ALICE, FARM, b);
        assert(reg.edition(Traits.Category.Farm, 2).completed == 2);
        assert(home.openSeries(FARM, address(this), 4) == 3);
        home.issueProperty(BOB, FARM, a);
        AttributeRegistry.Edition memory e = reg.edition(Traits.Category.Farm, 2);
        assert(e.quantity == 2 && e.registered == 2 && e.completed == 2 && e.totalMints == 4);
        assert(reg.edition(Traits.Category.Farm, 3).completed == 0);
        assert(game.holdsGeneration(BOB, address(home.farms()), copy, 2));
        assert(!game.holdsGeneration(BOB, address(home.farms()), copy, 3));
    }

    function testEachCharacterCountsEvenWithSameTemplate() public {
        _founders();
        assert(reg.edition(Traits.Category.Character, 1).completed == 13);
        home.openSeries(CHARACTER, address(this), 2);
        Traits.Bonuses memory b;
        b.growth = 800;
        reg.registerCharacter(2, 88, 0, b);
        vm.expectRevert();
        home.issueCharacter(address(this), 2, 88);
        assert(reg.edition(Traits.Category.Character, 2).completed == 0);
        home.issueCharacter(ALICE, 2, 88);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.openSeries(CHARACTER, address(this), 1);
        home.issueCharacter(BOB, 2, 88);
        vm.expectRevert(AttributeRegistry.SeriesUnavailable.selector);
        home.issueCharacter(CAROL, 2, 88);
        assert(home.openSeries(CHARACTER, address(this), 1) == 3);
        b.growth = 900;
        reg.registerCharacter(3, 88, 0, b);
        uint256 next = home.issueCharacter(CAROL, 3, 88);
        assert(home.characters().traits(13).bonusBps == 800 && home.characters().traits(14).bonusBps == 800);
        assert(next == 15 && home.characters().traits(next).bonusBps == 900);
        assert(game.holdsGeneration(CAROL, address(home.characters()), 15, 3));
    }

    function testDrawCoverageIsSeparateFromFirstMints() public {
        // Noise-free worst case, every callback word is identical. Claim only after all reservations.
        for (uint160 i; i < 13; ++i) {
            address wallet = i == 0 ? ALICE : i == 1 ? BOB : i == 2 ? CAROL : address(100 + i);
            if (i >= 3) _join(wallet, 0);
            vm.startPrank(wallet);
            uint256 id = game.requestDraw(Genesis.Category.House);
            source.deliver(game, id, 0);
            vm.stopPrank();
        }
        (,, uint64 n, uint64 distinct) = reg.drawState(Traits.Category.House, 1);
        assert(n == 13 && distinct == 3);
        assert(reg.edition(Traits.Category.House, 1).completed == 0);
        for (uint160 i; i < 13; ++i) {
            address wallet = i == 0 ? ALICE : i == 1 ? BOB : i == 2 ? CAROL : address(100 + i);
            vm.startPrank(wallet);
            game.claim(Genesis.Category.House);
            vm.stopPrank();
            assert(reg.edition(Traits.Category.House, 1).completed == (i < 11 ? 1 : i == 11 ? 2 : 3));
        }
        assert(home.openSeries(HOUSE, address(this), 12) == 2);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "../economy/Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {PaidDraw} from "../../src/PaidDraw.sol";

contract CharacterRightsTest is EconomyFixture {
    PaidDraw private draw;

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        _configureRound(1);
        draw = game.paidDraw();
    }

    function testTransferCarriesUnusedNameAndNeverRefreshesIt() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.renameCharacter(0, "Hero");
        home.equip(AssetRegistry.Kind.Character, 0);
        home.characters().transferFrom(ALICE, BOB, 0);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.renameCharacter(0, "Hero");
        vm.stopPrank();

        vm.startPrank(BOB);
        home.equip(AssetRegistry.Kind.Character, 0);
        assert(seed.balanceOf(BOB) == 0 && bytes(draw.characterName(0)).length == 0);
        uint256 beforeRename = home.characters().outflow(BOB, 0);
        draw.renameCharacter(0, "Aa0Hero9Z1");
        assert(home.characters().outflow(BOB, 0) == beforeRename + 1);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.renameCharacter(0, "Again");
        home.characters().transferFrom(BOB, ALICE, 0);
        vm.stopPrank();

        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.renameCharacter(0, "NewOwner");
        vm.stopPrank();
        assert(keccak256(bytes(draw.characterName(0))) == keccak256("Aa0Hero9Z1"));
        assert(seed.balanceOf(ALICE) == 1000 ether);
    }

    function testOnlyEquippedCharacterAndOneToTenAsciiAlphanumerics() public {
        _firstEquip(ALICE);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.renameCharacter(0, "");
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.renameCharacter(0, "12345678901");
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.renameCharacter(0, "Space Me");
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.renameCharacter(0, "No_Under");
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.renameCharacter(0, unicode"猫");
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.renameCharacter(0, "A\x00");
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.renameCharacter(12, "Different");
        home.unequip(AssetRegistry.Kind.Character);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.renameCharacter(0, "0");
        home.equip(AssetRegistry.Kind.Character, 0);
        draw.renameCharacter(0, "0");
        vm.stopPrank();
        assert(keccak256(bytes(draw.characterName(0))) == keccak256("0"));
    }

    function testPaidRenameNeedsCurrentNameApprovalAndExactQuote() public {
        _firstEquip(ALICE);
        address treasury = address(game.treasury());
        assert(draw.renameFee() == 100 ether);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.paidRename(0, "Rin", 100 ether);
        draw.renameCharacter(0, "Rin");
        uint256 prior = home.characters().outflow(ALICE, 0);
        vm.expectRevert();
        draw.paidRename(0, "New", 100 ether);
        seed.approve(address(draw), 125 ether);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.paidRename(0, "Rin", 100 ether);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.paidRename(0, "Rin!", 100 ether);
        vm.stopPrank();
        draw.setRenameFee(125 ether);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.StaleQuote.selector);
        draw.paidRename(0, "New", 100 ether);
        assert(home.characters().outflow(ALICE, 0) == prior);
        assert(seed.balanceOf(ALICE) == 1000 ether && seed.balanceOf(treasury) == 0);
        draw.paidRename(0, "rin", 125 ether);
        vm.stopPrank();
        assert(keccak256(bytes(draw.characterName(0))) == keccak256("rin"));
        assert(home.characters().outflow(ALICE, 0) == prior + 1);
        assert(seed.balanceOf(ALICE) == 875 ether && seed.balanceOf(treasury) == 125 ether);
        assert(seed.balanceOf(address(draw)) == 0 && seed.allowance(ALICE, address(draw)) == 0);
    }

    function testDisabledPaidRenameLeavesFreeRightAndNewOwnerMustEquip() public {
        _firstEquip(ALICE);
        _firstEquip(BOB);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.setRenameFee(1);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.setRenameFee(10_001 ether);
        draw.setRenameFee(10_000 ether);
        draw.setRenameFee(0);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.setRenameFee(1 ether);
        draw.renameCharacter(0, "Old");
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.paidRename(0, "New", 0);
        home.characters().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        draw.setRenameFee(1 ether);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.paidRename(0, "New", 1 ether);
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(draw), 2 ether);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.paidRename(0, "New", 1 ether);
        home.equip(AssetRegistry.Kind.Character, 0);
        draw.paidRename(0, "New", 1 ether);
        draw.paidRename(0, "New2", 1 ether);
        vm.stopPrank();
        assert(keccak256(bytes(draw.characterName(0))) == keccak256("New2"));
        assert(seed.balanceOf(BOB) == 998 ether && seed.balanceOf(address(game.treasury())) == 2 ether);
    }

    function testTwoDeferredAwardsCanBeClaimedOneAtATime() public {
        _draw(BOB, Genesis.Category.Character, 0);
        vm.startPrank(BOB);
        home.characters().transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        shop.pool().withdraw(address(seed), address(this), seed.availableReserve());
        assert(_firstEquip(ALICE) == 12);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.equip(AssetRegistry.Kind.Character, 12);
        draw.renameCharacter(12, "Pending");
        vm.stopPrank();
        assert(draw.pendingGrant(ALICE) == 2000 ether && seed.balanceOf(ALICE) == 0);

        for (uint256 i; i < 2; ++i) {
            seed.transfer(address(shop.pool()), 1000 ether);
            vm.startPrank(ALICE);
            draw.claimGrant();
            vm.stopPrank();
            assert(draw.pendingGrant(ALICE) == (1 - i) * 1000 ether);
            assert(seed.balanceOf(ALICE) == (i + 1) * 1000 ether);
            assert(seed.availableReserve() == 0);
        }
    }
}

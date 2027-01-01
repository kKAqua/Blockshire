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
        assert(seed.balanceOf(ALICE) == 0);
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
        _fundedEquip(ALICE);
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
        _fundedEquip(BOB);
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

    function testMultipleNewCharactersNeverMoveMoney() public {
        uint256 reserveBefore = seed.availableReserve();
        _draw(BOB, Genesis.Category.Character, 0);
        vm.startPrank(BOB);
        home.characters().transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        assert(_firstEquip(ALICE) == 12);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.equip(AssetRegistry.Kind.Character, 12);
        draw.renameCharacter(12, "Forest");
        vm.stopPrank();
        assert(draw.everEquipped(0) && draw.everEquipped(12));
        assert(seed.balanceOf(ALICE) == 0 && seed.availableReserve() == reserveBefore);
    }
}

interface IStarterClock {
    function warp(uint256 time) external;
    function getBlockTimestamp() external view returns (uint256);
}

contract StarterPlantingTest is EconomyFixture {
    PaidDraw private draw;
    IStarterClock private constant clock = IStarterClock(address(vm));

    function _beforeOpen() internal override {
        _configureRound(100);
        draw = game.paidDraw();
    }

    function _economyHome() internal pure override returns (string memory) {
        return "Fixtures.sol:BaselineHomestead";
    }

    function _start(uint8 region) private {
        _firstEquip(ALICE);
        (address player,,,,bool assigned) = draw.starterPlanting(0);
        assert(player == ALICE && !assigned && !home.canPlay(ALICE));
        _draw(ALICE, Genesis.Category.Farm, region == 0 ? 0 : region == 1 ? 34 : 67);
        _draw(ALICE, Genesis.Category.House, 0);
        vm.startPrank(ALICE);
        assert(game.farms().designOf(0) == region);
        home.equip(AssetRegistry.Kind.Farm, 0);
        vm.expectRevert();
        home.plant(0, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        wild.workshop().claimTool(7006);
        vm.stopPrank();
    }

    function testFuzzStarterOnlySpendsOnValidSow(uint8 region) public {
        region %= 3;
        _start(region);
        uint8 crop = region == 0 ? 0 : region == 1 ? 7 : 2;
        uint8 count = region == 0 ? 6 : region == 1 ? 4 : 3;
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.usePlanting(ALICE, 0, 0, crop, region + 1);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.resolvePlanting(ALICE, 0, 0, false);
        vm.startPrank(ALICE);
        vm.expectRevert();
        home.plant(0, 1);
        vm.expectRevert();
        home.plant(1, crop);
        (,,,,bool assigned) = draw.starterPlanting(0);
        assert(!assigned);
        home.plant(0, crop);
        vm.expectRevert();
        home.plant(0, crop);
        vm.stopPrank();
        (address player,uint256 farm,uint8 planted,uint8 left,bool bound) = draw.starterPlanting(0);
        assert(bound && player == ALICE && farm == 0 && planted == crop && left == count - 1);
        assert(items.balanceOf(ALICE, 3000 + uint256(crop)) == 0 && seed.balanceOf(ALICE) == 0);
        home.balanceRules().setStarterCounts(1, 1, 1, 0);
        (,,,uint8 afterChange,) = draw.starterPlanting(0);
        assert(left == afterChange);
    }

    function _failOne() private {
        home.plant(0, 0);
        clock.warp(clock.getBlockTimestamp() + 1 days);
        home.harvest(0);
        assert(items.balanceOf(ALICE, 4000) == 0);
    }

    function testOneSuccessfulHarvestDisablesRecovery() public {
        _start(0);
        home.balanceRules().setStarterCounts(1, 4, 3, 0);
        vm.startPrank(ALICE);
        home.plant(0, 0);
        clock.warp(clock.getBlockTimestamp() + 2000);
        home.harvest(0);
        (,uint8 pending,bool harvested,bool used) = draw.starterRecovery(0);
        assert(!used && harvested && pending == 0 && items.balanceOf(ALICE, 4000) > 0);
        vm.expectRevert();
        home.plant(0, 0);
        vm.stopPrank();
    }

    function testOneRetryOnlyAfterAllInitialSeedsFailed() public {
        _start(0);
        home.balanceRules().setStarterCounts(2, 4, 3, 0);
        vm.startPrank(ALICE);
        _failOne();
        _failOne();
        (,uint8 pending,bool harvested,bool used) = draw.starterRecovery(0);
        assert(!used && !harvested && pending == 0);
        _failOne();
        (,,,used) = draw.starterRecovery(0);
        assert(used);
        vm.expectRevert();
        home.plant(0, 0);
        vm.stopPrank();
    }

    function testRetryExpiresAtSevenRealDaysEvenAtHundredTimesSpeed() public {
        _start(0);
        home.balanceRules().setStarterCounts(1, 4, 3, 0);
        uint256 start = clock.getBlockTimestamp();
        vm.startPrank(ALICE);
        _failOne();
        (uint64 expires,,,) = draw.starterRecovery(0);
        assert(expires == start + 7 days);
        clock.warp(expires);
        vm.expectRevert();
        home.plant(0, 0);
        vm.stopPrank();
    }

    function testBuyerCannotSpendTheOriginalPlayersStarterEvenWithSameFarmAndHouse() public {
        _start(0);
        vm.startPrank(ALICE);
        _failOne();
        game.characters().transferFrom(ALICE, BOB, 0);
        game.farms().transferFrom(ALICE, BOB, 0);
        game.houses().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        assert(home.canPlay(BOB));
        draw.renameCharacter(0, "NewOwner");
        vm.expectRevert();
        home.plant(0, 0);
        vm.stopPrank();
        (address player,,,uint8 left,) = draw.starterPlanting(0);
        assert(player == ALICE && left == 5);
    }
}

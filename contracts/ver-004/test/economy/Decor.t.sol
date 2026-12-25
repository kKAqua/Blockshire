// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WardrobeFixture, CharacterOnlyWallet} from "./Wardrobe.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {PropertyCollection} from "../../src/GenesisAssets.sol";
import {Wardrobe} from "../../src/Wardrobe.sol";

contract PlazaShopsTest is WardrobeFixture {
    function testTwoShopWindowsPayExactlyToTreasuryWithNoSeedIssuance() public {
        _starter();
        _earn(ALICE, 100 ether);
        room.configure(101, 15, 3, true);
        room.configure(1002, 35, 1, true);
        address treasury = address(game.treasury());
        uint256 before = seed.balanceOf(treasury);
        uint256 supply = seed.totalSupply();
        vm.startPrank(ALICE);
        seed.approve(address(room), 50 ether);
        room.buy(101, 15);
        room.buy(1002, 35);
        vm.stopPrank();
        assert(seed.balanceOf(treasury) == before + 50 ether && seed.totalSupply() == supply);
        assert(seed.balanceOf(ALICE) == 50 ether && seed.allowance(ALICE, address(room)) == 0);
        _stock(ALICE, 101, 1, 0);
        _stock(ALICE, 1002, 1, 0);
        assert(bytes(room.uri(1002)).length > 120);
        vm.startPrank(ALICE);
        Wardrobe.Look memory next = room.look(0);
        next.headwear = 1;
        room.save(0, next, 0);
        vm.stopPrank();
        _stock(ALICE, 101, 1, 1);
    }

    function testAdminTermsStalePriceSoldOutDelistingAndPause() public {
        _bind();
        _earn(ALICE, 100 ether);
        vm.expectRevert(Wardrobe.InvalidTerms.selector);
        room.configure(1000, 1, 1, true);
        vm.expectRevert(Wardrobe.InvalidTerms.selector);
        room.configure(1256, 1, 1, true);
        vm.expectRevert(Wardrobe.InvalidTerms.selector);
        room.configure(1255, 0, 1, true);
        vm.expectRevert(Wardrobe.InvalidTerms.selector);
        room.configure(1255, 1, 0, true);
        room.configure(1255, 20, 2, true);
        vm.startPrank(ALICE);
        vm.expectRevert(Wardrobe.Unauthorized.selector);
        room.configure(1255, 1, 3, true);
        vm.expectRevert(Wardrobe.Unavailable.selector);
        room.buy(1003, 1);
        vm.expectRevert();
        room.buy(1255, 20);
        seed.approve(address(room), 100 ether);
        vm.expectRevert(Wardrobe.Stale.selector);
        room.buy(1255, 19);
        room.buy(1255, 20);
        vm.stopPrank();
        room.configure(1255, 30, 2, false);
        vm.startPrank(ALICE);
        vm.expectRevert(Wardrobe.Unavailable.selector);
        room.buy(1255, 30);
        vm.stopPrank();
        room.configure(1255, 30, 2, true);
        game.policy().setPaused(4, true);
        vm.startPrank(ALICE);
        vm.expectRevert();
        room.buy(1255, 30);
        vm.stopPrank();
        game.policy().setPaused(4, false);
        vm.startPrank(ALICE);
        room.buy(1255, 30);
        vm.expectRevert(Wardrobe.Unavailable.selector);
        room.buy(1255, 30);
        vm.stopPrank();
        vm.expectRevert(Wardrobe.InvalidTerms.selector);
        room.configure(1255, 10, 1, true);
        (, , uint64 sold,) = room.listings(1255);
        assert(sold == 2 && seed.balanceOf(ALICE) == 50 ether);
        _stock(ALICE, 1255, 2, 0);
    }

    function testUnsafeReceiverRevertsPaymentAndSaleQuota() public {
        _bind();
        address wallet = address(new CharacterOnlyWallet());
        room.configure(1003, 10, 1, true);
        _earn(wallet, 10 ether);
        vm.startPrank(wallet);
        seed.approve(address(room), 10 ether);
        vm.expectRevert(Wardrobe.Unauthorized.selector);
        room.buy(1003, 10);
        vm.stopPrank();
        _activate(wallet);
        vm.startPrank(wallet);
        vm.expectRevert();
        room.buy(1003, 10);
        vm.stopPrank();
        (, , uint64 sold,) = room.listings(1003);
        assert(sold == 0 && seed.balanceOf(wallet) == 10 ether && seed.allowance(wallet, address(room)) == 10 ether);
    }
}

contract DecorLayoutTest is WardrobeFixture {
    function _cabin(address player) private returns (uint256 house) {
        _draw(player, Genesis.Category.Character, 0);
        _draw(player, Genesis.Category.House, 0);
        (,,,,, house) = game.draws(game.requestOf(player, Genesis.Category.House));
        assert(uint32(house) == 0);
    }

    function testOnlyOwnerCanSaveAndStarterFixturesAreNotNfts() public {
        _bind();
        uint256 house = _cabin(ALICE);
        uint32[] memory props = new uint32[](2);
        props[0] = 0x80000001 | (228 << 8) | (210 << 18);
        props[1] = 0xc0000002 | (335 << 8) | (217 << 18);
        vm.startPrank(BOB);
        vm.expectRevert(Wardrobe.Unauthorized.selector);
        room.arrange(house, props, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        room.arrange(house, props, 0);
        vm.expectRevert(Wardrobe.Stale.selector);
        room.arrange(house, props, 0);
        vm.stopPrank();
        (uint256 version, uint32[] memory shown) = room.layout(house);
        assert(version == 1 && keccak256(abi.encode(props)) == keccak256(abi.encode(shown)));
        _stock(ALICE, 1001, 0, 0);
        _stock(ALICE, 1002, 0, 0);
        vm.startPrank(ALICE);
        props[0] = props[1];
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(house, props, 1);
        props[0] = 0x80000003;
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(house, props, 1);
        props[0] = 0x88000001;
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(house, props, 1);
        props[0] = 0x80000001 | (768 << 8);
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(house, props, 1);
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(house, new uint32[](65), 1);
        room.arrange(house, new uint32[](0), 1);
        vm.stopPrank();
        (version, shown) = room.layout(house);
        assert(version == 2 && shown.length == 0);
    }

    function testLegacyAndFourFacingPiecesShareOneRevisionAndInventory() public {
        _bind();
        uint256 house = _cabin(ALICE);
        room.mint(ALICE, 1003, 4);
        uint32[] memory props = new uint32[](6);
        props[0] = 0x80000001 | (767 << 8) | (511 << 18); // legacy bed
        props[1] = 0xc0000002 | (991 << 8) | (511 << 18); // rear wardrobe
        for (uint32 turn; turn < 4; ++turn) {
            props[2 + turn] = 3 | ((800 + turn) << 8) | (95 << 18) | ((turn >> 1) << 26) | ((turn & 1) << 30);
        }
        vm.startPrank(ALICE);
        room.arrange(house, props, 0);
        (uint256 version, uint32[] memory shown) = room.layout(house);
        assert(version == 1 && keccak256(abi.encode(props)) == keccak256(abi.encode(shown)));
        _stock(ALICE, 1003, 4, 4);
        // Both reserved ranges must fail without changing the approved layout.
        uint32[4] memory reserved = [uint32(768), 799, 992, 1023];
        for (uint256 i; i < reserved.length; ++i) {
            props[1] = 0xc0000002 | (reserved[i] << 8) | (511 << 18);
            vm.expectRevert(Wardrobe.InvalidPlacement.selector);
            room.arrange(house, props, version);
        }
        props[1] = 0xc0000001 | (800 << 8) | (256 << 18);
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(house, props, version); // Same free bed, different encoding
        (uint256 current, uint32[] memory unchanged) = room.layout(house);
        assert(current == version && keccak256(abi.encode(unchanged)) == keccak256(abi.encode(shown)));
        room.arrange(house, new uint32[](0), current);
        _stock(ALICE, 1003, 4, 0);
        vm.stopPrank();
    }

    function testVillaAndTreehouseRoomBoundsAndFullLayout() public {
        _bind();
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 70);
        _draw(BOB, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.House, 95);
        PropertyCollection houses = game.houses();
        assert(houses.ownerOf(1) == ALICE && houses.ownerOf(2) == BOB);
        uint32[] memory props = new uint32[](2);
        props[0] = 0x90000001;
        props[1] = 0xd0000002;
        vm.startPrank(ALICE);
        room.arrange(1, props, 0);
        props[1] = 0xd8000002;
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(1, props, 1);
        vm.stopPrank();
        room.mint(BOB, 1255, 62);
        props = new uint32[](64);
        props[0] = 0x98000001;
        props[1] = 0xd8000002;
        for (uint32 i = 2; i < 64; ++i) props[i] = (i << 8) | (511 << 18) | (4 << 27) | 255;
        vm.startPrank(BOB);
        room.arrange(2, props, 0);
        _stock(BOB, 1255, 62, 62);
        (uint256 version, uint32[] memory shown) = room.layout(2);
        assert(version == 1 && keccak256(abi.encode(props)) == keccak256(abi.encode(shown)));
        props[0] = 0x90000001;
        vm.expectRevert(Wardrobe.InvalidPlacement.selector);
        room.arrange(2, props, 1);
        room.arrange(2, new uint32[](0), 1);
        _stock(BOB, 1255, 62, 0);
        vm.stopPrank();
    }

    function testCannotDuplicateCopiesAcrossHousesAndTransferReleasesOnlyDepartedScene() public {
        _bind();
        uint256 first = _cabin(ALICE);
        uint256 second = _cabin(BOB);
        assert(first != second);
        PropertyCollection houses = game.houses();
        vm.startPrank(BOB);
        houses.transferFrom(BOB, ALICE, second);
        vm.stopPrank();
        room.mint(ALICE, 1003, 2);
        uint32[] memory props = new uint32[](2);
        props[0] = 3 | (220 << 8);
        props[1] = 3 | (350 << 8);
        vm.startPrank(ALICE);
        room.arrange(first, props, 0);
        vm.expectRevert(Wardrobe.Unavailable.selector);
        room.arrange(second, props, 0);
        vm.expectRevert(Wardrobe.Unavailable.selector);
        room.safeTransferFrom(ALICE, BOB, 1003, 1, "");
        props[1] = 0x80000002;
        room.arrange(first, props, 1);
        room.arrange(second, props, 0);
        _stock(ALICE, 1003, 2, 2);
        houses.transferFrom(ALICE, BOB, first);
        _stock(ALICE, 1003, 2, 1);
        room.safeTransferFrom(ALICE, BOB, 1003, 1, "");
        vm.stopPrank();
        (uint256 version, uint32[] memory shown) = room.layout(first);
        assert(version == 0 && shown.length == 0);
        vm.startPrank(BOB);
        room.arrange(first, props, 0);
        _stock(BOB, 1003, 1, 1);
        houses.transferFrom(BOB, ALICE, first);
        vm.stopPrank();
        (version, shown) = room.layout(first);
        assert(version == 0 && shown.length == 0);
        _stock(BOB, 1003, 1, 0);
        _stock(ALICE, 1003, 1, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(Wardrobe.Unavailable.selector);
        room.arrange(first, props, 0);
        room.arrange(second, new uint32[](0), 1);
        room.arrange(first, props, 0);
        vm.stopPrank();
        _stock(ALICE, 1003, 1, 1);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WardrobeFixture, CharacterOnlyWallet} from "./Wardrobe.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {PropertyCollection} from "../../src/GenesisAssets.sol";
import {ShopCollection} from "../../src/ShopCollection.sol";
import {Apparel} from "../../src/Apparel.sol";
import {Furniture} from "../../src/Furniture.sol";
import {WishingPool} from "../../src/WishingPool.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {EconomyFixture} from "./Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {VillageEconomy} from "../../src/VillageEconomy.sol";

abstract contract FurnitureFixture is WardrobeFixture {
    uint32 internal constant BOUND = 1 << 31;
    uint32 internal constant BED = 2189646849;
    uint32 internal constant CLOSET = 2181264898;

    function _copies(address player, uint256 item, uint256 owned, uint256 placed) internal view {
        assert(decor.balanceOf(player, item) == owned && decor.worn(player, item) == placed);
    }

    function _house(address player, uint256 word) internal returns (uint256 id) {
        _draw(player, Genesis.Category.Character, 0);
        _draw(player, Genesis.Category.House, word);
        (,,,,, id) = game.draws(game.requestOf(player, Genesis.Category.House));
    }
}

contract PlazaShopsTest is FurnitureFixture {
    function testIndependentCollectionsRejectEachOthersCatalogAndApprovals() public {
        _starter();
        vm.expectRevert();
        room.mint(ALICE, 1001, 1);
        vm.expectRevert();
        decor.mint(ALICE, 1, 1);
        vm.expectRevert();
        decor.mint(ALICE, 105, 1);
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        room.configure(1003, 1, 1, true);
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        decor.configure(101, 1, 1, true);
        vm.startPrank(ALICE);
        room.setApprovalForAll(BOB, true);
        assert(!decor.isApprovedForAll(ALICE, BOB));
        vm.stopPrank();
        _copies(ALICE, 3, 0, 0);
        _stock(ALICE, 1002, 0, 0);
    }

    function testTwoShopWindowsPayExactlyToTreasuryWithNoSeedIssuance() public {
        _starter();
        _earn(ALICE, 100 ether);
        room.configure(101, 15, 3, true);
        decor.configure(1002, 35, 1, true);
        address treasury = address(game.treasury());
        uint256 before = seed.balanceOf(treasury);
        uint256 supply = seed.totalSupply();
        vm.startPrank(ALICE);
        seed.approve(address(room), 15 ether);
        seed.approve(address(decor), 35 ether);
        room.buy(101, 15);
        decor.buy(1002, 35);
        vm.stopPrank();
        assert(seed.balanceOf(treasury) == before + 50 ether && seed.totalSupply() == supply);
        assert(seed.balanceOf(ALICE) == 50 ether && seed.allowance(ALICE, address(room)) == 0);
        _stock(ALICE, 101, 1, 0);
        _copies(ALICE, 1002, 2, 1);
        assert(seed.allowance(ALICE, address(decor)) == 0);
        (, , uint64 sold,) = decor.listings(1002);
        assert(sold == 1); // Free starter wardrobe did not use a sale.
        assert(bytes(decor.uri(1002)).length > 120);
        vm.startPrank(ALICE);
        Apparel.Look memory next = room.look(0);
        next.headwear = 1;
        room.save(0, next, 0);
        vm.stopPrank();
        _stock(ALICE, 101, 1, 1);
    }

    function testAdminTermsStalePriceSoldOutDelistingAndPause() public {
        _bind();
        decor.catalog().register(5,255,3,"Nightstand","");
        _earn(ALICE, 100 ether);
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        decor.configure(1000, 1, 1, true);
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        decor.configure(1256, 1, 1, true);
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        decor.configure(1255, 0, 1, true);
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        decor.configure(1255, 1, 0, true);
        decor.configure(1255, 20, 2, true);
        vm.startPrank(ALICE);
        vm.expectRevert(ShopCollection.Unauthorized.selector);
        decor.configure(1255, 1, 3, true);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        decor.buy(1003, 1);
        vm.expectRevert();
        decor.buy(1255, 20);
        seed.approve(address(decor), 100 ether);
        vm.expectRevert(ShopCollection.Stale.selector);
        decor.buy(1255, 19);
        decor.buy(1255, 20);
        vm.stopPrank();
        decor.configure(1255, 30, 2, false);
        vm.startPrank(ALICE);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        decor.buy(1255, 30);
        vm.stopPrank();
        decor.configure(1255, 30, 2, true);
        game.policy().setPaused(4, true);
        vm.startPrank(ALICE);
        vm.expectRevert();
        decor.buy(1255, 30);
        vm.stopPrank();
        game.policy().setPaused(4, false);
        vm.startPrank(ALICE);
        decor.buy(1255, 30);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        decor.buy(1255, 30);
        vm.stopPrank();
        vm.expectRevert(ShopCollection.InvalidTerms.selector);
        decor.configure(1255, 10, 1, true);
        (, , uint64 sold,) = decor.listings(1255);
        assert(sold == 2 && seed.balanceOf(ALICE) == 50 ether);
        _copies(ALICE, 1255, 2, 0);
    }

    function testUnsafeReceiverRevertsPaymentAndSaleQuota() public {
        _bind();
        address wallet = address(new CharacterOnlyWallet());
        decor.configure(1003, 10, 1, true);
        _earn(wallet, 10 ether);
        vm.startPrank(wallet);
        seed.approve(address(decor), 10 ether);
        vm.expectRevert(ShopCollection.Unauthorized.selector);
        decor.buy(1003, 10);
        vm.stopPrank();
        _activate(wallet);
        vm.startPrank(wallet);
        vm.expectRevert();
        decor.buy(1003, 10);
        vm.stopPrank();
        (, , uint64 sold,) = decor.listings(1003);
        assert(sold == 0 && seed.balanceOf(wallet) == 10 ether && seed.allowance(wallet, address(decor)) == 10 ether);
    }
}

contract DecorLayoutTest is FurnitureFixture {
    function _initial(uint256 id, address who, uint32 bed, uint32 closet) private view {
        (uint256 version, uint32[] memory props) = decor.layout(id);
        assert(decor.issued(id) && version == 1 && props.length == 2);
        assert(props[0] == bed && props[1] == closet);
        _copies(who, 1000 + uint256(uint8(bed)), 1, 1);
        _copies(who, 1002, 1, 1);
    }

    function testCabinZeroRealBoundStarterItemsOnlyOwnerMayArrangeAndNoFreeProps() public {
        _bind();
        uint256 id = _house(ALICE, 0);
        assert(id == 0);
        _initial(id, ALICE, BED, CLOSET);
        PropertyCollection houses = game.houses();
        (, uint32[] memory props) = decor.layout(id);
        vm.startPrank(ALICE);
        houses.approve(BOB, id);
        decor.setApprovalForAll(BOB, true);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        decor.transition(ALICE, BOB, id);
        vm.expectRevert();
        houses.interiorChanged(id);
        vm.expectRevert();
        decor.arrange(id, props, 1);
        vm.expectRevert();
        decor.safeTransferFrom(ALICE, BOB, 1001, 1, "");
        vm.stopPrank();
        vm.startPrank(ALICE);
        vm.expectRevert();
        decor.claim(id);
        props[0] = CLOSET;
        vm.expectRevert();
        decor.arrange(id, props, 1);
        props[0] = BED + 2; // A binding flag alone cannot create a new nightstand.
        vm.expectRevert();
        decor.arrange(id, props, 1);
        vm.expectRevert();
        decor.arrange(id, new uint32[](65), 1);
        props[0] = BED ^ BOUND;
        decor.arrange(id, props, 1);
        (, uint32[] memory normalized) = decor.layout(id);
        assert(normalized[0] == BED && normalized[1] == CLOSET);
        vm.expectRevert(ShopCollection.Stale.selector);
        decor.arrange(id, props, 1);
        vm.expectRevert();
        decor.safeTransferFrom(ALICE, BOB, 1001, 1, "");
        decor.arrange(id, new uint32[](0), 2);
        decor.safeTransferFrom(ALICE, BOB, 1001, 1, "");
        vm.stopPrank();
        (uint256 version, uint32[] memory shown) = decor.layout(id);
        assert(version == 3 && shown.length == 0);
        _copies(ALICE, 1001, 0, 0);
        _copies(ALICE, 1002, 1, 0);
        _copies(BOB, 1001, 1, 0);
    }

    function testFourFacingsPackedWithBindingAndInvalidWordsRollback() public {
        _starter();
        decor.mint(ALICE, 1003, 4);
        uint32[] memory props = new uint32[](4);
        for (uint32 turn; turn < 4; ++turn) {
            props[turn] = 3 | ((800 + turn) << 8) | (95 << 18) | ((turn >> 1) << 26) | ((turn & 1) << 30) | BOUND;
        }
        vm.startPrank(ALICE);
        decor.arrange(0, props, 1);
        (uint256 version, uint32[] memory shown) = decor.layout(0);
        assert(version == 2 && keccak256(abi.encode(props)) == keccak256(abi.encode(shown)));
        _copies(ALICE, 1003, 4, 4);
        uint32[4] memory reserved = [uint32(768), 799, 992, 1023];
        for (uint256 i; i < reserved.length; ++i) {
            props[1] = BOUND | 3 | (reserved[i] << 8) | (95 << 18);
            vm.expectRevert();
            decor.arrange(0, props, version);
        }
        props[1] = BED | (1 << 27); // Cabin has no second room.
        vm.expectRevert();
        decor.arrange(0, props, version);
        (uint256 current, uint32[] memory unchanged) = decor.layout(0);
        assert(current == version && keccak256(abi.encode(unchanged)) == keccak256(abi.encode(shown)));
        game.houses().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        (, uint32[] memory received) = decor.layout(0);
        assert(keccak256(abi.encode(received)) == keccak256(abi.encode(shown)));
        _copies(ALICE, 1003, 0, 0);
        _copies(BOB, 1003, 4, 4);
    }

    function testVillaAndTreehouseStarterBedsRoomBoundsAndFullHouse() public {
        _bind();
        decor.catalog().register(5,255,3,"Nightstand","");
        uint256 villa = _house(ALICE, 70);
        uint256 tree = _house(BOB, 95);
        assert(villa == 0 && tree == 1 && game.houses().designOf(villa) == 1 && game.houses().designOf(tree) == 2);
        _initial(villa, ALICE, 2458080785, 3593694722);
        _initial(tree, BOB, 2594418209, 3734226434);
        (, uint32[] memory villaItems) = decor.layout(villa);
        villaItems[0] |= 1 << 27;
        vm.startPrank(ALICE);
        vm.expectRevert();
        decor.arrange(villa, villaItems, 1);
        villaItems[0] &= ~(uint32(7) << 27); // The bed cannot move to the living room.
        vm.expectRevert();
        decor.arrange(villa, villaItems, 1);
        vm.stopPrank();

        decor.mint(BOB, 1255, 62);
        uint32[] memory props = new uint32[](64);
        props[0] = 2594418209;
        props[1] = 3734226434;
        for (uint32 i = 2; i < 64; ++i) props[i] = BOUND | ((800 + i) << 8) | (90 << 18) | (4 << 27) | 255;
        vm.startPrank(BOB);
        decor.arrange(tree, props, 1);
        _copies(BOB, 1255, 62, 62);
        (uint256 version, uint32[] memory shown) = decor.layout(tree);
        assert(version == 2 && keccak256(abi.encode(props)) == keccak256(abi.encode(shown)));
        props[2] |= 1 << 27;
        vm.expectRevert();
        decor.arrange(tree, props, 2);
        game.houses().transferFrom(BOB, ALICE, tree);
        vm.stopPrank();
        _copies(BOB, 1255, 0, 0);
        _copies(ALICE, 1255, 62, 62);
        _copies(ALICE, 1002, 2, 2);
    }
}

contract FurnitureCatalogTest is FurnitureFixture {
    function testEveryPublishedDesignAutoBindsTravelsAndCanBePickedUp() public {
        _starter();
        PropertyCollection houses = game.houses();
        uint32[] memory props = new uint32[](64);
        for (uint32 i; i < 64; ++i) {
            if (i >= 2) decor.mint(ALICE, 1001 + i, 1);
            props[i] = (i + 1) | ((800 + i) << 8) | (100 << 18) | (((i >> 1) & 1) << 26)
                | ((i & 1) << 30) | BOUND;
        }
        vm.startPrank(ALICE);
        decor.arrange(0, props, 1);
        houses.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        (uint256 revision, uint32[] memory shown) = decor.layout(0);
        assert(keccak256(abi.encode(shown)) == keccak256(abi.encode(props)));
        for (uint256 i; i < 64; ++i) {
            _copies(ALICE, 1001 + i, 0, 0);
            _copies(BOB, 1001 + i, 1, 1);
            props[i] ^= BOUND;
        }
        vm.startPrank(BOB);
        decor.arrange(0, props, revision);
        (revision, shown) = decor.layout(0);
        assert(shown.length == 64);
        for (uint256 i; i < 64; ++i) {
            assert(shown[i] == (props[i] | BOUND));
            _copies(BOB, 1001 + i, 1, 1);
        }
        decor.arrange(0, new uint32[](0), revision);
        houses.transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        (, shown) = decor.layout(0);
        assert(shown.length == 0 && !decor.hasBed(0) && !decor.hasWardrobe(ALICE));
        for (uint256 i; i < 64; ++i) {
            _copies(ALICE, 1001 + i, 0, 0);
            _copies(BOB, 1001 + i, 1, 0);
        }
    }
}

contract DecorTransferTest is FurnitureFixture {
    function testStarterAndSavedLayoutsSurviveConsecutiveTransfers() public {
        _starter();
        PropertyCollection houses = game.houses();
        (, uint32[] memory original) = decor.layout(0);
        vm.startPrank(ALICE);
        houses.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        (uint256 revision, uint32[] memory shown) = decor.layout(0);
        assert(revision == 2 && decor.hasBed(0) && keccak256(abi.encode(shown)) == keccak256(abi.encode(original)));
        vm.startPrank(BOB);
        houses.transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        (revision, shown) = decor.layout(0);
        assert(revision == 3 && decor.hasBed(0) && keccak256(abi.encode(shown)) == keccak256(abi.encode(original)));
        _copies(ALICE, 1001, 1, 1);
        _copies(ALICE, 1002, 1, 1);
        _copies(BOB, 1001, 0, 0);
        _copies(BOB, 1002, 0, 0);
    }

    function testIdenticalSkuPerCopyPickupAndFullHouseIdIsolation() public {
        _bind();
        uint256 first = _house(ALICE, 0);
        uint256 second = _house(BOB, 0);
        assert(first == 0 && second == 1 && game.houses().designOf(second) == 0);
        PropertyCollection houses = game.houses();
        vm.startPrank(BOB);
        houses.transferFrom(BOB, ALICE, second);
        vm.stopPrank();
        _copies(ALICE, 1002, 2, 2);
        decor.mint(ALICE, 1003, 2);
        uint32[] memory props = new uint32[](2);
        props[0] = BED + 2;
        props[1] = (CLOSET ^ BOUND) + 1;
        (uint256 version,) = decor.layout(second);
        vm.startPrank(ALICE);
        decor.arrange(first, props, 1);
        _copies(ALICE, 1002, 2, 1);
        vm.expectRevert();
        decor.arrange(second, props, version);
        _copies(ALICE, 1003, 2, 2);
        (uint256 current, uint32[] memory placed) = decor.layout(first);
        assert(placed[1] == (props[1] | BOUND));
        uint32[] memory remaining = new uint32[](1);
        remaining[0] = props[0];
        decor.arrange(first, remaining, current);
        _copies(ALICE, 1003, 2, 1);
        houses.transferFrom(ALICE, BOB, first);
        vm.stopPrank();
        _copies(ALICE, 1003, 1, 0);
        _copies(BOB, 1003, 1, 1);
        _copies(ALICE, 1002, 2, 1);
        (, uint32[] memory shown) = decor.layout(first);
        assert(shown.length == 1 && shown[0] == props[0]);
        vm.startPrank(ALICE);
        decor.safeTransferFrom(ALICE, BOB, 1003, 1, "");
        vm.stopPrank();
        vm.startPrank(BOB);
        houses.safeTransferFrom(BOB, ALICE, first);
        vm.stopPrank();
        _copies(BOB, 1003, 1, 0);
        _copies(ALICE, 1003, 1, 1);
        vm.startPrank(ALICE);
        vm.expectRevert();
        decor.claim(first);
        vm.stopPrank();
    }

    function testRotationAndPickupIndependentlyInvalidateHouseListing() public {
        _starter();
        _earn(BOB, 100 ether);
        PropertyCollection houses = game.houses();
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        uint64 expiry = uint64(block.number + 200);
        (, uint32[] memory props) = decor.layout(0);
        vm.startPrank(ALICE);
        houses.approve(address(market), 0);
        uint256 old = market.list(address(houses), 0, 1, 50 ether, expiry);
        props[0] ^= 1 << 30;
        decor.arrange(0, props, 1);
        assert(market.status(old) == Marketplace.Status.Moved);
        uint256 rotated = market.list(address(houses), 0, 1, 50 ether, expiry);
        uint32[] memory bedOnly = new uint32[](1);
        bedOnly[0] = props[0];
        decor.arrange(0, bedOnly, 2);
        assert(market.status(rotated) == Marketplace.Status.Moved);
        uint256 fresh = market.list(address(houses), 0, 1, 50 ether, expiry);
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 50 ether);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(old, 1, 50 ether, BOB);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(rotated, 1, 50 ether, BOB);
        market.buy(fresh, 1, 50 ether, BOB);
        vm.stopPrank();
        assert(houses.ownerOf(0) == BOB && market.status(fresh) == Marketplace.Status.Filled);
        assert(seed.balanceOf(ALICE) == 49 ether && seed.balanceOf(BOB) == 50 ether);
        _copies(ALICE, 1001, 0, 0);
        _copies(BOB, 1001, 1, 1);
        _copies(ALICE, 1002, 1, 0);
        _copies(BOB, 1002, 0, 0);
        (, uint32[] memory afterSale) = decor.layout(0);
        assert(afterSale.length == 1 && afterSale[0] == props[0]);
    }

    function testERC721OnlyWalletHasRecoverableClaimAndUnsafeRecipientRevertsEntireBundle() public {
        _bind();
        address wallet = address(new CharacterOnlyWallet());
        _activate(wallet);
        uint256 id = _house(wallet, 0);
        PropertyCollection houses = game.houses();
        assert(!decor.issued(id));
        vm.startPrank(wallet);
        vm.expectRevert();
        decor.claim(id);
        assert(!decor.issued(id));
        houses.safeTransferFrom(wallet, ALICE, id);
        vm.stopPrank();
        vm.startPrank(ALICE);
        decor.claim(id);
        vm.expectRevert();
        houses.safeTransferFrom(ALICE, wallet, id);
        vm.stopPrank();
        assert(houses.ownerOf(id) == ALICE && decor.issued(id));
        _copies(ALICE, 1001, 1, 1);
        _copies(ALICE, 1002, 1, 1);
        (uint256 revision,) = decor.layout(id);
        vm.startPrank(ALICE);
        decor.arrange(id, new uint32[](0), revision);
        houses.safeTransferFrom(ALICE, wallet, id);
        vm.stopPrank();
        vm.startPrank(wallet);
        vm.expectRevert();
        decor.claim(id);
        vm.stopPrank();
        _copies(ALICE, 1001, 1, 0);
        _copies(ALICE, 1002, 1, 0);
    }

    function testTreasuryReceivesBoundFurnitureOnlyAndAwardsTheBundleAsOneWish() public {
        _starter();
        _earn(BOB, 1 ether);
        address treasury = address(game.treasury());
        WishingPool well = WishingPool(game.wishingPool());
        decor.mint(ALICE, 1003, 1);
        vm.startPrank(ALICE);
        vm.expectRevert();
        decor.safeTransferFrom(ALICE, treasury, 1003, 1, "");
        game.houses().safeTransferFrom(ALICE, treasury, 0);
        vm.stopPrank();
        _copies(treasury, 1001, 1, 1);
        _copies(treasury, 1002, 1, 1);
        assert(well.available() == 1);
        vm.roll(game.activationBlock(BOB) + 27001);
        vm.startPrank(BOB);
        seed.approve(address(well), 1 ether);
        uint256 id = well.wish(1);
        vm.stopPrank();
        source.deliver(game, (1 << 255) | id, 0);
        if (well.resolved() < id) well.settle();
        if (well.unclaimed() != 0) well.claim(id);
        assert(game.houses().ownerOf(0) == BOB && well.available() == 0);
        _copies(BOB, 1001, 1, 1);
        _copies(BOB, 1002, 1, 1);
        _copies(treasury, 1001, 0, 0);
        _copies(treasury, 1002, 0, 0);
    }

    function testPrelinkHouseClaimBelongsOnlyToCurrentOwner() public {
        uint256 id = _house(ALICE, 0);
        _bind();
        PropertyCollection houses = game.houses();
        vm.startPrank(ALICE);
        houses.transferFrom(ALICE, BOB, id);
        vm.expectRevert();
        decor.claim(id);
        vm.stopPrank();
        vm.startPrank(BOB);
        decor.claim(id);
        vm.expectRevert();
        decor.claim(id);
        vm.stopPrank();
        _copies(BOB, 1001, 1, 1);
        _copies(BOB, 1002, 1, 1);
        _copies(ALICE, 1002, 0, 0);
    }
}

interface IShopClock {
    function warp(uint256 timestamp) external;
}

contract FurnitureActionsTest is EconomyFixture {
    MonetaryPolicy private ledger;
    VillageEconomy private village;
    Furniture private decor;
    Apparel private apparel;

    function _beforeGenesis() internal override {
        source.enableProductionSeed();
    }

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        _configureRound(1);
        ledger = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy", abi.encode(seed, shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
        village = ledger.village();
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        WishingPool well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
        decor = well.furniture();
        apparel = well.wardrobe();
    }

    function testShopReceiptsFundAllFiveBudgetsOnce() public {
        // Leave exactly 6, 3 and 1 SEED of room for the three public accounts.
        vm.startPrank(address(seed));
        ledger.spend(ALICE, 6 ether, true);
        vm.stopPrank();
        vm.startPrank(reserve);
        ledger.spend(ALICE, 3 ether, false);
        vm.stopPrank();
        ledger.fundEvent(ALICE, 1 ether, "event");
        ledger.withdrawOperations(ALICE, 90 ether, "fixture");
        assert(ledger.npc() == 199_000);
        _buyAndClose(7_500);
    }

    function testFullPublicBudgetsReturnShopOverflowToMarket() public {
        ledger.withdrawOperations(ALICE, 100 ether, "fixture");
        assert(ledger.npc() == 200_000);
        _buyAndClose(8_500);
    }

    function _buyAndClose(uint256 expectedMarketCents) private {
        uint256 ops = ledger.ops();
        uint256 supply = seed.totalSupply();
        address treasury = address(game.treasury());
        apparel.configure(101, 28, 1, true);
        decor.configure(1002, 72, 1, true);
        vm.startPrank(ALICE);
        seed.approve(address(apparel), 28 ether);
        seed.approve(address(decor), 72 ether);
        apparel.buy(101, 28);
        decor.buy(1002, 72);
        vm.stopPrank();
        assert(apparel.balanceOf(ALICE, 101) == 1 && decor.balanceOf(ALICE, 1002) == 1);
        assert(seed.balanceOf(ALICE) == 0 && seed.balanceOf(treasury) == 100 ether);
        assert(ledger.ops() == ops && seed.totalSupply() == supply);

        // Check the close, a repeated call, then a second UTC day without sales.
        for (uint256 i; i < 2; ++i) {
            IShopClock(address(vm)).warp((ledger.lastDay() + 1) * 1 days);
            ledger.settle();
            ledger.settle();
            assert(seed.balanceOf(treasury) == 0 && ledger.unallocated() == 0);
            assert(ledger.market() == expectedMarketCents && ledger.npc() == 200_000);
            assert(ledger.strategy() == 150_500 && ledger.ops() == ops + 500);
            assert(seed.totalSupply() == supply - 5 ether && ledger.issuedToday() == 0);
        }
    }

    function testStoredFurnitureDoesNotEnableActionsAndPlacedItemsAutoBind() public {
        _firstEquip(ALICE);
        _draw(ALICE, Genesis.Category.Farm, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        (, uint32[] memory props) = decor.layout(0);
        Apparel.Look memory next = apparel.look(0);
        next.iris = 3;
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        home.plant(0, 0);
        decor.arrange(0, new uint32[](0), 1);
        vm.expectRevert();
        village.sleep(0, 1);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        apparel.save(0, next, 0);

        uint32[] memory one = new uint32[](1);
        one[0] = props[1] ^ uint32(1 << 31);
        decor.arrange(0, one, 2);
        (, uint32[] memory placed) = decor.layout(0);
        assert(placed.length == 1 && placed[0] == props[1]);
        apparel.save(0, next, 0);
        vm.expectRevert();
        village.sleep(0, 1);

        one[0] = props[0] ^ uint32(1 << 31);
        decor.arrange(0, one, 3);
        (, placed) = decor.layout(0);
        assert(placed.length == 1 && placed[0] == props[0]);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        apparel.save(0, next, 1);
        village.sleep(0, 1);
        (,, bool sleeping,,,) = village.vitals(ALICE);
        assert(sleeping);
        decor.arrange(0, new uint32[](0), 4);
        (,, sleeping,,,) = village.vitals(ALICE);
        assert(!sleeping);
        vm.stopPrank();
    }
}
// Ver. 005 furniture binds on placement.

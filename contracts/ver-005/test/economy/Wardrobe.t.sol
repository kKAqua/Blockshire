// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./Economy.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {GenesisCharacters} from "../../src/GenesisAssets.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {Traits} from "../../src/Traits.sol";
import {ShopCollection} from "../../src/ShopCollection.sol";
import {Apparel} from "../../src/Apparel.sol";
import {Furniture} from "../../src/Furniture.sol";
import {WishingPool} from "../../src/WishingPool.sol";

contract CharacterOnlyWallet {
    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }
}

abstract contract WardrobeFixture is EconomyFixture {
    GenesisCharacters internal actors;
    Apparel internal room;
    Furniture internal decor;

    function _beforeOpen() internal override {
        _configureRound(1);
        actors = game.characters();
    }

    function _bind() internal {
        address furnitureAddr = vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game)));
        WishingPool well = WishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furnitureAddr)));
        game.bindWishingPool(address(well));
        room = well.wardrobe();
        decor = well.furniture();
        assert(address(room) != address(decor) && decor.supportsInterface(0xd9b67a26));
        assert(address(decor) == address(game.houses().furniture()));
        assert(address(game.farms().furniture()) == address(0));
        assert(address(room) == actors.wardrobe() && room.supportsInterface(0xd9b67a26));
        assert(address(room.game()) == address(game) && address(room.characters()) == address(actors));
    }

    // PlanFixture assigns founder #0 race 0. Keep the real draw and equipment hooks.
    function _starter() internal {
        _bind();
        assert(_firstEquip(ALICE) == 0);
        _draw(ALICE, Genesis.Category.House, 0);
        Apparel.Look memory start = room.look(0);
        assert(start.outfit == 3 && start.bindOutfit && start.headwear == 0 && !start.bindHeadwear);
        assert(start.hair == 3 && start.dye == 0x8d4d36 && start.iris == 1);
        assert(room.revision(0) == 0 && room.issued(0));
        _stock(ALICE, 3, 1, 1);
    }

    function _stock(address owner, uint256 item, uint256 balance, uint256 worn) internal view {
        assert(room.balanceOf(owner, item) == balance && room.worn(owner, item) == worn);
    }

    function _later(uint8 race) internal returns (uint256 id) {
        reg.setGeneration(CHARACTER, 2);
        reg.setDesignCapacity(CHARACTER, 1);
        Traits.Bonuses memory bonuses;
        reg.registerCharacter(2, 55, race, bonuses);
        _noCost(CHARACTER, 2, 55, 1, 1, false);
        vm.startPrank(ALICE);
        id = ctrl.mint(CHARACTER, 2, 55, 1);
        vm.stopPrank();
        assert(id == 13);
    }
}

contract WardrobeRulesTest is WardrobeFixture {
    function testOnlyRoundCanLinkAndOnlyAdminCanIssueValidItems() public {
        vm.expectRevert();
        actors.bindWardrobe(address(this));
        _starter();
        address pool = game.wishingPool();
        vm.expectRevert();
        game.bindWishingPool(pool);
        vm.startPrank(ALICE);
        vm.expectRevert();
        room.mint(ALICE, 1, 1);
        vm.expectRevert();
        actors.appearanceChanged(0);
        vm.expectRevert();
        room.transition(address(0), ALICE, 0);
        vm.stopPrank();
        vm.expectRevert();
        room.mint(ALICE, 0, 1);
        vm.expectRevert();
        room.mint(ALICE, 12, 1);
        vm.expectRevert();
        room.mint(ALICE, 100, 1);
        vm.expectRevert();
        room.mint(ALICE, 106, 1);
        room.mint(ALICE, 11, 2);
        room.mint(ALICE, 105, 1);
        _stock(ALICE, 11, 2, 0);
        _stock(ALICE, 105, 1, 0);
    }

    function testMissingItemsInvalidSlotsAndApprovalsDoNotGrantStylingRights() public {
        _starter();
        Apparel.Look memory next = room.look(0);
        vm.startPrank(ALICE);
        actors.approve(BOB, 0);
        room.setApprovalForAll(BOB, true);
        next.outfit = 2;
        vm.expectRevert();
        room.save(0, next, 0);
        next.outfit = 3;
        next.headwear = 1;
        vm.expectRevert();
        room.save(0, next, 0);
        next.headwear = 6;
        vm.expectRevert();
        room.save(0, next, 0);
        next.headwear = 0;
        next.hair = 12;
        vm.expectRevert();
        room.save(0, next, 0);
        next.hair = 1;
        next.iris = 9;
        vm.expectRevert();
        room.save(0, next, 0);
        vm.stopPrank();
        next.iris = 2;
        next.outfit = 0;
        next.bindOutfit = false;
        vm.startPrank(BOB);
        vm.expectRevert();
        room.save(0, next, 0);
        vm.stopPrank();
        assert(room.revision(0) == 0 && room.look(0).hair == 3);
        _stock(ALICE, 3, 1, 1);
        next.bindHeadwear = true;
        next.bindOutfit = true;
        vm.startPrank(ALICE);
        room.save(0, next, 0);
        vm.stopPrank();
        assert(!room.look(0).bindHeadwear && !room.look(0).bindOutfit);
        _stock(ALICE, 3, 1, 0);
    }

    function testLaterRobotKeepsItsRegisteredRaceAndHasNoHairDyeOrIris() public {
        _starter();
        uint256 id = _later(10);
        Apparel.Look memory next = room.look(id);
        assert(next.hair == 0 && next.dye == 0 && next.iris == 0);
        room.mint(ALICE, 101, 1);
        vm.startPrank(ALICE);
        next.headwear = 1;
        next.bindHeadwear = true;
        next.hair = 1;
        vm.expectRevert();
        room.save(id, next, 0);
        next.hair = 0;
        next.dye = 0x123456;
        vm.expectRevert();
        room.save(id, next, 0);
        next.dye = 0;
        next.iris = 1;
        vm.expectRevert();
        room.save(id, next, 0);
        next.iris = 0;
        room.save(id, next, 0);
        actors.transferFrom(ALICE, BOB, id);
        vm.stopPrank();
        (uint256 generation, uint256 race) = actors.identity(id);
        assert(generation == 2 && race == 10 && actors.traits(id).typeId == 55);
        _stock(BOB, 101, 1, 1);
    }

    function testPreLinkCharacterCanClaimOnlyOnceAndTheRightFollowsItsOwner() public {
        assert(_firstEquip(ALICE) == 0 && actors.wardrobe() == address(0));
        _bind();
        Apparel.Look memory next = room.look(0);
        assert(next.outfit == 0 && next.headwear == 0);
        _stock(ALICE, 3, 0, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        room.save(0, next, 0);
        actors.transferFrom(ALICE, BOB, 0);
        vm.expectRevert(ShopCollection.Unauthorized.selector);
        room.claim(0);
        vm.stopPrank();
        vm.startPrank(BOB);
        room.claim(0);
        vm.expectRevert(ShopCollection.Unavailable.selector);
        room.claim(0);
        vm.stopPrank();
        assert(room.issued(0) && room.revision(0) == 2);
        _stock(BOB, 3, 1, 1);
        _stock(ALICE, 3, 0, 0);
    }
}

contract WardrobeMetadataTest is WardrobeFixture {
    function testTakingOffHeadwearChangesTokenUriWithoutChangingGameplay() public {
        _starter();
        assert(actors.supportsInterface(0x49064906));
        bytes32 stats = keccak256(abi.encode(actors.traits(0)));
        (uint256 growth,,,,) = home.activeEffects(ALICE);
        uint256 supply = seed.totalSupply();
        game.setBaseURI(address(actors), "ipfs://example/");
        bytes32 original = keccak256(bytes(actors.tokenURI(0)));
        room.mint(ALICE, 101, 1);
        Apparel.Look memory next = room.look(0);
        vm.startPrank(ALICE);
        next.headwear = 1;
        next.bindHeadwear = false;
        room.save(0, next, 0);
        bytes32 dressed = keccak256(bytes(actors.tokenURI(0)));
        assert(dressed != original);
        next.headwear = 0;
        next.bindHeadwear = true;
        room.save(0, next, 1);
        assert(keccak256(bytes(actors.tokenURI(0))) == original);
        _stock(ALICE, 101, 1, 0);
        next.hair = 11;
        next.dye = 0x0033cc;
        next.iris = 8;
        room.save(0, next, 2);
        vm.stopPrank();
        string memory expected = ',{"trait_type":"Included Outfit","value":"Farmer"}'
            ',{"trait_type":"Included Headwear","value":"None"}'
            ',{"trait_type":"Sale Locked","value":"No"}'
            ',{"trait_type":"Outfit","value":"Farmer"}'
            ',{"trait_type":"Headwear","value":"NULL"}'
            ',{"trait_type":"Outfit Bound","value":"Yes"}'
            ',{"trait_type":"Headwear Bound","value":"No"}'
            ',{"trait_type":"Hair Style","value":"Short Curls"}'
            ',{"trait_type":"Hair Color","value":"#0033cc"}'
            ',{"trait_type":"Eye Color","value":"Ice Blue"}';
        assert(keccak256(bytes(room.extraTraits(0))) == keccak256(bytes(expected)));
        assert(keccak256(bytes(actors.tokenURI(0))) != original);
        assert(keccak256(abi.encode(actors.traits(0))) == stats);
        (uint256 afterGrowth,,,,) = home.activeEffects(ALICE);
        (uint256 generation, uint256 race) = actors.identity(0);
        assert(generation == 1 && race == 0 && growth == afterGrowth);
        assert(seed.totalSupply() == supply && seed.balanceOf(ALICE) == 0);
    }

    function testERC721OnlyWalletReceivesItsDrawWithoutLosingTheClaim() public {
        _bind();
        address wallet = address(new CharacterOnlyWallet());
        _activate(wallet);
        _draw(wallet, Genesis.Category.Character, 3);
        assert(actors.ownerOf(3) == wallet && !room.issued(3));
        vm.startPrank(wallet);
        vm.expectRevert();
        room.claim(3);
        assert(!room.issued(3));
        actors.safeTransferFrom(wallet, ALICE, 3);
        vm.stopPrank();
        vm.startPrank(ALICE);
        room.claim(3);
        vm.expectRevert();
        actors.safeTransferFrom(ALICE, wallet, 3);
        vm.stopPrank();
        assert(actors.ownerOf(3) == ALICE && room.revision(3) == 2);
        _stock(ALICE, 1, 1, 1);
        _stock(ALICE, 103, 1, 1);
    }
}

contract WardrobeTransferTest is WardrobeFixture {
    function testRestylePreservesEachReservationUntilItsSlotChanges() public {
        _starter();
        room.mint(ALICE, 101, 1);
        room.mint(ALICE, 102, 1);
        Apparel.Look memory next = room.look(0);
        next.headwear = 1;
        vm.startPrank(ALICE);
        room.save(0, next, 0);
        next.bindHeadwear = true;
        next.bindOutfit = false;
        next.dye = 0xff7700;
        room.save(0, next, 1);
        assert(room.look(0).bindHeadwear && room.look(0).bindOutfit);
        _stock(ALICE, 3, 1, 1);
        _stock(ALICE, 101, 1, 1);
        next.headwear = 2;
        room.save(0, next, 2);
        _stock(ALICE, 101, 1, 0);
        _stock(ALICE, 102, 1, 1);
        _stock(ALICE, 3, 1, 1);
        next.outfit = 0;
        room.save(0, next, 3);
        assert(room.look(0).bindHeadwear && !room.look(0).bindOutfit);
        vm.stopPrank();
        _stock(ALICE, 3, 1, 0);
        _stock(ALICE, 102, 1, 1);
        assert(room.revision(0) == 4);
    }

    function testWornSlotsFollowTheCharacterAndRemovedPiecesStayWithTheSeller() public {
        _starter();
        room.mint(ALICE, 101, 1);
        Apparel.Look memory next = room.look(0);
        next.iris = 8;
        next.hair = 11;
        next.dye = 0xaa8844;
        next.headwear = 1;
        vm.startPrank(ALICE);
        room.save(0, next, 0);
        _stock(ALICE, 101, 1, 1);
        actors.safeTransferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        _stock(ALICE, 3, 0, 0);
        _stock(BOB, 3, 1, 1);
        _stock(ALICE, 101, 0, 0);
        _stock(BOB, 101, 1, 1);
        next = room.look(0);
        assert(next.headwear == 1 && next.bindHeadwear && next.outfit == 3 && next.bindOutfit);
        assert(next.iris == 8 && next.hair == 11 && next.dye == 0xaa8844);
        assert(room.revision(0) == 2);

        // Bob now owns the character. His own house supplies the changing room.
        _draw(BOB, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.House, 0);
        room.mint(BOB, 102, 1);
        next.outfit = 0;
        next.bindOutfit = true;
        next.headwear = 2;
        next.bindHeadwear = false;
        vm.startPrank(BOB);
        room.save(0, next, 2);
        actors.transferFrom(BOB, ALICE, 0);
        vm.stopPrank();
        _stock(BOB, 3, 1, 0);
        _stock(ALICE, 3, 0, 0);
        _stock(BOB, 101, 1, 0);
        _stock(ALICE, 101, 0, 0);
        _stock(BOB, 102, 0, 0);
        _stock(ALICE, 102, 1, 1);
        next = room.look(0);
        assert(next.outfit == 0 && !next.bindOutfit && next.headwear == 2 && next.bindHeadwear);
        assert(room.revision(0) == 4);
        vm.startPrank(ALICE);
        next.hair = 2;
        vm.expectRevert();
        room.save(0, next, 1);
        vm.stopPrank();
    }

    function testWornCopiesCannotBeSpentTwiceEvenInAnOperatorBatch() public {
        _starter();
        room.mint(ALICE, 3, 1);
        uint256[] memory ids = new uint256[](2);
        uint256[] memory units = new uint256[](2);
        ids[0] = ids[1] = 3;
        units[0] = units[1] = 1;
        vm.startPrank(ALICE);
        room.setApprovalForAll(BOB, true);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();
        room.safeBatchTransferFrom(ALICE, BOB, ids, units, "");
        _stock(ALICE, 3, 2, 1);
        room.safeTransferFrom(ALICE, BOB, 3, 1, "");
        vm.expectRevert();
        room.safeTransferFrom(ALICE, BOB, 3, 1, "");
        vm.stopPrank();

        // A clear legacy flag cannot release the worn garment.
        Apparel.Look memory next = room.look(0);
        next.bindOutfit = false;
        vm.startPrank(ALICE);
        room.save(0, next, 0);
        assert(room.look(0).bindOutfit);
        vm.expectRevert();
        room.safeTransferFrom(ALICE, BOB, 3, 1, "");
        next.outfit = 0;
        room.save(0, next, 1);
        room.safeTransferFrom(ALICE, BOB, 3, 1, "");
        vm.stopPrank();
        _stock(ALICE, 3, 0, 0);
        _stock(BOB, 3, 2, 0);
    }

    function testOneCopyCannotDressTwoCharacters() public {
        _starter();
        uint256 second = _later(10);
        Apparel.Look memory next = room.look(second);
        next.outfit = 3;
        vm.startPrank(ALICE);
        vm.expectRevert();
        room.save(second, next, 0);
        vm.stopPrank();
        room.mint(ALICE, 3, 1);
        vm.startPrank(ALICE);
        room.save(second, next, 0);
        _stock(ALICE, 3, 2, 2);
        actors.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        _stock(BOB, 3, 1, 1);
        _stock(ALICE, 3, 1, 1);
    }

    function testChangingAnOutfitCancelsTheQuoteBeforeSettlement() public {
        _starter();
        _earn(BOB, 100 ether);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        uint256 prior = actors.outflow(ALICE, 0);
        Apparel.Look memory next = room.look(0);
        vm.startPrank(ALICE);
        actors.approve(address(market), 0);
        uint256 old = market.list(address(actors), 0, 1, 50 ether, uint64(block.number + 200));
        assert(market.status(old) == Marketplace.Status.Open);
        next.outfit = 0;
        room.save(0, next, 0);
        assert(actors.outflow(ALICE, 0) == prior + 1 && market.status(old) == Marketplace.Status.Moved);
        next.outfit = 3;
        room.save(0, next, 1);
        uint256 fresh = market.list(address(actors), 0, 1, 50 ether, uint64(block.number + 200));
        vm.stopPrank();
        vm.startPrank(BOB);
        seed.approve(address(market), 50 ether);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(old, 1, 50 ether, BOB);
        market.buy(fresh, 1, 50 ether, BOB);
        vm.stopPrank();
        assert(actors.ownerOf(0) == BOB && market.status(fresh) == Marketplace.Status.Filled);
        _stock(BOB, 3, 1, 1);
        _stock(ALICE, 3, 0, 0);
    }
}
// Ver. 005 wearing an item includes it in delivery.

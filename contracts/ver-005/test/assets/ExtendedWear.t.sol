// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {HomeMetadataFixture} from "./InteractionMetadata.t.sol";
import {Genesis} from "../../src/Genesis.sol";
import {DesignCatalog} from "../../src/DesignCatalog.sol";
import {Apparel} from "../../src/Apparel.sol";
import {StudioPortrait} from "../../src/StudioPortrait.sol";

contract ExtendedWearTest is HomeMetadataFixture {
    DesignCatalog private catalog;

    function _afterOpen() internal override {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        catalog = room.catalog();
    }

    function testExistingCharacterWearsNewSlotsAndDeliversThem() public {
        address nft = address(home.characters());
        string memory oldImage = closet.portrait(0);
        uint256 revision = closet.revision(0);
        Apparel.Look memory look = closet.look(0);
        look.outfit = 12;
        look.headwear = 6;
        look.hair = 12;
        look.iris = 9;
        vm.startPrank(ALICE);
        vm.expectRevert();
        closet.save(0,look,revision);
        vm.stopPrank();

        // Right pose y=29, x=5. A new transparent layer can add its own
        // silhouette. The second layer keeps the original hat under its gem.
        catalog.register(1,12,2,"New Coat",hex"8003a50bcdef");
        catalog.register(2,6,2,"Sky Gem",hex"0000662bbcc3");
        catalog.register(3,12,6,"Silver Fringe",hex"000088dd44ff");
        catalog.register(4,9,1,"Sky Eyes",hex"0002056666ff");
        require(_equal(oldImage,closet.portrait(0)) && closet.revision(0)==revision);
        require(catalog.count(1)==12 && catalog.idAt(1,11)==12 && catalog.baseOf(1,12)==2);
        require(catalog.count(2)==6 && catalog.idAt(2,5)==6 && catalog.exists(2,6));
        require(_equal(catalog.nameOf(1,2),"Overalls"));
        require(_equal(catalog.nameOf(2,6),"Sky Gem"));
        closet.configure(12,3,10,true);
        closet.configure(106,2,10,true);
        closet.mint(ALICE,12,1);
        vm.startPrank(ALICE);
        vm.expectRevert();
        closet.save(0,look,revision);
        vm.stopPrank();
        require(_equal(oldImage,closet.portrait(0)) && closet.worn(ALICE,3)==1);
        closet.mint(ALICE,106,1);
        vm.startPrank(ALICE);
        logsVm.recordLogs();
        closet.save(0,look,revision);
        _updated(nft,0);
        string memory newImage = closet.portrait(0);
        require(!_equal(oldImage,newImage));
        string memory json = _decode(home.characters().tokenURI(0));
        _imageOnly(json,newImage);
        _label(json,"Included Outfit","New Coat");
        _label(json,"Included Headwear","Sky Gem");
        _label(json,"Hair Style","Silver Fringe");
        _label(json,"Eye Color","Sky Eyes");
        require(closet.worn(ALICE,12)==1 && closet.worn(ALICE,106)==1 && closet.worn(ALICE,3)==0);
        require(closet.look(0).bindHeadwear && closet.revision(0)==revision+1);
        vm.expectRevert();
        closet.safeTransferFrom(ALICE,BOB,12,1,"");
        bytes32 delivery = closet.saleDigest(0);
        closet.lockSale(0,delivery,block.timestamp+1 days);
        vm.expectRevert();
        closet.save(0,look,revision+1);
        home.characters().transferFrom(ALICE,BOB,0);
        vm.stopPrank();
        require(address(home.characters())==nft && home.characters().ownerOf(0)==BOB);
        require(closet.balanceOf(BOB,12)==1 && closet.balanceOf(BOB,106)==1);
        require(closet.worn(BOB,12)==1 && closet.worn(BOB,106)==1 && closet.balanceOf(ALICE,3)==1);
        require(closet.saleDigest(0)==delivery && _equal(closet.portrait(0),newImage));
    }

    function testUpperSlotBoundsDoNotWrapOrCollide() public {
        catalog.register(1,100,1,"Coat",hex"0003adca9595");
        catalog.register(2,255,1,"Gem",hex"0000662bbcc3");
        closet.mint(ALICE,100,1);
        closet.mint(ALICE,355,1);
        Apparel.Look memory look = closet.look(0);
        look.outfit=100;
        look.headwear=255;
        vm.startPrank(ALICE);
        closet.save(0,look,closet.revision(0));
        home.characters().transferFrom(ALICE,BOB,0);
        vm.stopPrank();
        _label(_decode(home.characters().tokenURI(0)),"Included Headwear","Gem");
        require(closet.worn(BOB,100)==1 && closet.worn(BOB,355)==1);
        require(_equal(logsVm.parseJsonString(_decode(closet.uri(100)),".name"),"Coat"));
        require(_equal(logsVm.parseJsonString(_decode(closet.uri(355)),".name"),"Gem"));
    }

    function testShopChargesOnlyForRegisteredDesignsAndBindsPurchasedCopies() public {
        vm.expectRevert();
        closet.configure(12,3,1,true);
        vm.expectRevert();
        closet.mint(ALICE,106,1);
        catalog.register(1,12,3,"New Farmer",hex"00034c123456");
        catalog.register(2,6,1,"New Tiara",hex"0000662bbcc3");
        _imageOnly(_decode(closet.uri(12)),"https://kkaqua.github.io/Blockshire/nft/Apparel/images/12.png");
        _imageOnly(_decode(closet.uri(106)),"https://kkaqua.github.io/Blockshire/nft/Apparel/images/106.png");
        closet.configure(12,3,1,true);
        closet.configure(106,2,1,true);
        _earn(ALICE,5 ether);
        uint256 before = seed.balanceOf(address(game.treasury()));
        vm.startPrank(ALICE);
        seed.approve(address(closet),5 ether);
        vm.expectRevert();
        closet.buy(12,2);
        closet.buy(12,3);
        closet.buy(106,2);
        vm.expectRevert();
        closet.buy(12,3);
        Apparel.Look memory value = closet.look(0);
        value.outfit = 12;
        value.headwear = 6;
        value.bindOutfit = value.bindHeadwear = false;
        closet.save(0,value,closet.revision(0));
        vm.stopPrank();
        require(seed.balanceOf(address(game.treasury()))==before+5 ether);
        require(closet.worn(ALICE,12)==1 && closet.worn(ALICE,106)==1);
        require(closet.look(0).bindOutfit && closet.look(0).bindHeadwear);
    }

    function testLayerIsolationEraserBaldAndCustomRig() public {
        StudioPortrait renderer = closet.portraits();
        string memory farmer = renderer.image(0,3,0,3,0x8d4d36,1);
        // The original Farmer and the body share their outline at index 843.
        // Erasing that garment pixel must reveal the underlying body outline.
        catalog.register(1,12,3,"Hem",hex"00834b000000");
        require(_equal(farmer,renderer.image(0,12,0,3,0x8d4d36,1)));
        // Index 844 covers skin with a different color.
        catalog.register(1,13,3,"Button",hex"00834c000000");
        require(!_equal(farmer,renderer.image(0,13,0,3,0x8d4d36,1)));
        // Eye ink is absent from the shirt. A replacement on the shirt must
        // leave every other layer intact, even when the final frame uses it.
        catalog.register(1,14,3,"Contrast",hex"0127202fbb1177");
        catalog.register(1,15,3,"Trim",hex"01a8a38cbb1177");
        require(_equal(farmer,renderer.image(0,14,0,3,0x8d4d36,1)));
        require(!_equal(farmer,renderer.image(0,15,0,3,0x8d4d36,1)));
        catalog.register(3,12,8,"Crest",hex"80012600ddaa");
        require(!_equal(renderer.image(0,3,0,8,0,1),renderer.image(0,3,0,12,0,1)));
        catalog.register(13,13,10,"Chrome",hex"00012600ddaa");
        require(!_equal(renderer.image(10,0,0,0,0,0),renderer.image(13,0,0,0,0,0)));
        vm.expectRevert();
        renderer.image(13,0,0,1,0,1);
    }

    function testNoOverwriteMissingTemplatesOrBrokenRecipes() public {
        bytes memory recipe = hex"01010203040506";
        vm.startPrank(ALICE);
        vm.expectRevert();
        catalog.register(1,12,2,"Coat",recipe);
        vm.stopPrank();
        vm.expectRevert();
        catalog.register(1,2,2,"Coat",recipe);
        vm.expectRevert();
        catalog.register(1,101,2,"Coat",recipe);
        vm.expectRevert();
        catalog.register(2,6,6,"No template",recipe);
        vm.expectRevert();
        catalog.register(2,6,2,'Bad"JSON',recipe);
        vm.expectRevert();
        catalog.register(2,6,2,"Empty",hex"00");
        vm.expectRevert();
        catalog.register(2,6,2,"Incomplete",hex"0101");
        vm.expectRevert();
        catalog.register(2,6,2,"Out of frame",hex"000540123456");
        vm.expectRevert();
        catalog.register(2,6,2,"Repeated",hex"0001012233440101334455");
        vm.expectRevert();
        catalog.register(2,6,2,"Transparent",hex"808101000000");
        vm.expectRevert();
        catalog.register(13,13,10,"Invisible",hex"800460aaccee");
        require(catalog.count(2)==5);
        catalog.register(2,6,1,"Gem",recipe);
        vm.expectRevert();
        catalog.register(2,6,2,"Changed",recipe);
        (uint16 base,string memory label,bytes memory pixels)=catalog.item(2,6);
        require(base==1 && _equal(label,"Gem") && keccak256(pixels)==keccak256(recipe));
    }
}

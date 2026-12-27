// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {HomeMetadataFixture} from "./InteractionMetadata.t.sol";
import {DesignCatalog} from "../../src/DesignCatalog.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Traits} from "../../src/Traits.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Inventory} from "../../src/GenesisAssets.sol";

contract DesignEditionsTest is HomeMetadataFixture {
    DesignCatalog private catalog;
    function _afterOpen() internal override {
        catalog = room.catalog();
        _openFarmFor(ALICE);
    }

    function _release(Traits.Category group, uint256 design) private returns (uint256) {
        _noCost(group,2,design,2,2,false);
        vm.startPrank(ALICE);
        uint256 id = ctrl.mint(group,2,design,1);
        vm.stopPrank();
        return id;
    }

    function _series(Traits.Category group) private {
        reg.setGeneration(group,2);
        reg.setDesignCapacity(group,2);
    }

    function testPropertyEditionUsesItsOwnCoverAndTemplateRooms() public {
        _series(HOUSE);
        catalog.register(7,3,1,"Blue Villa","");
        uint256 id = _release(HOUSE,home.registerProperty(AssetRegistry.Kind.House,2,AssetRegistry.Climate.None));
        require(id == 1 && home.houses().designOf(id) == 3 && home.houses().serialOf(id) == 0);
        require(home.houses().traits(id).generation == 2);
        _imageOnly(_decode(home.houses().tokenURI(id)),"https://kkaqua.github.io/Blockshire/nft/Houses/images/3.png");
        require(room.issued(id) && room.hasBed(id));
        catalog.register(5,65,17,"Cloud Bed","");
        catalog.register(5,66,2,"Blue Closet","");
        _imageOnly(_decode(room.uri(1065)),"https://kkaqua.github.io/Blockshire/nft/Furniture/images/1065.png");
        room.mint(ALICE,1065,1);
        room.mint(ALICE,1066,1);
        (uint256 rev,uint32[] memory props) = room.layout(id);
        props[0] = (props[0] & ~uint32(255)) | 65;
        props[1] = (props[1] & ~uint32(255)) | 66;
        vm.startPrank(ALICE);
        room.arrange(id,props,rev);
        _number(_decode(home.houses().tokenURI(id)),"Included #1065 Cloud Bed",1);
        home.houses().transferFrom(ALICE,BOB,id);
        require(room.hasWardrobe(BOB) && room.hasBed(id) && room.worn(BOB,1066)==1);
        vm.stopPrank();
        vm.startPrank(BOB);
        (rev,) = room.layout(id);
        room.arrange(id,new uint32[](0),rev);
        require(!room.hasBed(id) && !room.hasWardrobe(BOB) && room.balanceOf(BOB,1066)==1);
        vm.stopPrank();
        catalog.register(8,3,1,"New Coast","");
        id = _release(FARM,_farm());
        require(id == 1 && home.farms().designOf(id) == 3 && home.farms().serialOf(id) == 0);
        require(home.farms().traits(id).generation == 2);
        _imageOnly(_decode(home.farms().tokenURI(id)),"https://kkaqua.github.io/Blockshire/nft/Farms/images/3.png");
        require(home.farms().traits(id).climate == 2);
    }

    function testNewRigPetItemAndNoRetrofittingPublishedDesigns() public {
        catalog.register(13,13,0,"New Folk",hex"000064fca004");
        _series(CHARACTER);
        catalog.register(6,(2<<32)|44,13,"Aurora","");
        Traits.Bonuses memory empty;
        reg.registerCharacter(2,44,13,empty);
        uint256 id = _release(CHARACTER,44);
        string memory json = _decode(home.characters().tokenURI(id));
        _label(json,"Studio Design","Aurora");
        _label(json,"Race","New Folk");
        _imageOnly(json,closet.portrait(id));
        reg.registerCharacter(2,45,1,empty);
        vm.expectRevert();
        catalog.register(6,(2<<32)|45,1,"Retroactive","");
        _series(ITEM);
        catalog.register(11,7007,7000,"New Supply","");
        _release(ITEM,reg.registerItem(2));
        _imageOnly(_decode(home.items().uri(7007)),"https://kkaqua.github.io/Blockshire/nft/Items/images/7007.png");
        _series(PET);
        catalog.register(9,(2<<32)|1,1,"New Pet","");
        id = _release(PET,reg.registerPet(2,1,820));
        json = _decode(wild.tokenURI(id));
        _label(json,"Studio Design","New Pet");
        _imageOnly(json,string.concat("https://kkaqua.github.io/Blockshire/nft/Wildlife/tokens/",
            Strings.toString(block.chainid), "/", Strings.toHexString(address(wild)), "/images/", Strings.toString(id), ".png"));
    }

    function testFarmConversionPreservesSupplyAndRejectsUnknownOrWrongCollection() public {
        catalog.register(10,8000,3001,"Summer Seeds","");
        vm.expectRevert();
        catalog.register(12,8000,5000,"Collision","");
        _grantStock(items,ALICE,3001,3);
        Inventory tools = home.items();
        vm.startPrank(ALICE);
        vm.expectRevert();
        items.exchangeDesign(8001,1,false);
        vm.expectRevert();
        tools.exchangeDesign(8000,1,false);
        vm.expectRevert();
        items.exchangeDesign(8000,4,false);
        items.exchangeDesign(8000,2,false);
        require(items.balanceOf(ALICE,8000)==2 && items.balanceOf(ALICE,3001)==1);
        string memory json = _decode(items.uri(8000));
        _imageOnly(json,"https://kkaqua.github.io/Blockshire/nft/Farm/images/8000.png");
        _label(json,"Studio Design","Summer Seeds");
        items.exchangeDesign(8000,2,true);
        require(items.balanceOf(ALICE,8000)==0 && items.balanceOf(ALICE,3001)==3);
        vm.stopPrank();
    }

    function testVoucherProducesAnIndividualWithItsRegisteredDesign() public {
        catalog.register(12,8001,5000,"Blue Hen","");
        _expandFarm(1,1);
        _grantStock(items,ALICE,5000,1);
        uint32 life = game.policy().maxLifespan(5000);
        vm.startPrank(ALICE);
        items.exchangeDesign(8001,1,false);
        items.safeTransferFrom(ALICE,address(game.policy()),8001,1,abi.encode(uint8(0),uint8(0),life));
        vm.stopPrank();
        require(game.policy().animalVoucher(1)==8001);
        string memory json = _decode(game.policy().animalNFT().tokenURI(1));
        _number(json,"Voucher Design",8001);
        _number(json,"Breed",0);
        _imageOnly(json,"https://kkaqua.github.io/Blockshire/nft/Farm/images/8001.png");
    }
}

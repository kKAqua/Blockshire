// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {IERC4906} from "@openzeppelin/contracts/interfaces/IERC4906.sol";
import {IERC20Errors, IERC721Errors, IERC1155Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC721Metadata} from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Metadata.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC1155MetadataURI} from "@openzeppelin/contracts/token/ERC1155/extensions/IERC1155MetadataURI.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {WardrobeFixture} from "../economy/Wardrobe.t.sol";
import {TimeFixture} from "../world/GameTime.t.sol";
import {AnimalNFT} from "../../src/AnimalLife.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {Genesis} from "../../src/Genesis.sol";

interface OZVm {
    function expectRevert(bytes calldata reason) external;
}

contract NonReceiver {}
contract TokenReceiver is ERC721Holder, ERC1155Holder {}

abstract contract StandardChecks {
    // Require implicit conversions from each deployed class to the actual
    // OpenZeppelin implementations. Implementing only the ABI cannot pass.
    function _erc721(ERC721 token, uint256 id, address owner) internal view {
        IERC721Metadata nft = token;
        assert(nft.supportsInterface(type(IERC165).interfaceId));
        assert(nft.supportsInterface(type(IERC721).interfaceId));
        assert(nft.supportsInterface(type(IERC721Metadata).interfaceId));
        // ERC-4906 specifies this fixed ID. Its events have no function selectors.
        assert(IERC4906(address(token)).supportsInterface(0x49064906));
        assert(!nft.supportsInterface(0xffffffff) && !nft.supportsInterface(type(IERC1155).interfaceId));
        assert(nft.ownerOf(id) == owner && bytes(nft.tokenURI(id)).length != 0);
    }

    function _erc1155(ERC1155 token, uint256 id, address owner) internal view {
        IERC1155MetadataURI goods = token;
        assert(goods.supportsInterface(type(IERC165).interfaceId));
        assert(goods.supportsInterface(type(IERC1155).interfaceId));
        assert(goods.supportsInterface(type(IERC1155MetadataURI).interfaceId));
        assert(!goods.supportsInterface(0xffffffff) && !goods.supportsInterface(type(IERC721).interfaceId));
        assert(goods.balanceOf(owner, id) > 0 && bytes(goods.uri(id)).length != 0);
    }
}

contract OpenZeppelinShopTest is WardrobeFixture, StandardChecks {
    function testIssuedClothesAndFurniture() public {
        _starter();
        _erc1155(room, 3, ALICE);
        _erc1155(decor, 1002, ALICE);
    }
}

contract OpenZeppelinAssetsTest is TimeFixture, StandardChecks {
    function testIssuedCharacterHouseFarmPetAndInventories() public {
        _open();
        _stock(4000, 1);
        _erc721(home.characters(), 0, ALICE);
        _erc721(home.houses(), 0, ALICE);
        _erc721(home.farms(), 0, ALICE);
        _erc1155(items, 4000, ALICE);
        _erc1155(tools, 7002, ALICE);
        reg.setGeneration(PET, 2);
        reg.setDesignCapacity(PET, 2);
        uint64 design = reg.registerPet(2, 1, 820);
        _noCost(PET, 2, design, 10, 0, false);
        vm.startPrank(ALICE);
        uint256 pet = ctrl.mint(PET, 2, design, 1);
        vm.stopPrank();
        _erc721(wild, pet, ALICE);
    }

    function testIssuedLivestock() public {
        (RoundPolicy policy,) = _configureRound(10);
        _open();
        _expandFarm(1, 1);
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.buyAnimal(0);
        items.safeTransferFrom(ALICE, address(policy), 5000, 1,
            abi.encode(uint8(0), uint8(0), game.maxLifespan(5000)));
        vm.stopPrank();
        uint256 id = policy.serialAt(ALICE, 0, 0);
        _erc721(policy.animalNFT(), id, ALICE);
        address animal = address(policy.animalNFT());
        string memory data = policy.animalNFT().tokenURI(id);
        vm.expectRevert();
        game.setMetadataBaseURI(animal, "https://example.org/Livestock/");
        assert(!game.metadataDirectory(animal));
        assert(keccak256(bytes(policy.animalNFT().tokenURI(id))) == keccak256(bytes(data)));
        assert(keccak256(bytes(policy.animalNFT().metadataJSON(id))) == keccak256(bytes(data)));
        vm.expectRevert();
        AnimalNFT(animal).metadataChanged(type(uint256).max);
        game.setMetadataBaseURI(animal, "");
        assert(keccak256(bytes(policy.animalNFT().tokenURI(id))) == keccak256(bytes(data)));
    }

    function testERC721ApprovalAndReceiverRollback() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        IERC721 nft = IERC721(address(home.characters()));
        address bad = address(new NonReceiver());
        address good = address(new TokenReceiver());
        vm.startPrank(BOB);
        OZVm(address(vm)).expectRevert(abi.encodeWithSelector(IERC721Errors.ERC721InsufficientApproval.selector, BOB, 0));
        nft.transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        vm.startPrank(ALICE);
        nft.approve(BOB, 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        OZVm(address(vm)).expectRevert(abi.encodeWithSelector(IERC721Errors.ERC721InvalidReceiver.selector, bad));
        nft.safeTransferFrom(ALICE, bad, 0);
        assert(nft.ownerOf(0) == ALICE && nft.getApproved(0) == BOB);
        nft.safeTransferFrom(ALICE, good, 0);
        assert(nft.ownerOf(0) == good && nft.getApproved(0) == address(0));
        vm.stopPrank();
    }

    function testERC1155OperatorAndReceiverRollback() public {
        _stock(4000, 2);
        IERC1155 goods = IERC1155(address(items));
        address bad = address(new NonReceiver());
        address good = address(new TokenReceiver());
        vm.startPrank(BOB);
        OZVm(address(vm)).expectRevert(abi.encodeWithSelector(IERC1155Errors.ERC1155MissingApprovalForAll.selector, BOB, ALICE));
        goods.safeTransferFrom(ALICE, BOB, 4000, 1, "");
        vm.stopPrank();
        vm.startPrank(ALICE);
        goods.setApprovalForAll(BOB, true);
        vm.stopPrank();
        vm.startPrank(BOB);
        OZVm(address(vm)).expectRevert(abi.encodeWithSelector(IERC1155Errors.ERC1155InvalidReceiver.selector, bad));
        goods.safeTransferFrom(ALICE, bad, 4000, 1, "");
        assert(goods.balanceOf(ALICE, 4000) == 2 && goods.balanceOf(bad, 4000) == 0);
        goods.safeTransferFrom(ALICE, good, 4000, 1, "");
        assert(goods.balanceOf(ALICE, 4000) == 1 && goods.balanceOf(good, 4000) == 1);
        vm.stopPrank();
    }

    function testSeedAllowanceAndConservation() public {
        _earn(ALICE, 3 ether);
        ERC20 currency = seed;
        uint256 supply = currency.totalSupply();
        vm.startPrank(ALICE);
        assert(currency.approve(BOB, 2 ether));
        vm.stopPrank();
        vm.startPrank(BOB);
        OZVm(address(vm)).expectRevert(abi.encodeWithSelector(
            IERC20Errors.ERC20InsufficientAllowance.selector, BOB, 2 ether, 3 ether));
        currency.transferFrom(ALICE, BOB, 3 ether);
        assert(currency.allowance(ALICE, BOB) == 2 ether && currency.balanceOf(ALICE) == 3 ether);
        assert(currency.transferFrom(ALICE, BOB, 1 ether));
        vm.stopPrank();
        assert(currency.balanceOf(BOB) == 1 ether && currency.balanceOf(ALICE) == 2 ether);
        assert(currency.allowance(ALICE, BOB) == 1 ether && currency.totalSupply() == supply);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Bestiary} from "../../src/Bestiary.sol";
import {FarmScenario} from "../FarmScenario.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Traits} from "../../src/Traits.sol";
import {Metadata, IMetadataNotifier} from "../../src/Metadata.sol";
import {StudioArt} from "../../src/StudioArt.sol";
import {AnimalRenderer, AnimalLife} from "../../src/AnimalLife.sol";
import {Apparel} from "../../src/Apparel.sol";
import {Furniture} from "../../src/Furniture.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface MetadataVM {
    struct Log { bytes32[] topics; bytes data; address emitter; }
    function recordLogs() external;
    function keyExistsJson(string calldata json, string calldata key) external view returns (bool);
    function getRecordedLogs() external returns (Log[] memory);
    function parseJsonString(string calldata json, string calldata key) external pure returns (string memory);
}

/// @dev The actual AnimalRenderer calls this minimal policy read interface.
contract AnimalViewStub {
    address public game;

    constructor(address round) { game = round; }

    function animalVoucher(uint256) external pure returns (uint256) { return 5007; }

    function animalView(uint256) external pure returns (
        address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256
    ) {
        return (address(1), 7, 0, 1, 100, 120, 1000, 1, 10, 0);
    }

    function animalCareTraits(uint256) external pure returns (AnimalLife.Care memory) {
        return AnimalLife.Care(40, 60, 90, 120, 1, 2, 1, 20);
    }
}

contract StudioMetadataTest is FarmScenario {
    MetadataVM private constant reader = MetadataVM(address(uint160(uint256(keccak256("hevm cheat code")))));
    string private constant root = "https://kkaqua.github.io/Blockshire/nft/";

    string private constant custom = "https://kkaqua.github.io/Blockshire/nft/Farms/overrides/1.png";

    function _same(string memory a, string memory b) private pure {
        require(keccak256(bytes(a)) == keccak256(bytes(b)), "metadata mismatch");
    }

    // Decode the public entry point, so malformed JSON or a missing field fails the test.
    function _decode(string memory uri) private pure returns (string memory) {
        bytes memory src = bytes(uri);
        bytes memory prefix = bytes("data:application/json;base64,");
        for (uint256 i; i < prefix.length; ++i) require(src[i] == prefix[i]);
        uint256 n = src.length - prefix.length;
        require(n > 0 && n % 4 == 0);
        uint256 size = n / 4 * 3;
        if (src[src.length-1] == "=") --size;
        if (src[src.length-2] == "=") --size;
        bytes memory out = new bytes(size);
        uint256 acc;
        uint256 bits;
        uint256 pos;
        for (uint256 i = prefix.length; i < src.length && src[i] != "="; ++i) {
            uint256 c = uint8(src[i]);
            if (c >= 65 && c <= 90) c -= 65;
            else if (c >= 97 && c <= 122) c -= 71;
            else if (c >= 48 && c <= 57) c += 4;
            else if (c == 43) c = 62;
            else if (c == 47) c = 63;
            else revert("bad base64");
            acc = (acc << 6) | c;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out[pos++] = bytes1(uint8(acc >> bits));
            }
        }
        require(pos == size);
        return string(out);
    }

    function _check(string memory uri, string memory expected) private pure returns (string memory json) {
        json = _decode(uri);
        require(bytes(reader.parseJsonString(json, ".name")).length > 0);
        require(bytes(reader.parseJsonString(json, ".description")).length > 0);
        require(bytes(reader.parseJsonString(json, ".attributes[0].trait_type")).length > 0);
        _same(reader.parseJsonString(json, ".image"), expected);
    }

    function _log(address who, string memory signature) private returns (MetadataVM.Log memory) {
        MetadataVM.Log[] memory logs = reader.getRecordedLogs();
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter == who && logs[i].topics[0] == keccak256(bytes(signature))) return logs[i];
        }
        revert("collection event missing");
    }

    function testFarmArtworkAndActualMetadataEvents() public {
        uint256 id = home.farms().tokensOf(ALICE)[0];
        address farm = address(home.farms());
        require(home.farms().supportsInterface(0x49064906));
        string memory initial = home.farms().tokenURI(id);
        _check(initial, string.concat(root, "Farms/images/", Strings.toString(home.farms().designOf(id)), ".png"));
        bytes32 originalTraits = keccak256(abi.encode(game.assetTraits(farm, id)));
        reader.recordLogs();
        game.setImageURI(farm, id, custom);
        require(abi.decode(_log(farm, "MetadataUpdate(uint256)").data, (uint256)) == id);
        _check(home.farms().tokenURI(id), custom);
        game.setImageURI(farm, id, "");
        _same(home.farms().tokenURI(id), initial);
        reader.recordLogs();
        game.setBaseURI(farm, "ipfs://reference/");
        MetadataVM.Log memory evt = _log(farm, "BatchMetadataUpdate(uint256,uint256)");
        (uint256 start, uint256 end) = abi.decode(evt.data, (uint256,uint256));
        require(start == 0 && end == type(uint256).max);
        string memory doc = _check(home.farms().tokenURI(id),
            string.concat(root, "Farms/images/", Strings.toString(home.farms().designOf(id)), ".png"));
        _same(reader.parseJsonString(doc, ".external_url"), string.concat("ipfs://reference/", Strings.toString(id), ".json"));
        require(keccak256(abi.encode(game.assetTraits(farm, id))) == originalTraits);
        require(home.farms().ownerOf(id) == ALICE);
        vm.startPrank(ALICE);
        vm.expectRevert();
        game.setImageURI(farm, id, custom);
        vm.expectRevert();
        IMetadataNotifier(farm).metadataChanged(id);
        vm.stopPrank();
    }

    function testBareCharacterHasNoExternalFallbackAndHouseKeepsDesignArt() public {
        vm.startPrank(ALICE);
        uint256 request = game.requestDraw(Genesis.Category.Character);
        source.deliver(game, request, 0);
        game.settleCharacters();
        game.claim(Genesis.Category.Character);
        vm.stopPrank();
        address nft = address(home.characters());
        string memory uri = home.characters().tokenURI(0);
        string memory json = _decode(uri);
        require(!reader.keyExistsJson(json, ".image"), "unexpected character fallback");
        _same(reader.parseJsonString(json, ".token_id"), "0");
        _same(reader.parseJsonString(json, ".name"), "Aqua");
        require(bytes(reader.parseJsonString(json, ".attributes[0].trait_type")).length != 0);
        vm.expectRevert(Metadata.InvalidImage.selector);
        game.setImageURI(nft, 0, custom);
        vm.expectRevert(Metadata.InvalidImage.selector);
        game.setImageURI(nft, 0, "");
        _same(home.characters().tokenURI(0), uri);
        _houses();
        uint256 id = home.houses().tokensOf(ALICE)[0];
        _check(home.houses().tokenURI(id), string.concat(root, "Houses/images/", Strings.toString(home.houses().designOf(id)), ".png"));
    }

    function testERC1155ActualURIAndAuthorization() public {
        address items = address(home.items());
        _check(home.farmGoods().uri(6100), string.concat(root, "Farm/images/6100.png"));
        _check(home.items().uri(7002), string.concat(root, "Items/images/7002.png"));
        reader.recordLogs();
        game.setImageURI(items, 7002, "https://kkaqua.github.io/Blockshire/nft/Items/overrides/7002.png");
        MetadataVM.Log memory evt = _log(items, "URI(string,uint256)");
        require(evt.topics[1] == bytes32(uint256(7002)));
        _same(abi.decode(evt.data, (string)), home.items().uri(7002));
        _check(home.items().uri(7002), "https://kkaqua.github.io/Blockshire/nft/Items/overrides/7002.png");
        string[10] memory invalid = [
            "http://kkaqua.github.io/Blockshire/image.png",
            "ipfs://image.png",
            "https://example.org/can.png",
            "https://kkaqua.github.io/Blockshire-other/image.png",
            "https://kkaqua.github.io/Other/image.png",
            "https://kkaqua.github.io/Blockshire/nft/../escape.png",
            "https://kkaqua.github.io/Blockshire/%2e%2e/escape.png",
            "https://kkaqua.github.io/Blockshire/image?other.png",
            "https://kkaqua.github.io/Blockshire/image#other.png",
            "https://kkaqua.github.io/Blockshire/image.jpg"
        ];
        for (uint256 i; i < invalid.length; ++i) {
            vm.expectRevert(Metadata.InvalidImage.selector);
            game.setImageURI(items, 7002, invalid[i]);
        }
        _check(home.items().uri(7002), "https://kkaqua.github.io/Blockshire/nft/Items/overrides/7002.png");
        game.setImageURI(items, 7002, "");
        _check(home.items().uri(7002), string.concat(root, "Items/images/7002.png"));
    }

    function testPetImagesUseChainAddressAndFullSerial() public view {
        string memory prefix = string.concat(root, "Wildlife/tokens/", Strings.toString(block.chainid));
        uint256 sameId = (uint256(1) << 65) + 11;
        _same(StudioArt.pet(address(0xabcd), sameId), string.concat(prefix,
            "/0x000000000000000000000000000000000000abcd/images/36893488147419103243.png"));
        _same(StudioArt.pet(address(type(uint160).max), sameId), string.concat(prefix,
            "/0xffffffffffffffffffffffffffffffffffffffff/images/36893488147419103243.png"));
    }

    function testReferenceLinksRetainFullSerialAndTypeIds() public pure {
        _same(StudioArt.referenceLink("ipfs://pets/", Traits.Category.Pet, 400),
            ',"external_url":"ipfs://pets/400.json"');
        _same(StudioArt.referenceLink("ipfs://plots/", Traits.Category.Farm, 1 << 32),
            ',"external_url":"ipfs://plots/4294967296.json"');
        _same(StudioArt.referenceLink("ipfs://items/", Traits.Category.WateringCan, 7002),
            ',"external_url":"ipfs://items/0000000000000000000000000000000000000000000000000000000000001b5a.json"');
    }

    function testAllPetDesignDefaultsAndFoodMatchTheOriginalTables() public view {
        uint16[5] memory steps = [uint16(1), 5, 15, 35, 70];
        uint16[5] memory phases = [uint16(4095), 4095, 63, 15, 3];
        uint16[5] memory weights = [uint16(54), 25, 12, 6, 3];
        uint8[15] memory crops = [uint8(0), 1, 6, 15, 15, 7, 8, 9, 10, 10, 2, 12, 13, 14, 14];
        uint8[5] memory portions = [uint8(5), 10, 15, 20, 25];
        for (uint8 i; i < 15; ++i) {
            uint8 tier = i % 5;
            Bestiary.Spawn memory rule = game.engine().defaultSpawn(i + 1);
            require(rule.harvests == steps[tier] * (10 - uint16(i / 5) * 2));
            require(rule.kinds == tier + 1 && rule.phases == phases[tier] && rule.weight == weights[tier]);
            Bestiary.Recipe memory food = home.plan().recipe(i + 1);
            require(food.crop == crops[i] && food.units == portions[tier]);
        }
    }

    function testShopCollections() public {
        Apparel clothes = Apparel(vm.deployCode("Apparel.sol:Apparel", abi.encode(home.characters(), game)));
        Furniture furniture = Furniture(vm.deployCode("Furniture.sol:Furniture", abi.encode(home.houses(), game)));
        _check(clothes.uri(105), string.concat(root, "Apparel/images/105.png"));
        _check(furniture.uri(1064), string.concat(root, "Furniture/images/1064.png"));
        _check(furniture.uri(1255), string.concat(root, "Furniture/images/1255.png"));
        _same(clothes.uri(105), clothes.metadataJSON(105));
        _same(furniture.uri(1064), furniture.metadataJSON(1064));
        vm.expectRevert(Furniture.InvalidPlacement.selector);
        furniture.uri(1256);
    }

    function testAnimalInheritsBreedArt() public {
        AnimalLife mock = AnimalLife(address(new AnimalViewStub(address(game))));
        AnimalRenderer renderer = AnimalRenderer(address(home.balanceRules().planner()));
        _check(renderer.animalURI(mock, 123), string.concat(root, "Farm/images/5007.png"));
        game.setImageURI(address(home.farmGoods()), 5007, "https://kkaqua.github.io/Blockshire/nft/Farm/overrides/5007.png");
        _check(renderer.animalURI(mock, 123), "https://kkaqua.github.io/Blockshire/nft/Farm/overrides/5007.png");
    }

    // Exercise every registered ERC-1155 design through its standard entry point,
    // even for zero-supply IDs. Keep the expected URI independent of StudioArt.
    function _cover(string memory group, uint256 id) private pure returns (string memory) {
        return string.concat(root, group, "/images/", Strings.toString(id), ".png");
    }

    function testAllSeedAndProduceURIs() public view {
        for (uint256 i; i < 16; i++) {
            _check(home.farmGoods().uri(3000+i), _cover("Farm", 3000+i));
            _check(home.farmGoods().uri(4000+i), _cover("Farm", 4000+i));
        }
    }

    function testAllVoucherProductAndItemURIs() public view {
        for (uint256 i; i < 11; i++) {
            _check(home.farmGoods().uri(5000+i), _cover("Farm", 5000+i));
            _check(home.farmGoods().uri(6000+i), _cover("Farm", 6000+i));
        }
        _check(home.farmGoods().uri(6100), _cover("Farm", 6100));
        for (uint256 id = 7000; id <= 7006; id++) _check(home.items().uri(id), _cover("Items", id));
    }

    function testAllOutfitAndHeadwearURIs() public {
        Apparel clothes = Apparel(vm.deployCode("Apparel.sol:Apparel", abi.encode(home.characters(), game)));
        for (uint256 id = 1; id <= 11; id++) _check(clothes.uri(id), _cover("Apparel", id));
        for (uint256 id = 101; id <= 105; id++) _check(clothes.uri(id), _cover("Apparel", id));
    }

    function testAllReleasedFurnitureURIs() public {
        Furniture furniture = Furniture(vm.deployCode("Furniture.sol:Furniture", abi.encode(home.houses(), game)));
        for (uint256 id = 1001; id <= 1064; id++) _check(furniture.uri(id), _cover("Furniture", id));
    }
}

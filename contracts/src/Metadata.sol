// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AttributeRegistry} from "./AttributeRegistry.sol";
import {GameEngine, EngineFactory} from "./GameEngine.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {ITraitReader, Traits} from "./Traits.sol";

interface IPetRecords {
    function ownerOf(uint256 id) external view returns (address);
    function pets(uint256 id) external view returns (address, uint32, uint8, uint16, uint256);
}

/// @notice One authoritative reader on Genesis for all five collections in this round.
/// Editors can change display paths only. No external JSON or player-supplied trait controls settlement.
abstract contract Metadata is ITraitReader {
    using Strings for uint256;

    AttributeRegistry public immutable attributes;
    GameEngine public immutable engine;

    constructor(address factory) {
        attributes = new AttributeRegistry();
        attributes.bootstrap();
        engine = EngineFactory(factory).createEngine(attributes);
        require(engine.attributes() == attributes);
    }

    error UnknownCollection();
    error UnknownType();
    error MissingGeneration();
    error InvalidImage();

    mapping(address => string) public baseURI;
    event BaseURIChanged(address indexed collection, string uri);
    mapping(address => mapping(uint256 => string)) public imageURI;
    event ImageChanged(address indexed collection, uint256 indexed id, string uri);

    function _registry() internal view virtual returns (Homestead);
    function _checkEditor() internal view virtual;

    function generationLabel(uint32 generation) public pure returns (string memory) {
        if (generation == 0) revert MissingGeneration();
        if (generation == 1) return "Genesis";
        return uint256(generation).toString();
    }

    /// @dev Legacy inventory numbers are the 55 concrete recipes in this build, not reserved ID bands.
    function _item(uint256 id) private pure returns (Traits.Data memory t) {
        t.generation = 1;
        if (id >= 3000 && id <= 3015) {
            t.category = Traits.Category.Seed;
            t.variant = id - 3000;
        } else if (id >= 4000 && id <= 4015) {
            t.category = Traits.Category.Crop;
            t.variant = id - 4000;
        } else if (id >= 5000 && id <= 5010) {
            t.category = Traits.Category.Livestock;
            t.variant = id - 5000;
        } else if (id >= 6000 && id <= 6010) {
            t.category = Traits.Category.Product;
            t.variant = id - 6000;
        } else if (id == 7000) {
            t.category = Traits.Category.Fertilizer;
            t.effect = Traits.Effect.FertilizerCredit;
            t.bonusBps = Traits.FERTILIZER;
        } else {
            revert UnknownType();
        }
    }

    /// @notice ERC-1155 reads describe registered types even at zero supply.
    /// ERC-721 reads require a minted, unburned token, including for archived pets.
    function assetTraits(address collection, uint256 id) public view returns (Traits.Data memory t) {
        Homestead home = _registry();
        if (collection == address(0) || address(home) == address(0)) revert UnknownCollection();
        if (collection == address(home.characters())) {
            (t.generation, t.typeId) = home.characters().designOf(id);
            t.category = Traits.Category.Character;
            AttributeRegistry.Profile memory design = attributes.profile(t.category, t.generation, t.typeId);
            t.variant = design.variant;
            t.bonuses = design.bonuses;
        } else if (collection == address(home.houses()) || collection == address(home.farms())) {
            bool farm = collection == address(home.farms());
            t.category = farm ? Traits.Category.Farm : Traits.Category.House;
            AssetRegistry.Kind kind = farm ? AssetRegistry.Kind.Farm : AssetRegistry.Kind.House;
            (, uint32 gen, AssetRegistry.Climate climate) = home.propertyInfo(kind, id);
            if (gen == 0) revert UnknownType();
            t.generation = gen;
            t.variant = id;
            t.climate = uint8(climate);
            t.typeId = id;
            t.bonuses = attributes.profile(t.category, gen, id).bonuses;
        } else if (collection == address(home.wildlife())) {
            IPetRecords pet = IPetRecords(collection);
            pet.ownerOf(id);
            (, uint32 gen, uint8 species, uint16 bonus,) = pet.pets(id);
            t.category = Traits.Category.Pet;
            t.generation = gen;
            t.variant = species;
            t.typeId = attributes.petDesignOf(id);
            t.bonuses.growth = bonus;
        } else if (collection == address(home.items())) {
            if (id > 7000) {
                t.generation = attributes.itemGeneration(id);
                if (t.generation == 0) revert UnknownType();
                t.category = Traits.Category.Item;
                t.variant = id;
            } else {
                t = _item(id);
            }
            t.typeId = id;
        } else {
            revert UnknownCollection();
        }
        if (t.category <= Traits.Category.Pet) (t.effect, t.bonusBps) = Traits.primary(t.bonuses);
        t.generationLabel = generationLabel(t.generation);
    }

    /// @notice Stable numeric identity and the canonical display label. No URI lookup.
    function generationOf(address collection, uint256 id)
        external
        view
        returns (uint32 generation, string memory label)
    {
        Traits.Data memory t = assetTraits(collection, id);
        return (t.generation, t.generationLabel);
    }

    /// @notice Current ownership check for one specified token, not a redemption or a historical snapshot.
    /// Unknown collections, unregistered IDs and nonexistent ERC-721s revert like assetTraits.
    function holdsGeneration(address player, address collection, uint256 id, uint32 expected)
        external
        view
        returns (bool)
    {
        Traits.Data memory t = assetTraits(collection, id);
        if (player == address(0) || expected != t.generation) return false;
        if (t.category == Traits.Category.Character || t.category == Traits.Category.Pet) {
            return IERC721(collection).ownerOf(id) == player;
        }
        return IERC1155(collection).balanceOf(player, id) != 0;
    }

    /// @notice Optional IPFS or HTTPS artwork for one existing token or registered type.
    function setImageURI(address collection, uint256 id, string calldata uri) external {
        _checkEditor();
        assetTraits(collection, id);
        _validate(uri);
        imageURI[collection][id] = uri;
        emit ImageChanged(collection, id, uri);
    }

    /// @notice One directory per collection. An empty string restores the on-chain renderer.
    function setBaseURI(address collection, string calldata uri) external {
        _checkEditor();
        Homestead home = _registry();
        if (
            collection == address(0) || address(home) == address(0)
                || (collection != address(home.characters())
                    && collection != address(home.houses())
                    && collection != address(home.farms())
                    && collection != address(home.wildlife())
                    && collection != address(home.items()))
        ) revert UnknownCollection();
        _validate(uri);
        bytes calldata path = bytes(uri);
        if (path.length != 0 && path[path.length - 1] != "/") revert InvalidImage();
        baseURI[collection] = uri;
        emit BaseURIChanged(collection, uri);
    }

    function _validate(string calldata uri) private pure {
        bytes calldata value = bytes(uri);
        if (value.length != 0) {
            if (
                value.length > 512
                    || !((value.length > 7 && bytes7(value[:7]) == "ipfs://")
                        || (value.length > 8 && bytes8(value[:8]) == "https://"))
            ) revert InvalidImage();
            for (uint256 i; i < value.length; ++i) {
                if (value[i] < 0x21 || value[i] > 0x7e || value[i] == 0x22 || value[i] == 0x5c) revert InvalidImage();
            }
        }
    }

    function _attribute(string memory key, string memory value) private pure returns (string memory) {
        return string.concat('{"trait_type":"', key, '","value":"', value, '"}');
    }

    function metadataURI(address collection, uint256 id) external view returns (string memory) {
        Traits.Data memory t = assetTraits(collection, id);
        string memory base = baseURI[collection];
        if (bytes(base).length != 0) {
            if (t.category == Traits.Category.Character) return string.concat(base, id.toString(), ".json");
            if (t.category == Traits.Category.Pet) {
                // A pet ID is assigned at tame time. Every instance of a design in a generation
                // shares its static description, never its ownership or equipment state.
                return string.concat(base, uint256(t.generation).toString(), "/", t.typeId.toString(), ".json");
            }
            // Resolve the ERC-1155 {id} convention here, including the leading zeros.
            bytes memory hexId = bytes(id.toHexString(32));
            bytes memory filename = new bytes(64);
            for (uint256 i; i < 64; ++i) {
                filename[i] = hexId[i + 2];
            }
            return string.concat(base, string(filename), ".json");
        }
        string[10] memory names =
            ["Character", "House", "Farm", "Pet", "Seed", "Crop", "Livestock", "Product", "Fertilizer", "Item"];
        string[8] memory effects = [
            "None",
            "Growth",
            "First watering",
            "Fertilizing",
            "Coastal growth",
            "Taming",
            "Pet amplifier",
            "Fertilizer credit"
        ];
        string memory category = names[uint8(t.category)];
        string memory attrs = string.concat(
            _attribute("Generation", t.generationLabel),
            ',{"trait_type":"Generation ID","value":',
            uint256(t.generation).toString(),
            "}",
            ",",
            _attribute("Design ID", t.typeId.toString()),
            ",",
            _attribute("Category", category),
            ",",
            _attribute("Variant", t.variant.toString())
        );
        if (t.category == Traits.Category.Character) {
            attrs = string.concat(attrs, ",", _attribute("Race", _registry().raceName(uint8(t.variant))));
        }
        if (t.climate != 0) {
            string[4] memory climates = ["None", "Plains", "Coast", "Highlands"];
            attrs = string.concat(attrs, ",", _attribute("Climate", climates[t.climate]));
        }
        if (t.effect != Traits.Effect.None) {
            attrs = string.concat(
                attrs,
                ",",
                _attribute("Effect", effects[uint8(t.effect)]),
                ',{"trait_type":"Bonus (bps)","value":',
                uint256(t.bonusBps).toString(),
                "}"
            );
        }
        Traits.Bonuses memory b = t.bonuses;
        uint16[6] memory modifiers = [b.growth, b.firstWater, b.fertilize, b.coastGrowth, b.taming, b.petAmplifier];
        for (uint256 i; i < modifiers.length; ++i) {
            if (modifiers[i] != 0) {
                attrs = string.concat(
                    attrs, ',{"trait_type":"', effects[i + 1], ' (bps)","value":', uint256(modifiers[i]).toString(), "}"
                );
            }
        }
        string memory art = imageURI[collection][id];
        string memory image = bytes(art).length == 0 ? "" : string.concat(',"image":"', art, '"');
        bytes memory json = abi.encodePacked(
            '{"name":"BlockShire ', category, " #", id.toString(), '"', image, ',"attributes":[', attrs, "]}"
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }
}

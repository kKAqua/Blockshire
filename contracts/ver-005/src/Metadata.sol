// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AttributeRegistry} from "./AttributeRegistry.sol";
import {GameEngine, EngineFactory} from "./GameEngine.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {ITraitReader, Traits} from "./Traits.sol";

interface IMetadataNotifier {
    function metadataChanged(uint256 id) external;
}

interface IPetValues {
    function individual(uint256) external view returns (uint64,uint64,uint16,bool);
    function terrain(uint32,uint64,uint64,uint8) external view returns (uint16);
}
interface IPetRecords {
    function ownerOf(uint256 id) external view returns (address);
    function pets(uint256 id) external view returns (address, uint32, uint8, uint16, uint256);
}

/// @notice One authoritative reader on Genesis for all six collections in this round.
/// Editors can change display paths only. No external JSON or player-supplied trait controls settlement.
abstract contract Metadata is ITraitReader {
    using Strings for uint256;

    // Registry at construction, engine at one-time Genesis finalization.
    AttributeRegistry public attributes;
    GameEngine public engine;

    constructor() {
        attributes = new AttributeRegistry();
    }

    /// @dev Split the code deposit across transactions to fit the per-transaction gas limit.
    function _createEngine(address factory) internal {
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
    mapping(address => bool) public metadataDirectory;

    function _registry() internal view virtual returns (Homestead);
    function _checkEditor() internal view virtual;

    function generationLabel(uint32 generation) public pure returns (string memory) {
        if (generation == 0) revert MissingGeneration();
        if (generation == 1) return "Genesis";
        return uint256(generation).toString();
    }

    // Keep the allowlist identical for metadata editing and treasury quotes.
    // Share the registry reads so Genesis stays below the initcode limit.
    enum Collection { Character, House, Farm, Pet, Goods, Item, Other }

    function _collection(Homestead home, address token) private view returns (Collection) {
        if (token == address(0) || address(home) == address(0)) revert UnknownCollection();
        if (token == address(home.characters())) return Collection.Character;
        if (token == address(home.houses())) return Collection.House;
        if (token == address(home.farms())) return Collection.Farm;
        if (token == address(home.wildlife())) return Collection.Pet;
        if (token == address(home.farmGoods())) return Collection.Goods;
        if (token == address(home.items())) return Collection.Item;
        return Collection.Other;
    }

    /// @notice ERC-1155 reads describe registered types even at zero supply.
    /// ERC-721 reads require a minted, unburned token, including for archived pets.
    function assetTraits(address collection, uint256 id) public view returns (Traits.Data memory t) {
        Homestead home = _registry();
        Collection group = _collection(home, collection);
        if (group == Collection.Other) revert UnknownCollection();
        if (group == Collection.Character) {
            (t.generation, t.typeId) = home.characters().designOf(id);
            t.category = Traits.Category.Character;
            AttributeRegistry.Profile memory design = attributes.profile(t.category, t.generation, t.typeId);
            t.variant = design.variant;
            t.bonuses = design.bonuses;
        } else if (group == Collection.House || group == Collection.Farm) {
            bool farm = group == Collection.Farm;
            t.category = farm ? Traits.Category.Farm : Traits.Category.House;
            AssetRegistry.Kind kind = farm ? AssetRegistry.Kind.Farm : AssetRegistry.Kind.House;
            IERC721(collection).ownerOf(id);
            // Only immutable design rules use the low word. Never truncate the instance ID.
            uint32 design = uint32(id);
            (, uint32 gen, AssetRegistry.Climate climate) = home.propertyInfo(kind, design);
            if (gen == 0) revert UnknownType();
            t.generation = gen;
            t.variant = design;
            t.climate = uint8(climate);
            t.typeId = design;
            t.bonuses = attributes.profile(t.category, gen, design).bonuses;
        } else if (group == Collection.Pet) {
            IPetRecords pet = IPetRecords(collection);
            pet.ownerOf(id);
            (, uint32 gen, uint8 species,,) = pet.pets(id);
            t.category = Traits.Category.Pet;
            t.generation = gen;
            t.variant = species;
            t.typeId = attributes.petDesignOf(id);
            t.bonuses = attributes.profile(t.category,gen,t.typeId).bonuses;
        } else {
            t = engine.inventoryTraits(group == Collection.Item, id);
        }
        if (t.category <= Traits.Category.Pet) {
            t.special = home.talentLogic().specialAt(t.category, t.generation, t.typeId, type(uint64).max);
            IPetValues camp;
            uint16 tv;
            if (t.category == Traits.Category.Pet) {
                camp = IPetValues(home.wildlife().habitat());
                (,,tv,) = camp.individual(id);
                Traits.Bonuses memory b = t.bonuses;
                b.growth = Traits.scaled(b.growth,tv);
                b.firstWater = Traits.scaled(b.firstWater,tv);
                b.fertilize = Traits.scaled(b.fertilize,tv);
                b.coastGrowth = Traits.scaled(b.coastGrowth,tv);
                b.taming = Traits.scaled(b.taming,tv);
                b.petAmplifier = Traits.scaled(b.petAmplifier,tv);
                for (uint8 j; j < 7; ++j) t.special[j] = Traits.scaled(t.special[j],tv);
            }
            (t.effect, t.bonusBps) = Traits.primary(t.bonuses);
            if (t.category == Traits.Category.Pet && t.effect == Traits.Effect.None) {
                for (uint8 j=1;j<=3;j+=2) {
                    uint16 bonus = camp.terrain(t.generation,uint64(t.typeId),type(uint64).max,j);
                    if (bonus == 0) continue;
                    t.effect = j == 1 ? Traits.Effect.PlainsGrowth : Traits.Effect.HighlandGrowth;
                    t.bonusBps = Traits.scaled(bonus,tv);
                    break;
                }
            }
            for (uint8 i; i < 7 && t.effect == Traits.Effect.None; ++i) {
                if (t.special[i] != 0) {
                    t.effect = Traits.Effect(i + 9);
                    t.bonusBps = t.special[i];
                }
            }
        }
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
        if (t.category <= Traits.Category.Pet) {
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
        // Indexers listen on the NFT address, not on the shared registry.
        IMetadataNotifier(collection).metadataChanged(id);
    }

    /// @notice Optional per-collection directory for external_url. ERC-721 files use full decimal IDs.
    function setBaseURI(address collection, string calldata uri) external {
        _directory(collection, uri);
    }

    /// @notice Opt in to stable tokenURI/uri paths. An empty directory restores inline metadata.
    function setMetadataBaseURI(address collection, string calldata uri) external {
        _directory(collection, uri);
    }

    // Both selectors intentionally share one code path. Passing a constant
    // boolean makes the IR optimizer specialize the entire storage write twice.
    function _directory(address collection, string calldata uri) private {
        _checkEditor();
        Homestead home = _registry();
        Collection group = _collection(home, collection);
        bool notify = group <= Collection.Pet;
        if (group == Collection.Other) {
            if (msg.sig != this.setMetadataBaseURI.selector) revert UnknownCollection();
            notify = home.farmRoster().childDirectory(collection);
        }
        _validate(uri);
        bytes calldata path = bytes(uri);
        if (path.length != 0 && path[path.length - 1] != "/") revert InvalidImage();
        metadataDirectory[collection] = msg.sig == this.setMetadataBaseURI.selector && path.length != 0;
        baseURI[collection] = uri;
        emit BaseURIChanged(collection, uri);
        if (notify) IMetadataNotifier(collection).metadataChanged(type(uint256).max);
    }

    function _validate(string calldata uri) private pure {
        bytes calldata value = bytes(uri);
        if (value.length == 0) return;
        // Keep the bounded ASCII check in the Genesis code budget. Calldata has
        // already been range checked by the ABI decoder. No memory is modified.
        bool valid;
        assembly ("memory-safe") {
            let prefix := calldataload(value.offset)
            let ipfs := and(gt(value.length, 7), eq(shr(200, prefix), 0x697066733a2f2f))
            let https := and(gt(value.length, 8), eq(shr(192, prefix), 0x68747470733a2f2f))
            valid := and(lt(value.length, 513), or(ipfs, https))
            let end := add(value.offset, value.length)
            for { let i := value.offset } and(valid, lt(i, end)) { i := add(i, 1) } {
                let c := byte(0, calldataload(i))
                // Unsigned wrap also excludes bytes below '!'. Reject quotes and backslashes.
                if or(gt(sub(c, 33), 93), or(eq(c, 34), eq(c, 92))) { valid := 0 }
            }
        }
        if (!valid) revert InvalidImage();
    }

    /// The home's immutable assessor authenticates the affected collection
    /// and originating game module. This callback cannot alter any game state.
    function publishMetadata(address token, uint256 id) external {
        require(msg.sender == address(_registry().animalAppraisal()));
        IMetadataNotifier(token).metadataChanged(id);
    }

    /// @dev Only a call from the verified collection can take the stable URL
    /// branch. A direct read by the metadata service always gets live JSON.
    function metadataURI(address collection, uint256 id) external view returns (string memory) {
        Traits.Data memory t = assetTraits(collection, id);
        return engine.renderURI(t, id, imageURI[collection][id], collection,
            msg.sender == collection && metadataDirectory[collection]);
    }
}

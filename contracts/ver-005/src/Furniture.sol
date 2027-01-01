// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {UnlockCatalog} from "./UnlockCatalog.sol";
import {DesignCatalog} from "./DesignCatalog.sol";
import {StudioPortrait} from "./StudioPortrait.sol";
import {SaleZone} from "./SaleZone.sol";
import {StudioArt} from "./StudioArt.sol";
import {SaleBundle} from "./SaleBundle.sol";
import {ShopCollection} from "./ShopCollection.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

interface IFurnishedHouses {
    function designOf(uint256 id) external view returns (uint32);
    function ownerOf(uint256 id) external view returns (address);
    function furniture() external view returns (address);
    function interiorChanged(uint256 id) external;
}
interface IRoomActors { function wardrobe() external view returns (address); }
interface IRoomGame {
    function characters() external view returns (IRoomActors);
    function homestead() external view returns (IRoomHome); }
interface IRoomHome { function farmRoster() external view returns (IRoomRoster); }
interface IRoomRoster { function bedRemoved(address owner, uint256 house) external; }

/// A room belongs to a full house token, never to its design or the editor session.
/// A placed copy remains in its owner's ERC-1155 balance. Only the house hook
/// may move reserved copies and all saved placements travel with the house.
contract Furniture is SaleBundle {
    DesignCatalog public catalog;
    // Same deployment transaction as the design catalog. No authority
    // over unlocks, pricing or fees is delegated to the collection.
    UnlockCatalog public unlockCatalog;
    mapping(address => uint256) private wardrobes;
    string public constant name = "BlockShire Furniture";
    string public constant symbol = "BSFUR";
    IFurnishedHouses public houses;
    // Split creation bytecode across the two existing deployment transactions.
    StudioPortrait public portraits = new StudioPortrait();
    SaleZone public saleZone;

    function installAtlas(bytes calldata data) external {
        if (!_linked() || msg.sender != IRoomGame(address(game)).characters().wardrobe()) revert Unauthorized();
        portraits.install(data);
    }

    function _collection() internal view override returns (address) { return address(houses); }
    function _notify(uint256 id) internal override { houses.interiorChanged(id); }

    function saleDigest(uint256 id) public view override returns (bytes32) {
        (, uint32[] memory props) = layout(id);
        if (props.length == 0) return 0;
        return keccak256(abi.encode(block.chainid, address(this), id, props));
    }

    // Bits 0..7 design (token - 1000), 8..17 X, 18..25 Y, 26 rear,
    // 27..29 room, 30 side, 31 bound. Eight placements per storage word.
    // Version zero has never been issued. Version one uses the immutable
    // two-piece plan below to avoid two cold SSTOREs during random delivery.
    struct Interior {
        uint96 version;
        bool bed;
        uint32[] props;
    }
    mapping(uint256 => Interior) private interiors;
    event Arranged(address indexed player, uint256 indexed house, uint256 version);
    error InvalidPlacement();

    constructor(address collection, address round) ShopCollection(round) {
        houses = IFurnishedHouses(collection);
        saleZone = new SaleZone(round);
        catalog = new DesignCatalog(round);
        unlockCatalog = new UnlockCatalog(address(IRoomGame(round).homestead()));
    }

    function _linked() internal view override returns (bool) {
        return houses.furniture() == address(this);
    }

    function _valid(uint256 item) internal view override returns (bool) {
        return item > 1000 && (item <= 1064 || catalog.exists(5, item - 1000));
    }

    function issued(uint256 house) public view returns (bool) {
        return interiors[house].version != 0;
    }

    function hasWardrobe(address player) external view returns (bool) {
        return wardrobes[player] != 0;
    }

    function raceName(uint8 race) external view returns (string memory) {
        if (!catalog.exists(13,race)) revert InvalidPlacement();
        return catalog.nameOf(13,race);
    }

    function hasBed(uint256 house) external view returns (bool) {
        return interiors[house].bed;
    }

    function _floor(uint32 design) private view returns (uint32) {
        if (design < 3) return design;
        if (!catalog.exists(7,design)) revert InvalidPlacement();
        return catalog.baseOf(7,design);
    }

    function _starter(uint32 design) private view returns (uint32[] memory words) {
        design = _floor(design);
        words = new uint32[](2);
        // Bedroom templates: Hearth, Royal canopy, Forest bed + Curtain wardrobe.
        if (design == 0) (words[0], words[1]) = (2189646849, 2181264898);
        else if (design == 1) (words[0], words[1]) = (2458080785, 3593694722);
        else if (design == 2) (words[0], words[1]) = (2594418209, 3734226434);
        else revert InvalidPlacement();
    }

    function layout(uint256 house) public view returns (uint256 revision, uint32[] memory props) {
        Interior storage scene = interiors[house];
        revision = scene.version;
        if (revision == 1) return (1, _starter(houses.designOf(house)));
        props = scene.props;
    }

    /// Recovery for a house minted before linking or to an ERC-721-only wallet.
    function claim(uint256 house) external nonReentrant {
        if (!_linked() || houses.ownerOf(house) != msg.sender) revert Unauthorized();
        if (issued(house)) revert Unavailable();
        _issue(msg.sender, house);
        houses.interiorChanged(house);
    }

    function _issue(address owner, uint256 house) private {
        uint32[] memory words = _starter(houses.designOf(house));
        Interior storage scene = interiors[house];
        scene.version = 1;
        scene.bed = true;
        _deliver(address(0), owner, words);
        emit Arranged(owner, house, 1);
    }

    event OriginalDeferred(uint256 indexed house);

    /// Only the guarded mint hook can try issuing to a contract wallet.
    function issueOriginal(address to, uint256 house) external {
        if (msg.sender != address(this)) revert Unauthorized();
        _issue(to, house);
    }

    function _deliver(address from, address to, uint32[] memory words) private {
        uint256[] memory ids = new uint256[](words.length);
        uint256[] memory units = new uint256[](words.length);
        for (uint256 i; i < words.length; ++i) {
            ids[i] = 1000 + uint256(uint8(words[i]));
            units[i] = 1;
            ++worn[to][ids[i]];
            if (_closet(_template(uint8(words[i])))) ++wardrobes[to];
        }
        if (from == address(0)) _mintBatch(to, ids, units, "");
        else _safeBatchTransferFrom(from, to, ids, units, "");
    }

    function _template(uint8 design) private view returns (uint8) {
        return design <= 64 ? design : uint8(catalog.baseOf(5,design));
    }

    function _closet(uint8 design) private pure returns (bool) {
        return design == 2 || design == 18;
    }

    function _bed(uint8 design) private pure returns (bool) {
        return design == 1 || design == 17 || design == 33;
    }

    function _release(address player, uint32[] memory props) private {
        for (uint256 i; i < props.length; ++i) {
            uint8 design = uint8(props[i]);
            --worn[player][1000 + uint256(design)];
            if (_closet(_template(design))) --wardrobes[player];
        }
    }

    /// Replace every room atomically. Every saved placement is bound, even for legacy callers.
    /// Clearing a room frees the units but never restores the initial grant.
    function arrange(uint256 house, uint32[] calldata props, uint256 expectedRevision) external nonReentrant {
        if (!_linked() || houses.ownerOf(house) != msg.sender) revert Unauthorized();
        (uint256 version, uint32[] memory prior) = layout(house);
        if (version != expectedRevision) revert Stale();
        if (version == 0) revert Unavailable();
        (, uint256 until) = saleLock(house);
        if (until != 0) revert SaleLockedUntil(until);
        if (props.length > 64) revert InvalidPlacement();
        uint32[] memory next = props;
        _release(msg.sender, prior);
        uint256 floor = _floor(houses.designOf(house));
        uint256 rooms = 1 + floor * 2;
        bool bed;
        for (uint256 i; i < props.length; ++i) {
            uint32 word = props[i];
            next[i] = word | uint32(1 << 31);
            uint8 design = uint8(word);
            uint256 x = (word >> 8) & 1023;
            if (design == 0 || ((word >> 27) & 7) >= rooms || (x >= 768 && x < 800) || x >= 992) {
                revert InvalidPlacement();
            }
            uint256 item = 1000 + uint256(design);
            if (++worn[msg.sender][item] > balanceOf(msg.sender, item)) revert Unavailable();
            uint8 template = _template(design);
            if (_closet(template)) ++wardrobes[msg.sender];
            if (_bed(template)) {
                uint256 bedroom = floor == 0 ? 0 : floor + 1;
                if (((word >> 27) & 7) != bedroom) revert InvalidPlacement();
                bed = true;
            }
        }
        Interior storage scene = interiors[house];
        if (scene.bed && !bed) IRoomGame(address(game)).homestead().farmRoster().bedRemoved(msg.sender, house);
        scene.bed = bed;
        scene.props = next;
        emit Arranged(msg.sender, house, ++scene.version);
        houses.interiorChanged(house);
    }

    /// Invoked inside the ERC-721 update. A receiver rejection reverts the
    /// whole sale. Keep the original order, room, facing and coordinates.
    function transition(address from, address to, uint256 house) external nonReentrant {
        if (msg.sender != address(houses)) revert Unauthorized();
        if (from == address(0)) {
            uint32 design = houses.designOf(house);
            if (design > 2 && !catalog.exists(7,design)) return;
            if (to.code.length == 0) _issue(to, house);
            else {
                try this.issueOriginal{gas: 300_000}(to, house) {}
                catch { emit OriginalDeferred(house); }
            }
            return;
        }
        _consumeLock(house);
        (uint256 version, uint32[] memory props) = layout(house);
        if (version == 0) return;
        _release(from, props);
        Interior storage scene = interiors[house];
        // Materialize the virtual initial layout before bumping the version.
        if (version == 1) scene.props = props;
        emit Arranged(to, house, ++scene.version);
        if (props.length != 0) _deliver(from, to, props);
    }

    /// Aggregate repeated designs once. Reserved designs without a published
    /// name are identified by their real ERC-1155 token number.
    function extraTraits(uint256 id) external view returns (string memory) {
        (uint256 version, uint32[] memory props) = layout(id);
        string memory attrs = string.concat(
            ',{"trait_type":"Interior Revision","value":', Strings.toString(version),
            '},{"trait_type":"Bound Furniture","value":', Strings.toString(props.length),
            '},{"trait_type":"Bed","value":"', interiors[id].bed ? "Yes" : "No", '"}', _lockTraits(id));
        uint8[256] memory counts;
        for (uint256 i; i < props.length; ++i) ++counts[uint8(props[i])];
        string[64] memory labels = _labels();
        for (uint256 d = 1; d < counts.length; ++d) {
            if (counts[d] == 0) continue;
            attrs = string.concat(attrs, ',{"trait_type":"Included #', Strings.toString(1000 + d),
                string.concat(" ", d > 64 ? catalog.nameOf(5,d) : labels[d-1]), '","value":', Strings.toString(counts[d]), '}');
        }
        return attrs;
    }

    // ERC-721 token IDs and ERC-1155 item numbers remain the original ledgers' keys.
    function decorate(uint8 group, uint32 generation, uint256 design, string memory art, string memory attrs)
        external view returns (string memory, string memory)
    {
        uint8 kind = group < 4 ? 6 + group : group == 9 ? 11 : group == 6 ? 12 : 10;
        uint256 key = design;
        if (kind == 6 || kind == 9) {
            if (design > type(uint32).max) return (art,attrs);
            key |= uint256(generation) << 32;
        }
        string memory label = catalog.nameOf(kind,key);
        if (bytes(label).length != 0) {
            attrs = string.concat(attrs, ',{"trait_type":"Studio Design","value":"', label, '"}');
            if (bytes(art).length == 0 && kind != 6 && kind != 9) {
                art = StudioArt.cover(kind == 7 ? "Houses" : kind == 8 ? "Farms" : kind == 11 ? "Items" : "Farm", design);
            }
        }
        return (art,attrs);
    }

    function _labels() private pure returns (string[64] memory) {
        // Matches the Studio furniture catalogue in design order.
        return [
            "Hearth bed", "Curtain wardrobe", "Candle nightstand", "Sprout medallion",
            "Harvest sink", "Kettle stove", unicode"Joiner’s bench", "Tea table",
            "Oak stool", "Crimson rug", "Oak barrel", "Carrot basket",
            "Knitting basket", "Market boots", "Drying herbs", "Fiddle leaf",
            "Royal canopy", "Golden bud wardrobe", "Writing desk", "Ivy bookcase",
            "Rose armchair", "Velvet footstool", "Dining chair", "Dining table",
            "Emerald carpet", "Dining bench", "Brassbound chest", "Lute",
            "House standard", "Pendulum clock", "Valley painting", "Hydrangea box",
            "Forest bed", "Window seat", unicode"Alchemist’s bench", "Apothecary",
            "Brass telescope", unicode"Stargazer’s desk", "Bread oven", "Potting bench",
            "Moss circle", "Constellation rug", "Violet runner", "Amber lantern",
            "Hanging blooms", "Lavender vase", "Potion crate", "Sky cabinet",
            "End table", "Low sideboard", "Oak worktable", "Wall shelf",
            "Porcelain set", "Candle", "Meadow jug", "Stack of books",
            "Armillary sphere", "Amethyst", "Orchard basket", "Candelabrum",
            "Moon garland", "Festival flags", "Watering can", "Seedling"
        ];
    }

    function uri(uint256 item) public view override returns (string memory) {
        return metadataJSON(item);
    }

    function metadataJSON(uint256 item) public view returns (string memory) {
        if (item <= 1000 || item > 1255) revert InvalidPlacement();
        string memory art = StudioArt.cover("Furniture", item);
        string memory label;
        if (item > 1064 && catalog.exists(5,item-1000)) {
            label = string.concat(catalog.nameOf(5,item-1000)," ");
        }
        bytes memory json = abi.encodePacked('{"name":"BlockShire Furniture ', label, '#', Strings.toString(item),
            '","image":"', art,
            '","description":"Save to bind this piece to its house. Store and save to release it.",',
            '"attributes":[{"trait_type":"Collection","value":"Furniture"},{"trait_type":"Design","value":',
            Strings.toString(item - 1000), '},{"trait_type":"Design ID","value":"', Strings.toString(item), '"}]}');
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }
}

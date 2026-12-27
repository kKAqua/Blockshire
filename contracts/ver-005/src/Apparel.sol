// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {DesignCatalog, GenesisWear} from "./DesignCatalog.sol";
import {StudioPortrait} from "./StudioPortrait.sol";
import {StudioArt} from "./StudioArt.sol";
import {SaleBundle} from "./SaleBundle.sol";
import {ShopCollection} from "./ShopCollection.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

interface IClosetGame { function houses() external view returns (IClosetHouses); }
interface IClosetHouses { function furniture() external view returns (IClosetDecor); }
interface IClosetDecor {
    function hasWardrobe(address player) external view returns (bool);
    function catalog() external view returns (DesignCatalog);
    function portraits() external view returns (StudioPortrait);
    function installAtlas(bytes calldata data) external;
}

interface IWearer {
    function identity(uint256 id) external view returns (uint256 generation, uint256 raceId);
    function ownerOf(uint256 id) external view returns (address);
    function appearanceChanged(uint256 id) external;
    function wardrobe() external view returns (address);
}

/// Visual inventory only. Neither Traits nor any game calculation reads a Look.
/// One copy is reserved per equipped slot. Only the ERC721 itself can move a
/// reserved copy, and only to the new owner as part of that character transfer.
contract Apparel is SaleBundle {
    struct Look {
        uint8 outfit;
        uint8 headwear;
        uint8 hair;
        uint24 dye;
        uint8 iris;
        bool bindOutfit;
        bool bindHeadwear;
    }

    // Set once in the constructor. Every round has the same verifiable runtime.
    IWearer public characters;
    mapping(uint256 => Look) private saved;
    mapping(uint256 => bool) public issued;
    mapping(uint256 => uint256) public revision;
    event Dressed(uint256 indexed id, uint256 revision);
    string public constant name = "BlockShire Apparel";
    string public constant symbol = "BSAPP";

    constructor(address collection, address round) ShopCollection(round) {
        characters = IWearer(collection);
    }

    function _linked() internal view override returns (bool) {
        return characters.wardrobe() == address(this);
    }

    function catalog() public view returns (DesignCatalog) {
        return IClosetGame(address(game)).houses().furniture().catalog();
    }

    function _valid(uint256 item) internal view override returns (bool) {
        if (item == 0 || item > 355) return false;
        uint8 kind = item <= 100 ? 1 : 2;
        uint256 slot = kind == 1 ? item : item - 100;
        // Original items must also be readable before the pool is linked.
        return slot <= GenesisWear.count(kind) || catalog().exists(kind,slot);
    }

    function _rig(uint256 race) private view returns (uint256) {
        if (race < 13) return race;
        DesignCatalog designs = catalog();
        if (!designs.exists(13,race)) revert InvalidLook();
        return designs.baseOf(13,race);
    }

    // The order is GenesisPlan.raceName. Race is always read from identity,
    // never from a client-supplied field, inventory or mutable game bonuses.
    function _original(uint256 race) private pure returns (Look memory) {
        if (race == 0) return Look(3, 0, 3, 0x8d4d36, 1, true, false);
        if (race == 1) return Look(4, 0, 7, 0xf2c05b, 4, true, false);
        if (race == 2) return Look(6, 0, 1, 0x817895, 5, true, false);
        if (race == 3) return Look(1, 3, 6, 0xac79c6, 7, true, true);
        if (race == 4) return Look(7, 4, 7, 0xed8cbd, 6, true, true);
        if (race == 5) return Look(8, 0, 3, 0x713c64, 6, true, false);
        if (race == 6) return Look(2, 0, 9, 0xe5e4e0, 2, true, false);
        if (race == 7) return Look(9, 0, 10, 0xd96771, 4, true, false);
        if (race == 8) return Look(2, 0, 3, 0xe5e4e0, 1, true, false);
        if (race == 9) return Look(10, 5, 6, 0x57ae86, 4, true, true);
        if (race == 10) return Look(0, 0, 0, 0x000000, 0, false, false);
        if (race == 11) return Look(11, 2, 6, 0xd4f6ff, 3, true, true);
        if (race == 12) return Look(5, 0, 8, 0x372944, 7, true, false);
        revert InvalidLook();
    }

    function look(uint256 id) public view returns (Look memory value) {
        (, uint256 race) = characters.identity(id);
        if (issued[id]) return saved[id];
        // A pre-link character or an ERC721-only receiver has no item rights
        // until claiming. The freely editable palette still uses its native rig.
        value = _original(_rig(race));
        value.outfit = value.headwear = 0;
        value.bindOutfit = value.bindHeadwear = false;
    }

    function claim(uint256 id) external nonReentrant {
        if (characters.wardrobe() != address(this) || characters.ownerOf(id) != msg.sender) revert Unauthorized();
        if (issued[id]) revert Unavailable();
        _issue(msg.sender, id);
        _changed(id);
    }

    function _issue(address to, uint256 id) private {
        (, uint256 race) = characters.identity(id);
        Look memory value = _original(_rig(race));
        issued[id] = true;
        saved[id] = value;
        _bind(address(0), to, value);
    }

    /// Isolate the ERC-1155 receiver check inside the guarded mint hook.
    /// A wallet accepting ERC-721 only keeps the original claim right.
    function issueOriginal(address to, uint256 id) external {
        if (msg.sender != address(this)) revert Unauthorized();
        _issue(to, id);
    }

    function save(uint256 id, Look calldata draft, uint256 expectedRevision) external nonReentrant {
        if (characters.ownerOf(id) != msg.sender) revert Unauthorized();
        if (!issued[id]) revert Unavailable();
        if (!IClosetGame(address(game)).houses().furniture().hasWardrobe(msg.sender)) revert Unavailable();
        if (expectedRevision != revision[id]) revert Stale();
        (, uint256 until) = saleLock(id);
        if (until != 0) revert SaleLockedUntil(until);
        // Keep the ABI for older clients, but never trust client binding flags.
        Look memory next = draft;
        next.bindOutfit = next.outfit != 0;
        next.bindHeadwear = next.headwear != 0;
        (, uint256 race) = characters.identity(id);
        DesignCatalog designs = catalog();
        if ((next.outfit != 0 && !designs.exists(1,next.outfit)) ||
            (next.headwear != 0 && !designs.exists(2,next.headwear))) revert InvalidLook();
        if (_rig(race) == 10) {
            if (next.hair != 0 || next.dye != 0 || next.iris != 0) revert InvalidLook();
        } else if (!designs.exists(3,next.hair) || !designs.exists(4,next.iris)) revert InvalidLook();
        // A palette change keeps the same copy reserved. Only
        // adjust slots whose item changed, still invalidating old listings.
        Look memory prior = saved[id];
        if (prior.outfit != next.outfit) {
            if (prior.outfit != 0) --worn[msg.sender][prior.outfit];
            if (next.outfit != 0) _reserve(msg.sender, next.outfit);
        }
        if (prior.headwear != next.headwear) {
            if (prior.headwear != 0) --worn[msg.sender][uint256(100) + prior.headwear];
            if (next.headwear != 0) _reserve(msg.sender, uint256(100) + next.headwear);
        }
        saved[id] = next;
        _changed(id);
    }

    function _changed(uint256 id) private {
        characters.appearanceChanged(id); // Invalidate any outstanding character sale.
        emit Dressed(id, ++revision[id]);
    }

    function _release(address player, Look memory value) private {
        if (value.outfit != 0) --worn[player][value.outfit];
        if (value.headwear != 0) --worn[player][uint256(100) + value.headwear];
    }

    function _reserve(address player, uint256 item) private {
        if (++worn[player][item] > balanceOf(player, item)) revert Unavailable();
    }

    function transition(address from, address to, uint256 id) external nonReentrant {
        if (msg.sender != address(characters)) revert Unauthorized();
        if (from == address(0)) {
            // A live Base round must have its pinned artwork before the first draw.
            if ((block.chainid == 84532 || block.chainid == 8453) && !portraits().ready()) revert Unavailable();
            if (to.code.length == 0) _issue(to, id);
            else {
                try this.issueOriginal{gas: 240_000}(to, id) {}
                catch { emit OriginalDeferred(id); }
            }
            return;
        }
        _consumeLock(id);
        ++revision[id];
        if (!issued[id]) return;
        Look memory value = saved[id];
        _release(from, value);
        _bind(from, to, value);
    }

    event OriginalDeferred(uint256 indexed id);

    function _bind(address from, address to, Look memory value) private {
        uint256 n = value.outfit == 0 ? 0 : 1;
        if (value.headwear != 0) ++n;
        if (n == 0) return;
        uint256[] memory items = new uint256[](n);
        uint256[] memory amounts = new uint256[](n);
        if (value.outfit != 0) items[0] = value.outfit;
        if (value.headwear != 0) items[n - 1] = uint256(100) + value.headwear;
        for (uint256 i; i < n; ++i) {
            ++worn[to][items[i]];
            amounts[i] = 1;
        }
        if (from == address(0)) _mintBatch(to, items, amounts, "");
        else _safeBatchTransferFrom(from, to, items, amounts, "");
    }

    function _name(uint256 item) private view returns (string memory) {
        if (item == 0) return "NULL";
        uint8 kind = item <= 100 ? 1 : 2;
        uint256 slot = kind == 1 ? item : item - 100;
        if (slot <= GenesisWear.count(kind)) return GenesisWear.label(kind,slot);
        return catalog().nameOf(kind,slot);
    }

    function uri(uint256 item) public view override returns (string memory) {
        return metadataJSON(item);
    }

    function metadataJSON(uint256 item) public view returns (string memory) {
        if (!_valid(item)) revert InvalidLook();
        bool original = item <= 11 || (item > 100 && item <= 105);
        string memory art = original ? StudioArt.cover("Apparel", item) : StudioArt.extension("Apparel",item);
        bytes memory json = abi.encodePacked('{"name":"', _name(item),
            '","image":"', art,
            '","description":"BlockShire cosmetic. No gameplay effects.","attributes":[{"trait_type":"Collection","value":"Apparel"},{"trait_type":"Slot","value":"',
            item > 100 ? "Headwear" : "Outfit", '"},{"trait_type":"Design ID","value":"', Strings.toString(item), '"}]}');
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    /// Install the release's byte-for-byte Studio atlas once, before opening the round.
    function installPortraits(bytes calldata packed) external {
        if (msg.sender != game.owner()) revert Unauthorized();
        IClosetGame(address(game)).houses().furniture().installAtlas(packed);
    }

    function portrait(uint256 id) public view returns (string memory) {
        if (!portraits().ready()) return "";
        (, uint256 rig) = characters.identity(id);
        Look memory v = look(id);
        return portraits().image(rig, v.outfit, v.headwear, v.hair, v.dye, v.iris);
    }

    // The earlier Furniture deployment creates the round's renderer. The pool
    // still creates Apparel at the same address and exposes the same interface.
    function portraits() public view returns (StudioPortrait) {
        return IClosetGame(address(game)).houses().furniture().portraits();
    }

    function _collection() internal view override returns (address) { return address(characters); }
    function _notify(uint256 id) internal override { characters.appearanceChanged(id); }

    function saleDigest(uint256 id) public view override returns (bytes32) {
        Look memory v = look(id);
        if (v.outfit == 0 && v.headwear == 0) return 0;
        return keccak256(abi.encode(block.chainid, address(this), id, v));
    }

    function _field(string memory key, string memory value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', key, '","value":"', value, '"}');
    }

    function extraTraits(uint256 id) external view returns (string memory) {
        Look memory v = look(id);
        DesignCatalog designs = catalog();
        bytes memory rgb = bytes(Strings.toHexString(v.dye, 3));
        rgb[0] = "#";
        for (uint256 i = 1; i < 7; ++i) rgb[i] = rgb[i + 1];
        assembly ("memory-safe") { mstore(rgb, 7) }
        string memory delivery = string.concat(
            _field("Included Outfit", v.bindOutfit ? _name(v.outfit) : "None"),
            _field("Included Headwear", v.bindHeadwear ? _name(uint256(100) + v.headwear) : "None"),
            _lockTraits(id));
        return string.concat(delivery, _field("Outfit", _name(v.outfit)),
            _field("Headwear", _name(v.headwear == 0 ? 0 : uint256(100) + v.headwear)),
            _field("Outfit Bound", v.bindOutfit ? "Yes" : "No"),
            _field("Headwear Bound", v.bindHeadwear ? "Yes" : "No"),
            _field("Hair Style", v.hair == 0 ? "NULL" : designs.nameOf(3,v.hair)),
            _field("Hair Color", v.hair == 0 ? "NULL" : string(rgb)),
            _field("Eye Color", v.iris == 0 ? "NULL" : designs.nameOf(4,v.iris)));
    }
}

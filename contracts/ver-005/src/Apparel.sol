// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Bytes} from "@openzeppelin/contracts/utils/Bytes.sol";
import {StudioArt, IStableDirectory} from "./StudioArt.sol";
import {ShopCollection} from "./ShopCollection.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

interface IClosetGame { function houses() external view returns (IClosetHouses); }
interface IClosetHouses { function furniture() external view returns (IClosetDecor); }
interface IClosetDecor { function hasWardrobe(address player) external view returns (bool); }

interface IStudioWildlife { function habitat() external view returns (address); }
interface IStudioCoat { function individual(uint256 id) external view returns (uint64,uint64,uint16,bool); }

interface IWearer {
    function identity(uint256 id) external view returns (uint256 generation, uint256 raceId);
    function ownerOf(uint256 id) external view returns (address);
    function appearanceChanged(uint256 id) external;
    function wardrobe() external view returns (address);
}

/// Visual inventory only. Neither Traits nor any game calculation reads a Look.
/// One copy is reserved per equipped slot. Only the ERC721 itself can move a
/// reserved copy, and only to the new owner as part of that character transfer.
contract Apparel is ShopCollection {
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

    function _valid(uint256 item) internal pure override returns (bool) {
        return (item >= 1 && item <= 11) || (item >= 101 && item <= 105);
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
        value = _original(race);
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
        Look memory value = _original(race);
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

    function save(uint256 id, Look calldata next, uint256 expectedRevision) external nonReentrant {
        if (characters.ownerOf(id) != msg.sender) revert Unauthorized();
        if (!issued[id]) revert Unavailable();
        if (!IClosetGame(address(game)).houses().furniture().hasWardrobe(msg.sender)) revert Unavailable();
        if (expectedRevision != revision[id]) revert Stale();
        (, uint256 race) = characters.identity(id);
        if (next.outfit > 11 || next.headwear > 5 || (next.outfit == 0 && next.bindOutfit)
            || (next.headwear == 0 && next.bindHeadwear)) revert InvalidLook();
        if (race == 10) {
            if (next.hair != 0 || next.dye != 0 || next.iris != 0) revert InvalidLook();
        } else if (next.hair == 0 || next.hair > 11 || next.iris == 0 || next.iris > 8) revert InvalidLook();
        // A palette or binding change keeps the same copy reserved. Only
        // adjust slots whose item changed, still invalidating old listings.
        Look memory prior = saved[id];
        if (prior.outfit != next.outfit) {
            if (prior.outfit != 0) --worn[msg.sender][prior.outfit];
            if (next.outfit != 0) _reserve(msg.sender, next.outfit);
        }
        if (prior.headwear != next.headwear) {
            if (prior.headwear != 0) --worn[msg.sender][100 + prior.headwear];
            if (next.headwear != 0) _reserve(msg.sender, 100 + next.headwear);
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
        if (value.headwear != 0) --worn[player][100 + value.headwear];
    }

    function _reserve(address player, uint256 item) private {
        if (++worn[player][item] > balanceOf(player, item)) revert Unavailable();
    }

    function transition(address from, address to, uint256 id) external nonReentrant {
        if (msg.sender != address(characters)) revert Unauthorized();
        if (from == address(0)) {
            if (to.code.length == 0) _issue(to, id);
            else {
                try this.issueOriginal{gas: 240_000}(to, id) {}
                catch { emit OriginalDeferred(id); }
            }
            return;
        }
        ++revision[id];
        if (!issued[id]) return;
        Look memory value = saved[id];
        _release(from, value);
        if (!value.bindOutfit) value.outfit = 0;
        if (!value.bindHeadwear) value.headwear = 0;
        saved[id] = value;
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
        if (value.headwear != 0) items[n - 1] = 100 + value.headwear;
        for (uint256 i; i < n; ++i) {
            ++worn[to][items[i]];
            amounts[i] = 1;
        }
        if (from == address(0)) _mintBatch(to, items, amounts, "");
        else _safeBatchTransferFrom(from, to, items, amounts, "");
    }

    function _name(uint256 item) private pure returns (string memory) {
        if (item == 0) return "NULL";
        if (item <= 11) {
            string[11] memory outfits = ["Maid Dress","Overalls","Farmer","Fairy Dress","Grand Robe","Dragonscale Armor",
                "Moon Silk","High Collar Cloak","Shell Bikini","Leaf Dress","Snow Robe"];
            return outfits[item - 1];
        }
        string[5] memory hats = ["Golden Eggshell","Snowflake","Crescent","Halo","Flower Crown"];
        return hats[item - 101];
    }

    function uri(uint256 item) public view override returns (string memory) {
        if (!_valid(item)) revert InvalidLook();
        string memory path = StudioArt.typeURI(address(game), item);
        return bytes(path).length == 0 ? metadataJSON(item) : path;
    }

    /// Always return inline data for the resolver, even with a public directory.
    function metadataJSON(uint256 item) public pure returns (string memory) {
        if (!_valid(item)) revert InvalidLook();
        bytes memory json = abi.encodePacked('{"name":"', _name(item),
            '","image":"', StudioArt.cover("Apparel", item),
            '","description":"BlockShire cosmetic. No gameplay effects.","attributes":[{"trait_type":"Collection","value":"Apparel"},{"trait_type":"Slot","value":"',
            item > 100 ? "Headwear" : "Outfit", '"},{"trait_type":"Design ID","value":"', Strings.toString(item), '"}]}');
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    // One version nibble, one rig nibble and seven bytes for the visible slots.
    // Bindings, wallet and save counter are deliberately excluded.
    function _visual(uint256 rig, Look memory v) private pure returns (bytes8) {
        return bytes8(abi.encodePacked(uint8(0x10 | rig), v.outfit, v.headwear, v.hair, v.dye, v.iris));
    }

    /// The registered HTTPS collection directory and pixel recipe fully determine
    /// the URL. The original look always reuses the archived Studio portrait.
    function portrait(address collection, uint256 id, uint256 design) external view returns (string memory) {
        IStableDirectory hub = IStableDirectory(address(game));
        if (!hub.metadataDirectory(collection)) return "";
        bytes8 key;
        if (collection == address(characters)) {
            (,uint256 rig) = characters.identity(id);
            key = _visual(rig, look(id));
            if (key == _visual(rig, _original(rig))) return "";
        } else {
            // EstateFactory passes only Genesis pets here. The coat is frozen at mint.
            if (design == 0 || design > 15) return "";
            (,uint64 appearance,,) = IStudioCoat(IStudioWildlife(collection).habitat()).individual(id);
            uint24 coat = uint24(appearance >> 11);
            bool shimmer = (appearance & 256) != 0;
            if (coat == 0 && !shimmer) return "";
            key = bytes8(abi.encodePacked(uint8(0x10 | design), coat, uint32(shimmer ? 1 : 0)));
        }
        bytes memory base = bytes(hub.baseURI(collection));
        if (base.length < 18 || bytes8(base) != bytes8("https://") ||
            keccak256(Bytes.slice(base, base.length - 10)) != keccak256("/metadata/")) return "";
        string memory file = string(Bytes.slice(bytes(Strings.toHexString(uint64(key), 8)), 2));
        return string.concat(string(Bytes.slice(base, 0, base.length - 10)), "/images/looks/", file, ".png");
    }

    function _field(string memory key, string memory value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', key, '","value":"', value, '"}');
    }

    function extraTraits(uint256 id) external view returns (string memory) {
        Look memory v = look(id);
        string[11] memory hair = ["Buzz Cut","Twin Buns","Side Bangs","High Ponytail","Bear Hood","Short Bob",
            "Long Blunt Bangs","Bald","Full Beard","Long Curls","Short Curls"];
        string[8] memory eyes = ["Midnight","Olive","Sapphire","Emerald","Amber","Ruby","Violet","Ice Blue"];
        bytes memory rgb = bytes(Strings.toHexString(v.dye, 3));
        rgb[0] = "#";
        for (uint256 i = 1; i < 7; ++i) rgb[i] = rgb[i + 1];
        assembly ("memory-safe") { mstore(rgb, 7) }
        return string.concat(_field("Outfit", _name(v.outfit)),
            _field("Headwear", _name(v.headwear == 0 ? 0 : 100 + v.headwear)),
            _field("Outfit Bound", v.bindOutfit ? "Yes" : "No"),
            _field("Headwear Bound", v.bindHeadwear ? "Yes" : "No"),
            _field("Hair Style", v.hair == 0 ? "NULL" : hair[v.hair - 1]),
            _field("Hair Color", v.hair == 0 ? "NULL" : string(rgb)),
            _field("Eye Color", v.iris == 0 ? "NULL" : eyes[v.iris - 1]));
    }
}

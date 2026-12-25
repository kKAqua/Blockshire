// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";

interface IWearer {
    function identity(uint256 id) external view returns (uint256 generation, uint256 raceId);
    function ownerOf(uint256 id) external view returns (address);
    function appearanceChanged(uint256 id) external;
    function wardrobe() external view returns (address);
}

interface IDecorHouses {
    function ownerOf(uint256 house) external view returns (address);
    function outflow(address player, uint256 house) external view returns (uint256);
}

interface IWardrobeGame {
    function seed() external view returns (IERC20);
    function treasury() external view returns (address);
    function houses() external view returns (IDecorHouses);
    function active(address player) external view returns (bool);
    function checkOpen(uint8 module) external view;
    function owner() external view returns (address);
}

/// Visual inventory only. Neither Traits nor any game calculation reads a Look.
/// One copy is reserved per equipped slot. Only the ERC721 itself can move a
/// reserved copy, and only to the new owner as part of that character transfer.
contract Wardrobe is ERC1155, ReentrancyGuard {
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
    IWardrobeGame public game;
    mapping(uint256 => Look) private saved;
    mapping(uint256 => bool) public issued;
    mapping(uint256 => uint256) public revision;
    mapping(address => mapping(uint256 => uint256)) private equipped;
    event Dressed(uint256 indexed id, uint256 revision);
    error Unauthorized();
    error InvalidLook();
    error Unavailable();
    error Stale();

    constructor(address collection, address round) ERC1155("") {
        characters = IWearer(collection);
        game = IWardrobeGame(round);
    }

    function mint(address to, uint256 item, uint256 amount) external nonReentrant {
        if (msg.sender != game.owner() || characters.wardrobe() != address(this)) revert Unauthorized();
        if (!_valid(item) || amount == 0) revert InvalidLook();
        _mint(to, item, amount, "");
    }

    function _valid(uint256 item) private pure returns (bool) {
        return (item >= 1 && item <= 11) || (item >= 101 && item <= 105) || (item >= 1001 && item <= 1255);
    }

    // One ERC-1155 inventory per round. The two shop windows use disjoint
    // ranges. The cap counts paid mints, not founder clothing or admin grants.
    struct Listing {
        uint64 price; // whole SEED
        uint64 cap;
        uint64 sold;
        bool active;
    }
    mapping(uint256 => Listing) public listings;
    event Listed(uint256 indexed item, uint64 price, uint64 cap, bool active);
    event Purchased(address indexed buyer, uint256 indexed item, uint64 price);
    error InvalidTerms();

    function configure(uint256 item, uint64 price, uint64 cap, bool active) external nonReentrant {
        if (msg.sender != game.owner() || characters.wardrobe() != address(this)) revert Unauthorized();
        Listing storage row = listings[item];
        if (!_valid(item) || price == 0 || price > 240_000 || cap == 0 || cap > type(uint32).max
            || cap < row.sold) revert InvalidTerms();
        row.price = price;
        row.cap = cap;
        row.active = active;
        emit Listed(item, price, cap, active);
    }

    function buy(uint256 item, uint64 expectedPrice) external nonReentrant {
        if (characters.wardrobe() != address(this) || !game.active(msg.sender)) revert Unauthorized();
        game.checkOpen(4);
        Listing storage row = listings[item];
        if (!row.active || row.sold >= row.cap) revert Unavailable();
        if (row.price != expectedPrice) revert Stale();
        ++row.sold;
        // Existing admission treasury. The normal monetary close sweeps
        // receipts, with no second tax, new supply or shop-owned SEED.
        SafeERC20.safeTransferFrom(game.seed(), msg.sender, game.treasury(), uint256(expectedPrice) * 1 ether);
        _mint(msg.sender, item, 1, "");
        emit Purchased(msg.sender, item, expectedPrice);
    }

    // Low to high: catalog id (8), x (10), y (9), room (3), facing (1),
    // starter. Eight pieces share one word. Free starter fixtures never mint.
    // Legacy x < 768: x and y are pixels and bit 30 is the mirror flag.
    // Modular x = 800 + column: each column is 4 px, y's low byte counts
    // 2 px steps and y's high bit (bit 26) selects the rear pair of views.
    struct Interior {
        address author;
        uint96 version;
        uint256 departure;
        uint32[] props;
    }
    mapping(uint256 => Interior) private interiors;
    event Arranged(address indexed player, uint256 indexed house, uint256 version);
    error InvalidPlacement();

    // PropertyCollection.outflow increments on any real departure, even
    // when an owner reacquires the same house. A sold house cannot display
    // or reserve the previous owner's furniture. No property transfer hook
    // or call into a recipient wallet is required. One word per distinct
    // house using this item, independent of inventory size and other players.
    struct Placement {
        uint64 house;
        uint8 units;
        uint184 departure;
    }
    mapping(address => mapping(uint256 => Placement[])) private placed;

    function layout(uint256 house) external view returns (uint256 revision, uint32[] memory props) {
        Interior storage scene = interiors[house];
        if (scene.author == address(0) || game.houses().outflow(scene.author, house) != scene.departure) {
            return (0, new uint32[](0));
        }
        return (scene.version, scene.props);
    }

    function worn(address player, uint256 item) public view returns (uint256 units) {
        if (item <= 1000) return equipped[player][item];
        Placement[] storage slots = placed[player][item];
        if (slots.length == 0) return 0;
        IDecorHouses houses = game.houses();
        for (uint256 i; i < slots.length; ++i) {
            Placement memory p = slots[i];
            if (houses.outflow(player, p.house) == p.departure) units += p.units;
        }
    }

    // Replace the count in this house. Compact stale slots on writes so
    // selling and redecorating a series of houses cannot grow a history scan.
    function _place(IDecorHouses houses, uint256 item, uint256 house, uint256 departure, uint8 count) private {
        Placement[] storage slots = placed[msg.sender][item];
        uint256 total = count;
        for (uint256 i; i < slots.length;) {
            Placement memory p = slots[i];
            if (p.house == house || houses.outflow(msg.sender, p.house) != p.departure) {
                slots[i] = slots[slots.length - 1];
                slots.pop();
            } else {
                total += p.units;
                ++i;
            }
        }
        if (total > balanceOf(msg.sender, item)) revert Unavailable();
        if (count != 0) slots.push(Placement(uint64(house), count, uint184(departure)));
    }

    function _countProps(uint32 design, uint32[] calldata props, uint8[256] memory counts) private pure {
        uint256 fixtures;
        uint256 roomCount = design * 2 + 1;
        uint256 bedroom = design == 0 ? 0 : design + 1;
        for (uint256 i; i < props.length; ++i) {
            uint32 word = props[i];
            uint8 catalog = uint8(word);
            uint256 floor = (word >> 27) & 7;
            uint256 x = (word >> 8) & 1023;
            if (catalog == 0 || floor >= roomCount || (x >= 768 && x < 800) || x >= 992) revert InvalidPlacement();
            if (word >> 31 == 0) {
                ++counts[catalog];
            } else {
                // One freely repositionable bed and one curtain wardrobe.
                if (floor != bedroom || catalog > 2 || (fixtures & catalog) != 0) revert InvalidPlacement();
                fixtures |= catalog;
            }
        }
    }

    function arrange(uint256 house, uint32[] calldata props, uint256 expectedRevision) external nonReentrant {
        IDecorHouses houses = game.houses();
        if (characters.wardrobe() != address(this) || houses.ownerOf(house) != msg.sender) revert Unauthorized();
        uint256 departure = houses.outflow(msg.sender, house);
        if (uint32(house) > 2 || house > type(uint64).max || departure > type(uint184).max || props.length > 64) {
            revert InvalidPlacement();
        }
        Interior storage scene = interiors[house];
        bool current = scene.author == msg.sender && scene.departure == departure;
        if (expectedRevision != (current ? scene.version : 0)) revert Stale();
        uint8[256] memory counts;
        _countProps(uint32(house), props, counts);
        // Update each distinct paid SKU once, including the ones removed.
        uint256 seen;
        uint256 previous = current ? scene.props.length : 0;
        for (uint256 i; i < props.length + previous; ++i) {
            uint32 word = i < props.length ? props[i] : scene.props[i - props.length];
            if (word >> 31 != 0) continue;
            uint8 catalog = uint8(word);
            uint256 bit = uint256(1) << catalog;
            if ((seen & bit) != 0) continue;
            seen |= bit;
            _place(houses, 1000 + uint256(catalog), house, departure, counts[catalog]);
        }
        scene.author = msg.sender;
        scene.departure = departure;
        scene.props = props;
        emit Arranged(msg.sender, house, ++scene.version);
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

    function save(uint256 id, Look calldata next, uint256 expectedRevision) external nonReentrant {
        if (characters.ownerOf(id) != msg.sender) revert Unauthorized();
        if (!issued[id]) revert Unavailable();
        if (expectedRevision != revision[id]) revert Stale();
        (, uint256 race) = characters.identity(id);
        if (next.outfit > 11 || next.headwear > 5 || (next.outfit == 0 && next.bindOutfit)
            || (next.headwear == 0 && next.bindHeadwear)) revert InvalidLook();
        if (race == 10) {
            if (next.hair != 0 || next.dye != 0 || next.iris != 0) revert InvalidLook();
        } else if (next.hair == 0 || next.hair > 11 || next.iris == 0 || next.iris > 8) revert InvalidLook();
        _release(msg.sender, saved[id]);
        if (next.outfit != 0) _reserve(msg.sender, next.outfit);
        if (next.headwear != 0) _reserve(msg.sender, 100 + next.headwear);
        saved[id] = next;
        _changed(id);
    }

    function _changed(uint256 id) private {
        characters.appearanceChanged(id); // Invalidate any outstanding character sale.
        emit Dressed(id, ++revision[id]);
    }

    function _release(address player, Look memory value) private {
        if (value.outfit != 0) --equipped[player][value.outfit];
        if (value.headwear != 0) --equipped[player][100 + value.headwear];
    }

    function _reserve(address player, uint256 item) private {
        if (++equipped[player][item] > balanceOf(player, item)) revert Unavailable();
    }

    function transition(address from, address to, uint256 id) external nonReentrant {
        if (msg.sender != address(characters)) revert Unauthorized();
        if (from == address(0)) {
            // Never add a new receiver requirement or an untrusted callback to
            // the random delivery path. Contract wallets can claim separately.
            if (to.code.length == 0) _issue(to, id);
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

    function _bind(address from, address to, Look memory value) private {
        uint256 n = value.outfit == 0 ? 0 : 1;
        if (value.headwear != 0) ++n;
        if (n == 0) return;
        uint256[] memory items = new uint256[](n);
        uint256[] memory amounts = new uint256[](n);
        if (value.outfit != 0) items[0] = value.outfit;
        if (value.headwear != 0) items[n - 1] = 100 + value.headwear;
        for (uint256 i; i < n; ++i) {
            ++equipped[to][items[i]];
            amounts[i] = 1;
        }
        if (from == address(0)) _mintBatch(to, items, amounts, "");
        else _safeBatchTransferFrom(from, to, items, amounts, "");
    }

    function _update(address from, address to, uint256[] memory ids, uint256[] memory values)
        internal override
    {
        super._update(from, to, ids, values);
        // Test final balances, including when a batch repeats one token ID.
        if (from != address(0)) {
            for (uint256 i; i < ids.length; ++i) {
                if (balanceOf(from, ids[i]) < worn(from, ids[i])) revert Unavailable();
            }
        }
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

    function uri(uint256 item) public pure override returns (string memory) {
        if (!_valid(item)) revert InvalidLook();
        if (item > 1000) {
            bytes memory furniture = abi.encodePacked('{"name":"BlockShire Furniture #', Strings.toString(item),
                '","image":"https://kkaqua.github.io/Blockshire/ver-004/play/furniture-items/', Strings.toString(item),
                '.png","description":"Placeable furniture. No gameplay bonuses.",',
                '"attributes":[{"trait_type":"Slot","value":"Furniture"},{"trait_type":"Design","value":',
                Strings.toString(item - 1000), '}]}');
            return string.concat("data:application/json;base64,", Base64.encode(furniture));
        }
        bytes memory json = abi.encodePacked('{"name":"', _name(item),
            '","image":"https://kkaqua.github.io/Blockshire/ver-004/play/wardrobe-items/', Strings.toString(item),
            '.svg","description":"BlockShire cosmetic. No gameplay effects.","attributes":[{"trait_type":"Slot","value":"',
            item > 100 ? "Headwear" : "Outfit", '"}]}');
        return string.concat("data:application/json;base64,", Base64.encode(json));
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

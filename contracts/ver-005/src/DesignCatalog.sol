// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {CatalogRules} from "./CatalogRules.sol";

interface IDesignOwner { function owner() external view returns (address); }

/// The first edition is part of the catalog even before the first additional
/// recipe. Empty pixels mean the original Studio layer, without edits.
library GenesisWear {
    function count(uint8 kind) internal pure returns (uint256) {
        if (kind == 1 || kind == 3) return 11;
        if (kind == 2) return 5;
        if (kind == 4) return 8;
        return 0;
    }

    function label(uint8 kind, uint256 id) internal pure returns (string memory) {
        if (kind == 1) {
            string[11] memory outfits = ["Maid Dress","Overalls","Farmer","Fairy Dress","Grand Robe","Dragonscale Armor",
                "Moon Silk","High Collar Cloak","Shell Bikini","Leaf Dress","Snow Robe"];
            return outfits[id - 1];
        }
        if (kind == 2) {
            string[5] memory hats = ["Golden Eggshell","Snowflake","Crescent","Halo","Flower Crown"];
            return hats[id - 1];
        }
        if (kind == 3) {
            string[11] memory hair = ["Buzz Cut","Twin Buns","Side Bangs","High Ponytail","Bear Hood","Short Bob",
                "Long Blunt Bangs","Bald","Full Beard","Long Curls","Short Curls"];
            return hair[id - 1];
        }
        string[8] memory eyes = ["Midnight","Olive","Sapphire","Emerald","Amber","Ruby","Violet","Ice Blue"];
        return eyes[id - 1];
    }
}

/// A round's immutable Studio definitions. Inventory, ownership and sales
/// remain on their original ledgers. No callback, proxy or arbitrary renderer.
contract DesignCatalog {
    struct Entry { uint16 base; string label; bytes pixels; }
    address public game;
    mapping(uint8 => mapping(uint256 => Entry)) private entries;
    mapping(uint8 => uint256[]) private ids;
    event Registered(uint8 indexed kind, uint256 indexed id, uint16 base, string name, bytes32 pixelHash);
    error Unauthorized();
    error InvalidDesign();
    error InvalidPixels();

    constructor(address round) { game = round; }

    function count(uint8 kind) public view returns (uint256) {
        return GenesisWear.count(kind) + ids[kind].length;
    }

    function counts() external view returns (uint256[13] memory result) {
        for (uint8 k = 1; k <= 13; ++k) result[k - 1] = count(k);
    }

    function idAt(uint8 kind, uint256 index) external view returns (uint256) {
        uint256 n = GenesisWear.count(kind);
        return index < n ? index + 1 : ids[kind][index - n];
    }

    function exists(uint8 kind, uint256 id) public view returns (bool) {
        return (id != 0 && id <= GenesisWear.count(kind)) || bytes(entries[kind][id].label).length != 0;
    }

    function baseOf(uint8 kind, uint256 id) public view returns (uint16) {
        return id != 0 && id <= GenesisWear.count(kind) ? uint16(id) : entries[kind][id].base;
    }

    function nameOf(uint8 kind, uint256 id) public view returns (string memory) {
        if (id != 0 && id <= GenesisWear.count(kind)) return GenesisWear.label(kind,id);
        return entries[kind][id].label;
    }

    function item(uint8 kind, uint256 id) external view returns (uint16 base, string memory name, bytes memory pixels) {
        return (baseOf(kind,id), nameOf(kind,id), entries[kind][id].pixels);
    }

    function layer(uint8 kind, uint256 id) external view returns (uint16 base, bytes memory pixels) {
        return (baseOf(kind,id), entries[kind][id].pixels);
    }

    function register(uint8 kind, uint256 id, uint16 base, string calldata name, bytes calldata pixels) external {
        if (msg.sender != IDesignOwner(game).owner()) revert Unauthorized();
        if (kind == 0 || kind > 13 || exists(kind,id)) revert InvalidDesign();
        if (kind <= 4) {
            if (id == 0 || id > (kind == 1 ? 100 : 255) || base == 0 || base > GenesisWear.count(kind))
                revert InvalidDesign();
        } else {
            CatalogRules.check(game,kind,id,base);
            if ((kind == 10 && exists(12,id)) || (kind == 12 && exists(10,id))) revert InvalidDesign();
            if (kind == 6 && (pixels.length != 0 || (base > 12 && !exists(13,base)))) revert InvalidDesign();
        }
        bytes calldata label = bytes(name);
        if (label.length == 0 || label.length > 48 || label[0] == 0x20 || label[label.length-1] == 0x20)
            revert InvalidDesign();
        for (uint256 i; i < label.length; ++i) {
            bytes1 c = label[i];
            if (c < 0x20 || c > 0x7e || c == 0x22 || c == 0x5c || c == 0x3c || c == 0x3e) revert InvalidDesign();
        }
        if (pixels.length != 0) _validate(pixels,kind==13 && base==10);
        else if (kind <= 4 || kind == 13) revert InvalidPixels();
        entries[kind][id] = Entry(base,name,pixels);
        ids[kind].push(id);
        emit Registered(kind,id,base,name,sha256(pixels));
    }

    // Header: high bit means draw an original transparent layer instead of
    // retaining the template. Low bits count (RGB source, RGB target) pairs.
    // Then sorted (uint16 pixel, RGB) patches. Pixel bit 15 erases that cell.
    // Every multi-byte value is big endian. Bound output colors per layer to
    // reserve disjoint color codes in StudioPortrait without changing its SVG.
    function _validate(bytes calldata data,bool robot) private pure {
        uint256 n = uint8(data[0]) & 127;
        bool original = uint8(data[0]) >= 128;
        uint256 begin = 1 + 6*n;
        if (n > 16 || (original && n != 0) || data.length < begin || data.length == 1 ||
            (data.length - begin) % 5 != 0 || data.length - begin > 512 * 5) revert InvalidPixels();
        uint24[16] memory palette;
        uint256 used;
        uint256 next;
        uint256 erased;
        bool visible;
        for (uint256 i = 1; i < data.length;) {
            bool erase;
            if (i < begin) {
                bytes3 src = bytes3(data[i:i+3]);
                if (src == bytes3(data[i+3:i+6])) revert InvalidPixels();
                for (uint256 k = 1; k < i; k += 6) if (src == bytes3(data[k:k+3])) revert InvalidPixels();
                i += 3;
            } else {
                uint256 pixel = uint16(bytes2(data[i:i+2]));
                erase = pixel >= 32768;
                pixel &= 32767;
                if (pixel < next || pixel >= 32 * 42 || (erase && original)) revert InvalidPixels();
                if (pixel < 32 * 35) {
                    if (erase) ++erased;
                    else visible = true;
                }
                next = pixel + 1;
                i += 2;
            }
            uint24 rgb = uint24(bytes3(data[i:i+3]));
            i += 3;
            if (erase) {
                if (rgb != 0) revert InvalidPixels();
                continue;
            }
            uint256 j;
            while (j < used && palette[j] != rgb) ++j;
            if (j == used) {
                if (used == 16) revert InvalidPixels();
                palette[used++] = rgb;
            }
        }
        // Zero's pinned bust has 449 opaque pixels and no separate face.
        // Keep a visible portrait even with all optional slots unequipped.
        if (robot && !visible && (original || erased >= 449)) revert InvalidPixels();
    }
}

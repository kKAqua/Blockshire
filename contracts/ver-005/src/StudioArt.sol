// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Bytes} from "@openzeppelin/contracts/utils/Bytes.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Traits} from "./Traits.sol";

/// Static art may be shared by design. Wildlife always uses its full token ID.
library StudioArt {
    // Pipe-delimited ASCII labels keep one copy of each table in bytecode.
    // Offset pairs include the trailing separator. check.mjs verifies every boundary.
    function label(string memory table, bytes32 offsets, uint256 index) internal pure returns (string memory) {
        // Static offsets fit one word. All call sites use a bounded enum or design.
        uint256 start = uint8(offsets[index]);
        uint256 end = uint8(offsets[index + 1]);
        require(end > start);
        unchecked { return string(Bytes.slice(bytes(table), start, end - 1)); }
    }

    // The public design number, including its item offset, is shared by every edition.
    function cover(string memory folder, uint256 design) internal pure returns (string memory) {
        return string.concat("https://kkaqua.github.io/Blockshire/nft/",
            folder, "/images/", Strings.toString(design), ".png");
    }

    // Wildlife token numbers may repeat across contracts and chains. Use a
    // fixed-width lowercase address, preserving all 20 bytes and leading zeroes.
    function pet(address collection, uint256 id) internal view returns (string memory) {
        bytes memory digits = new bytes(40);
        uint160 value = uint160(collection);
        unchecked {
            for (uint256 i = 40; i != 0; value >>= 4) {
                digits[--i] = bytes16("0123456789abcdef")[value & 15];
            }
        }
        return string.concat("https://kkaqua.github.io/Blockshire/nft/Wildlife/tokens/",
            Strings.toString(block.chainid), "/0x", string(digits), "/images/", Strings.toString(id), ".png");
    }

    function genesis(Traits.Category group, uint256 design) internal pure returns (string memory) {
        if (group == Traits.Category.House) return cover("Houses", design);
        if (group == Traits.Category.Farm) return cover("Farms", design);
        return cover(group <= Traits.Category.Product ? "Farm" : "Items", design);
    }

    /// @dev Each collection has its own directory. ERC-721 references always use
    /// the complete decimal token ID. Only ERC-1155 uses the padded hex convention.
    function referenceLink(string memory base, Traits.Category group, uint256 id)
        internal pure returns (string memory)
    {
        if (bytes(base).length == 0) return "";
        return string.concat(',"external_url":"', metadataPath(base, group, id), '"');
    }

    function metadataPath(string memory base, Traits.Category group, uint256 id)
        internal pure returns (string memory)
    {
        string memory file;
        if (group <= Traits.Category.Pet) {
            file = Strings.toString(id);
        } else {
            bytes memory digits = new bytes(64);
            unchecked {
                for (uint256 i = 64; i != 0; id >>= 4) {
                    digits[--i] = bytes16("0123456789abcdef")[id & 15];
                }
            }
            file = string(digits);
        }
        return string.concat(base, file, ".json");
    }
}

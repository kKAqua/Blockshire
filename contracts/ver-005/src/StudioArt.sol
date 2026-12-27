// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Bytes} from "@openzeppelin/contracts/utils/Bytes.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Traits} from "./Traits.sol";

interface IStableDirectory {
    function metadataDirectory(address token) external view returns (bool);
    function baseURI(address token) external view returns (string memory);
}

/// @dev Studio artwork is keyed by design, never by a wallet, season or serial.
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

    function cover(string memory folder, uint256 design) internal pure returns (string memory) {
        return string.concat("https://kkaqua.github.io/Blockshire/ver-004/nft/images/",
            folder, "/", Strings.toString(design), ".png");
    }

    /// Independent ERC-1155 collections share the same Genesis directory registry.
    function typeURI(address registry, uint256 item) internal view returns (string memory) {
        IStableDirectory hub = IStableDirectory(registry);
        if (!hub.metadataDirectory(address(this))) return "";
        return metadataPath(hub.baseURI(address(this)), Traits.Category.Item, item);
    }

    function genesis(Traits.Category group, uint256 design) internal pure returns (string memory) {
        if (group == Traits.Category.Character) return cover("GenesisCharacters", design);
        if (group == Traits.Category.House) return cover("Houses", design);
        if (group == Traits.Category.Farm) return cover("Farms", design);
        if (group == Traits.Category.Pet) return cover("Wildlife", design);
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
            for (uint256 i = 64; i != 0;) {
                digits[--i] = bytes16("0123456789abcdef")[id & 15];
                id >>= 4;
            }
            file = string(digits);
        }
        return string.concat(base, file, ".json");
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Traits} from "./Traits.sol";

/// @dev Studio artwork is keyed by design, never by a wallet, season or serial.
library StudioArt {
    function cover(string memory folder, uint256 design) internal pure returns (string memory) {
        return string.concat("https://kkaqua.github.io/Blockshire/ver-004/nft/images/",
            folder, "/", Strings.toString(design), ".png");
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
        string memory file;
        if (group <= Traits.Category.Pet) {
            file = Strings.toString(id);
        } else {
            bytes memory hexId = bytes(Strings.toHexString(id, 32));
            bytes memory digits = new bytes(64);
            for (uint256 i; i < 64; ++i) digits[i] = hexId[i + 2];
            file = string(digits);
        }
        return string.concat(',"external_url":"', base, file, '.json"');
    }
}

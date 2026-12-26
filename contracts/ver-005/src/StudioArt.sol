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

    /// @dev A Studio export is supplementary. It must never mask live token traits.
    function referenceLink(string memory base, Traits.Category group, uint32 generation, uint256 design, uint256 id)
        internal pure returns (string memory)
    {
        if (bytes(base).length == 0) return "";
        string memory file;
        if (group == Traits.Category.Character) {
            file = Strings.toString(id);
        } else if (group == Traits.Category.Pet) {
            file = string.concat(Strings.toString(generation), "/", Strings.toString(design));
        } else {
            bytes memory hexId = bytes(Strings.toHexString(design, 32));
            bytes memory digits = new bytes(64);
            for (uint256 i; i < 64; ++i) digits[i] = hexId[i + 2];
            file = string(digits);
        }
        return string.concat(',"external_url":"', base, file, '.json"');
    }
}

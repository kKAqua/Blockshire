// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Bestiary} from "./Bestiary.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface ICompanion {
    function pets(uint256 id) external view returns (address, uint32, uint8, uint16, uint256);
}

interface IPetData {
    function individual(uint256 id) external view returns (uint64, uint64, uint8, bool);
    function spawnRule(uint8 species) external view returns (Bestiary.Spawn memory);
    function petRule(uint8 species) external view returns (Bestiary.Recipe memory, uint16, uint16, uint256);
}

/// @dev Stateless renderer in the balance factory keeps the token contract deployable.
abstract contract PetMetadata {
    using Strings for uint256;

    function speciesAttributes(address habitat, uint8 species) external view returns (string memory) {
        return _species(habitat, species);
    }

    function _attribute(string memory key, string memory value) private pure returns (string memory) {
        return string.concat('{"trait_type":"', key, '","value":"', value, '"}');
    }

    function tokenAttributes(address token, address habitat, uint256 id) external view returns (string memory) {
        (uint64 serial, uint64 seed, uint8 power, bool caught) =
            IPetData(habitat).individual(id);
        (address original,,uint8 species,uint16 bonus,uint256 born) = ICompanion(token).pets(id);
        string[4] memory personalities = ["Calm", "Brave", "Curious", "Playful"];
        string[3] memory sizes = ["Small", "Medium", "Large"];
        bool shiny = (seed >> 16) % 100 < 2;
        uint256 tone = (seed >> 8) % 100;
        string memory a = string.concat(
            _attribute("Gender", seed % 2 == 0 ? "Female" : "Male"), ",",
            _attribute("Personality", personalities[(seed >> 1) % 4]), ",",
            _attribute("Size", sizes[(seed >> 3) % 3]), ",",
            _attribute("Color", tone < 80 ? "Original" : tone < 90 ? "Dawn" : "Dusk"), ",",
            _attribute("Mutation", shiny ? "Shimmer" : "None"));
        return string.concat(_species(habitat,species), ",", a, ",",
            _attribute("Potential", power == 100 ? "B" : power == 105 ? "A" : "S"), ",",
            _attribute("Talent value (bps)", uint256(bonus).toString()), ",",
            _attribute("Serial number", uint256(serial).toString()), ",",
            _attribute("Birth tick", born.toString()), ",",
            _attribute("Original tamer", caught ? Strings.toHexString(original) : "Issued"));
    }

    function _trait(string memory label, uint256 value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', label, '","value":', Strings.toString(value), '}');
    }

    /// Live species traits for the collection's inline JSON. No personal timers or private loadout.
    function _species(address habitat, uint8 species) internal view returns (string memory) {
        Bestiary.Spawn memory r = IPetData(habitat).spawnRule(species);
        (Bestiary.Recipe memory food, uint16 window, uint16 chance,) = IPetData(habitat).petRule(species);
        string memory json = string.concat(
            _trait("Scout enabled", r.enabled ? 1 : 0), _trait("Region", (species - 1) / 5 + 1),
            _trait("Harvests required", r.harvests), _trait("Live crop types", r.kinds),
            _trait("Hours mask from 06:00", r.phases), _trait("After rain extra mask", r.clearPhases));
        json = string.concat(json, _trait("Season mask", r.seasons), _trait("Weather mask", r.weather),
            r.matureCrop == 255 ? "" : _trait("Ripe crop ID", 4000 + uint256(r.matureCrop)),
            _trait("Encounter weight", r.weight), _trait("Visit ticks", window), _trait("Max feeds", r.maxFeeds));
        return string.concat(json, _trait("Taming bps", chance), _trait("Meal crop ID", 4000 + uint256(food.crop)),
            _trait("Meal quantity", food.units), food.extraUnits == 0 ? "" : string.concat(
                _trait("Extra crop ID", 4000 + uint256(food.extra)), _trait("Extra quantity", food.extraUnits)));
    }
}

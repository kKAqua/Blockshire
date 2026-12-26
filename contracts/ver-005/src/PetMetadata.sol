// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Traits} from "./Traits.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {TalentBook} from "./TalentBook.sol";
import {Bestiary} from "./Bestiary.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface ICompanion {
    function ownerOf(uint256 id) external view returns (address);
    function pets(uint256 id) external view returns (address, uint32, uint8, uint16, uint256);
}

interface IPetDesign { function petDesignOf(uint256 id) external view returns (uint64); }
interface IPetData {
    struct Held { uint256 id; uint32 generation; uint64 design; }
    function equipped(address player) external view returns (Held[] memory);
    function petFarm(uint256 id) external view returns (uint256);
    function terrain(uint32,uint64,uint64,uint8) external view returns (uint16);
    function registry() external view returns (IPetDesign);
    function individual(uint256 id) external view returns (uint64, uint64, uint16, bool);
    function spawnRule(uint8 species) external view returns (Bestiary.Spawn memory);
    function petRule(uint8 species) external view returns (Bestiary.Recipe memory, uint16, uint16, uint256);
}

/// @dev Stateless renderer in the balance factory keeps the token contract deployable.
abstract contract PetMetadata {
    using Strings for uint256;

    function effectAttributes(Traits.Data calldata t) external pure returns (string memory attrs) {
        string[18] memory effects = [
            "None",
            "Growth",
            "First watering",
            "Fertilizing",
            "Coastal growth",
            "Taming",
            "Pet amplifier",
            "Fertilizer credit",
            "Feed credit",
            "Tropical growth",
            "Lucky harvest",
            "Encounter",
            "Night growth",
            "Flower growth",
            "Wear reduction",
            "Cold growth", "Plains growth", "Highlands growth"
        ];
        if (t.effect != Traits.Effect.None) {
            attrs = string.concat(
                attrs,
                ",",
                '{"trait_type":"Effect","value":"',
                effects[uint8(t.effect)],
                '"}',
                ',{"trait_type":"Bonus (bps)","value":',
                uint256(t.bonusBps).toString(),
                "}"
            );
        }
        Traits.Bonuses memory b = t.bonuses;
        uint16[13] memory modifiers = [
            b.growth,
            b.firstWater,
            b.fertilize,
            b.coastGrowth,
            b.taming,
            b.petAmplifier,
            t.special[0],
            t.special[1],
            t.special[2],
            t.special[3],
            t.special[4],
            t.special[5],
            t.special[6]
        ];
        for (uint256 i; i < modifiers.length; ++i) {
            if (modifiers[i] != 0) {
                attrs = string.concat(
                    attrs,
                    ',{"trait_type":"',
                    effects[i < 6 ? i + 1 : i + 3],
                    ' (bps)","value":',
                    uint256(modifiers[i]).toString(),
                    "}"
                );
            }
        }
    }

    function terrain(TalentBook book, GenesisPlan plan, uint32 g, uint256 design, uint64 version, uint8 climate)
        external view returns (uint16)
    {
        if (climate != 1 && climate != 3) return 0;
        if (address(book) != address(0)) {
            (bool present, uint16 b) = book.overrideAt(book.designKey(Traits.Category.Pet,g,design),
                climate == 1 ? Traits.Effect.PlainsGrowth : Traits.Effect.HighlandGrowth,version);
            if (present) return b;
        }
        return g == 1 && design == (climate == 1 ? 5 : 15) ? plan.pet(uint8(design-1)) : 0;
    }

    function _coat(uint24 rgb) private pure returns (string memory) {
        if (rgb == 0) return "Original";
        if (rgb == 0xe11f41) return "Ruby";
        if (rgb == 0xf9930a) return "Amber";
        if (rgb == 0x14c178) return "Emerald";
        if (rgb == 0x1e8eff) return "Azure";
        bytes memory hexCode = new bytes(7);
        hexCode[0] = "#";
        for (uint256 i=6; i!=0; --i) {
            hexCode[i] = bytes16("0123456789ABCDEF")[rgb & 15];
            rgb >>= 4;
        }
        return string(hexCode);
    }

    function speciesAttributes(address habitat, uint8 species) external view returns (string memory) {
        return _species(habitat, species);
    }

    function _attribute(string memory key, string memory value) private pure returns (string memory) {
        return string.concat('{"trait_type":"', key, '","value":"', value, '"}');
    }

    function tokenAttributes(address token, address habitat, uint256 id) external view returns (string memory) {
        (uint64 serial, uint64 seed,uint16 tv, bool caught) = IPetData(habitat).individual(id);
        (,uint32 gen,uint8 species,,uint256 born) = ICompanion(token).pets(id);
        string memory value = string.concat("0.",tv < 10 ? "00" : tv < 100 ? "0" : "", uint256(tv).toString());
        uint64 design = IPetData(habitat).registry().petDesignOf(id);
        string memory stats = _species(habitat,species);
        // Farm #0 is a valid assignment. Check the effective party to handle
        // both a cap reduction and a later expansion without reviving slots.
        IPetData.Held[] memory party = IPetData(habitat).equipped(ICompanion(token).ownerOf(id));
        bool active;
        for (uint256 i; i < party.length; ++i) {
            if (party[i].id == id) {
                active = true;
                stats = string.concat(stats, _trait("Assigned Farm", IPetData(habitat).petFarm(id)));
                break;
            }
        }
        stats = string.concat(stats, ",", _attribute("Equipped", active ? "Yes" : "No"));
        for (uint8 j=1; j<=3; j+=2) {
            uint16 bonus = IPetData(habitat).terrain(gen,design,type(uint64).max,j);
            if (bonus > 0) stats = string.concat(stats,_trait(j == 1 ? "Plains growth (bps)" : "Highlands growth (bps)",Traits.scaled(bonus,tv)));
        }
        return string.concat(stats, ",",
            _attribute("Potential", (seed >> 9) & 3 == 0 ? "B" : (seed >> 9) & 3 == 1 ? "A" : "S"), ",",
            _attribute("Talent Value",value), ",",
            _attribute("Gender", seed % 2 == 0 ? "Female" : "Male"), ",",
            _attribute("Color", _coat(uint24(seed >> 11))), ",",
            _attribute("Mutation", seed & 256 != 0 ? "Shimmer" : "None"), ",",
            _attribute("Serial Number", uint256(serial).toString()), ",",
            _attribute("Birth Tick", caught ? born.toString() : "Issued"));
    }

    function _trait(string memory label, uint256 value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', label, '","value":', Strings.toString(value), '}');
    }

    /// Live species traits for the collection's inline JSON. No personal timers or private loadout.
    function _species(address habitat, uint8 species) internal view returns (string memory) {
        Bestiary.Spawn memory r = IPetData(habitat).spawnRule(species);
        (Bestiary.Recipe memory food, uint16 window, uint16 chance,) = IPetData(habitat).petRule(species);
        string[15] memory speciesNames = ["Sprout Slime", "Clover Bunny", "Honey Bear", "Emerald Stag", "Gaia Dragon", "Coconut Crab", "Mango Parrot", "Bubble Turtle", "Coral Phoenix", "Leviathan Cub", "Snow Puff", "Frost Fox", "Aurora Owl", "Crystal Wolf", "Glacial Dragon"];
        string memory json = string.concat(",", _attribute("Species", speciesNames[species-1]),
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

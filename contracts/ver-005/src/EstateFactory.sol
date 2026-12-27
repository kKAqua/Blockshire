// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {PropertyCollection} from "./GenesisAssets.sol";
import {StudioArt} from "./StudioArt.sol";
import {Cropland} from "./Cropland.sol";
import {VaultFactory} from "./VaultFactory.sol";
import {Homestead, IWildlife} from "./Homestead.sol";
import {Traits} from "./Traits.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface IExpandedArt {
    function decorate(uint8 group, uint32 generation, uint256 design, string calldata art, string calldata attrs)
        external view returns (string memory, string memory);
}

interface IAppearance {
    function portrait(uint256 id) external view returns (string memory);
    function extraTraits(uint256 tokenId) external view returns (string memory);
}

interface ICharacterRecord {
    function everEquipped(uint256 id) external view returns (bool);
    function characterName(uint256 id) external view returns (string memory);
}

interface IEstateGame {
    function paidDraw() external view returns (ICharacterRecord);
    function baseURI(address token) external view returns (string memory);
}

interface IEstateWorkshop {
    function expansionOf(uint256 key) external view returns (uint8 plots, uint8 pens);
}

interface IEstateHabitat {
    function repairedFarm(uint256 key) external view returns (bool);
}

/// Every ledger is bound to the caller. This deployer retains no authority.
contract EstateFactory {
    address public immutable vaultFactory = address(new VaultFactory());

    function _number(string memory label, uint256 value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', label, '","value":', Strings.toString(value), '}');
    }

    function _original(uint256 id) private pure returns (string memory) {
        return StudioArt.label(
            "Aqua|Elowen|Kael|Luna|Orion|Nyx|Flint|Marina|Fenrir|Flora|Zero|Yuki|Void|",
            hex"00050c11161c20262d343a3f4449", id);
    }

    function inlineJSON(Homestead home, uint256 id, string calldata category, string memory art,
        string memory attrs, Traits.Category group, uint32 generation, uint256 design, address collection)
        external view returns (string memory)
    {
        IEstateGame g = IEstateGame(address(home.admission()));
        string memory base = g.baseURI(collection);
        string memory link = StudioArt.referenceLink(base, group, id);
        string memory number = Strings.toString(id);
        if (group <= Traits.Category.Pet) {
            // Decimal strings preserve uint256 IDs in clients that use double-precision JSON numbers.
            link = string.concat(',"token_id":"', number, '"', link);
            attrs = string.concat(attrs, ',{"trait_type":"Token ID","value":"', number, '"}');
            if (group != Traits.Category.Pet) {
                (bool equipped, uint256 pair) = home.farmRoster().assignment(IERC721(collection).ownerOf(id), uint8(group), id);
                attrs = string.concat(attrs, ',{"trait_type":"Equipped","value":"', equipped ? "Yes" : "No", '"}');
                if (pair != type(uint256).max) attrs = string.concat(attrs,
                    _number(group == Traits.Category.House ? "Assigned Farm" : "Assigned House", pair));
            }
        }
        string memory name = id == 6100 && group == Traits.Category.Product
            ? "Wheat Beer" : string.concat("BlockShire ", category, " #", number);
        if (group == Traits.Category.Character) {
            ICharacterRecord ledger = g.paidDraw();
            string memory custom = ledger.characterName(id);
            bool changed = bytes(custom).length != 0;
            if (id < 13) name = _original(id);
            // The write path accepts only 1-10 ASCII letters and digits.
            if (changed) name = custom;
            attrs = string.concat(attrs,
                ',{"trait_type":"Ever Equipped","value":"', ledger.everEquipped(id) ? "Yes" : "No",
                '"},{"trait_type":"Character Name","value":"', name, '"}',
                ',{"trait_type":"Renamed","value":"', changed ? "Yes" : "No", '"}',
                ',{"trait_type":"Name Status","value":"', changed ? "Named" : "Unnamed", '"}',
                _number("Renames Remaining", changed ? 0 : 1));
            address room = home.characters().wardrobe();
            if (room != address(0)) {
                attrs = string.concat(attrs, IAppearance(room).extraTraits(id));
                art = IAppearance(room).portrait(id);
            }
        } else if (bytes(art).length == 0 && generation == 1) {
            art = StudioArt.genesis(group, design);
        }
        if (generation > 1) {
            address room = home.houses().furniture();
            if (room != address(0)) (art,attrs) = IExpandedArt(room).decorate(uint8(group),generation,design,art,attrs);
        }
        string memory imageField = bytes(art).length == 0 ? "" : string.concat(',"image":"', art, '"');
        bytes memory json = abi.encodePacked(
            '{"name":"', name, '","description":"BlockShire ', category,
            ' from generation ', Strings.toString(generation), '."', imageField, link, ',"attributes":[', attrs, "]}"
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    /// Reveal only data carried by this token. Temporary equipment, rations
    /// and animals are the owner's separate assets, never part of a sale.
    function extraAttributes(Homestead home, uint256 id, Traits.Category category) external view returns (string memory attrs) {
        if (category == Traits.Category.Seed) {
            (uint8 limit, uint16 duration) = home.farmRoster().regrowth(uint8(id - 3000));
            return string.concat(_number("Harvest limit", limit), _number("Regrowth duration (bps)", duration));
        }
        PropertyCollection property = category == Traits.Category.House ? home.houses() : home.farms();
        attrs = _number("Serial Number", uint256(property.serialOf(id)) + 1);
        if (category == Traits.Category.House) {
            address room = property.furniture();
            if (room != address(0)) attrs = string.concat(attrs, IAppearance(room).extraTraits(id));
            return attrs;
        }
        attrs = string.concat(attrs, _number("Farm Revision", home.farmRevision(id)),
            _number("Harvests", home.harvests(address(0), id)));
        uint8 plots = 1;
        uint8 pens;
        uint256 feeders;
        bool repaired;
        IWildlife ranch = home.wildlife();
        if (address(ranch) != address(0)) {
            (plots, pens) = IEstateWorkshop(address(ranch.workshop())).expansionOf(id);
            repaired = IEstateHabitat(ranch.habitat()).repairedFarm(id);
            for (uint8 i; i < pens; ++i) if (home.balanceRules().feederOn(id, i)) ++feeders;
        }
        return string.concat(
            attrs, _number("Unlocked Plots", plots), _number("Unlocked Pens", pens),
            _number("Automatic Feeders", feeders), _number("Occupied Plots", home.plantedOn(id)),
            ',{"trait_type":"Route","value":"', repaired ? "Repaired" : "Unrepaired", '"}'
        );
    }

    /// @dev Static design metadata describes capacity, never a holder's live wear.
    function displayAttributes(Homestead home, Traits.Category category, uint32 cap, uint16 rate, uint16 cost, uint8 uses)
        external
        view
        returns (string memory name, string memory resources)
    {
        name = StudioArt.label(
            "Character|House|Farm|Pet|Seed|Crop|Livestock|Product|Fertilizer|Item|Feed|Watering can|Bucket|Hoe|Hammer|Sickle|",
            hex"000a1015191e232d3540454a575e626970", uint8(category));
        if (cap != 0) {
            resources = string.concat(_number("Water capacity", cap), _number("Water per block", rate));
        } else if (cost != 0) {
            resources = string.concat(_number("Well cost (bps)", cost), _number("Uses per fill", uses));
        }
        if (category >= Traits.Category.WateringCan) {
            uint256 id = 7002 + uint256(uint8(category)) - uint8(Traits.Category.WateringCan);
            resources = string.concat(resources, _number("Durability", home.talentLogic().durability(id)));
        }
    }

    function createPlots() external returns (Cropland) {
        return new Cropland(msg.sender);
    }
}

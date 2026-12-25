// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Cropland} from "./Cropland.sol";
import {VaultFactory} from "./VaultFactory.sol";
import {Homestead} from "./Homestead.sol";
import {Traits} from "./Traits.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface IAppearance {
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

    /// Defaults mirror the immutable Genesis art catalog. A per-token image
    /// override still wins, and later series use their own token identity.
    function _original(uint256 id) private pure returns (string memory name, string memory image) {
        string[13] memory names = ["Aqua", "Elowen", "Kael", "Luna", "Orion", "Nyx", "Flint", "Marina", "Fenrir", "Flora", "Zero", "Yuki", "Void"];
        string[13] memory files = ["00-aqua.png", "01-elowen.png", "02-kael.png", "03-luna.png", "04-orion.png", "05-nyx.png", "06-flint.png", "07-marina.png", "08-fenrir.png", "09-flora.png", "10-zero.png", "11-yuki.png", "12-void.png"];
        return (names[id], string.concat("https://raw.githubusercontent.com/kKAqua/Blockshire/ec1002489f5327c3061aca77a6c19e638c1705f7/art/qa-002/characters/genesis/", files[id]));
    }

    function inlineJSON(Homestead home, uint256 id, string calldata category, string memory art,
        string memory attrs, bool character) external view returns (string memory)
    {
        string memory number = Strings.toString(id);
        string memory name = id == 6100 && keccak256(bytes(category)) == keccak256("Product")
            ? "Wheat Beer" : string.concat("BlockShire ", category, " #", number);
        string memory link;
        if (character) {
            IEstateGame g = IEstateGame(address(home.admission()));
            ICharacterRecord ledger = g.paidDraw();
            string memory custom = ledger.characterName(id);
            bool changed = bytes(custom).length != 0;
            if (id < 13) {
                (string memory original, string memory image) = _original(id);
                name = original;
                if (bytes(art).length == 0) art = image;
            }
            // The write path accepts only 1-10 ASCII letters and digits.
            if (changed) name = custom;
            attrs = string.concat(attrs,
                ',{"trait_type":"Ever Equipped","value":"', ledger.everEquipped(id) ? "Yes" : "No",
                '"},{"trait_type":"Character Name","value":"', name, '"}',
                ',{"trait_type":"Renamed","value":"', changed ? "Yes" : "No", '"}',
                ',{"trait_type":"Name Status","value":"', changed ? "Named" : "Unnamed", '"}',
                _number("Renames Remaining", changed ? 0 : 1));
            address room = home.characters().wardrobe();
            if (room != address(0)) attrs = string.concat(attrs, IAppearance(room).extraTraits(id));
            string memory base = g.baseURI(address(home.characters()));
            if (bytes(base).length != 0) link = string.concat(',"external_url":"', base, number, '.json"');
        }
        string memory imageField = bytes(art).length == 0 ? "" : string.concat(',"image":"', art, '"');
        bytes memory json = abi.encodePacked(
            '{"name":"', name, '"', imageField, link, ',"attributes":[', attrs, "]}"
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
        attrs = _number("Serial Number", (id >> 32) + 1);
        if (category != Traits.Category.Farm) return attrs;
        uint8 plots = 1;
        uint8 pens;
        uint256 feeders;
        bool repaired;
        if (address(home.wildlife()) != address(0)) {
            (plots, pens) = IEstateWorkshop(address(home.wildlife().workshop())).expansionOf(id);
            repaired = IEstateHabitat(home.wildlife().habitat()).repairedFarm(id);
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
        string[16] memory names = [
            "Character",
            "House",
            "Farm",
            "Pet",
            "Seed",
            "Crop",
            "Livestock",
            "Product",
            "Fertilizer",
            "Item",
            "Feed",
            "Watering can",
            "Bucket",
            "Hoe",
            "Hammer",
            "Sickle"
        ];
        name = names[uint8(category)];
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

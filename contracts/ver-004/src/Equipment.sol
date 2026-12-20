// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "./AssetRegistry.sol";
import {IEquipmentHooks} from "./GenesisAssets.sol";

abstract contract Equipment is AssetRegistry, IEquipmentHooks {
    struct Loadout {
        bool hasCharacter;
        uint256 character;
        uint256 house;
        uint256 farm;
        bool hasHouse;
        bool hasFarm;
    }

    mapping(address => Loadout) public equipped;
    mapping(address => uint8) public planted;

    error Inactive();
    error MissingAsset();
    error FarmInUse();
    error InvalidHook();

    event SlotChanged(address indexed player, Kind indexed kind, bool occupied, uint256 id);

    modifier onlyPlayer() {
        if (!admission.active(msg.sender)) revert Inactive();
        _;
    }

    function equip(Kind kind, uint256 id) external onlyPlayer nonReentrant {
        _equip(msg.sender, kind, id);
    }

    /// @dev Only the linked Genesis can opt a requested starter into an empty slot.
    function equipStarter(address player, Kind kind, uint256 id) external nonReentrant {
        if (msg.sender != address(admission)) revert InvalidHook();
        Loadout storage current = equipped[player];
        if (kind == Kind.Character ? current.hasCharacter : kind == Kind.House ? current.hasHouse : current.hasFarm) {
            return;
        }
        _equip(player, kind, id);
    }

    function _equip(address player, Kind kind, uint256 id) private {
        if (!admission.ownsSlot(player, uint8(kind), id)) revert MissingAsset();
        Loadout storage current = equipped[player];
        if (kind != Kind.Farm) _checkpoint(player);
        if (kind == Kind.Character) {
            current.hasCharacter = true;
            current.character = id;
        } else if (kind == Kind.House) {
            current.hasHouse = true;
            current.house = id;
        } else {
            if ((!current.hasFarm || current.farm != id) && _inUse(player)) revert FarmInUse();
            current.hasFarm = true;
            current.farm = id;
        }
        emit SlotChanged(player, kind, true, id);
    }

    function unequip(Kind kind) external onlyPlayer nonReentrant {
        _clear(msg.sender, kind);
    }

    function _clear(address player, Kind kind) private {
        Loadout storage current = equipped[player];
        if (kind == Kind.Character) {
            _checkpoint(player);
            current.hasCharacter = false;
            delete current.character;
        } else if (kind == Kind.House) {
            _checkpoint(player);
            current.hasHouse = false;
            delete current.house;
        } else {
            if (_inUse(player)) revert FarmInUse();
            current.hasFarm = false;
            delete current.farm;
        }
        emit SlotChanged(player, kind, false, 0);
    }

    function characterDeparted(address from, uint256 id) external {
        if (msg.sender != address(characters)) revert InvalidHook();
        Loadout storage current = equipped[from];
        if (current.hasCharacter && current.character == id) _clear(from, Kind.Character);
    }

    function propertiesDeparted(address from) external {
        Loadout storage current = equipped[from];
        if (msg.sender == address(houses)) {
            if (current.hasHouse && houses.balanceOf(from, current.house) == 0) _clear(from, Kind.House);
        } else if (msg.sender == address(farms)) {
            if (current.hasFarm && farms.balanceOf(from, current.farm) == 0) _clear(from, Kind.Farm);
        } else {
            revert InvalidHook();
        }
    }

    function _climate(address player) internal view returns (Climate) {
        Loadout storage current = equipped[player];
        return current.hasFarm ? propertyInfo[Kind.Farm][current.farm].climate : Climate.None;
    }

    function _inUse(address player) internal virtual returns (bool);
    function _checkpoint(address player) internal virtual;
}

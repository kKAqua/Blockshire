// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScope} from "./FarmScope.sol";
import {FarmRoster} from "./FarmRoster.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {IEquipmentHooks} from "./GenesisAssets.sol";

interface ICharacterRights {
    function usePlanting(address player, uint256 key, uint8 plot, uint8 crop, uint8 climate) external returns (bool);
    function resolvePlanting(address player, uint256 key, uint8 plot, bool success) external;
    function recordEquip(address player, uint256 id) external returns (bool);
}
interface ICharacterSource {
    function paidDraw() external view returns (ICharacterRights);
}

abstract contract Equipment is AssetRegistry, IEquipmentHooks, FarmScope {
    struct Loadout {
        bool hasCharacter;
        uint256 character;
        uint256 house;
        uint256 farm;
        bool hasHouse;
        bool hasFarm;
    }

    mapping(address => Loadout) public equipped;
    FarmRoster public farmRoster;
    mapping(address => uint256) private selected;
    // Zero is a real Genesis token. Empty wallets must never alias token #0.
    function farmKey(address player) public view returns (uint256) {
        return equipped[player].hasFarm ? selected[player] : type(uint256).max;
    }
    function _focus(uint256 key) internal override {
        farmRoster.focus(msg.sender, key, msg.sender);
    }

    function focusFarm(address player, uint256 key) external {
        farmRoster.focus(player, key, msg.sender);
    }

    /// This is a projection of the selected farm's property, including the
    /// house bound to that farm. Changing characters never changes this pair.
    function applyFarm(address player, uint256 key, uint256 house, bool settle) external {
        if (msg.sender != address(farmRoster)) revert InvalidHook();
        Loadout storage current = equipped[player];
        current.hasFarm = key != type(uint256).max;
        selected[player] = key;
        current.farm = current.hasFarm ? uint32(key) : 0;
        current.hasHouse = house != type(uint256).max;
        current.house = current.hasHouse ? uint32(house) : 0;
        if (settle) _settleFarm(player, key, false);
    }

    function resumeFarm(address player, uint256 key) external {
        if (msg.sender != address(farmRoster)) revert InvalidHook();
        _settleFarm(player, key, true);
    }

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
        _equip(msg.sender, kind, id, false);
    }

    /// @dev Only the linked Genesis can opt a requested starter into an empty slot.
    function equipStarter(address player, Kind kind, uint256 id) external nonReentrant {
        if (msg.sender != address(admission)) revert InvalidHook();
        Loadout storage current = equipped[player];
        if (kind == Kind.Character ? current.hasCharacter : kind == Kind.House ? current.hasHouse : current.hasFarm) {
            return;
        }
        _equip(player, kind, id, true);
    }

    /// Genesis calls only after all three serials of a reviewed redraw are known.
    function equipTrio(address player, uint256 character, uint256 house, uint256 farm) external nonReentrant {
        if (msg.sender != address(admission)) revert InvalidHook();
        _character(player, character);
        farmRoster.redraw(player, farm, house);
    }

    function _equip(address player, Kind kind, uint256 id, bool starter) private {
        if (kind == Kind.Character) _character(player, id);
        else {
            if (!admission.ownsSlot(player, uint8(kind), id)) revert MissingAsset();
            farmRoster.edit(player, kind == Kind.Farm, id, starter);
            emit SlotChanged(player, kind, true, id);
        }
    }

    function _character(address player, uint256 id) private {
        if (characters.ownerOf(id) != player) revert MissingAsset();
        Loadout storage current = equipped[player];
        farmRoster.checkpointCharacter(player);
        bool changed = !current.hasCharacter || current.character != id;
        if (changed && current.hasCharacter) characters.equipmentChanged(current.character);
        current.hasCharacter = true;
        current.character = id;
        if (ICharacterSource(address(admission)).paidDraw().recordEquip(player, id)) {
            characters.invalidateListing(player, id);
        } else if (changed) {
            characters.equipmentChanged(id);
        }
        emit SlotChanged(player, Kind.Character, true, id);
    }

    function unequip(Kind kind) external onlyPlayer nonReentrant {
        _clear(msg.sender, kind);
    }

    function _clear(address player, Kind kind) private {
        Loadout storage current = equipped[player];
        if (kind == Kind.Character) {
            farmRoster.checkpointCharacter(player);
            if (current.hasCharacter) characters.equipmentChanged(current.character);
            current.hasCharacter = false;
            delete current.character;
        } else {
            farmRoster.edit(player, kind == Kind.Farm, type(uint256).max, false);
        }
        emit SlotChanged(player, kind, false, 0);
    }

    function characterDeparted(address from, uint256 id) external {
        if (msg.sender != address(characters)) revert InvalidHook();
        Loadout storage current = equipped[from];
        if (current.hasCharacter && current.character == id) _clear(from, Kind.Character);
    }

    function propertiesDeparted(address from) external {
        if (msg.sender != address(houses) && msg.sender != address(farms)) revert InvalidHook();
        farmRoster.reconcile(from, msg.sender == address(farms));
    }

    function _climate(address player) internal view returns (Climate) {
        Loadout storage current = equipped[player];
        return current.hasFarm ? propertyInfo[Kind.Farm][current.farm].climate : Climate.None;
    }

    function _settleFarm(address player, uint256 key, bool dormant) internal virtual;
}

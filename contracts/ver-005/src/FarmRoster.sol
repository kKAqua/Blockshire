// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMetadataHome} from "./MetadataNotification.sol";
import {IVitalLink, IVitalCurrency} from "./IVitality.sol";

interface IRosterCharacters { function wardrobe() external view returns (address); }
interface IRosterHome {
    function characters() external view returns (IRosterCharacters);
    function equipped(address player) external view returns (bool active, uint256 character, uint256, uint256, bool, bool);
    function currency() external view returns (IVitalCurrency);
    function owner() external view returns (address);
    function admission() external view returns (IRosterAdmission);
    function farms() external view returns (IRosterAssets);
    function nextPropertyId(uint8 kind) external view returns (uint256);
    function farmKey(address player) external view returns (uint256);
    function applyFarm(address player, uint256 key, uint256 house, bool settle) external;
    function houses() external view returns (IRosterAssets);
    function wildlife() external view returns (IRosterWildlife);
    function balanceRules() external view returns (address);
    function resumeFarm(address player, uint256 key) external;
}
interface IRosterWildlife {
    function locked(address player) external view returns (bool);
    function workshop() external view returns (IRosterWorkshop);
    function habitat() external view returns (address);
}
interface IRosterWorkshop {
    function checkpointFarm(address player) external;
}
interface IRosterDecor {
    function hasBed(uint256 house) external view returns (bool);
}
interface IRosterAssets {
    function designOf(uint256 id) external view returns (uint32);
    function furniture() external view returns (IRosterDecor);
    function ownerOf(uint256 id) external view returns (address);
}
interface IRosterPolicy { function releaseFarmAnimals(address player) external; }
interface IRosterHabitat { function releasePets(address player, uint256 key) external; }
interface IRosterDraw { function currentBatch() external view returns (uint256); }
interface IRosterAdmission {
    function paidDraw() external view returns (IRosterDraw);
    function policy() external view returns (address);
    function npcBoard() external view returns (address);
    function active(address player) external view returns (bool);
}

/// @notice A token keeps its plots and permanent upgrades across wallets. Houses
/// and companions are separate assets and detach when the token leaves a slot.
contract FarmRoster {
    IRosterHome public home; // Set only by the constructor.
    uint256 private constant NONE = type(uint256).max;
    uint8 private total = 3;
    uint8 private perType = 1;
    mapping(address => uint64[]) private keys;
    mapping(uint256 => string) public typeName;
    error FarmLimit();
    error MissingAsset();
    error NotEquipped();
    error Unauthorized();
    error UnknownCollection();

    /// Accept only a local path under the public project, with no query, fragment or traversal.
    function validImage(string calldata uri) external pure returns (bool) {
        bytes calldata path = bytes(uri);
        bytes memory root = "https://kkaqua.github.io/Blockshire/";
        uint256 n = path.length;
        if (n <= root.length + 4 || n > 512 || keccak256(path[:root.length]) != keccak256(root)
            || bytes4(path[n-4:]) != bytes4(".png")) return false;
        for (uint256 i = root.length; i < n-4; ++i) {
            bytes1 c = path[i];
            if (c == "/" && (path[i-1] == "/" || i == n-5)) return false;
            if ((c < "a" || c > "z") && (c < "A" || c > "Z") && (c < "0" || c > "9")
                && c != "/" && c != "-" && c != "_") return false;
        }
        return true;
    }

    event LimitsChanged(uint8 total, uint8 perType);
    event FarmChanged(address indexed player, uint256 indexed key, bool equipped);
    event FarmNamed(uint256 indexed id, string name);

    address public paidFactory;
    address public vaultFactory;
    bool public transient releasing;
    modifier available() {
        if (releasing) revert FarmInUse();
        _;
    }

    constructor(address farm, address factory, address vaults) {
        vaultFactory = vaults;
        home = IRosterHome(farm);
        paidFactory = factory;
    }

    struct Season { uint8 limit; uint16 duration; }
    mapping(uint8 => Season) private repeat;
    event CropCycles(uint8 indexed crop, uint8 harvestLimit, uint16 durationBps);
    function setRegrowth(uint8 crop, uint8 harvestLimit, uint16 durationBps) external {
        if (msg.sender != home.owner()) revert Unauthorized();
        if (crop >= 16 || harvestLimit == 0 || harvestLimit > 8 || durationBps < 5000 || durationBps > 20000)
            revert FarmLimit();
        repeat[crop] = Season(harvestLimit, durationBps);
        emit CropCycles(crop, harvestLimit, durationBps);
        _notify(4, 3000 + uint256(crop));
    }
    function regrowth(uint8 crop) external view returns (uint8 harvestLimit, uint16 durationBps) {
        Season memory terms = repeat[crop];
        if (terms.limit != 0) return (terms.limit, terms.duration);
        if (crop == 6 || crop == 12 || crop == 13) return (2, 12500);
        return (1, 10000);
    }

    // A mailbox stores ranges of releases while equipped. Opening a batch never
    // loops over players, and an incoming buyer cannot read the seller's mail
    // as their own. Re-equipping a house never duplicates a previous notice.
    struct Window { uint128 beforeId; uint128 cumulative; }
    struct Mailbox { uint256 start; Window[] past; }
    mapping(address => mapping(uint256 => Mailbox)) private inbox;

    function _batch() private view returns (uint256) {
        IRosterDraw draw = home.admission().paidDraw();
        return address(draw) == address(0) ? 0 : draw.currentBatch();
    }
    function _delivered(Mailbox storage box) private view returns (uint256) {
        uint256 length = box.past.length;
        return length == 0 ? 0 : box.past[length - 1].cumulative;
    }
    function mailCount(address player, uint256 house) external view returns (uint256) {
        Mailbox storage box = inbox[player][house];
        return _delivered(box) + (box.start == 0 ? 0 : _batch() + 1 - box.start);
    }
    function mailAt(address player, uint256 house, uint256 index) external view returns (uint256 id) {
        Mailbox storage box = inbox[player][house];
        uint256 lo;
        uint256 hi = box.past.length;
        while (lo < hi) {
            uint256 mid = (lo + hi) / 2;
            if (box.past[mid].cumulative <= index) lo = mid + 1;
            else hi = mid;
        }
        uint256 offset = index - (lo == 0 ? 0 : box.past[lo-1].cumulative);
        if (lo < box.past.length) return box.past[lo].beforeId + 1 + offset;
        id = box.start + offset;
        if (box.start == 0 || id > _batch()) revert MissingAsset();
    }
    function hasBed(uint256 house) external view returns (bool) {
        IRosterDecor room = home.houses().furniture();
        return address(room) == address(0) || room.hasBed(house);
    }

    function bedRemoved(address player, uint256 house) external {
        require(msg.sender == address(home.houses().furniture()));
        _wake(player, house);
    }

    function _wake(address player, uint256 house) private {
        address desk = home.currency().monetary();
        if (desk != address(0)) IVitalLink(desk).village().interrupt(player, house);
    }

    function _detach(address player, uint256 key) private {
        uint256 house = houseOf(player, key);
        if (house == NONE) return;
        _wake(player, house);
        Mailbox storage box = inbox[player][house];
        uint256 beforeId = box.start - 1;
        uint256 count = _batch() - beforeId;
        if (count != 0) box.past.push(Window(uint128(beforeId), uint128(_delivered(box) + count)));
        delete box.start;
        delete houses[player][key];
        emit HouseChanged(player, key, house, false);
        _notify(1, house);
    }

    function list(address player) external view returns (uint256[] memory result) {
        uint64[] storage owned = keys[player];
        result = new uint256[](owned.length);
        for (uint256 i; i < result.length; ++i) result[i] = owned[i];
    }

    function limits() external view returns (uint8, uint8) { return (total, perType); }

    /// Reductions gate additions only. The owner cannot evict a working farm.
    function setLimits(uint8 count, uint8 same) external {
        if (msg.sender != home.owner()) revert Unauthorized();
        if (same == 0 || same > count || count > 8) revert FarmLimit();
        (total, perType) = (count, same);
        emit LimitsChanged(count, same);
    }

    function nameFarm(uint256 id, string calldata name) external {
        if (msg.sender != home.owner()) revert Unauthorized();
        if (id < 3 || id >= home.nextPropertyId(2) || bytes(name).length > 64) revert MissingAsset();
        typeName[id] = name;
        emit FarmNamed(id, name);
    }

    function requireKey(address player, uint256 key) public view returns (uint256) {
        uint64[] storage owned = keys[player];
        for (uint256 i; i < owned.length; ++i) if (owned[i] == key) return i;
        revert NotEquipped();
    }

    // Named per farm, never per character. A zero word means no assigned house.
    mapping(address => mapping(uint256 => uint256)) private houses;
    mapping(address => uint256) private pendingStarter;
    error FarmInUse();
    error HouseRequired();
    event HouseChanged(address indexed player, uint256 indexed key, uint256 house, bool assigned);

    modifier onlyHome() {
        if (msg.sender != address(home) || releasing) revert Unauthorized();
        _;
    }

    function houseOf(address player, uint256 key) public view returns (uint256) {
        uint256 h = houses[player][key];
        return h == 0 ? NONE : h - 1;
    }

    function _show(address player, uint256 key, bool settle) private {
        home.applyFarm(player, key, houseOf(player, key), settle);
    }

    // Only the fixed round's own endpoints can select a farm as part of an
    // action. In particular, an operator cannot select another user's farm.
    function focus(address player, uint256 key, address caller) external onlyHome {
        if (caller != player) {
            IRosterWildlife w = home.wildlife();
            IRosterAdmission game = home.admission();
            if (caller != address(w) && caller != home.balanceRules() && caller != game.policy()
                && caller != game.npcBoard() && caller != address(w.workshop()) && caller != w.habitat())
                revert Unauthorized();
        }
        requireKey(player, key);
        _show(player, key, false);
    }

    function select(uint256 key) external available {
        requireKey(msg.sender, key);
        _show(msg.sender, key, false);
    }

    /// Only use read-only targets. Always restore the wallet's previous focus.
    function preview(uint256 key, address target, bytes calldata data) external available returns (bytes memory result) {
        requireKey(msg.sender, key);
        uint256 prior = home.farmKey(msg.sender);
        if (prior != key) _show(msg.sender, key, false);
        bool ok;
        (ok, result) = target.staticcall(data);
        if (!ok) assembly ("memory-safe") { revert(add(result,32), mload(result)) }
        if (prior != key) _show(msg.sender, prior, false);
    }

    function _notify(uint8 group, uint256 id) private {
        IMetadataHome(address(home)).animalAppraisal().refresh(group, id);
    }

    // Notify both sides of a switch. First-use rights still settle in PaidDraw.
    function checkpointCharacter(address player, uint256 next) external onlyHome {
        _wake(player, NONE);
        _checkpoint(player);
        (bool active, uint256 current,,,,) = home.equipped(player);
        if (active && current == next) return;
        if (active) _notify(0, current);
        if (next != NONE) _notify(0, next);
    }

    // Return the full counterpart ID. A focus change never changes ownership
    // or assignment, and zero is a legitimate ID on both sides.
    function assignment(address player, uint8 group, uint256 id) external view returns (bool, uint256) {
        if (group == 0) {
            (bool active, uint256 current,,,,) = home.equipped(player);
            return (active && current == id, NONE);
        }
        uint64[] storage owned = keys[player];
        for (uint256 i; i < owned.length; ++i) {
            uint256 key = owned[i];
            uint256 house = houseOf(player, key);
            if (group == 1 && house == id) return (true, key);
            if (group == 2 && key == id) return (true, house);
        }
        return (false, NONE);
    }

    function checkpoint(address player) external onlyHome { _checkpoint(player); }

    function _checkpoint(address player) private {
        uint64[] storage owned = keys[player];
        uint256 prior = home.farmKey(player);
        for (uint256 i; i < owned.length; ++i) _show(player, owned[i], true);
        if (owned.length > 1) _show(player, prior, false);
    }

    function _bind(address player, uint256 key, uint256 id) private {
        if (id == NONE) revert MissingAsset();
        uint256 word = id + 1;
        uint256 prior = home.farmKey(player);
        if (houses[player][key] != word) {
            if (home.houses().ownerOf(id) != player || inbox[player][id].start != 0) revert MissingAsset();
            _show(player, key, true);
            _detach(player, key);
            inbox[player][id].start = _batch() + 1;
            houses[player][key] = word;
            emit HouseChanged(player, key, id, true);
            _notify(1, id);
            _notify(2, key);
        }
        _show(player, houses[player][prior] == 0 ? key : prior, false);
    }

    function _clear(address player, uint256 key) private {
        uint256 prior = home.farmKey(player);
        if (houses[player][key] != 0) {
            _show(player, key, true);
            _detach(player, key);
            _notify(2, key);
        }
        _restore(player, prior);
    }

    function _restore(address player, uint256 prior) private {
        uint64[] storage owned = keys[player];
        if (houses[player][prior] == 0) {
            prior = owned.length == 0 ? NONE : owned[0];
            for (uint256 i; i < owned.length; ++i) {
                if (houses[player][owned[i]] != 0) { prior = owned[i]; break; }
            }
        }
        _show(player, prior, false);
    }

    function changeHouse(uint256 key, uint256 house) external available {
        requireKey(msg.sender, key);
        _bind(msg.sender, key, house);
    }

    function clearHouse(uint256 key) external available {
        requireKey(msg.sender, key);
        _clear(msg.sender, key);
    }

    function addFarm(uint256 id) external available {
        _add(msg.sender, id);
    }

    function addWithHouse(uint256 id, uint256 house) external available {
        _bind(msg.sender, _add(msg.sender, id), house);
    }

    function replaceWithHouse(uint256 key, uint256 id, uint256 house) external available {
        _drop(msg.sender, requireKey(msg.sender, key));
        _bind(msg.sender, _add(msg.sender, id), house);
    }

    /// Prefer adding a new farm. At capacity replace just one slot, prioritizing
    /// a matching design, otherwise slot zero. Existing release checks still run.
    function redraw(address player, uint256 id, uint256 house) external onlyHome {
        uint64[] storage owned = keys[player];
        (uint256 count, uint256 index) = _matching(owned, id);
        if (count >= perType || owned.length >= total) _drop(player, index);
        _bind(player, _add(player, id), house);
        _show(player, id, false);
    }

    // The type limit counts designs. The equipped slots always store actual tokens.
    function _matching(uint64[] storage owned, uint256 id) private view returns (uint256 count, uint256 index) {
        IRosterAssets farms = home.farms();
        uint32 design = farms.designOf(id);
        for (uint256 i; i < owned.length; ++i) {
            if (owned[i] == id) revert FarmLimit();
            if (farms.designOf(owned[i]) == design) {
                index = i;
                ++count;
            }
        }
    }

    function _add(address player, uint256 id) private returns (uint64 key) {
        if (!home.admission().active(player)) revert Unauthorized();
        uint64[] storage owned = keys[player];
        if (owned.length >= total) revert FarmLimit();
        if (id > type(uint64).max || home.farms().ownerOf(id) != player) revert MissingAsset();
        (uint256 count,) = _matching(owned, id);
        if (count >= perType) revert FarmLimit();
        key = uint64(id);
        home.resumeFarm(player, key);
        owned.push(key);
        if (owned.length == 1) _show(player, key, false);
        emit FarmChanged(player, key, true);
        _notify(2, key);
    }

    function dropFarm(uint256 key) external available {
        _drop(msg.sender, requireKey(msg.sender, key));
    }

    function _drop(address player, uint256 index) private {
        uint64[] storage owned = keys[player];
        uint256 prior = home.farmKey(player);
        uint256 key = owned[index];
        releasing = true;
        _show(player, key, true);
        IRosterWildlife w = home.wildlife();
        if (address(w) != address(0)) {
            address policy = home.admission().policy();
            if (policy != address(0)) IRosterPolicy(policy).releaseFarmAnimals(player);
            if (w.locked(player)) revert FarmInUse();
            w.workshop().checkpointFarm(player);
            IRosterHabitat(w.habitat()).releasePets(player, key);
        }
        _detach(player, key);
        releasing = false;
        owned[index] = owned[owned.length - 1];
        owned.pop();
        _restore(player, prior);
        emit FarmChanged(player, key, false);
        _notify(2, key);
    }

    /// The old selector replaces one selected farm. New clients explicitly add
    /// a copy. An early bundle house is a pending choice, never active gear.
    function edit(address player, bool farm, uint256 id, bool starter) external onlyHome {
        uint64[] storage owned = keys[player];
        uint256 key = home.farmKey(player);
        if (!farm) {
            if (owned.length == 0) {
                if (!starter) revert HouseRequired();
                pendingStarter[player] = id + 1;
            } else if (id == NONE) _clear(player, key);
            else _bind(player, key, id);
            return;
        }
        if (owned.length != 0) {
            if (key == id) return;
            _drop(player, requireKey(player, key));
        }
        if (id == NONE) return;
        uint256 next = _add(player, id);
        _show(player, next, false);
        uint256 pending = pendingStarter[player];
        if (pending != 0) {
            delete pendingStarter[player];
            if (home.houses().ownerOf(pending - 1) == player && inbox[player][pending-1].start == 0) {
                _bind(player, next, pending - 1);
            }
        }
    }

    /// Runs after the collection has updated ownership, before receiver hooks.
    function reconcile(address player, bool farm) external onlyHome {
        uint64[] storage owned = keys[player];
        IRosterAssets assets = farm ? home.farms() : home.houses();
        if (!farm && pendingStarter[player] != 0 && assets.ownerOf(pendingStarter[player]-1) != player)
            delete pendingStarter[player];
        for (uint256 i = owned.length; i != 0;) {
            uint256 key = owned[--i];
            if (farm) {
                if (assets.ownerOf(key) != player) _drop(player, i);
            } else {
                uint256 word = houses[player][key];
                if (word != 0 && assets.ownerOf(word - 1) != player) _clear(player, key);
            }
        }
    }
}

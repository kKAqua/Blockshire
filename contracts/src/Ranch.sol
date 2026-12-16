// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {Workshop} from "./Workshop.sol";
import {WorldClock} from "./WorldClock.sol";

/// @notice Ranch inventory is ERC-1155. An animal in a pen cannot simultaneously circulate.
abstract contract Ranch is ReentrancyGuard {
    using SafeERC20 for IERC20;

    Homestead public immutable home;
    Workshop public immutable workshop;
    uint8 public constant PEN_CAPACITY = 3;
    uint8 public constant PEN_SLOTS = 3;
    uint256 public constant REAL_HOUR_BLOCKS = 1_800;

    struct Breed {
        uint16 cost;
        uint16 blocks;
        uint8 food;
        uint8 amount;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
        uint8 feedHours; // real-world hours until underfed
    }

    struct AnimalSlot {
        bool occupied;
        uint256 ready;
        uint256 lastFed;
        bool underfed;
    }

    struct Pen {
        uint8 animal;
        uint8 count;
        AnimalSlot[PEN_CAPACITY] animals;
    }
    mapping(uint8 => Breed) public breeds;
    mapping(address => mapping(uint8 => Pen)) private _pens;
    /// @dev Counts nonempty pens, independent of the number of animals in each.
    mapping(address => uint8) public occupiedPens;
    error NotAdmitted();
    error NoActiveFarm();
    error InvalidAnimal();
    error WrongHabitat();
    error PenUnavailable();
    error BreedMismatch();
    error PositionRequired();
    error CyclePending();
    error NotReady();

    event AnimalBought(address indexed player, uint8 indexed animal, uint256 paid);
    event PenChanged(address indexed player, uint8 indexed slot, uint8 animal, bool occupied);
    /// @dev Post-action state of one fixed position. On exit, animal identifies the departing breed.
    event AnimalSlotChanged(
        address indexed player, uint8 indexed slot, uint8 indexed position, uint8 animal, bool occupied, uint256 ready
    );
    event AnimalFed(address indexed player, uint8 indexed slot, uint256 ready);
    event Collected(address indexed player, uint8 indexed slot, uint256 item);
    event AnimalResolved(
        address indexed player,
        uint8 indexed slot,
        uint8 indexed position,
        uint8 animal,
        WorldClock.Weather weather,
        uint256 units,
        bool dead
    );

    constructor(Homestead farm) {
        home = farm;
        workshop = new Workshop(farm);
        // Price, cycle, crop, amount and habitat duration multipliers in tenths. Zero excludes a region.
        breeds[0] = Breed(20, 300, 0, 1, 8, 8, 10, 24); // Chicken
        breeds[1] = Breed(60, 900, 4, 2, 8, 10, 10, 24); // Cow
        breeds[2] = Breed(45, 750, 0, 2, 10, 15, 8, 24); // Sheep
        breeds[3] = Breed(40, 600, 2, 2, 8, 10, 15, 24); // Pig
        breeds[4] = Breed(25, 300, 0, 1, 10, 8, 15, 24); // Duck
        breeds[5] = Breed(35, 600, 6, 1, 8, 10, 0, 48); // Bee
        breeds[6] = Breed(50, 900, 4, 2, 15, 8, 0, 24); // Peacock
        breeds[7] = Breed(70, 1200, 7, 2, 10, 8, 0, 24); // Buffalo
        breeds[8] = Breed(55, 900, 1, 2, 10, 0, 8, 24); // Alpaca
        breeds[9] = Breed(80, 1200, 2, 2, 0, 0, 8, 24); // Yak
        breeds[10] = Breed(90, 1500, 12, 2, 0, 0, 8, 24); // Reindeer
    }

    modifier admitted() {
        if (!home.canPlay(msg.sender)) revert NotAdmitted();
        _;
    }

    function _farm(address player) internal view returns (uint256 id, uint8 region) {
        bool occupied;
        (,,, id,, occupied) = home.equipped(player);
        if (!occupied) revert NoActiveFarm();
        (,, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, id);
        region = uint8(climate);
    }

    function buyAnimal(uint8 animal) external admitted nonReentrant {
        uint256 cost = uint256(breeds[animal].cost) * 1 ether;
        if (cost == 0) revert InvalidAnimal();
        home.currency().safeTransferFrom(msg.sender, home.shop(), cost);
        home.giveItem(msg.sender, 5000 + uint256(animal));
        emit AnimalBought(msg.sender, animal, cost);
    }

    function cycle(uint8 animal, uint8 region) public view returns (uint256) {
        Breed storage spec = breeds[animal];
        if (spec.cost == 0) revert InvalidAnimal();
        if (region < 1 || region > 3) revert WrongHabitat();
        uint256 factor = region == 1 ? spec.plains : (region == 2 ? spec.coast : spec.highlands);
        if (factor == 0) revert WrongHabitat();
        return (uint256(spec.blocks) * factor + 9) / 10;
    }

    /// @notice Legacy summary. A ready block is meaningful only for a lone occupant.
    /// @dev Read animalAt for each position to display QA-002 production.
    function pens(address player, uint8 slot) external view returns (uint8 animal, bool occupied, uint256 ready) {
        Pen storage pen = _pens[player][slot];
        if (pen.count == 1) ready = pen.animals[_singlePosition(slot, pen)].ready;
        return (pen.animal, pen.count != 0, ready);
    }

    function penCount(address player, uint8 slot) external view returns (uint8) {
        if (slot >= PEN_SLOTS) revert PenUnavailable();
        return _pens[player][slot].count;
    }

    /// @notice Slots and positions are zero-based. Breed zero is a chicken, so check occupied first.
    function animalAt(address player, uint8 slot, uint8 position)
        external
        view
        returns (uint8 animal, bool occupied, uint256 ready)
    {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) revert PenUnavailable();
        Pen storage pen = _pens[player][slot];
        AnimalSlot storage entry = pen.animals[position];
        if (!entry.occupied) return (0, false, 0);
        return (pen.animal, true, entry.ready);
    }

    function _singlePosition(uint8 slot, Pen storage pen) private view returns (uint8) {
        if (slot >= PEN_SLOTS || pen.count == 0) revert PenUnavailable();
        if (pen.count > 1) revert PositionRequired();
        for (uint8 i; i < PEN_CAPACITY; ++i) {
            if (pen.animals[i].occupied) return i;
        }
        revert PenUnavailable();
    }

    function _occupied(uint8 slot, uint8 position) private view returns (AnimalSlot storage entry) {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) revert PenUnavailable();
        entry = _pens[msg.sender][slot].animals[position];
        if (!entry.occupied) revert PenUnavailable();
    }

    /// @notice With no position specified, fill the first vacancy without moving any animals.
    function stableAnimal(uint8 slot, uint8 animal) external admitted nonReentrant {
        if (slot >= PEN_SLOTS) revert PenUnavailable();
        Pen storage pen = _pens[msg.sender][slot];
        for (uint8 i; i < PEN_CAPACITY; ++i) {
            if (!pen.animals[i].occupied) {
                _stableAnimal(slot, i, animal);
                return;
            }
        }
        revert PenUnavailable();
    }

    function stableAnimalAt(uint8 slot, uint8 position, uint8 animal) external admitted nonReentrant {
        _stableAnimal(slot, position, animal);
    }

    function _stableAnimal(uint8 slot, uint8 position, uint8 animal) private {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) revert PenUnavailable();
        Pen storage pen = _pens[msg.sender][slot];
        if (pen.animals[position].occupied) revert PenUnavailable();
        if (pen.count != 0 && pen.animal != animal) revert BreedMismatch();
        (, uint8 region) = _farm(msg.sender);
        cycle(animal, region);
        home.takeItem(msg.sender, 5000 + uint256(animal), 1);
        if (pen.count == 0) {
            pen.animal = animal;
            ++occupiedPens[msg.sender];
        }
        ++pen.count;
        workshop.resize(msg.sender, slot, animal, pen.count);
        pen.animals[position].occupied = true;
        pen.animals[position].lastFed = block.number;
        emit PenChanged(msg.sender, slot, animal, true);
        emit AnimalSlotChanged(msg.sender, slot, position, animal, true, 0);
    }

    function removeAnimal(uint8 slot) external admitted nonReentrant {
        _removeAnimal(slot, _singlePosition(slot, _pens[msg.sender][slot]));
    }

    function removeAnimalAt(uint8 slot, uint8 position) external admitted nonReentrant {
        _removeAnimal(slot, position);
    }

    function feedInterval(uint8 breed) public view returns (uint256) {
        uint256 hours_ = breeds[breed].feedHours;
        if (hours_ == 0) revert InvalidAnimal();
        return hours_ * REAL_HOUR_BLOCKS;
    }

    function _starved(AnimalSlot storage entry, uint8 breed) private view returns (bool) {
        return block.number - entry.lastFed >= 3 * feedInterval(breed);
    }

    function _exit(uint8 slot, uint8 position, bool dead) private {
        Pen storage pen = _pens[msg.sender][slot];
        uint8 animal = pen.animal;
        delete pen.animals[position];
        --pen.count;
        workshop.resize(msg.sender, slot, animal, pen.count);
        if (pen.count == 0) {
            pen.animal = 0;
            --occupiedPens[msg.sender];
        }
        if (!dead) home.giveItem(msg.sender, 5000 + uint256(animal));
        emit PenChanged(msg.sender, slot, animal, pen.count != 0);
        emit AnimalSlotChanged(msg.sender, slot, position, animal, false, 0);
    }

    function _starve(uint8 slot, uint8 position) private {
        emit AnimalResolved(
            msg.sender, slot, position, _pens[msg.sender][slot].animal, WorldClock.Weather.Clear, 0, true
        );
        _exit(slot, position, true);
    }

    function _removeAnimal(uint8 slot, uint8 position) private {
        AnimalSlot storage entry = _occupied(slot, position);
        if (_starved(entry, _pens[msg.sender][slot].animal)) {
            _starve(slot, position);
            return;
        }
        if (entry.ready != 0) revert CyclePending();
        _exit(slot, position, false);
    }

    function feedAnimal(uint8 slot) external admitted nonReentrant {
        _feedAnimal(slot, _singlePosition(slot, _pens[msg.sender][slot]), false);
    }

    function feedAnimalAt(uint8 slot, uint8 position) external admitted nonReentrant {
        _feedAnimal(slot, position, false);
    }

    function feedAcceleratedAt(uint8 slot, uint8 position) external admitted nonReentrant {
        _feedAnimal(slot, position, true);
    }

    function _feedAnimal(uint8 slot, uint8 position, bool boost) private {
        AnimalSlot storage entry = _occupied(slot, position);
        if (_starved(entry, _pens[msg.sender][slot].animal)) {
            _starve(slot, position);
            return;
        }
        if (entry.ready != 0) revert CyclePending();
        entry.underfed = block.number - entry.lastFed >= feedInterval(_pens[msg.sender][slot].animal);
        entry.lastFed = block.number;
        (, uint8 region) = _farm(msg.sender);
        uint8 animal = _pens[msg.sender][slot].animal;
        Breed storage spec = breeds[animal];
        home.takeItem(msg.sender, 4000 + uint256(spec.food), spec.amount);
        entry.ready =
            block.number + workshop.production(msg.sender, slot, position, animal, cycle(animal, region), boost);
        emit AnimalFed(msg.sender, slot, entry.ready);
        emit AnimalSlotChanged(msg.sender, slot, position, animal, true, entry.ready);
    }

    function collect(uint8 slot) external admitted nonReentrant {
        _collect(slot, _singlePosition(slot, _pens[msg.sender][slot]));
    }

    function collectAt(uint8 slot, uint8 position) external admitted nonReentrant {
        _collect(slot, position);
    }

    /// @notice Hunger is per animal, including idle time; preview the locked production outcome.
    function animalOutcome(address player, uint8 slot, uint8 position)
        external
        view
        returns (uint256 lastFed, bool hungry, bool resolved, WorldClock.Weather weather, uint256 units, bool dead)
    {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) {
            revert PenUnavailable();
        }
        Pen storage pen = _pens[player][slot];
        AnimalSlot storage entry = pen.animals[position];
        if (!entry.occupied) return (0, false, false, WorldClock.Weather.Clear, 0, false);
        lastFed = entry.lastFed;
        hungry = block.number - lastFed >= feedInterval(pen.animal) || entry.underfed;
        if (_starved(entry, pen.animal)) return (lastFed, hungry, true, WorldClock.Weather.Clear, 0, true);
        if (entry.ready == 0 || block.number < entry.ready) {
            return (lastFed, hungry, false, WorldClock.Weather.Clear, 0, false);
        }
        (weather, units, dead) = _animalResult(player, slot, position, pen, entry, hungry);
        return (lastFed, hungry, true, weather, units, dead);
    }

    function _animalResult(
        address player,
        uint8 slot,
        uint8 position,
        Pen storage pen,
        AnimalSlot storage entry,
        bool hungry
    ) private view returns (WorldClock.Weather, uint256, bool) {
        (, uint8 region) = _farm(player);
        Breed storage spec = breeds[pen.animal];
        uint8 factor = region == 1 ? spec.plains : region == 2 ? spec.coast : spec.highlands;
        return home.productionResult(
            AssetRegistry.Climate(region),
            factor,
            entry.ready,
            keccak256(abi.encode(player, slot, position, pen.animal, entry.lastFed)),
            1,
            hungry
        );
    }

    function _collect(uint8 slot, uint8 position) private {
        AnimalSlot storage entry = _occupied(slot, position);
        if (_starved(entry, _pens[msg.sender][slot].animal)) {
            _starve(slot, position);
            return;
        }
        if (entry.ready == 0 || block.number < entry.ready) revert NotReady();
        Pen storage pen = _pens[msg.sender][slot];
        uint8 animal = pen.animal;
        bool hungry = block.number - entry.lastFed >= feedInterval(_pens[msg.sender][slot].animal) || entry.underfed;
        (WorldClock.Weather weather, uint256 units, bool dead) =
            _animalResult(msg.sender, slot, position, pen, entry, hungry);
        emit AnimalResolved(msg.sender, slot, position, animal, weather, units, dead);
        if (dead) {
            _exit(slot, position, true);
            return;
        }
        entry.ready = 0;
        entry.underfed = false;
        uint256 item = 6000 + uint256(animal);
        for (uint256 i; i < units; ++i) {
            home.giveItem(msg.sender, item);
        }
        if (units != 0) emit Collected(msg.sender, slot, item);
        emit AnimalSlotChanged(msg.sender, slot, position, animal, true, 0);
    }
}

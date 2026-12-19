// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IRoundAccess} from "./IRoundAccess.sol";

import {FarmBalance} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Homestead} from "./Homestead.sol";
import {Workshop} from "./Workshop.sol";
import {WorldClock} from "./WorldClock.sol";

interface IRanchFactory {
    function createWorkshop(Homestead farm, address ranch) external returns (Workshop);
}

interface IRelay {
    function roundFactory() external view returns (address);
}

/// @notice Ranch inventory is ERC-1155. An animal in a pen cannot simultaneously circulate.
abstract contract Ranch is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // Assigned only during construction. Storage keeps the deployed Wildlife code within EIP-170.
    Homestead public home;
    Workshop public workshop;
    FarmBalance private balance;
    uint8 public constant PEN_CAPACITY = 3;
    uint8 public constant PEN_SLOTS = 3;

    struct AnimalSlot {
        bool occupied;
        uint32 hungryAfter;
        uint32 dieAfter;
        uint256 ready;
        uint256 lastFed;
        bool underfed;
    }

    struct Pen {
        uint8 animal;
        uint8 count;
        AnimalSlot[PEN_CAPACITY] animals;
    }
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

    event AnimalDisposed(address indexed player, uint8 indexed slot, uint8 indexed position, uint8 animal, uint256 fee);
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
        balance = farm.balanceRules();
        workshop = IRanchFactory(IRelay(farm.engine().factory()).roundFactory()).createWorkshop(farm, address(this));
    }

    /// @notice Current purchase terms. An occupied pen keeps its own production rules.
    function breeds(uint8 animal) public view returns (
        uint16 cost, uint16 blocks, uint8 food, uint8 amount,
        uint8 plains, uint8 coast, uint8 highlands, uint8 feedHours
    ) {
        if (animal >= 11) revert InvalidAnimal();
        (GenesisPlan.Breed memory b,,) = balance.breedRule(animal);
        return (b.cost, b.blocks, b.food, b.amount, b.plains, b.coast, b.highlands, b.feedHours);
    }

    function _price(uint8 animal) private view returns (uint256) {
        (uint16 cost,,,,,,,) = breeds(animal);
        // The maximum uint16 price scaled by one SEED fits comfortably in uint256.
        unchecked { return uint256(cost) * 1 ether; }
    }

    modifier admitted() {
        if (!home.canPlay(msg.sender)) revert NotAdmitted();
        _;
    }

    function _tick() internal view returns (uint256) {
        return home.gameTick();
    }

    function _farm(address player) internal view returns (uint256 id, uint8 region) {
        return workshop.farmOf(player);
    }

    function buyAnimalAtPrice(uint8 animal, uint256 expectedCost) external {
        if (expectedCost != _price(animal)) revert InvalidAnimal();
        _buy(animal, expectedCost);
    }

    /// @notice Legacy purchase at the current price. Use buyAnimalAtPrice for a protected quote.
    function buyAnimal(uint8 animal) external {
        _buy(animal, _price(animal));
    }

    function _buy(uint8 animal, uint256 cost) private admitted nonReentrant {
        IRoundAccess(address(home.admission())).checkOpen(4);
        _pay(cost);
        home.giveItem(msg.sender, 5000 + uint256(animal));
        emit AnimalBought(msg.sender, animal, cost);
    }

    function _pay(uint256 amount) private {
        home.currency().safeTransferFrom(msg.sender, home.shop(), amount);
    }

    /// @notice Includes the current percentage, floor and cap. The player must quote the exact fee.
    function disposalFee(uint8 animal) public view returns (uint256) {
        (uint16 cost,,,,,,,) = breeds(animal);
        // FarmBalance clamps this to at most a uint16 whole-SEED fee.
        unchecked { return balance.disposal(cost) * 1 ether; }
    }

    function cycle(uint8 animal, uint8 region) public view returns (uint256) {
        return workshop.cycle(animal, region);
    }

    /// @notice Legacy summary. A ready tick is meaningful only for a lone occupant.
    /// @dev Read animalAt for each position to display Ver. 003 production.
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
        home.takeItem(msg.sender, 5000 + uint256(animal), 1);
        if (pen.count == 0) {
            pen.animal = animal;
            ++occupiedPens[msg.sender];
        }
        ++pen.count;
        AnimalSlot storage entry = pen.animals[position];
        (entry.hungryAfter, entry.dieAfter) = workshop.resize(msg.sender, slot, animal, 1, pen.count);
        entry.occupied = true;
        entry.lastFed = _tick();
        emit PenChanged(msg.sender, slot, animal, true);
        emit AnimalSlotChanged(msg.sender, slot, position, animal, true, 0);
    }

    function removeAnimal(uint8 slot) external admitted nonReentrant {
        _removeAnimal(slot, _singlePosition(slot, _pens[msg.sender][slot]));
    }

    function removeAnimalAt(uint8 slot, uint8 position) external admitted nonReentrant {
        _removeAnimal(slot, position);
    }

    function _hunger(AnimalSlot storage entry, uint256 tick) private view returns (bool, bool) {
        uint256 elapsed = tick - entry.lastFed;
        return (elapsed >= entry.hungryAfter || entry.underfed, elapsed >= entry.dieAfter);
    }

    function _exit(uint8 slot, uint8 position, bool dead) private {
        Pen storage pen = _pens[msg.sender][slot];
        uint8 animal = pen.animal;
        // The old slot is still readable while the trough settles its historical drain.
        --pen.count;
        workshop.resize(msg.sender, slot, animal, dead ? int8(0) : int8(-1), pen.count);
        delete pen.animals[position];
        if (pen.count == 0) {
            pen.animal = 0;
            --occupiedPens[msg.sender];
        }
        if (!dead) home.giveItem(msg.sender, 5000 + uint256(animal));
        emit PenChanged(msg.sender, slot, animal, pen.count != 0);
        emit AnimalSlotChanged(msg.sender, slot, position, animal, false, 0);
    }

    /// @notice The sole paid exit. Ordinary feeding, collecting and withdrawal never debit SEED.
    function clearDeadAnimalAt(uint8 slot, uint8 position, uint256 expectedFee) external admitted nonReentrant {
        (,,, WorldClock.Weather weather,, bool dead) = animalOutcome(msg.sender, slot, position);
        if (!dead) revert NotReady();
        uint8 animal = _pens[msg.sender][slot].animal;
        if (expectedFee != disposalFee(animal)) revert InvalidAnimal();
        _pay(expectedFee);
        emit AnimalResolved(msg.sender, slot, position, animal, weather, 0, true);
        emit AnimalDisposed(msg.sender, slot, position, animal, expectedFee);
        _exit(slot, position, true);
    }

    function _removeAnimal(uint8 slot, uint8 position) private {
        AnimalSlot storage entry = _occupied(slot, position);
        (, bool starved) = _hunger(entry, _tick());
        if (starved || entry.ready != 0) revert CyclePending();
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
        uint256 tick = _tick();
        (bool hungry, bool starved) = _hunger(entry, tick);
        if (starved || entry.ready != 0) revert CyclePending();
        entry.underfed = hungry;
        entry.lastFed = tick;
        (uint256 duration, uint256 food, uint256 amount) = workshop.production(msg.sender, slot, position, boost);
        home.takeItem(msg.sender, 4000 + food, amount);
        entry.ready = tick + duration;
        emit AnimalFed(msg.sender, slot, entry.ready);
        emit AnimalSlotChanged(msg.sender, slot, position, _pens[msg.sender][slot].animal, true, entry.ready);
    }

    function collect(uint8 slot) external admitted nonReentrant {
        _collect(slot, _singlePosition(slot, _pens[msg.sender][slot]));
    }

    function collectAt(uint8 slot, uint8 position) external admitted nonReentrant {
        _collect(slot, position);
    }

    /// @notice Hunger is per animal, including idle time; preview the locked production outcome.
    function animalOutcome(address player, uint8 slot, uint8 position)
        public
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
        uint256 tick = _tick();
        bool starved;
        (hungry, starved) = _hunger(entry, tick);
        if (entry.ready != 0 && tick >= entry.ready) {
            // A weather loss at maturity precedes any later hunger deadline.
            (weather, units, dead) = _animalResult(player, slot, position, pen, entry, hungry);
            if (dead || !starved) return (lastFed, hungry, true, weather, units, dead);
        }
        return (lastFed, hungry, starved, WorldClock.Weather.Clear, 0, starved);
    }

    /// @dev A production death takes precedence even on a clear day. The workshop
    /// passes its checkpoint tick so we do not re-read the clock for each animal.
    function drinkUntil(address player, uint8 slot, uint8 position, uint256 tick) external view returns (uint256) {
        Pen storage pen = _pens[player][slot];
        AnimalSlot storage entry = pen.animals[position];
        if (!entry.occupied) return 0;
        if (entry.ready != 0 && entry.ready <= tick) {
            (bool hungry,) = _hunger(entry, tick);
            (,,bool dead) = _animalResult(player, slot, position, pen, entry, hungry);
            if (dead) return entry.ready;
        }
        return entry.lastFed + entry.dieAfter;
    }

    function _animalResult(
        address player,
        uint8 slot,
        uint8 position,
        Pen storage pen,
        AnimalSlot storage entry,
        bool hungry
    ) private view returns (WorldClock.Weather, uint256, bool) {
        return workshop.livestockResult(player, slot, position, pen.animal, entry.lastFed, entry.ready, hungry);
    }

    function _collect(uint8 slot, uint8 position) private {
        (,, bool resolved, WorldClock.Weather weather, uint256 units, bool dead) =
            animalOutcome(msg.sender, slot, position);
        AnimalSlot storage entry = _occupied(slot, position);
        if (!resolved || dead) revert NotReady();
        uint8 animal = _pens[msg.sender][slot].animal;
        emit AnimalResolved(msg.sender, slot, position, animal, weather, units, false);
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

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";
import {FarmScope} from "./FarmScope.sol";

import {IRoundAccess} from "./IRoundAccess.sol";

import {FarmBalance} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "./ActionGuard.sol";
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

/// @notice The bound policy tracks each individual ERC-721. Isolated fixtures can also exercise anonymous positions.
abstract contract Ranch is ReentrancyGuard, FarmScope {
    function _focus(uint256 key) internal override { home.focusFarm(sessionPlayer(), key); }
    using SafeERC20 for IERC20;

    // Assigned only during construction. Storage keeps the deployed Wildlife code within EIP-170.
    Homestead public home;
    Workshop public workshop;
    FarmBalance private balance;
    uint8 public constant PEN_CAPACITY = 3;
    uint8 public constant PEN_SLOTS = 3;

    struct AnimalSlot {
        // Keep a live idle position and its production clock in a single slot.
        bool occupied;
        uint248 ready;
    }

    struct Pen {
        uint8 animal;
        uint8 count;
        AnimalSlot[PEN_CAPACITY] animals;
    }
    struct Pasture {
        mapping(uint8 => Pen) pens;
    }
    mapping(address => mapping(uint256 => Pasture)) private pastures;

    function _pasture(address player) private view returns (Pasture storage) {
        return pastures[player][home.farmKey(player)];
    }

    /// @dev Nonempty pens on this farm only, independent of animals per pen.
    function occupiedPens(address player) public view returns (uint8 count) {
        Pasture storage land = _pasture(player);
        for (uint8 i; i < PEN_SLOTS; ++i) if (land.pens[i].count != 0) ++count;
    }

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
        _checkPlayer();
        _;
    }
    function _checkPlayer() private view {
        if (!home.canPlay(sessionPlayer())) revert NotAdmitted();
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
        home.giveItem(msg.sender, 5000 + uint256(animal), 1);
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
    /// @dev Read animalAt for each position to display production.
    function pens(address player, uint8 slot) external view returns (uint8 animal, bool occupied, uint256 ready) {
        Pen storage pen = _pasture(player).pens[slot];
        if (pen.count == 1) ready = pen.animals[_singlePosition(slot, pen)].ready;
        return (pen.animal, pen.count != 0, ready);
    }

    function penCount(address player, uint8 slot) external view returns (uint8) {
        if (slot >= PEN_SLOTS) revert PenUnavailable();
        return _pasture(player).pens[slot].count;
    }

    /// @notice Slots and positions are zero-based. Breed zero is a chicken, so check occupied first.
    function animalAt(address player, uint8 slot, uint8 position)
        external
        view
        returns (uint8 animal, bool occupied, uint256 ready)
    {
        return animalFor(player, home.farmKey(player), slot, position);
    }

    /// @notice Listed livestock remain readable even while their owner is visiting another farm.
    function animalFor(address player, uint256 key, uint8 slot, uint8 position)
        public view returns (uint8 animal, bool occupied, uint256 ready)
    {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) revert PenUnavailable();
        Pen storage pen = pastures[player][key].pens[slot];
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


    /// @notice With no position specified, fill the first vacancy without moving any animals.
    function stableAnimal(uint8 slot, uint8 animal) external {
        if (animal >= 11) revert InvalidAnimal();
        if (slot >= PEN_SLOTS) revert PenUnavailable();
        Pen storage pen = _pasture(msg.sender).pens[slot];
        for (uint8 i; i < PEN_CAPACITY; ++i) {
            if (!pen.animals[i].occupied) {
                this.moveLivestock(msg.sender, slot, i, animal, 0);
                return;
            }
        }
        revert PenUnavailable();
    }

    function stableAnimalAt(uint8 slot, uint8 position, uint8 animal) external {
        if (animal >= 11) revert InvalidAnimal();
        this.moveLivestock(msg.sender, slot, position, animal, 0);
    }

    // The bound policy holds the voucher, owns the individual record and validates
    // sale/withdrawal status. Anonymous inventory is only used by unbound worlds.
    function moveLivestock(address player, uint8 slot, uint8 position, uint8 animal, uint256 clock)
        external nonReentrant
    {
        address policy = IRoundAccess(address(home.admission())).policy();
        if (policy == address(0)) {
            if (msg.sender != address(this) || !home.canPlay(player)) revert NotAdmitted();
        } else if (msg.sender != policy) revert NotAdmitted();
        if (animal < 11) _stableAnimal(player, slot, position, animal, clock);
        else _exit(player, slot, position, animal == 12, clock);
    }

    function _stableAnimal(address player, uint8 slot, uint8 position, uint8 animal, uint256 clock) private {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) revert PenUnavailable();
        Pen storage pen = _pasture(player).pens[slot];
        if (pen.animals[position].occupied) revert PenUnavailable();
        if (pen.count != 0 && pen.animal != animal) revert BreedMismatch();
        if (clock == 0) home.takeItem(player, 5000 + uint256(animal), 1);
        if (pen.count == 0) pen.animal = animal;
        ++pen.count;
        AnimalSlot storage entry = pen.animals[position];
        workshop.resize(player, slot, animal, 1, pen.count);
        // The balance checkpoint reads the arriving breed. Its clock is
        // initialized only after already-budgeted meals have been settled.
        entry.occupied = true;
        balance.syncFeeder(player, slot, position, clock, 4);
        emit PenChanged(player, slot, animal, true);
        emit AnimalSlotChanged(player, slot, position, animal, true, 0);
    }

    function removeAnimal(uint8 slot) external {
        _removeAnimal(slot, _singlePosition(slot, _pasture(msg.sender).pens[slot]));
    }

    function removeAnimalAt(uint8 slot, uint8 position) external {
        _removeAnimal(slot, position);
    }

    function _exit(address player, uint8 slot, uint8 position, bool dead, uint256 fed) private {
        Pen storage pen = _pasture(player).pens[slot];
        uint8 animal = pen.animal;
        // Compute the final product with the original terms. Incomplete
        // production returns zero. An exit never transfers goods to a buyer.
        uint256 units;
        if (!dead && pen.animals[position].ready != 0) {
            bool resolved;
            (,, resolved,, units,) = animalOutcome(player, slot, position);
            // Match the history/quality checkpoint of an ordinary collection.
            if (resolved) balance.syncFeeder(player, slot, position, fed, 3);
        }
        // The old slot is still readable while the trough settles its historical drain.
        --pen.count;
        workshop.resize(player, slot, animal, dead ? int8(0) : int8(-1), pen.count);
        balance.syncFeeder(player, slot, position, fed, pen.count == 0 ? 2 : 1);
        delete pen.animals[position];
        if (pen.count == 0) pen.animal = 0;
        if (!dead && msg.sender == address(this)) home.giveItem(player, 5000 + uint256(animal), 1);
        _issue(player, slot, animal, units);
        emit PenChanged(player, slot, animal, pen.count != 0);
        emit AnimalSlotChanged(player, slot, position, animal, false, 0);
    }

    /// @notice The sole paid exit. Ordinary feeding, collecting and withdrawal never debit SEED.
    function clearDeadAnimalAt(uint8 slot, uint8 position, uint256 expectedFee) external {
        (,uint8 animal, uint256 fed,,, WorldClock.Weather weather,, bool dead) = _outcome(msg.sender, slot, position);
        if (!dead) revert NotReady();
        if (expectedFee != disposalFee(animal)) revert InvalidAnimal();
        _pay(expectedFee);
        emit AnimalResolved(msg.sender, slot, position, animal, weather, 0, true);
        emit AnimalDisposed(msg.sender, slot, position, animal, expectedFee);
        this.moveLivestock(msg.sender, slot, position, 12, fed);
    }

    function _removeAnimal(uint8 slot, uint8 position) private {
        (,,uint256 fed) = _idle(slot, position);
        this.moveLivestock(msg.sender, slot, position, 11, fed);
    }

    function _idle(uint8 slot, uint8 position) private view returns (AnimalSlot storage entry, uint8 breed, uint256 fed) {
        bool dead;
        (entry, breed, fed,,,,,dead) = _outcome(sessionPlayer(), slot, position);
        if (!entry.occupied) revert PenUnavailable();
        if (dead || entry.ready != 0) revert CyclePending();
    }

    function feedAnimal(uint8 slot) external {
        _feedAnimal(slot, _singlePosition(slot, _pasture(msg.sender).pens[slot]));
    }

    function feedAnimalAt(uint8 slot, uint8 position) external {
        _feedAnimal(slot, position);
    }

    function feedAcceleratedAt(uint8 slot, uint8 position) external {
        _feedAnimal(slot, position);
    }

    function _feedAnimal(uint8 slot, uint8 position) private admitted nonReentrant {
        address actor005 = sessionPlayer();
        // All three entry points share the same checks and settlement.
        bool boost = msg.sig == this.feedAcceleratedAt.selector;
        (AnimalSlot storage entry, uint8 animal, uint256 fed) = _idle(slot, position);
        uint256 tick = _tick();
        _sync(slot, position, fed, 0);
        (uint256 duration, uint256 food, uint256 amount) = workshop.production(actor005, slot, position, boost);
        home.takeItem(actor005, 4000 + food, amount);
        // _idle only succeeds below the uint128 lifetime end. The period is
        // uint32 and a production boost can only shorten it.
        uint256 ready = tick + duration;
        entry.ready = uint248(ready);
        emit AnimalFed(actor005, slot, ready);
        emit AnimalSlotChanged(actor005, slot, position, animal, true, ready);
    }

    function collect(uint8 slot) external {
        _collect(slot, _singlePosition(slot, _pasture(msg.sender).pens[slot]));
    }

    function collectAt(uint8 slot, uint8 position) external {
        _collect(slot, position);
    }

    /// @notice Hunger is per animal, including idle time; preview the locked production outcome.
    function animalOutcome(address player, uint8 slot, uint8 position)
        public
        view
        returns (uint256 lastFed, bool hungry, bool resolved, WorldClock.Weather weather, uint256 units, bool dead)
    {
        (,,lastFed,hungry,resolved,weather,units,dead) = _outcome(player, slot, position);
    }

    // Resolve the selected farm once, then read and update that same position.
    function _outcome(address player, uint8 slot, uint8 position) private view returns (
        AnimalSlot storage entry, uint8 animal, uint256 lastFed, bool hungry, bool resolved,
        WorldClock.Weather weather, uint256 units, bool dead
    ) {
        if (slot >= PEN_SLOTS || position >= PEN_CAPACITY) revert PenUnavailable();
        uint256 key = home.farmKey(player);
        Pen storage pen = pastures[player][key].pens[slot];
        entry = pen.animals[position];
        if (!entry.occupied) return (entry, 0, 0, false, false, WorldClock.Weather.Clear, 0, false);
        animal = pen.animal;
        uint8 mode;
        (lastFed, hungry, resolved, mode, units, dead,) = balance.livestockState(
            player, slot, position, animal, key, entry.ready, _tick()
        );
        weather = WorldClock.Weather(mode);
    }

    function drinkUntil(address player, uint8 slot, uint8 position, uint256 tick) external view returns (uint256 end) {
        uint256 key = home.farmKey(player);
        Pen storage pen = pastures[player][key].pens[slot];
        AnimalSlot storage entry = pen.animals[position];
        if (!entry.occupied) return 0;
        (,,,,,,end) = balance.livestockState(player, slot, position, pen.animal, key, entry.ready, tick);
    }

    function _sync(uint8 slot, uint8 position, uint256 fed, uint8 action) private {
        balance.syncFeeder(sessionPlayer(), slot, position, fed, action);
    }

    function _collect(uint8 slot, uint8 position) private admitted nonReentrant {
        address actor005 = sessionPlayer();
        (AnimalSlot storage entry, uint8 animal, uint256 fed,, bool resolved, WorldClock.Weather weather, uint256 units, bool dead) =
            _outcome(actor005, slot, position);
        if (!entry.occupied) revert PenUnavailable();
        if (!resolved || dead) revert NotReady();
        emit AnimalResolved(actor005, slot, position, animal, weather, units, false);
        _sync(slot, position, fed, 3);
        entry.ready = 0;
        _issue(actor005, slot, animal, units);
        emit AnimalSlotChanged(actor005, slot, position, animal, true, 0);
    }

    function _issue(address player, uint8 slot, uint8 animal, uint256 units) private {
        uint256 item = 6000 + uint256(animal);
        if (units == 0) return;
        home.giveItem(player, item, units);
        emit Collected(player, slot, item);
    }
}

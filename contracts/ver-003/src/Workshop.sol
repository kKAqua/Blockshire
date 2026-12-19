// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {AssetRegistry, IAdmission} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";
import {Homestead} from "./Homestead.sol";
import {FarmRules} from "./FarmRules.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {Inventory, TOOL_DURABILITY} from "./GenesisAssets.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {OfficialStore} from "./OfficialStore.sol";
import {Traits} from "./Traits.sol";

interface IWaterRanch {
    function animalAt(address player, uint8 pen, uint8 position) external view returns (uint8, bool, uint256);
    function animalOutcome(address player, uint8 pen, uint8 position)
        external view returns (uint256, bool, bool, WorldClock.Weather, uint256, bool);
}

/// @notice Per-player production resources. A single immutable ranch owns animal hooks.
/// Water is a gameplay balance, never a transferable asset or a mintable token.
contract Workshop is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // Assigned only in the constructor to keep factory initcode compact.
    Homestead public home;
    GenesisPlan public plan;
    TalentLogic private talents;
    address public immutable ranch;
    uint256 public constant WELL_CAPACITY = FarmRules.REFILL_BLOCKS;
    uint256 public constant TROUGH_CAPACITY = FarmRules.TROUGH_CAPACITY;
    uint256 public constant CAN = 7002;
    uint256 public constant BUCKET = 7003;
    uint256 public constant HOE = 7004;
    uint256 public constant HAMMER = 7005;
    uint256 public constant SICKLE = 7006;
    uint256 private constant DAY = 900;
    uint256 public constant EVAPORATION = 8;
    uint256 private constant WORKSHOP_NPC = 2;

    struct Well {
        uint256 spent;
        uint256 checkpoint;
    }

    struct Charge {
        uint256 uses;
        uint256 version;
    }

    struct Trough {
        uint256 level;
        uint256 checkpoint;
    }

    struct PenRules {
        uint32 period;
        uint16 thirst;
        uint8 food;
        uint8 amount;
        uint8 factor;
        uint8 units;
    }

    /// @notice Locked on the first arrival and released after the last withdrawal or disposal.
    mapping(address => mapping(uint8 => PenRules)) public penRules;
    error InvalidAnimal();
    error WrongHabitat();

    struct Drinking {
        uint256[3] until;
        uint256 thirst;
        uint256 liveRate;
    }
    mapping(address => Well) private wells;
    mapping(address => mapping(uint256 => Charge)) private charges;
    mapping(address => mapping(uint8 => Trough)) private troughs;
    mapping(address => mapping(uint256 => bool)) public claimed;
    mapping(address => uint8) private cleared;
    mapping(address => uint8) public unlockedPens;
    error InvalidExpansion();
    error Forbidden();
    error InvalidRecipe();
    error AlreadyClaimed();
    error UnavailableTool();
    error LowWater();
    error AlreadyWatered();
    error InvalidPen();
    event Expanded(address indexed player, bool indexed pen, uint8 indexed index, uint256 cost, uint256 wearCost);
    event Crafted(address indexed player, uint256 indexed output, uint256 input, uint256 amount);
    event ToolClaimed(address indexed player, uint256 indexed tool);
    event ToolPurchased(address indexed player, uint256 indexed tool, uint256 cost, uint64 version);
    event ToolBroken(address indexed player, uint256 indexed tool);
    event Filled(address indexed player, uint256 indexed tool, uint256 cost, uint256 uses);
    event WaterUsed(address indexed player, uint256 indexed tool, uint256 remaining);
    event TroughChanged(address indexed player, uint8 indexed pen, uint256 level, uint256 rate);
    event Boosted(address indexed player, uint8 indexed pen, uint8 indexed position, uint256 duration);

    constructor(Homestead farm, address ranch_) {
        home = farm;
        plan = farm.plan();
        talents = farm.talentLogic();
        ranch = ranch_;
    }
    modifier playing() {
        if (!home.canPlay(msg.sender) || address(home.wildlife()) != ranch) revert Forbidden();
        _;
    }
    modifier onlyRanch() {
        if (msg.sender != ranch) revert Forbidden();
        _;
    }

    /// @notice Each permitted input is consumed in full to produce exactly one item.
    function recipe(uint256 input) public view returns (uint256 output, uint256 amount) {
        if (input >= 4000 && input <= 4015) output = 7001;
        else if (input >= 6000 && input <= 6010) output = 7000;
        else return _toolRecipe(input);
        amount = talents.materialCost(input);
        if (amount == 0) revert InvalidRecipe();
    }

    /// @dev Reserved for a future edition. No tool recipe is enabled.
    function _toolRecipe(uint256) internal pure virtual returns (uint256, uint256) {
        revert InvalidRecipe();
    }

    function craft(uint256 input) external {
        craftAt(WORKSHOP_NPC, input);
    }

    function craftAt(uint256 npcId, uint256 input) public {
        (uint256 output, uint256 amount) = recipe(input);
        _craft(npcId, input, output, amount);
    }

    /// @notice Reject a recipe change between the wallet quote and inclusion.
    function craftAtCost(uint256 npcId, uint256 input, uint256 expectedAmount) external {
        (uint256 output, uint256 amount) = recipe(input);
        if (amount != expectedAmount) revert InvalidRecipe();
        _craft(npcId, input, output, amount);
    }

    function _craft(uint256 npcId, uint256 input, uint256 output, uint256 amount) private playing nonReentrant {
        IRoundAccess round = IRoundAccess(address(home.admission()));
        round.checkOpen(4);
        round.requireService(npcId, uint8(output == 7000 ? Traits.Category.Fertilizer : Traits.Category.Feed), 2);
        home.makeSupply(msg.sender, output, input, amount);
        emit Crafted(msg.sender, output, input, amount);
    }

    function _toolAccess(uint256 npcId, uint256 id) private view returns (IRoundAccess round) {
        IAdmission game = home.admission();
        if (!game.active(msg.sender) || id < CAN || id > SICKLE) revert Forbidden();
        round = IRoundAccess(address(game));
        round.checkOpen(2);
        round.requireService(npcId, uint8(Traits.Category.WateringCan) + uint8(id - CAN), 0);
    }

    /// @notice Farm Goods calls once per harvested plot, including both dead and live crops.
    function spendSickle(address player) external {
        if (msg.sender != address(home.farmGoods())) revert Forbidden();
        uint256 spent = home.items().wearTool(player, SICKLE, 1);
        if (spent == talents.durability(SICKLE)) emit ToolBroken(player, SICKLE);
        emit WearChanged(player, SICKLE, spent);
    }

    function claimTool(uint256 id) external {
        claimToolAt(WORKSHOP_NPC, id);
    }

    function claimToolAt(uint256 npcId, uint256 id) public nonReentrant {
        _toolAccess(npcId, id);
        if (claimed[msg.sender][id]) revert AlreadyClaimed();
        claimed[msg.sender][id] = true;
        home.makeSupply(msg.sender, id, 0, 0);
        emit ToolClaimed(msg.sender, id);
    }

    function buyTool(uint256 id, uint256 maxPayment, uint64 version) external {
        buyToolAt(WORKSHOP_NPC, id, maxPayment, version);
    }

    /// @notice Mint one new tool at the bound store's current sale price.
    /// Approve this Workshop for SEED. Payments go directly to the buyback pool.
    function buyToolAt(uint256 npcId, uint256 id, uint256 maxPayment, uint64 version) public nonReentrant {
        _toolAccess(npcId, id).checkOpen(4);
        OfficialStore store = OfficialStore(home.attributes().inventory());
        (,, OfficialStore.Price memory p) = store.quote(address(home.items()), id);
        if (p.sale == 0 || p.sale > maxPayment || p.version != version) revert UnavailableTool();
        home.currency().safeTransferFrom(msg.sender, address(store.pool()), p.sale);
        home.makeSupply(msg.sender, id, 0, 0);
        emit ToolPurchased(msg.sender, id, p.sale, version);
    }

    /// @notice Land and pens stay with the wallet, including after unequipping or trading its farm.
    function unlockedPlots(address player) public view returns (uint8) {
        return 1 + cleared[player];
    }

    /// @notice Prices are immutable. A zero-based target index and an exact SEED quote
    /// prevent a stale transaction from charging for the next, more expensive level.
    function expansionCost(bool pen, uint8 index) public pure returns (uint256 cost, uint256 wearCost) {
        if (pen) {
            if (index >= 3) revert InvalidExpansion();
            return (uint256([uint16(350), 1200, 3200][index]) * 1 ether, 1);
        }
        if (index == 0 || index >= 9) revert InvalidExpansion();
        cost = uint256([uint16(550), 900, 1400, 2100, 3000, 4200, 5600, 7500][index - 1]) * 1 ether;
        wearCost = [uint8(5), 10, 15, 20, 25, 30, 40, 55][index - 1];
    }

    function unlockPlot(uint8 index, uint256 expectedCost) external playing nonReentrant {
        if (index != unlockedPlots(msg.sender)) revert InvalidExpansion();
        _expand(false, index, expectedCost);
        cleared[msg.sender] = index;
    }

    function unlockPen(uint8 index, uint256 expectedCost) external playing nonReentrant {
        if (index != unlockedPens[msg.sender]) revert InvalidExpansion();
        _expand(true, index, expectedCost);
        unlockedPens[msg.sender] = index + 1;
        // No credit for rain before construction. A rainy current day still fills it immediately.
        _save(msg.sender, index, 0, 0, _tick());
    }

    function _expand(bool pen, uint8 index, uint256 expectedCost) private {
        IRoundAccess(address(home.admission())).checkOpen(4);
        (uint256 cost, uint256 wearCost) = expansionCost(pen, index);
        if (cost != expectedCost) revert InvalidExpansion();
        uint256 id = pen ? HAMMER : HOE;
        Inventory tools = home.items();
        uint256 beforeCount = tools.balanceOf(msg.sender, id);
        if (beforeCount == 0) revert UnavailableTool();
        // Expansion always uses the full number of points, independent of watering talents.
        uint256 spent = tools.wearTool(msg.sender, id, wearCost);
        uint256 broken = beforeCount - tools.balanceOf(msg.sender, id);
        for (uint256 i; i < broken; ++i) emit ToolBroken(msg.sender, id);
        emit WearChanged(msg.sender, id, spent);
        home.currency().safeTransferFrom(msg.sender, home.shop(), cost);
        emit Expanded(msg.sender, pen, index, cost, wearCost);
    }

    function _tick() private view returns (uint256) {
        return home.gameTick();
    }

    function wellLevel(address player) public view returns (uint256) {
        return _wellLevel(player, _tick());
    }

    function _wellLevel(address player, uint256 tick) private view returns (uint256) {
        Well memory w = wells[player];
        uint256 elapsed = tick - w.checkpoint;
        return elapsed >= w.spent ? WELL_CAPACITY : WELL_CAPACITY - w.spent + elapsed;
    }

    /// @dev One active fill per tool type per wallet. An outgoing transfer voids
    /// the fill even if a tool of the same type is acquired in the same block.
    function usesLeft(address player, uint256 id) public view returns (uint256) {
        Charge memory c = charges[player][id];
        if (c.uses == 0 || home.items().outflow(player, id) != c.version || home.items().balanceOf(player, id) == 0) {
            return 0;
        }
        return c.uses;
    }

    /// @notice A partially used can or bucket may be topped up. Round the deficit up so
    /// repeated partial refills never cost less than the same volume drawn at once.
    function drawWater(uint256 id) external playing nonReentrant {
        (uint256 bps, uint256 uses) = talents.fill(id);
        uint256 left = usesLeft(msg.sender, id);
        if (home.items().balanceOf(msg.sender, id) == 0 || left >= uses) {
            revert UnavailableTool();
        }
        uint256 tick = _tick();
        uint256 level = _wellLevel(msg.sender, tick);
        uint256 full = WELL_CAPACITY * bps / 10000;
        uint256 cost = (full * (uses - left) + uses - 1) / uses;
        if (level < cost) revert LowWater();
        wells[msg.sender] = Well(WELL_CAPACITY - level + cost, tick);
        charges[msg.sender][id] = Charge(uses, home.items().outflow(msg.sender, id));
        emit Filled(msg.sender, id, cost, uses);
    }

    // Legacy default. Read TalentLogic.durability(id) for the current standard uses.
    uint256 public constant DURABILITY = TOOL_DURABILITY;
    event WearChanged(address indexed player, uint256 indexed tool, uint256 spent);

    function wear(address player, uint256 id) external view returns (uint256) {
        return home.items().toolWear(player, id, 0);
    }

    function _spend(address player, uint256 id, uint256 amount) private {
        if (amount == 0 || usesLeft(player, id) < amount) revert UnavailableTool();
        uint256 cost = talents.wear(player);
        uint256 spent = home.items().wearTool(player, id, cost);
        Charge storage c = charges[player][id];
        if (spent == uint256(talents.durability(id)) * 10000) {
            delete charges[player][id];
            emit ToolBroken(player, id);
        } else {
            c.uses -= amount;
            // The wear change invalidated any pre-use market listing, but this fill is current.
            if (cost != 0) ++c.version;
        }
        emit WearChanged(player, id, spent);
        emit WaterUsed(player, id, c.uses);
    }

    function spendWater(address player, uint8 amount) external {
        if (msg.sender != address(home)) revert Forbidden();
        (,,, uint256 farm,,) = home.equipped(player);
        (,, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
        if (_raining(climate, (_tick() - home.epochBlock()) / DAY)) revert AlreadyWatered();
        _spend(player, CAN, amount);
    }

    function _raining(AssetRegistry.Climate climate, uint256 day) private view returns (bool) {
        WorldClock.Weather weather = home.weatherForDay(climate, day);
        return weather == WorldClock.Weather.Rain || weather == WorldClock.Weather.Thunderstorm;
    }

    error NoActiveFarm();

    function farmOf(address player) public view returns (uint256 id, uint8 region) {
        bool equipped;
        (,,, id,, equipped) = home.equipped(player);
        if (!equipped) revert NoActiveFarm();
        (,, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, id);
        region = uint8(climate);
    }

    function _rules(uint8 breed, uint8 region) private view returns (PenRules memory) {
        if (breed >= 11) revert InvalidAnimal();
        if (region < 1 || region > 3) revert WrongHabitat();
        (GenesisPlan.Breed memory spec, uint16 thirst, uint8 units) = home.balanceRules().breedRule(breed);
        uint8 factor = region == 1 ? spec.plains : region == 2 ? spec.coast : spec.highlands;
        if (factor == 0) revert WrongHabitat();
        uint32 period = (uint32(spec.blocks) * factor + 9) / 10;
        return PenRules(period, thirst, spec.food, spec.amount, factor, units);
    }

    /// @notice Current rules apply when the first animal enters an empty pen.
    function cycle(uint8 breed, uint8 region) external view returns (uint256) {
        return _rules(breed, region).period;
    }

    function livestockResult(
        address player,
        uint8 pen,
        uint8 position,
        uint8 breed,
        uint256 lastFed,
        uint256 ready,
        bool hungry
    ) external view returns (WorldClock.Weather, uint256, bool) {
        (, uint8 region) = farmOf(player);
        PenRules storage rules = penRules[player][pen];
        return home.productionResult(
            AssetRegistry.Climate(region), rules.factor, ready,
            keccak256(abi.encode(player, pen, position, breed, lastFed)), rules.units, hungry
        );
    }

    /// @return level Remaining volume, with no rounding loss on frequent changes.
    /// @return rate Total units spent per game tick by this pen's current occupants.
    function trough(address player, uint8 pen) public view returns (uint256 level, uint256 rate) {
        return _trough(player, pen, _tick());
    }

    function _trough(address player, uint8 pen, uint256 tick) private view returns (uint256 level, uint256 rate) {
        if (pen >= 3) revert InvalidPen();
        if (pen >= unlockedPens[player]) return (0, 0);
        Trough memory t = troughs[player][pen];
        (,,, uint256 farm,, bool equipped) = home.equipped(player);
        AssetRegistry.Climate climate;
        if (equipped) (,, climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
        Drinking memory d = _drinking(player, pen, tick);
        rate = d.liveRate;
        if (equipped) {
            // Even the slowest drain (one animal or evaporation) bounds the weather history.
            uint256 floor = d.thirst == 0 || d.thirst > EVAPORATION ? EVAPORATION : d.thirst;
            uint256 dry = _dryTicks(climate, t.checkpoint, tick, floor);
            if (dry != type(uint256).max) {
                t.checkpoint = tick - dry;
                t.level = TROUGH_CAPACITY;
            }
        }
        // The roster is constant between resize checkpoints. Each animal drinks until
        // its own death. Evaporation starts only once the final animal stops drinking.
        uint256 last = t.checkpoint;
        uint256 spent;
        for (uint8 i; i < 3; ++i) {
            if (d.until[i] <= t.checkpoint) continue;
            spent += (d.until[i] - t.checkpoint) * d.thirst;
            if (d.until[i] > last) last = d.until[i];
        }
        spent += (tick - last) * EVAPORATION;
        level = spent >= t.level ? 0 : t.level - spent;
    }

    function _drinking(address player, uint8 pen, uint256 tick)
        private view returns (Drinking memory d)
    {
        IWaterRanch animals = IWaterRanch(ranch);
        PenRules storage rules = penRules[player][pen];
        d.thirst = rules.thirst;
        for (uint8 i; i < 3; ++i) {
            (, bool occupied, uint256 ready) = animals.animalAt(player, pen, i);
            if (!occupied) continue;
            // All slots in a pen share a breed and the farm is locked while occupied.
            (uint256 fed,,, WorldClock.Weather weather,, bool dead) = animals.animalOutcome(player, pen, i);
            if (!dead) {
                d.liveRate += d.thirst;
                d.until[i] = tick;
            } else {
                // Ranch reports Clear for starvation, and the production weather for
                // earlier weather mortality. Never reroll a production outcome here.
                d.until[i] = weather == WorldClock.Weather.Clear
                    ? fed + 3 * uint256(rules.period)
                    : ready;
            }
        }
    }

    /// @dev Rain keeps a trough full through the last tick of the day. Look back only
    /// until the last checkpoint or the time even a full trough would have emptied.
    /// Never scan an absent player's entire history. Snow is a dry day.
    function _dryTicks(AssetRegistry.Climate climate, uint256 start, uint256 tick, uint256 drain)
        private
        view
        returns (uint256 dry)
    {
        uint256 epoch = home.epochBlock();
        uint256 day = (tick - epoch) / DAY;
        while (true) {
            if (_raining(climate, day)) return dry;
            uint256 dawn = epoch + day * DAY;
            dry = tick - dawn;
            if (dawn <= start || dry * drain >= TROUGH_CAPACITY) return type(uint256).max;
            --day;
        }
    }

    /// @dev Called before any change of farm, including automatic unequip after transfer.
    /// Settle the previous climate so that the new one can never fill earlier dry days.
    function checkpointFarm(address player) external {
        if (msg.sender != address(home)) revert Forbidden();
        uint8 pens = unlockedPens[player];
        if (pens == 0) return;
        uint256 tick = _tick();
        for (uint8 pen; pen < pens; ++pen) {
            (uint256 level, uint256 rate) = _trough(player, pen, tick);
            _save(player, pen, level, rate, tick);
        }
    }

    function _save(address player, uint8 pen, uint256 level, uint256 rate, uint256 tick) private {
        troughs[player][pen] = Trough(level, tick);
        emit TroughChanged(player, pen, level, rate);
    }

    function fillTrough(uint8 pen) external playing nonReentrant {
        if (pen >= unlockedPens[msg.sender]) revert InvalidPen();
        uint256 tick = _tick();
        (uint256 level, uint256 rate) = _trough(msg.sender, pen, tick);
        if (level == TROUGH_CAPACITY) revert LowWater();
        _spend(msg.sender, BUCKET, 1);
        _save(msg.sender, pen, TROUGH_CAPACITY, rate, tick);
    }

    /// @dev Called before changing the roster. Arrival adds one live drinker,
    /// live withdrawal removes one and disposal leaves the current rate unchanged.
    function resize(address player, uint8 pen, uint8 breed, int8 delta, uint8 count)
        external
        onlyRanch
        returns (uint32 period)
    {
        bool unlocked = pen < unlockedPens[player];
        if (!unlocked && home.attributes().controller() != address(0)) revert InvalidPen();
        uint256 tick = _tick();
        (uint256 level, uint256 rate) = _trough(player, pen, tick);
        if (delta > 0 && count == 1) {
            (, uint8 region) = farmOf(player);
            penRules[player][pen] = _rules(breed, region);
        }
        PenRules storage rules = penRules[player][pen];
        if (delta > 0) rate += rules.thirst;
        if (unlocked && delta < 0) rate -= rules.thirst;
        if (unlocked) _save(player, pen, level, rate, tick);
        period = rules.period;
        if (count == 0) delete penRules[player][pen];
    }

    /// @dev Require coverage for a full pen until maturity. All three slots always
    /// share the same water, feed and yield rules, even after an owner update.
    function production(address player, uint8 pen, uint8 position, bool boost)
        external
        onlyRanch
        returns (uint256 duration, uint256 food, uint256 amount)
    {
        PenRules storage rules = penRules[player][pen];
        duration = rules.period;
        food = rules.food;
        amount = rules.amount;
        if (home.attributes().controller() == address(0)) {
            if (boost) revert Forbidden();
            return (duration, food, amount);
        }
        if (boost) duration = (duration * (10000 - talents.effectBps(7001)) + 9999) / 10000;
        (uint256 level,) = trough(player, pen);
        if (level < duration * 3 * rules.thirst) revert LowWater();
        if (boost) {
            home.consumeFeed(player);
            emit Boosted(player, pen, position, duration);
        }
    }
}

/// @dev Keep Workshop creation code outside the Wildlife deployment. Only the
/// instance returned to the linked Wildlife has any authority over round items.
contract WorkshopFactory {
    function createWorkshop(Homestead farm, address ranch) external returns (Workshop) {
        return new Workshop(farm, ranch);
    }
}

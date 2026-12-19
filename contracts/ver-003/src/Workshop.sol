// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {AssetRegistry, IAdmission} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";
import {Homestead} from "./Homestead.sol";
import {FarmRules} from "./FarmRules.sol";
import {Inventory, TOOL_DURABILITY, SICKLE_DURABILITY} from "./GenesisAssets.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {OfficialStore} from "./OfficialStore.sol";
import {Traits} from "./Traits.sol";

/// @notice Per-player production resources. A single immutable ranch owns animal hooks.
/// Water is a gameplay balance, never a transferable asset or a mintable token.
contract Workshop is ReentrancyGuard {
    using SafeERC20 for IERC20;

    Homestead public immutable home;
    GenesisPlan public immutable plan;
    address public immutable ranch;
    uint256 public constant WELL_CAPACITY = FarmRules.REFILL_BLOCKS;
    uint256 public constant TROUGH_CAPACITY = FarmRules.TROUGH_CAPACITY;
    uint256 public constant CAN = 7002;
    uint256 public constant BUCKET = 7003;
    uint256 public constant HOE = 7004;
    uint256 public constant HAMMER = 7005;
    uint256 public constant SICKLE = 7006;
    uint256 private constant DAY = 900;
    uint256 public constant EVAPORATION = 42;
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
        uint256 rate;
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
    function recipe(uint256 input) public pure returns (uint256 output, uint256 amount) {
        if (input == 6000) return (7000, 2);
        if (input == 6001) return (7000, 1);
        if (input == 4000) return (7001, 2);
        if (input == 4004) return (7001, 1);
        return _toolRecipe(input);
    }

    /// @dev Reserved for a future edition. No tool recipe is enabled.
    function _toolRecipe(uint256) internal pure virtual returns (uint256, uint256) {
        revert InvalidRecipe();
    }

    function craft(uint256 input) external {
        craftAt(WORKSHOP_NPC, input);
    }

    function craftAt(uint256 npcId, uint256 input) public playing nonReentrant {
        (uint256 output, uint256 amount) = recipe(input);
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

    /// @notice Farm Goods calls once per live plot before crediting its yield.
    function spendSickle(address player) external {
        if (msg.sender != address(home.farmGoods())) revert Forbidden();
        uint256 spent = home.items().wearTool(player, SICKLE, 1);
        if (spent == SICKLE_DURABILITY) emit ToolBroken(player, SICKLE);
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

    function drawWater(uint256 id) external playing nonReentrant {
        (uint256 bps, uint256 uses) = plan.fill(id);
        if (home.items().balanceOf(msg.sender, id) == 0 || usesLeft(msg.sender, id) != 0) revert UnavailableTool();
        uint256 tick = _tick();
        uint256 level = _wellLevel(msg.sender, tick);
        uint256 cost = WELL_CAPACITY * bps / 10000;
        if (level < cost) revert LowWater();
        wells[msg.sender] = Well(WELL_CAPACITY - level + cost, tick);
        charges[msg.sender][id] = Charge(uses, home.items().outflow(msg.sender, id));
        emit Filled(msg.sender, id, cost, uses);
    }

    // 100 standard uses. The active unit's wear follows it across transfers.
    uint256 public constant DURABILITY = TOOL_DURABILITY;
    event WearChanged(address indexed player, uint256 indexed tool, uint256 spent);

    function wear(address player, uint256 id) external view returns (uint256) {
        return home.items().toolWear(player, id, 0);
    }

    function _spend(address player, uint256 id) private {
        if (usesLeft(player, id) == 0) revert UnavailableTool();
        uint256 cost = home.talentLogic().wear(player);
        uint256 spent = home.items().wearTool(player, id, cost);
        Charge storage c = charges[player][id];
        if (spent == DURABILITY) {
            delete charges[player][id];
            emit ToolBroken(player, id);
        } else {
            --c.uses;
            // The wear change invalidated any pre-use market listing, but this fill is current.
            if (cost != 0) ++c.version;
        }
        emit WearChanged(player, id, spent);
        emit WaterUsed(player, id, c.uses);
    }

    function spendWater(address player) external {
        if (msg.sender != address(home)) revert Forbidden();
        (,,, uint256 farm,,) = home.equipped(player);
        (,, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
        if (_raining(climate, (_tick() - home.epochBlock()) / DAY)) revert AlreadyWatered();
        _spend(player, CAN);
    }

    function _raining(AssetRegistry.Climate climate, uint256 day) private view returns (bool) {
        WorldClock.Weather weather = home.weatherForDay(climate, day);
        return weather == WorldClock.Weather.Rain || weather == WorldClock.Weather.Thunderstorm;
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
        rate = t.rate;
        // Empty troughs evaporate in about 27.4 dry days. Keep the reported animal rate separate.
        uint256 drain = rate == 0 ? EVAPORATION : rate;
        (,,, uint256 farm,, bool equipped) = home.equipped(player);
        if (equipped) {
            (,, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
            uint256 sinceRain = _dryTicks(climate, t.checkpoint, tick, drain);
            if (sinceRain != type(uint256).max) return (TROUGH_CAPACITY - sinceRain * drain, rate);
        }
        uint256 spent = (tick - t.checkpoint) * drain;
        return (spent >= t.level ? 0 : t.level - spent, rate);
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
        troughs[player][pen] = Trough(level, tick, rate);
        emit TroughChanged(player, pen, level, rate);
    }

    function fillTrough(uint8 pen) external playing nonReentrant {
        if (pen >= unlockedPens[msg.sender]) revert InvalidPen();
        uint256 tick = _tick();
        (uint256 level, uint256 rate) = _trough(msg.sender, pen, tick);
        if (level == TROUGH_CAPACITY) revert LowWater();
        _spend(msg.sender, BUCKET);
        _save(msg.sender, pen, TROUGH_CAPACITY, rate, tick);
    }

    /// @dev Settle the old population before changing its consumption rate.
    function resize(address player, uint8 pen, uint8 breed, uint8 count) external onlyRanch {
        if (pen >= unlockedPens[player] && home.attributes().controller() != address(0)) revert InvalidPen();
        uint256 tick = _tick();
        (uint256 level,) = _trough(player, pen, tick);
        _save(player, pen, level, uint256(count) * plan.thirst(breed), tick);
    }

    /// @dev Require coverage for a full pen until maturity, even if two more
    /// animals move in. This guarantees a started cycle without retroactive loss.
    function production(address player, uint8 pen, uint8 position, uint8 breed, uint256 duration, bool boost)
        external
        onlyRanch
        returns (uint256)
    {
        if (home.attributes().controller() == address(0)) {
            if (boost) revert Forbidden();
            return duration;
        }
        if (boost) duration = (duration * (10000 - plan.feedBps()) + 9999) / 10000;
        (uint256 level,) = trough(player, pen);
        if (level < duration * 3 * plan.thirst(breed)) revert LowWater();
        if (boost) {
            home.consumeFeed(player);
            emit Boosted(player, pen, position, duration);
        }
        return duration;
    }
}

/// @dev Keep Workshop creation code outside the Wildlife deployment. Only the
/// instance returned to the linked Wildlife has any authority over round items.
contract WorkshopFactory {
    function createWorkshop(Homestead farm, address ranch) external returns (Workshop) {
        return new Workshop(farm, ranch);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";

import {IMetadataNotification} from "./MetadataNotification.sol";
import {IVitalLink, IVitalCurrency} from "./IVitality.sol";
import {FarmScope} from "./FarmScope.sol";

import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "./ActionGuard.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {AssetRegistry, IAdmission} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";
import {Homestead} from "./Homestead.sol";
import {FarmBalance} from "./FarmBalance.sol";
import {FarmRules} from "./FarmRules.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {Inventory, Seed, TOOL_DURABILITY} from "./GenesisAssets.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {OfficialStore} from "./OfficialStore.sol";
import {Traits} from "./Traits.sol";

interface IWaterRanch {
    function drinkUntil(address player, uint8 slot, uint8 position, uint256 tick) external view returns (uint256);
}

/// @notice Per-player production resources. A single immutable ranch owns animal hooks.
/// Water is a gameplay balance, never a transferable asset or a mintable token.
contract Workshop is ReentrancyGuard, FarmScope {
    function _focus(uint256 key) internal override { home.focusFarm(sessionPlayer(), key); }
    using SafeERC20 for IERC20;

    // Assigned only in the constructor to keep factory initcode compact.
    Homestead public home;
    TalentLogic private talents;
    FarmBalance private balance;
    IMetadataNotification private notices;
    address public ranch; // constructor only
    uint256 public constant WELL_CAPACITY = FarmRules.REFILL_BLOCKS;
    uint256 public constant TROUGH_CAPACITY = FarmRules.TROUGH_CAPACITY;
    uint256 public constant CAN = 7002;
    uint256 public constant BUCKET = 7003;
    uint256 public constant HOE = 7004;
    uint256 public constant HAMMER = 7005;
    uint256 public constant SICKLE = 7006;
    Inventory private supplies;
    IAdmission private roundGame;
    Seed private currency; // constructor only
    uint256 private constant DAY = FarmRules.DAY_TICKS;
    uint256 public constant EVAPORATION = 8;
    uint256 private constant WORKSHOP_NPC = 2;

    struct Well {
        uint256 debt; // unit-ticks, preserving partial recovery over repeated draws
        uint256 checkpoint;
        uint32 period;
    }

    struct Charge {
        uint256 uses;
        uint256 version;
    }

    struct Trough {
        uint256 level;
        uint256 checkpoint;
        uint32 capacity;
        uint16 evaporation;
        uint32 hungryAfter;
        uint32 dieAfter;
        bool dormant;
    }

    struct PenRules {
        uint32 period;
        uint16 thirst;
        uint8 food;
        uint8 amount;
        uint8 factor;
        uint8 units;
    }

    // Farm NFT serials own permanent improvements. Well, tool charges and
    // one-time tool claims belong to the wallet and never travel with a sale.
    struct Land {
        uint8 cleared;
        uint8 pens;
        mapping(uint8 => Trough) troughs;
        mapping(uint8 => PenRules) rules;
    }
    mapping(uint256 => Land) private sites;

    function _land(address player) private view returns (Land storage) {
        return sites[home.farmKey(player)];
    }

    /// @notice Locked on the first arrival and released after the last withdrawal or disposal.
    function penRules(address player, uint8 pen) external view returns (
        uint32 period, uint16 thirst, uint8 food, uint8 amount, uint8 factor, uint8 units
    ) {
        PenRules storage r = _land(player).rules[pen];
        return (r.period, r.thirst, r.food, r.amount, r.factor, r.units);
    }

    function unlockedPens(address player) external view returns (uint8) {
        return _land(player).pens;
    }

    error InvalidAnimal();
    error WrongHabitat();

    struct Drinking {
        uint256[3] until;
        uint256 thirst;
        uint256 liveRate;
    }
    mapping(address => Well) private wells;
    mapping(address => mapping(uint256 => Charge)) private charges;
    mapping(address => mapping(uint256 => bool)) public claimed;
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

    // Use one decoder for fixed, no-argument getters. The factory embeds
    // this entire constructor in its runtime. All links come from the same home.
    function _module(Homestead farm, bytes4 selector) private view returns (address result) {
        assembly ("memory-safe") {
            mstore(0, selector)
            if iszero(staticcall(gas(), farm, 0, 4, 0, 32)) { revert(0, 0) }
            if or(iszero(eq(returndatasize(), 32)), shr(160, mload(0))) { revert(0, 0) }
            result := mload(0)
        }
    }

    constructor(Homestead farm, address ranch_) {
        home = farm;
        supplies = Inventory(_module(farm, bytes4(keccak256("items()"))));
        roundGame = IAdmission(_module(farm, bytes4(keccak256("admission()"))));
        currency = Seed(_module(farm, bytes4(keccak256("currency()"))));
        talents = TalentLogic(_module(farm, bytes4(keccak256("talentLogic()"))));
        balance = FarmBalance(_module(farm, bytes4(keccak256("balanceRules()"))));
        notices = IMetadataNotification(_module(farm, bytes4(keccak256("animalAppraisal()"))));
        ranch = ranch_;
    }
    // Share the same guard across tool, refill and crafting entry points.
    function _requirePlaying() private view {
        if (!home.canPlay(sessionPlayer()) || address(home.wildlife()) != ranch) revert Forbidden();
    }
    modifier playing() {
        _requirePlaying();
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
        address actor005 = sessionPlayer();
        IRoundAccess round = IRoundAccess(address(roundGame));
        round.checkOpen(4);
        round.requireService(npcId, uint8(output == 7000 ? Traits.Category.Fertilizer : Traits.Category.Feed), 2);
        home.makeSupply(actor005, output, input, amount);
        emit Crafted(actor005, output, input, amount);
    }

    function _toolAccess(uint256 npcId, uint256 id) private view returns (IRoundAccess round) {
        IAdmission game = roundGame;
        if (!game.active(sessionPlayer()) || id < CAN || id > SICKLE) revert Forbidden();
        round = IRoundAccess(address(game));
        round.checkOpen(2);
        round.requireService(npcId, uint8(Traits.Category.WateringCan) + uint8(id - CAN), 0);
    }

    /// @notice Farm Goods calls once per harvested plot, including both dead and live crops.
    function spendSickle(address player) external {
        if (msg.sender != address(home.farmGoods())) revert Forbidden();
        _wear(player, SICKLE, balance.actionWear(SICKLE));
    }

    function claimTool(uint256 id) external {
        claimToolAt(WORKSHOP_NPC, id);
    }

    function claimToolAt(uint256 npcId, uint256 id) public nonReentrant {
        if (claimed[msg.sender][id]) revert AlreadyClaimed();
        _toolAccess(npcId, id);
        _claimTool(msg.sender, id);
    }

    /// Genesis calls this in the draw transaction, before random delivery.
    /// Use the same entitlements as individual grants, including after resale.
    function issueStarterTools(address player) external nonReentrant {
        if (msg.sender != address(roundGame)) revert Forbidden();
        for (uint256 id = CAN; id < SICKLE + 1; ++id) {
            if (!claimed[player][id]) _claimTool(player, id);
        }
    }

    function _claimTool(address player, uint256 id) private {
        claimed[player][id] = true;
        home.makeSupply(player, id, 0, 0);
        emit ToolClaimed(player, id);
    }

    function buyTool(uint256 id, uint256 maxPayment, uint64 version) external {
        buyToolAt(WORKSHOP_NPC, id, maxPayment, version);
    }

    /// @notice Mint one new tool at the bound store's current sale price.
    /// Approve this Workshop for SEED. Payments go directly to the buyback pool.
    function buyToolAt(uint256 npcId, uint256 id, uint256 maxPayment, uint64 version) public nonReentrant {
        address actor005 = sessionPlayer();
        _toolAccess(npcId, id).checkOpen(4);
        OfficialStore store = OfficialStore(home.attributes().inventory());
        (,, OfficialStore.Price memory p) = store.quote(address(supplies), id);
        if (p.sale == 0 || p.sale > maxPayment || p.version != version) revert UnavailableTool();
        IERC20(address(currency)).safeTransferFrom(actor005, address(store.pool()), p.sale);
        home.makeSupply(actor005, id, 0, 0);
        emit ToolPurchased(actor005, id, p.sale, version);
    }

    /// @notice Inspect the farm by ERC-721 token ID, including while unequipped.
    function expansionOf(uint256 key) external view returns (uint8 plots, uint8 pens) {
        Land storage land = sites[key];
        return (land.cleared + 1, land.pens);
    }

    /// @dev Homestead's fixed policy checks ownership, progress and limits.
    /// No wallet focus changes. Existing troughs and occupants are untouched.
    function applyUnlock(uint256 key, uint256 option, uint256 target) external {
        if (msg.sender != address(home)) revert Forbidden();
        Land storage land = sites[key];
        if (option == 0) {
            land.cleared = uint8(target - 1);
            return;
        }
        uint256 nowTick = _tick();
        (uint32 capacity, uint16 evaporation) = balance.troughRule();
        for (uint8 i = land.pens; i < target; ++i) {
            Trough storage t = land.troughs[i];
            t.capacity = capacity;
            t.evaporation = evaporation;
            t.checkpoint = nowTick;
            t.dormant = option == 2;
        }
        land.pens = uint8(target);
    }

    /// @notice Each farm starts with one plot, even after changing owners.
    function unlockedPlots(address player) public view returns (uint8) {
        return 1 + _land(player).cleared;
    }

    /// @notice Read both costs together. Indices are zero-based, including the free initial plot.
    function expansionCost(bool pen, uint8 index) public view returns (uint256 cost, uint256 wearCost) {
        if (pen ? index >= 3 : index == 0 || index >= 9) revert InvalidExpansion();
        return balance.expansion(pen, index);
    }

    /// @notice Legacy calls protect the SEED quote. New clients also lock tool wear.
    // Both legacy selectors share one expansion path. The selector, never
    // user-provided calldata, identifies the side of this two-method API.
    function unlockPlot(uint8 index, uint256 expectedCost) external {
        _unlock(msg.sig == this.unlockPen.selector, index, expectedCost, 0);
    }

    function unlockPen(uint8 index, uint256 expectedCost) external {
        _unlock(msg.sig == this.unlockPen.selector, index, expectedCost, 0);
    }

    function unlockChecked(bool pen, uint8 index, uint256 expectedCost, uint256 expectedWear)
        external
    {
        if (expectedWear == 0) revert InvalidExpansion();
        _unlock(pen, index, expectedCost, expectedWear);
    }

    function _unlock(bool pen, uint8 index, uint256 expectedCost, uint256 expectedWear) private playing nonReentrant {
        Land storage land = _land(msg.sender);
        if (index != (pen ? land.pens : 1 + land.cleared)) revert InvalidExpansion();
        IRoundAccess(address(roundGame)).checkOpen(4);
        (uint256 cost, uint256 wearCost) = expansionCost(pen, index);
        if (cost != expectedCost || (expectedWear != 0 && wearCost != expectedWear)) revert InvalidExpansion();
        _wear(msg.sender, pen ? HAMMER : HOE, wearCost);
        IERC20(address(currency)).safeTransferFrom(msg.sender, home.shop(), cost);
        if (pen) {
            land.pens = index + 1;
            // No rain credit from before construction.
            _save(msg.sender, index, 0, 0, _tick());
        } else {
            land.cleared = index;
            notices.refresh(2, uint160(msg.sender));
        }
        emit Expanded(msg.sender, pen, index, cost, wearCost);
    }

    function _work(address player, uint8 action, uint256 cost) private returns (uint256) {
        address desk = currency.monetary();
        return desk == address(0) ? cost : IVitalLink(desk).village().work(player, action, cost);
    }

    function _wear(address player, uint256 id, uint256 cost) private {
        cost = _work(player, id == SICKLE ? 2 : 5, cost);
        Inventory tools = supplies;
        uint256 beforeCount = tools.balanceOf(player, id);
        if (beforeCount == 0 && id != SICKLE) revert UnavailableTool();
        uint256 spent = tools.wearTool(player, id, cost);
        uint256 broken = beforeCount - tools.balanceOf(player, id);
        for (uint256 i; i < broken; ++i) emit ToolBroken(player, id);
        emit WearChanged(player, id, spent);
    }

    function _tick() private view returns (uint256) {
        return home.gameTick();
    }

    /// @notice The last draw locks its refill period. A new draw settles at the prior rate first.
    function wellPeriod(address player) public view returns (uint32) {
        uint32 period = wells[player].period;
        return period == 0 ? balance.wellRecovery() : period;
    }

    function _debt(address player, uint256 tick) private view returns (uint256 debt, uint256 period) {
        Well storage w = wells[player];
        period = wellPeriod(player);
        uint256 earned = (tick - w.checkpoint) * WELL_CAPACITY;
        debt = earned >= w.debt ? 0 : w.debt - earned;
    }

    function wellLevel(address player) public view returns (uint256) {
        (uint256 debt, uint256 period) = _debt(player, _tick());
        return WELL_CAPACITY - (debt + period - 1) / period;
    }

    /// @dev One active fill per tool type per wallet. An outgoing transfer voids
    /// the fill even if a tool of the same type is acquired in the same block.
    function usesLeft(address player, uint256 id) public view returns (uint256) {
        Charge memory c = charges[player][id];
        if (c.uses == 0 || supplies.outflow(player, id) != c.version || supplies.balanceOf(player, id) == 0) {
            return 0;
        }
        return c.uses;
    }

    /// @notice A partially used can or bucket may be topped up. Round the deficit up so
    /// repeated partial refills never cost less than the same volume drawn at once.
    function drawWater(uint256 id) external playing nonReentrant {
        address actor005 = sessionPlayer();
        (uint256 bps, uint256 uses) = talents.fill(id);
        uint256 left = usesLeft(actor005, id);
        if (supplies.balanceOf(actor005, id) == 0 || left >= uses) {
            revert UnavailableTool();
        }
        uint256 tick = _tick();
        (uint256 debt, uint256 prior) = _debt(actor005, tick);
        uint256 full = WELL_CAPACITY * bps / 10000;
        uint256 cost = currency.mealAdjusted(actor005, (full * (uses - left) + uses - 1) / uses, 1);
        if (debt > (WELL_CAPACITY - cost) * prior) revert LowWater();
        uint32 period = balance.wellRecovery();
        wells[actor005] = Well((debt * period + prior - 1) / prior + cost * period, tick, period);
        charges[actor005][id] = Charge(uses, supplies.outflow(actor005, id));
        emit Filled(actor005, id, cost, uses);
    }

    // Legacy default. Read TalentLogic.durability(id) for the current standard uses.
    uint256 public constant DURABILITY = TOOL_DURABILITY;
    event WearChanged(address indexed player, uint256 indexed tool, uint256 spent);

    function wear(address player, uint256 id) external view returns (uint256) {
        return supplies.toolWear(player, id, 0);
    }

    function _spend(address player, uint256 id, uint256 amount) private {
        if (amount == 0 || usesLeft(player, id) < amount) revert UnavailableTool();
        uint256 cost = currency.mealAdjusted(player, talents.wear(player) * balance.actionWear(id), 0);
        cost = _work(player, id == CAN ? 1 : 4, cost);
        uint256 spent = supplies.wearTool(player, id, cost);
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
        if (_raining(_climate(home.farmKey(player)), (_tick() - home.epochBlock()) / DAY)) revert AlreadyWatered();
        _spend(player, CAN, amount);
    }

    function _raining(AssetRegistry.Climate climate, uint256 day) private view returns (bool) {
        WorldClock.Weather weather = home.weatherForDay(climate, day);
        return weather == WorldClock.Weather.Rain || weather == WorldClock.Weather.Thunderstorm;
    }

    error NoActiveFarm();

    function _region(uint256 key) private view returns (uint256 design, AssetRegistry.Climate region) {
        if (key == type(uint256).max) revert NoActiveFarm();
        design = home.farms().designOf(key);
        (,, region) = home.propertyInfo(AssetRegistry.Kind.Farm, design);
    }

    function _climate(uint256 key) private view returns (AssetRegistry.Climate region) {
        (, region) = _region(key);
    }

    function farmOf(address player) public view returns (uint256 id, uint8 region) {
        (uint256 design, AssetRegistry.Climate climate) = _region(home.farmKey(player));
        return (design, uint8(climate));
    }

    function _rules(uint8 breed, uint8 region) private view returns (PenRules memory) {
        if (breed >= 11) revert InvalidAnimal();
        if (region < 1 || region > 3) revert WrongHabitat();
        (GenesisPlan.Breed memory spec, uint16 thirst, uint8 units) = balance.breedRule(breed);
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
        uint256 key,
        uint8 pen,
        uint8 position,
        uint8 breed,
        uint256 lastFed,
        uint256 ready,
        bool hungry
    ) external view returns (WorldClock.Weather, uint256, bool) {
        PenRules storage rules = sites[key].rules[pen];
        return home.productionResult(
            _climate(key), rules.factor, ready,
            keccak256(abi.encode(player, key, pen, position, breed, lastFed)), rules.units, hungry
        );
    }

    /// @notice Effective care deadlines in game ticks and water terms for this pen.
    function penCare(address player, uint8 pen) public view returns (
        uint32 hungryAfter, uint32 dieAfter, uint32 capacity, uint16 evaporation
    ) {
        Trough storage t = _land(player).troughs[pen];
        if (t.dieAfter != 0) return (t.hungryAfter, t.dieAfter, t.capacity, t.evaporation);
        (capacity, evaporation) = balance.troughRule();
    }

    /// @return level Remaining volume, with no rounding loss on frequent changes.
    /// @return rate Total units spent per game tick by this pen's current occupants.
    function trough(address player, uint8 pen) public view returns (uint256 level, uint256 rate) {
        return _trough(player, pen, _tick());
    }

    function _trough(address player, uint8 pen, uint256 tick) private view returns (uint256 level, uint256 rate) {
        uint256 key = home.farmKey(player);
        Land storage land = sites[key];
        if (pen >= 3) revert InvalidPen();
        if (pen >= land.pens) return (0, 0);
        Trough storage t = land.troughs[pen];
        uint256 checkpoint = t.checkpoint;
        level = t.level;
        Drinking memory d = _drinking(player, pen, tick);
        rate = d.liveRate;
        if (!t.dormant) {
            // Even the slowest drain (one animal or evaporation) bounds the weather history.
            uint256 floor = d.thirst == 0 || d.thirst > t.evaporation ? t.evaporation : d.thirst;
            uint256 dry = _dryTicks(_climate(key), checkpoint, tick, floor, t.capacity);
            if (dry != type(uint256).max) {
                checkpoint = tick - dry;
                level = dry == 0 ? type(uint256).max : t.capacity;
            }
        }
        // The roster is constant between resize checkpoints. Each animal drinks until
        // its own death. Evaporation starts only once the final animal stops drinking.
        uint256 last = checkpoint;
        uint256 spent;
        for (uint8 i; i < 3; ++i) {
            if (d.until[i] <= checkpoint) continue;
            spent += (d.until[i] - checkpoint) * d.thirst;
            if (d.until[i] > last) last = d.until[i];
        }
        spent += (tick - last) * t.evaporation;
        level = spent >= level ? 0 : level - spent;
        (,,uint32 cap,) = penCare(player, pen);
        if (level > cap) level = cap;
    }

    function _drinking(address player, uint8 pen, uint256 tick)
        private view returns (Drinking memory d)
    {
        d.thirst = _land(player).rules[pen].thirst;
        if (d.thirst == 0) return d;
        for (uint8 i; i < 3; ++i) {
            uint256 until = IWaterRanch(ranch).drinkUntil(player, pen, i, tick);
            if (until > tick) {
                d.liveRate += d.thirst;
                until = tick;
            }
            d.until[i] = until;
        }
    }

    /// @dev Rain keeps a trough full through the last tick of the day. Look back only
    /// until the last checkpoint or the time even a full trough would have emptied.
    /// Never scan an absent player's entire history. Snow is a dry day.
    function _dryTicks(AssetRegistry.Climate climate, uint256 start, uint256 tick, uint256 drain, uint256 cap)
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
            if (dawn <= start || dry * drain >= cap) return type(uint256).max;
            --day;
        }
    }

    /// @dev Empty pens continue evaporating while detached. Rain credit resumes
    /// on the first fill or new occupant. Visiting another farm never detaches this one.
    function checkpointFarm(address player) external {
        if (msg.sender != address(home.farmRoster())) revert Forbidden();
        Land storage land = _land(player);
        uint8 pens = land.pens;
        if (pens == 0) return;
        uint256 tick = _tick();
        for (uint8 pen; pen < pens; ++pen) {
            (uint256 level, uint256 rate) = _trough(player, pen, tick);
            _save(player, pen, level, rate, tick);
            land.troughs[pen].dormant = true;
        }
    }

    /// Last committed checkpoint on the token, independent of wallet focus.
    function waterRecord(uint256 key, uint8 pen) external view returns (uint256, uint256, uint256) {
        Land storage land = sites[key];
        Trough storage t = land.troughs[pen];
        return (land.pens, t.level, t.checkpoint);
    }

    function _save(address player, uint8 pen, uint256 level, uint256 rate, uint256 tick) private {
        Trough storage t = _land(player).troughs[pen];
        if (t.dieAfter == 0) (t.capacity, t.evaporation) = balance.troughRule();
        if (level > t.capacity) level = t.capacity;
        t.level = level;
        t.checkpoint = tick;
        t.dormant = false;
        emit TroughChanged(player, pen, level, rate);
        notices.refresh(2, uint160(player));
    }

    function fillTrough(uint8 pen) external playing nonReentrant {
        address actor005 = sessionPlayer();
        if (pen >= _land(actor005).pens) revert InvalidPen();
        uint256 tick = _tick();
        (uint256 level, uint256 rate) = _trough(actor005, pen, tick);
        (,,uint32 cap,) = penCare(actor005, pen);
        if (level >= cap) revert LowWater();
        _spend(actor005, BUCKET, 1);
        _save(actor005, pen, cap, rate, tick);
    }

    /// @dev Called before changing the roster. Arrival adds one live drinker,
    /// live withdrawal removes one and disposal leaves the current rate unchanged.
    function resize(address player, uint8 pen, uint8 breed, int8 delta, uint8 count)
        external
        onlyRanch
        returns (uint32 hungryAfter, uint32 dieAfter)
    {
        Land storage land = _land(player);
        bool unlocked = pen < land.pens;
        if (!unlocked && home.attributes().controller() != address(0)) revert InvalidPen();
        uint256 tick = _tick();
        (uint256 level, uint256 rate) = _trough(player, pen, tick);
        Trough storage t = land.troughs[pen];
        PenRules storage rules = land.rules[pen];
        if (delta > 0 && count == 1) {
            (, uint8 region) = farmOf(player);
            land.rules[pen] = _rules(breed, region);
            (t.hungryAfter, t.dieAfter) = balance.lockFeeding(player, pen, breed);
            (t.capacity, t.evaporation) = balance.troughRule();
        }
        if (delta > 0) rate += rules.thirst;
        if (unlocked && delta < 0) rate -= rules.thirst;
        if (count == 0) {
            delete land.rules[pen];
            t.hungryAfter = 0;
            t.dieAfter = 0;
        }
        if (unlocked) _save(player, pen, level, rate, tick);
        return (t.hungryAfter, t.dieAfter);
    }

    /// @dev Require coverage for a full pen until maturity. All three slots always
    /// share the same water, feed and yield rules, even after an owner update.
    function production(address player, uint8 pen, uint8 position, bool boost)
        external
        onlyRanch
        returns (uint256 duration, uint256 food, uint256 amount)
    {
        _work(player, 3, 0);
        PenRules storage rules = _land(player).rules[pen];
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

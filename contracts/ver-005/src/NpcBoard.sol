// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";

import {FarmScope} from "./FarmScope.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {Traits} from "./Traits.sol";
import {Homestead} from "./Homestead.sol";
import {WorldClock} from "./WorldClock.sol";

interface INpcRound {
    function homestead() external view returns (INpcHome);
    function seed() external view returns (IQuestSeed);
}

interface INpcHome {
    function owner() external view returns (address);
    function canPlay(address player) external view returns (bool);
    function gameTick() external view returns (uint256);
    function epochBlock() external view returns (uint256);
    function BLOCKS_PER_DAY() external view returns (uint32);
    function farmGoods() external view returns (address);
    function items() external view returns (address);
}

interface IQuestPolicy {
    function questCash() external view returns (uint256);
    function mark(address player, uint256 item) external view returns (uint256);
    function used(address player, uint256 item) external view returns (uint256);
    function redeem(address player, uint256 item, uint256 units, uint256 start) external;
    function questValue(uint256 item, uint256 units, uint256 ceiling) external view returns (uint256);
}

interface IQuestSeed {
    function monetary() external view returns (address);
    function availableReserve() external view returns (uint256);
    function rewardQuest(address player, uint256 reward) external;
}

interface IQuestInventory {
    function burnForQuest(address player, uint256 id, uint256 units) external;
}

/// @notice Per-round NPC directory, shared daily offers and accepted player tasks.
/// @dev The service masks govern commerce. Task offers are available at every enabled NPC.
contract NpcBoard is ReentrancyGuard, FarmScope {
    function _focus(uint256 key) internal override {
        Homestead(address(home)).focusFarm(sessionPlayer(), key);
    }
    address public immutable game;
    INpcHome private immutable home;
    IQuestSeed private immutable seed;
    uint256 private immutable epoch;
    uint256 private immutable dayLength;

    uint256 public constant MAX_ACTIVE = 5;
    uint256 public constant TASK_DAYS = 7;
    uint16 private constant ITEMS = 0xff00; // Fertilizer, Item, Feed, WateringCan, Bucket, Hoe, Hammer, Sickle
    uint16 private constant PRODUCT = uint16(1) << uint8(Traits.Category.Product);
    uint16 private constant CROP = uint16(1) << uint8(Traits.Category.Crop);

    struct Npc {
        string name;
        string art;
        uint16 categories; // bit i selects Traits.Category(i)
        uint8 actions; // buy = 1, buyback = 2, craft = 4
        bool enabled;
    }

    enum Kind {
        Inventory,
        Water
    }

    struct Task {
        uint256 npcId;
        uint256 day;
        uint256 expiresDay; // exclusive
        Kind kind;
        address asset;
        uint256 item;
        uint256 units;
        uint256 reward;
        uint256 progress;
        uint256 lastWaterDay;
    }

    struct Spending {
        uint256 utcDay;
        uint256 amount;
    }

    struct Reservation {
        uint256 gameDay;
        uint256 amount;
    }

    // Highest ID ever assigned. Empty names are permanent tombstones.
    uint256 public npcCount;
    mapping(uint256 => Npc) public npcs;
    mapping(address => Task[MAX_ACTIVE]) private tasks;
    IQuestPolicy private policy;
    mapping(address => uint256[MAX_ACTIVE]) private productionStart;
    mapping(address => uint256) private nextWaterDay;
    mapping(address => uint256) private nextWaterPayment;
    mapping(address => mapping(uint256 => mapping(uint256 => bool))) public accepted;

    uint256 public globalBudget = 5_000 ether;
    uint256 public walletBudget = 100 ether;
    Spending private total;
    mapping(address => Spending) private personal;
    // All offers on a game day expire together. Each bucket can therefore be
    // reused after TASK_DAYS, without sweeping any other player's task slots.
    Reservation[TASK_DAYS] private reserved;

    error Unauthorized();
    error InvalidNpc();
    error ServiceUnavailable();
    error Inactive();
    error StaleDay();
    error AlreadyAccepted();
    error TooManyTasks();
    error NoActiveTask();
    error RainUnavailable();
    error Incomplete();
    error BudgetExceeded();

    event NpcChanged(uint256 indexed npcId, string name, string art, uint16 categories, uint8 actions, bool enabled);
    event NpcRemoved(uint256 indexed npcId);
    event BudgetsChanged(uint256 globalLimit, uint256 walletLimit);
    event Accepted(
        address indexed player,
        uint256 indexed npcId,
        uint256 indexed day,
        uint256 expiresDay,
        Kind kind,
        address asset,
        uint256 item,
        uint256 units,
        uint256 reward
    );
    event WaterProgress(
        address indexed player, uint256 indexed npcId, uint256 indexed day, uint256 waterDay, uint256 streak
    );
    event Delivered(
        address indexed player, uint256 indexed npcId, uint256 indexed day, uint256 utcDay, uint256 reward
    );

    constructor(address game_) {
        game = game_;
        home = INpcRound(game_).homestead();
        seed = INpcRound(game_).seed();
        epoch = home.epochBlock();
        dayLength = home.BLOCKS_PER_DAY();

        _write(++npcCount, Npc("Tavern Maid", "tavern-maid", PRODUCT | (uint16(1) << uint8(Traits.Category.Livestock)), 3, true));
        _write(++npcCount, Npc("Workshop Master", "workshop-master", ITEMS, 7, true));
        _write(++npcCount, Npc("Produce Vendor", "produce-vendor", CROP, 3, true));
    }

    /// The permanently bound policy installs the pilot terms exactly once.
    /// Later administrator edits override these terms without changing accepted quests.
    function snapshotDefaults() external {
        if (msg.sender != seed.monetary() || address(policy) != address(0)) revert Unauthorized();
        policy = IQuestPolicy(msg.sender);
        globalBudget = 78 ether;
        walletBudget = 72 ether;
        emit BudgetsChanged(globalBudget, walletBudget);
        // Low row first, each 24-bit row stores (item << 8) | whole reward.
        // Read the current unit count, including edits made before binding.
        uint256 rows = 0xfa4081771240fa20e0fa10c1b58241b591017701e0fa014000006;
        for (uint256 i; i < 9; ++i) {
            uint16 item = uint16(rows >> 8);
            uint8 reward = uint8(rows);
            (uint16 units,) = questTerms(item);
            templates[item] = Template(units, reward);
            emit QuestTermsChanged(questRevision, item, units, reward);
            rows >>= 24;
        }
    }

    modifier admin() {
        if (msg.sender != home.owner()) revert Unauthorized();
        _;
    }

    modifier playing() {
        if (!home.canPlay(sessionPlayer())) revert Inactive();
        _;
    }

    function _write(uint256 id, Npc memory npc) private {
        if (
            bytes(npc.name).length == 0 || bytes(npc.name).length > 96 || bytes(npc.art).length > 512
                || npc.actions > 7
        ) revert InvalidNpc();
        npcs[id] = npc;
        emit NpcChanged(id, npc.name, npc.art, npc.categories, npc.actions, npc.enabled);
    }

    function addNpc(string calldata name, string calldata art, uint16 categories, uint8 actions)
        external
        admin
        returns (uint256 id)
    {
        id = ++npcCount;
        _write(id, Npc(name, art, categories, actions, true));
    }

    function editNpc(
        uint256 id,
        string calldata name,
        string calldata art,
        uint16 categories,
        uint8 actions,
        bool enabled
    ) external admin {
        if (bytes(npcs[id].name).length == 0) revert InvalidNpc();
        _write(id, Npc(name, art, categories, actions, enabled));
    }

    function removeNpc(uint256 id) external admin {
        if (bytes(npcs[id].name).length == 0) revert InvalidNpc();
        delete npcs[id];
        emit NpcRemoved(id);
    }

    /// @notice ID zero selects the original shop for legacy entry points.
    /// Other categories need an explicit NPC. The original seed and livestock shops are separate.
    function requireService(uint256 npcId, uint8 category, uint8 action) external view {
        uint16 bit = uint16(1) << category;
        if (npcId == 0) {
            if (bit == PRODUCT) npcId = 1;
            else if (bit & ITEMS != 0) npcId = 2;
            else if (bit == CROP) npcId = 3;
        }
        Npc storage npc = npcs[npcId];
        if (!npc.enabled || npc.categories & bit == 0 || npc.actions & (uint8(1) << action) == 0) {
            revert ServiceUnavailable();
        }
    }

    uint16 public questScale = 10000;
    uint64 public questRevision;
    event QuestScaleChanged(uint64 indexed revision, uint16 bps);
    error InvalidScale();

    /// @notice The amount reserved on acceptance never changes.
    function setQuestScale(uint16 bps, uint64 expectedRevision) external admin {
        if (bps == 0 || expectedRevision != questRevision) revert InvalidScale();
        questScale = bps;
        emit QuestScaleChanged(++questRevision, bps);
    }

    /// @notice Limits in SEED base units apply only to new acceptances. Today's spending
    /// and all live commitments survive a reduction, even when a limit is set to zero.
    function setBudgets(uint256 global, uint256 wallet) external admin {
        if (global > 5_000 ether || wallet > 100 ether || global % 1 ether != 0 || wallet % 1 ether != 0) {
            revert InvalidQuestTerms();
        }
        globalBudget = global;
        walletBudget = wallet;
        emit BudgetsChanged(global, wallet);
    }

    function budget(address player)
        external
        view
        returns (uint256 utcDay, uint256 globalLimit, uint256 walletLimit, uint256 globalSpent, uint256 walletSpent)
    {
        utcDay = block.timestamp / 1 days;
        globalLimit = globalBudget;
        walletLimit = walletBudget;
        if (total.utcDay == utcDay) globalSpent = total.amount;
        if (personal[player].utcDay == utcDay) walletSpent = personal[player].amount;
    }

    function _charge(Spending storage spent, uint256 today, uint256 amount) private {
        if (spent.utcDay != today) {
            spent.utcDay = today;
            spent.amount = 0;
        }
        spent.amount += amount;
    }

    function currentDay() public view returns (uint256) {
        return (home.gameTick() - epoch) / dayLength;
    }

    /// @notice Expired reservations vanish immediately. Crossing UTC midnight resets
    /// spending only. A live offer still needs enough headroom for its full reward.
    function availability(address player)
        external
        view
        returns (uint256 globalReserved, uint256 walletReserved, uint256 globalAvailable, uint256 walletAvailable)
    {
        return _availability(player, currentDay());
    }

    /// Expired claims are released lazily without iterating wallets.
    function reservedRewards() external view returns (uint256) {
        return _reserved(currentDay());
    }

    function _reserved(uint256 day) private view returns (uint256 amount) {
        for (uint256 i; i < TASK_DAYS; ++i) {
            Reservation storage bucket = reserved[i];
            if (bucket.gameDay + TASK_DAYS > day) amount += bucket.amount;
        }
    }

    function _availability(address player, uint256 day)
        private
        view
        returns (uint256 globalReserved, uint256 walletReserved, uint256 globalAvailable, uint256 walletAvailable)
    {
        globalReserved = _reserved(day);
        // The five slots already contain exactly the player's live obligations.
        Task[MAX_ACTIVE] storage slots = tasks[player];
        for (uint256 i; i < MAX_ACTIVE; ++i) {
            if (slots[i].expiresDay > day) walletReserved += slots[i].reward;
        }
        uint256 utcDay = block.timestamp / 1 days;
        uint256 globalUsed = globalReserved + (total.utcDay == utcDay ? total.amount : 0);
        uint256 walletUsed = walletReserved + (personal[player].utcDay == utcDay ? personal[player].amount : 0);
        if (globalBudget > globalUsed) globalAvailable = globalBudget - globalUsed;
        if (walletBudget > walletUsed) walletAvailable = walletBudget - walletUsed;
        uint256 cash;
        if (address(policy) == address(0)) cash = seed.availableReserve();
        else {
            uint256 funded = policy.questCash();
            if (funded > globalReserved) cash = funded - globalReserved;
        }
        if (cash < globalAvailable) globalAvailable = cash;
    }

    function _reserve(Task memory t) private {
        (,, uint256 globalAvailable, uint256 walletAvailable) = _availability(sessionPlayer(), t.day);
        if (t.reward > globalAvailable || t.reward > walletAvailable) revert BudgetExceeded();
        Reservation storage bucket = reserved[t.day % TASK_DAYS];
        if (bucket.gameDay != t.day) {
            bucket.gameDay = t.day;
            bucket.amount = 0;
        }
        bucket.amount += t.reward;
    }

    struct Template {
        uint16 units;
        uint16 baseReward;
    }
    mapping(uint256 => Template) private templates;
    event QuestTermsChanged(uint64 indexed revision, uint256 indexed item, uint16 units, uint16 baseReward);
    error InvalidQuestTerms();

    /// @dev The task pool only contains renewable goods and watering. The owner
    /// cannot use a template to make an accepted task consume a different NFT.
    function questTerms(uint256 item) public view returns (uint16 units, uint16 baseReward) {
        Template memory rule = templates[item];
        if (rule.units != 0) return (rule.units, rule.baseReward);
        if (item == 0) return (3, 12);
        if (item == 4000) return (5, 25);
        if (item == 6000) return (3, 36);
        if (item == 7001) return (2, 20);
        if (item == 7000) return (2, 48);
        if (item == 4001) return (2, 16);
        if (item == 4002) return (2, 20);
        if (item == 6001) return (1, 44);
        if (item == 4004) return (1, 10);
        revert InvalidQuestTerms();
    }

    function setQuestTerms(uint256 item, uint16 units, uint16 baseReward, uint64 expectedRevision) external admin {
        questTerms(item);
        if (units == 0 || baseReward == 0 || (item == 0 && units > TASK_DAYS) || questRevision != expectedRevision) {
            revert InvalidQuestTerms();
        }
        templates[item] = Template(units, baseReward);
        emit QuestTermsChanged(++questRevision, item, units, baseReward);
    }

    /// @notice A template edit never rerolls the daily objective or alters existing commitments.
    function dailyTask(uint256 npcId) public view returns (Task memory t) {
        if (!npcs[npcId].enabled) revert InvalidNpc();
        t.npcId = npcId;
        t.day = currentDay();
        t.expiresDay = t.day + TASK_DAYS;
        uint256 roll = uint256(keccak256(abi.encode(block.chainid, address(this), npcId, t.day)));
        uint256 ticket = roll % 16;
        // Same 16 tickets, read a single 16-bit ID instead of building an array.
        t.item = uint16(uint256(0xfa417710fa20fa11b581b591b59177017700fa00fa00fa00000000000000000) >> (ticket << 4));
        if (t.item == 0) t.kind = Kind.Water;
        else t.asset = t.item >= 7000 ? home.items() : home.farmGoods();
        (uint16 units, uint16 base) = questTerms(t.item);
        t.units = units;
        uint256 whole = uint256(base) * questScale / 10000;
        t.reward = (whole == 0 ? 1 : whole) * 1 ether;
        if (address(policy) != address(0) && t.kind == Kind.Inventory) {
            t.reward = policy.questValue(t.item, t.units, t.reward);
        }
    }

    /// @dev Expired tasks are invisible immediately and their slots are reused on acceptance.
    function accept(uint256 npcId, uint256 expectedDay) external playing {
        _accept(npcId, expectedDay);
    }

    function acceptAtTerms(uint256 npcId, uint256 expectedDay, uint256 expectedUnits, uint256 expectedReward)
        external playing
    {
        Task memory t = _accept(npcId, expectedDay);
        if (t.units != expectedUnits || t.reward != expectedReward) revert InvalidQuestTerms();
    }

    function _accept(uint256 npcId, uint256 expectedDay) private returns (Task memory t) {
        address actor005 = sessionPlayer();
        if (IRoundAccess(game).npcBoard() != address(this)) revert Unauthorized();
        IRoundAccess(game).checkOpen(5);
        t = dailyTask(npcId);
        if (t.day != expectedDay) revert StaleDay();
        if (t.reward == 0) revert InvalidQuestTerms();
        if (accepted[actor005][npcId][t.day]) revert AlreadyAccepted();
        Task[MAX_ACTIVE] storage slots = tasks[actor005];
        for (uint256 i; i < MAX_ACTIVE; ++i) {
            if (slots[i].expiresDay > t.day) continue;
            _reserve(t);
            if (address(policy) != address(0) && t.kind == Kind.Inventory) {
                productionStart[actor005][i] = policy.mark(actor005, t.item);
            }
            accepted[actor005][npcId][t.day] = true;
            slots[i] = t;
            emit Accepted(actor005, npcId, t.day, t.expiresDay, t.kind, t.asset, t.item, t.units, t.reward);
            return t;
        }
        revert TooManyTasks();
    }

    function activeTasks(address player) external view returns (Task[] memory active) {
        Task[MAX_ACTIVE] storage slots = tasks[player];
        uint256 today = currentDay();
        uint256 count;
        for (uint256 i; i < MAX_ACTIVE; ++i) {
            if (slots[i].expiresDay > today) ++count;
        }
        active = new Task[](count);
        uint256 next;
        for (uint256 i; i < MAX_ACTIVE; ++i) {
            if (slots[i].expiresDay <= today) continue;
            Task memory t = slots[i];
            if (address(policy) == address(0) && t.kind == Kind.Water && t.progress < t.units
                && today > t.lastWaterDay + 1) t.progress = 0;
            if (address(policy) != address(0) && t.kind == Kind.Inventory) {
                uint256 start = productionStart[player][i];
                uint256 used = policy.used(player, t.item);
                t.progress = policy.mark(player, t.item) - (start > used ? start : used);
                if (t.progress > t.units) t.progress = t.units;
            }
            active[next++] = t;
        }
    }

    /// @notice Only Homestead can report a successful watering after acceptance.
    /// Repeated plots and batches on the same day count once, including on day zero.
    function recordWater(address player) external {
        if (msg.sender != address(home)) revert Unauthorized();
        _recordWater(player, currentDay());
    }

    /// @notice Register today's natural watering for active tasks. Rain itself is automatic.
    /// No charge, tool wear, manual growth credit or crop mutation is performed here.
    function recordRain() external playing {
        address actor005 = sessionPlayer();
        Homestead farm = Homestead(address(home));
        (,,, uint256 farmId,, bool equipped) = farm.equipped(actor005);
        if (!equipped) revert RainUnavailable();
        (WorldClock.Calendar memory calendar, WorldClock.Weather weather,) = farm.currentWorld(farmId);
        if (weather != WorldClock.Weather.Rain && weather != WorldClock.Weather.Thunderstorm) revert RainUnavailable();
        uint8 plots = farm.PLOTS();
        for (uint8 i; i < plots; ++i) {
            (Homestead.Bed memory bed, bool mature) = farm.inspect(actor005, i);
            if (bed.clock.duration == 0 || bed.dead || mature) continue;
            if (!_recordWater(actor005, calendar.dayIndex)) revert NoActiveTask();
            return;
        }
        revert RainUnavailable();
    }

    function _recordWater(address player, uint256 today) private returns (bool advanced) {
        bool pilot = address(policy) != address(0);
        if (pilot && nextWaterDay[player] > today) return false;
        Task[MAX_ACTIVE] storage slots = tasks[player];
        for (uint256 i; i < MAX_ACTIVE; ++i) {
            Task storage t = slots[i];
            if (
                t.kind != Kind.Water || today >= t.expiresDay || t.progress == t.units
                    || (t.progress != 0 && today == t.lastWaterDay)
            ) continue;
            t.progress = pilot || today == t.lastWaterDay + 1 ? t.progress + 1 : 1;
            t.lastWaterDay = today;
            advanced = true;
            emit WaterProgress(player, t.npcId, t.day, today, t.progress);
            if (pilot) {
                nextWaterDay[player] = today + 1;
                break;
            }
        }
    }

    /// @notice Settle the snapshot even during an acceptance pause or after NPC removal.
    function deliver(uint256 npcId, uint256 acceptedDay) external nonReentrant playing {
        address actor005 = sessionPlayer();
        uint256 today = currentDay();
        Task[MAX_ACTIVE] storage slots = tasks[actor005];
        for (uint256 i; i < MAX_ACTIVE; ++i) {
            Task storage slot = slots[i];
            if (slot.npcId != npcId || slot.day != acceptedDay || slot.expiresDay <= today) continue;
            Task memory t = slot;
            if (t.kind == Kind.Water && t.progress != t.units) revert Incomplete();
            delete slots[i];
            // A live slot always owns its entire reservation. Convert that promise
            // to spending without consulting any subsequent edits to the caps.
            reserved[t.day % TASK_DAYS].amount -= t.reward;
            uint256 utcDay = block.timestamp / 1 days;
            if (address(policy) != address(0)) {
                if (t.kind == Kind.Inventory) {
                    policy.redeem(actor005, t.item, t.units, productionStart[actor005][i]);
                    delete productionStart[actor005][i];
                } else {
                    if (nextWaterPayment[actor005] > utcDay) revert BudgetExceeded();
                    nextWaterPayment[actor005] = utcDay + 1;
                }
            }
            _charge(total, utcDay, t.reward);
            _charge(personal[actor005], utcDay, t.reward);
            if (t.kind == Kind.Inventory) IQuestInventory(t.asset).burnForQuest(actor005, t.item, t.units);
            seed.rewardQuest(actor005, t.reward);
            emit Delivered(actor005, npcId, acceptedDay, utcDay, t.reward);
            return;
        }
        revert NoActiveTask();
    }
}

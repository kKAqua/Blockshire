// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AnimalAppraisal} from "./AnimalAppraisal.sol";
import {IRoundAccess, IBoard} from "./IRoundAccess.sol";

import {FarmBalance, BalanceFactory} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {Seed, Inventory} from "./GenesisAssets.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {Growth} from "./Growth.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";

interface ITalentLogicFactory {
    function balanceFactory() external view returns (BalanceFactory);
    function createTalentLogic() external returns (TalentLogic);
}

interface IInventoryFactory {
    function roundFactory() external view returns (address);
    function createInventories(address game) external returns (Inventory goods, Inventory tools);
}

interface IEngineInventory {
    function inventories() external view returns (Inventory, Inventory);
}

interface IProceeds {
    function pool() external view returns (address);
}

interface ICare {
    function unlockedPlots(address player) external view returns (uint8);
    function checkpointFarm(address player) external;
    function spendWater(address player, uint8 amount) external;
}

interface IWildlife {
    function habitat() external view returns (address);
    function workshop() external view returns (ICare);
    function home() external view returns (address);
    function locked(address player) external view returns (bool);
    function boost(address player) external view returns (uint256);
}

contract Homestead is WorldClock {
    AnimalAppraisal public animalAppraisal;
    function observeCare(address player,uint8 slot,uint8 position,uint8 action) external {
        if (msg.sender != address(balanceRules)) revert InvalidModule();
        if (action == 0 || action >= 3) animalAppraisal.observe(player,slot,position,action);
    }

    TalentLogic public talentLogic;
    IWildlife public wildlife;
    ICare private care;
    mapping(address => mapping(uint256 => uint256)) public harvests;
    event WildlifeLinked(address indexed module);
    error WrongClimate();
    error InvalidModule();

    modifier onlyWildlife() {
        if (msg.sender != address(wildlife)) revert InvalidModule();
        _;
    }

    /// @dev One immutable integration per deployment. Verify the module before linking it.
    function linkWildlife(IWildlife module) external onlyOwner {
        if (address(wildlife) != address(0) || address(module).code.length == 0 || module.home() != address(this)) {
            revert InvalidModule();
        }
        wildlife = module;
        care = module.workshop();
        emit WildlifeLinked(address(module));
    }

    function _inUse(address player) internal override returns (bool) {
        if (planted[player] != 0 || (address(wildlife) != address(0) && wildlife.locked(player))) return true;
        if (address(wildlife) != address(0)) care.checkpointFarm(player);
        return false;
    }

    function checkpointPets(address player) external onlyWildlife {
        _checkpoint(player);
    }

    function takeItem(address player, uint256 id, uint256 units) external onlyWildlife {
        if (!((id >= 4000 && id <= 4015) || (id >= 5000 && id <= 5010))) revert InvalidModule();
        farmGoods.consume(player, id, units);
    }

    function giveItem(address player, uint256 id) external onlyWildlife {
        if (!((id >= 5000 && id <= 5010) || (id >= 6000 && id <= 6010))) revert InvalidModule();
        farmGoods.issue(player, id, 1, id < 6000 ? Inventory.Route.AnimalShopOrReturn : Inventory.Route.Collect);
    }

    using SafeERC20 for IERC20;
    using SafeCast for uint256;

    uint8 public constant PLOTS = 9;
    uint256 private constant FERTILIZER = 7000;

    IERC20 public currency;
    address private treasury;

    /// Sales replenish the dedicated buyback pool once the economy is bound.
    function shop() public view returns (address) {
        address store = attributes.inventory();
        return store == address(0) ? treasury : IProceeds(store).pool();
    }

    // Set only in the constructor. Storage-backed links avoid repeating addresses in runtime code.
    Inventory public farmGoods;
    Inventory public items;

    struct Bed {
        Growth.Plot clock;
        uint8 crop;
        bool watered;
        bool fertilized;
        uint64 plantedAt;
        uint64 talentVersion;
        uint64 matureAt;
        uint64 hydratedAt;
        uint64 checkedAt;
        bool droughtDamaged;
        bool dead;
        bool weatherDead;
        bool lucky;
        uint8 waterCost;
        uint8 cropFactor;
        uint8 cropUnits;
        uint16 intervalBps;
        uint16 damageBps;
        uint16 deathBps;
        uint8 tags;
    }

    mapping(address => mapping(uint8 => Bed)) private beds;
    /// @notice Absolute game tick, locked when planted. Empty beds return zero.
    mapping(address => mapping(uint8 => uint256)) public cropExpiresAt;

    error InvalidCrop();
    error InvalidQuantity();
    error InvalidPlot();
    error Occupied();
    error NoFarm();
    error NotMature();
    error AlreadyMature();
    error CropDead();
    error AlreadyTended();
    error BudgetExhausted();

    event Purchased(address indexed player, uint256 indexed item, uint256 units, uint256 cost);
    event Planted(address indexed player, uint8 indexed plot, uint8 crop, uint64 duration);
    event Tended(address indexed player, uint8 indexed plot, bool fertilizer, uint256 credit);
    event CropResolved(
        address indexed player, uint8 indexed plot, uint8 crop, Weather weather, uint256 units, bool dead
    );
    event Harvested(address indexed player, uint8 indexed plot, uint8 crop, uint256 units);
    event Redeemed(address indexed player, uint8 indexed crop, uint256 units, uint256 proceeds);

    constructor(address admin, Seed token, address shopTreasury, address game) AssetRegistry(admin, game) {
        IInventoryFactory factory = IInventoryFactory(engine.factory());
        talentLogic = ITalentLogicFactory(factory.roundFactory()).createTalentLogic();
        require(address(talentLogic.home()) == address(this));
        animalAppraisal = new AnimalAppraisal();
        currency = token;
        treasury = shopTreasury;
        (farmGoods, items) = IEngineInventory(address(engine)).inventories();
        balanceRules = ITalentLogicFactory(factory.roundFactory()).balanceFactory().create(plan);
        require(address(balanceRules.home()) == address(this));
    }

    function canPlay(address player) public view returns (bool) {
        Loadout storage gear = equipped[player];
        return admission.active(player)
            && (attributes.controller() == address(0) || (gear.hasCharacter && gear.hasHouse && gear.hasFarm));
    }
    modifier playing() {
        if (!canPlay(msg.sender)) revert Inactive();
        _;
    }

    /// @dev The linked Workshop authenticates the caller and selects the recipe.
    /// Minted quantities are fixed to one.
    function makeSupply(address player, uint256 output, uint256 input, uint256 amount) external nonReentrant {
        if (msg.sender != address(care) || output < 7000 || output > 7006 || !admission.active(player)) {
            revert InvalidModule();
        }
        if (amount != 0) farmGoods.consume(player, input, amount);
        items.issue(player, output, 1, amount == 0 ? Inventory.Route.ToolClaim : Inventory.Route.Craft);
    }

    function consumeFeed(address player) external {
        if (msg.sender != address(care)) revert InvalidModule();
        items.consume(player, 7001, 1);
    }

    function controllerItem(address recipient, uint256 id) external nonReentrant {
        if (msg.sender != attributes.controller()) revert InvalidModule();
        (id < 7000 ? farmGoods : items).issue(
            recipient, id, 1, id > 7006 ? Inventory.Route.LaterItem : Inventory.Route.OfficialStock
        );
    }

    function crops(uint8 id) public view returns (
        uint32 baseBlocks, uint16 seedCost, uint16 buyback, uint8 units, uint8 plains, uint8 coast, uint8 highlands
    ) {
        (GenesisPlan.Crop memory c,) = balanceRules.cropRule(id);
        return (c.baseBlocks, c.seedCost, c.buyback, c.units, c.plains, c.coast, c.highlands);
    }

    function _seedQuote(uint256 item, uint256 units) private view returns (uint256) {
        if (units == 0) revert InvalidQuantity();
        if (item < 3000 || item > 3015) revert InvalidCrop();
        (,uint16 price,,,,,) = crops(uint8(item - 3000));
        return uint256(price) * 1 ether * units;
    }

    function buy(uint256 item, uint256 units) external {
        _buy(item, units, _seedQuote(item, units));
    }

    function buyAtPrice(uint256 item, uint256 units, uint256 expectedCost) external {
        if (expectedCost != _seedQuote(item, units)) revert InvalidQuantity();
        _buy(item, units, expectedCost);
    }

    function _buy(uint256 item, uint256 units, uint256 cost) private playing nonReentrant {
        IRoundAccess(address(admission)).checkOpen(4);
        currency.safeTransferFrom(msg.sender, shop(), cost);
        farmGoods.issue(msg.sender, item, units, Inventory.Route.SeedShop);
        emit Purchased(msg.sender, item, units, cost);
    }

    function duration(uint8 crop, Climate climate) public view returns (uint64 ticks) {
        (ticks,,,) = balanceRules.planting(crop, uint8(climate));
    }

    function plant(uint8 plot, uint8 crop) external playing nonReentrant {
        if (plot >= (attributes.controller() == address(0) ? PLOTS : care.unlockedPlots(msg.sender))) {
            revert InvalidPlot();
        }
        Bed storage bed = beds[msg.sender][plot];
        if (bed.clock.duration != 0) revert Occupied();
        uint64 target;
        (target, bed.waterCost, bed.cropFactor, bed.cropUnits) = balanceRules.planting(crop, uint8(_climate(msg.sender)));
        (bed.intervalBps, bed.damageBps, bed.deathBps, bed.tags) = balanceRules.cropCare(crop);
        uint256 seedId = 3000 + uint256(crop);
        uint256 life = IRoundAccess(address(admission)).maxLifespan(seedId);
        // A new growth rule must leave at least one tick after ordinary maturity.
        if (life <= target) revert InvalidCrop();
        farmGoods.consume(msg.sender, seedId, 1);
        uint64 tick = gameTick().toUint64();
        unchecked { cropExpiresAt[msg.sender][plot] = tick + life; } // uint64 + uint32 fits uint256
        bed.clock = Growth.Plot(tick, target, 0);
        bed.crop = crop;
        bed.talentVersion = attributes.talentRevision();
        bed.plantedAt = bed.hydratedAt = bed.checkedAt = tick;
        bed.lucky = talentLogic.lucky(msg.sender, bed.talentVersion);
        unchecked { ++planted[msg.sender]; } // One occupied bed per slot, at most nine.
        emit Planted(msg.sender, plot, crop, target);
    }

    function raceOf(address player) public view returns (uint256) {
        Loadout storage current = equipped[player];
        if (!current.hasCharacter) return type(uint256).max;
        (, uint256 race) = characters.identity(current.character);
        return race;
    }

    /// @notice Player rates, in basis points. Growth already includes the pet contribution.
    function activeEffects(address player)
        external
        view
        returns (
            uint256 growthBps,
            uint256 petBps,
            uint256 firstWaterBps,
            uint256 fertilizerBps,
            uint256 tamingMultiplierBps
        )
    {
        return engine.activeEffects(player);
    }

    // Lock the first maturity tick exactly, including when the interval is settled late.
    function _settleBed(Bed memory bed, address player, uint64 tick) private view {
        if (bed.matureAt == 0) {
            (bed.clock.progress, bed.matureAt) =
                talentLogic.settle(player, bed.talentVersion, bed.tags, bed.clock, tick);
        }
        bed.clock.lastBlock = tick;
    }

    // Only growth changes on an equipment checkpoint. Preserve all planted terms.
    function _saveGrowth(Bed storage saved, Bed memory bed) private {
        saved.clock = bed.clock;
        saved.matureAt = bed.matureAt;
    }

    // Settle under the prior character before its slot changes. Work is bounded by nine plots.
    // Hydration is independent of equipment and is evaluated during inspection/care/harvest.
    function _checkpoint(address player) internal override {
        if (planted[player] == 0) return;
        uint64 tick = gameTick().toUint64();
        for (uint8 i; i < PLOTS; ++i) {
            if (tick >= cropExpiresAt[player][i]) continue; // includes empty plots
            Bed storage saved = beds[player][i];
            Bed memory bed = saved;
            _settleBed(bed, player, tick);
            _saveGrowth(saved, bed);
        }
    }

    /// @notice Recommended watering interval in ticks for the selected crop and climate.
    /// Establish the target once at planting. Passive boosts and care never change it.
    function waterInterval(uint8 crop, Climate climate) external view returns (uint256) {
        (uint16 interval,,,) = balanceRules.cropCare(crop);
        return (uint256(duration(crop, climate)) * interval + 9999) / 10000;
    }

    function _dry(Bed memory bed, uint64 height) private pure {
        // Compare before rounding. Each boundary applies at its first whole tick.
        uint256 elapsed = uint256(height - bed.hydratedAt) * 10000;
        uint256 target = bed.clock.duration;
        if (elapsed >= bed.damageBps * target) bed.droughtDamaged = true;
        if (elapsed >= bed.deathBps * target) bed.dead = true;
    }

    // Integrate just the growing interval, including partial rainy days while offline.
    // Dry damage already incurred before a wet dawn cannot be reversed.
    function _hydrate(Bed memory bed, Climate climate, uint64 until) private view {
        if (bed.dead) return;
        uint256 day = (uint256(bed.checkedAt) - epochBlock) / BLOCKS_PER_DAY;
        uint256 last = (uint256(until) - epochBlock) / BLOCKS_PER_DAY;
        for (; day <= last; ++day) {
            uint64 end = day == last ? until : (epochBlock + (day + 1) * BLOCKS_PER_DAY).toUint64();
            Weather w = weatherForDay(climate, day);
            if (w == Weather.Rain || w == Weather.Thunderstorm) bed.hydratedAt = end;
            else _dry(bed, end);
            if (bed.dead) break;
        }
        bed.checkedAt = until;
    }

    function inspect(address player, uint8 plot) public view returns (Bed memory bed, bool mature) {
        if (plot >= PLOTS) revert InvalidPlot();
        bed = beds[player][plot];
        if (bed.clock.duration != 0) {
            uint64 tick = gameTick().toUint64();
            // Expiry also applies to ripe crops. No more weather or growth work is needed.
            if (tick >= cropExpiresAt[player][plot]) {
                bed.dead = true;
                return (bed, false);
            }
            _settleBed(bed, player, tick);
            mature = bed.matureAt != 0;
            uint64 until = mature ? bed.matureAt : tick;
            _hydrate(bed, _climate(player), until);
            if (bed.dead) mature = false;
            else if (mature) (,, bed.weatherDead) = _cropResult(player, plot, bed);
        }
    }

    function _cropResult(address player, uint8 plot, Bed memory bed)
        private
        view
        returns (Weather weather, uint256 units, bool dead)
    {
        if (bed.dead) return (Weather.Clear, 0, true);
        Climate climate = _climate(player);
        (weather, units, dead) = productionResult(
            climate,
            bed.cropFactor,
            bed.matureAt,
            keccak256(abi.encode(player, plot, bed.crop, bed.plantedAt)),
            bed.cropUnits,
            bed.droughtDamaged
        );
        if (!dead && units != 0 && bed.lucky) ++units;
    }

    function cropOutcome(address player, uint8 plot)
        external
        view
        returns (bool resolved, Weather weather, uint256 units, bool dead)
    {
        (Bed memory bed, bool mature) = inspect(player, plot);
        if (!mature && !bed.dead) return (false, Weather.Clear, 0, false);
        (weather, units, dead) = _cropResult(player, plot, bed);
        return (true, weather, units, dead);
    }

    function water(uint8 plot) external playing nonReentrant {
        _tend(plot, false);
    }

    /// @notice A batch targets up to nine plots. Invalid batches revert atomically.
    function waterPlots(uint8[] calldata plots) external playing nonReentrant {
        if (plots.length == 0 || plots.length > PLOTS) revert InvalidQuantity();
        for (uint256 i; i < plots.length; ++i) {
            _tend(plots[i], false);
        }
    }

    function fertilize(uint8 plot) external playing nonReentrant {
        _tend(plot, true);
    }

    function _tend(uint8 plot, bool fertilizer) private {
        (Bed memory bed, bool mature) = inspect(msg.sender, plot);
        if (bed.clock.duration == 0) revert InvalidPlot();
        if (bed.dead) revert CropDead();
        if (mature) revert AlreadyMature();
        (,, uint256 waterCredit, uint256 fertilizerCredit,) = engine.activeEffects(msg.sender);
        uint256 bonus;
        Bed storage saved = beds[msg.sender][plot];
        if (fertilizer) {
            if (bed.fertilized) revert AlreadyTended();
            items.consume(msg.sender, FERTILIZER, 1);
            saved.fertilized = true;
            bonus = fertilizerCredit;
        } else {
            if (bed.watered && bed.hydratedAt == bed.clock.lastBlock) revert AlreadyTended();
            if (attributes.controller() != address(0)) care.spendWater(msg.sender, bed.waterCost);
            address board = IRoundAccess(address(admission)).npcBoard();
            if (board != address(0)) IBoard(board).recordWater(msg.sender);
            if (!bed.watered) bonus = waterCredit;
            saved.watered = true;
            bed.hydratedAt = bed.clock.lastBlock;
        }
        uint256 target = uint256(bed.clock.duration) * Growth.SCALE;
        uint256 credit = uint256(bed.clock.duration) * bonus;
        if (credit > target - bed.clock.progress) credit = target - bed.clock.progress;
        bed.clock.progress += credit;
        if (bed.clock.progress == target) bed.matureAt = bed.clock.lastBlock;
        _saveGrowth(saved, bed);
        saved.hydratedAt = bed.hydratedAt;
        saved.checkedAt = bed.checkedAt;
        saved.droughtDamaged = bed.droughtDamaged;
        emit Tended(msg.sender, plot, fertilizer, credit);
    }

    function harvest(uint8 plot) external playing nonReentrant {
        (Bed memory bed, bool mature) = inspect(msg.sender, plot);
        if (!mature && !bed.dead) revert NotMature();
        (Weather weather, uint256 units, bool dead) = _cropResult(msg.sender, plot, bed);
        // Both clearing and reaping consume the configured sickle wear. Death never issues goods.
        delete beds[msg.sender][plot];
        delete cropExpiresAt[msg.sender][plot];
        unchecked { --planted[msg.sender]; } // inspect confirmed an occupied bed
        emit CropResolved(msg.sender, plot, bed.crop, weather, units, dead);
        if (!dead) {
            harvests[msg.sender][equipped[msg.sender].farm]++;
            emit Harvested(msg.sender, plot, bed.crop, units);
        }
        farmGoods.issue(msg.sender, 4000 + uint256(bed.crop), units, Inventory.Route.Harvest);
    }

    /// @notice Reserve consists solely of SEED explicitly transferred to this module.
    function redeem(uint8 crop, uint256 units) external playing nonReentrant {
        if (attributes.controller() != address(0)) revert InvalidCrop();
        (,,uint16 price,,,,) = crops(crop);
        if (price == 0) revert InvalidCrop();
        if (units == 0) revert InvalidQuantity();
        uint256 proceeds = price * units * 1 ether;
        if (currency.balanceOf(address(this)) < proceeds) revert BudgetExhausted();
        farmGoods.consume(msg.sender, 4000 + uint256(crop), units);
        if (!currency.transfer(msg.sender, proceeds)) revert BudgetExhausted();
        emit Redeemed(msg.sender, crop, units, proceeds);
    }
}

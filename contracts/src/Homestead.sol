// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {Seed, Inventory} from "./GenesisAssets.sol";
import {Growth} from "./Growth.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";

interface IInventoryFactory {
    function createInventories(address game) external returns (Inventory goods, Inventory tools);
}

interface ICare {
    function spendWater(address player) external;
}

interface IWildlife {
    function workshop() external view returns (ICare);
    function home() external view returns (address);
    function locked(address player) external view returns (bool);
    function boost(address player) external view returns (uint256);
}

contract Homestead is WorldClock {
    IWildlife public wildlife;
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
        emit WildlifeLinked(address(module));
    }

    function _inUse(address player) internal view override returns (bool) {
        return planted[player] != 0 || (address(wildlife) != address(0) && wildlife.locked(player));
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
    uint32 public constant RAIN_MOISTURE_BLOCKS = REAL_HOUR_BLOCKS;
    uint32 public constant STORM_MOISTURE_BLOCKS = 2 * REAL_HOUR_BLOCKS;
    uint256 public constant FERTILIZER = 7000;

    IERC20 public immutable currency;
    address public immutable shop;
    Inventory public immutable farmGoods;
    Inventory public immutable items;

    struct Crop {
        uint32 baseBlocks;
        uint16 seedCost;
        uint16 buyback;
        uint8 units;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
        uint8 waterDays; // real-world days between required watering
    }

    struct Bed {
        Growth.Plot clock;
        uint8 crop;
        bool watered;
        bool fertilized;
        uint64 plantedAt;
        uint64 matureAt;
        uint64 hydratedAt;
        uint64 checkedAt;
        bool droughtDamaged;
        bool dead;
        bool weatherDead;
    }

    mapping(uint8 => Crop) public crops;
    mapping(address => mapping(uint8 => Bed)) private beds;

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
        currency = token;
        shop = shopTreasury;
        (farmGoods, items) = IInventoryFactory(engine.factory()).createInventories(game);
        // Base game days × the shared calendar, seed price, redemption, yield, climate multipliers.
        crops[0] = Crop(110 * BLOCKS_PER_DAY, 5, 2, 3, 8, 10, 15, 3); // Wheat
        crops[1] = Crop(65 * BLOCKS_PER_DAY, 10, 5, 3, 8, 15, 10, 2); // Carrot
        crops[2] = Crop(90 * BLOCKS_PER_DAY, 20, 8, 4, 10, 15, 8, 3); // Potato
        crops[3] = Crop(100 * BLOCKS_PER_DAY, 40, 14, 5, 8, 10, 15, 2); // Tomato
        crops[4] = Crop(80 * BLOCKS_PER_DAY, 100, 35, 5, 8, 10, 15, 3); // Corn
        crops[5] = Crop(100 * BLOCKS_PER_DAY, 200, 120, 3, 10, 15, 8, 3); // Pumpkin
        crops[6] = Crop(120 * BLOCKS_PER_DAY, 400, 100, 8, 10, 10, 8, 2); // Strawberry
        // Perennial crops use representative first-harvest game days; fantasy crops are balance values.
        crops[7] = Crop(360 * BLOCKS_PER_DAY, 8, 3, 4, 10, 8, 0, 3); // Sugarcane
        crops[8] = Crop(360 * BLOCKS_PER_DAY, 12, 5, 4, 15, 8, 0, 2); // Banana
        crops[9] = Crop(480 * BLOCKS_PER_DAY, 24, 9, 4, 15, 8, 0, 7); // Pineapple
        crops[10] = Crop(1800 * BLOCKS_PER_DAY, 40, 14, 5, 0, 8, 0, 7); // Coconut
        crops[11] = Crop(1080 * BLOCKS_PER_DAY, 60, 20, 5, 15, 8, 0, 4); // Coffee
        crops[12] = Crop(720 * BLOCKS_PER_DAY, 12, 5, 4, 10, 15, 8, 3); // Blueberry
        crops[13] = Crop(720 * BLOCKS_PER_DAY, 24, 9, 4, 15, 0, 8, 3); // Cranberry
        crops[14] = Crop(60 * BLOCKS_PER_DAY, 40, 14, 5, 0, 0, 8, 4); // Frostbloom
        crops[15] = Crop(60 * BLOCKS_PER_DAY, 40, 14, 5, 8, 0, 0, 4); // Clover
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
    /// Minted quantities are fixed to one. No wildcard admin path for Genesis inventory.
    function makeSupply(address player, uint256 output, uint256 input, uint256 amount) external nonReentrant {
        if (msg.sender != address(wildlife.workshop()) || output < 7000 || output > 7003 || !admission.active(player)) {
            revert InvalidModule();
        }
        if (amount != 0) farmGoods.consume(player, input, amount);
        items.issue(player, output, 1, amount == 0 ? Inventory.Route.ToolClaim : Inventory.Route.Craft);
    }

    function consumeFeed(address player) external {
        if (msg.sender != address(wildlife.workshop())) revert InvalidModule();
        items.consume(player, 7001, 1);
    }

    function controllerItem(address recipient, uint256 id) external nonReentrant {
        if (msg.sender != attributes.controller() || attributes.itemGeneration(id) < 2) revert InvalidModule();
        items.issue(recipient, id, 1, Inventory.Route.LaterItem);
    }

    function buy(uint256 item, uint256 units) external playing nonReentrant {
        if (units == 0) revert InvalidQuantity();
        if (item < 3000 || item > 3015) revert InvalidCrop();
        uint256 price = uint256(crops[(item - 3000).toUint8()].seedCost) * 1 ether;
        uint256 cost = price * units;
        currency.safeTransferFrom(msg.sender, shop, cost);
        farmGoods.issue(msg.sender, item, units, Inventory.Route.SeedShop);
        emit Purchased(msg.sender, item, units, cost);
    }

    function duration(uint8 crop, Climate climate) public view returns (uint64) {
        Crop memory spec = crops[crop];
        if (spec.baseBlocks == 0) revert InvalidCrop();
        if (climate == Climate.None) revert NoFarm();
        uint256 factor =
            climate == Climate.Plains ? spec.plains : (climate == Climate.Coast ? spec.coast : spec.highlands);
        if (factor == 0) revert WrongClimate();
        return ((uint256(spec.baseBlocks) * factor + 9) / 10).toUint64();
    }

    function plant(uint8 plot, uint8 crop) external playing nonReentrant {
        if (plot >= PLOTS) revert InvalidPlot();
        Bed storage bed = beds[msg.sender][plot];
        if (bed.clock.duration != 0) revert Occupied();
        uint64 target = duration(crop, _climate(msg.sender));
        farmGoods.consume(msg.sender, 3000 + uint256(crop), 1);
        bed.clock = Growth.Plot(block.number.toUint64(), target, 0);
        bed.crop = crop;
        bed.plantedAt = bed.hydratedAt = bed.checkedAt = block.number.toUint64();
        planted[msg.sender]++;
        emit Planted(msg.sender, plot, crop, target);
    }

    function raceOf(address player) public view returns (uint256) {
        Loadout storage current = equipped[player];
        if (!current.hasCharacter) return type(uint256).max;
        (, uint256 race) = characters.identity(current.character);
        return race;
    }

    function _rate(address player) private view returns (uint256 rate) {
        (rate,,,,) = engine.activeEffects(player);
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

    // Lock the first maturity block exactly, including when the interval is settled late.
    function _settleBed(Bed memory bed, uint64 height, uint256 rate) private pure returns (Bed memory, bool mature) {
        if (bed.clock.duration == 0) return (bed, false);
        Growth.Plot memory prior = bed.clock;
        (bed.clock, mature) = Growth.atRate(prior, height, rate);
        if (mature && bed.matureAt == 0) {
            uint256 remaining = uint256(prior.duration) * Growth.SCALE - prior.progress;
            bed.matureAt = (uint256(prior.lastBlock) + (remaining + rate - 1) / rate).toUint64();
        }
        return (bed, mature);
    }

    // Settle under the prior character before its slot changes. Work is bounded by nine plots.
    // Hydration is independent of equipment and is evaluated during inspection/care/harvest.
    function _checkpoint(address player) internal override {
        if (planted[player] == 0) return;
        uint256 rate = _rate(player);
        for (uint8 i; i < PLOTS; ++i) {
            if (beds[player][i].clock.duration != 0) {
                (beds[player][i],) = _settleBed(beds[player][i], block.number.toUint64(), rate);
            }
        }
    }

    function waterInterval(uint8 crop) public view returns (uint256) {
        uint256 days_ = crops[crop].waterDays;
        if (days_ == 0) revert InvalidCrop();
        return days_ * REAL_DAY_BLOCKS;
    }

    function _dry(Bed memory bed, uint64 height, uint256 interval) private pure {
        uint256 gap = height - bed.hydratedAt;
        if (gap >= interval) bed.droughtDamaged = true;
        if (gap >= 2 * interval) bed.dead = true;
    }

    // Scan only complete day boundaries during this finite crop cycle, never the
    // entire lifetime of a wallet or an indefinitely neglected ripe crop.
    function _hydrate(Bed memory bed, Climate climate, uint64 until) private view {
        if (bed.dead) return;
        uint256 interval = waterInterval(bed.crop);
        uint256 day = (uint256(bed.checkedAt) - epochBlock) / BLOCKS_PER_DAY + 1;
        uint256 last = (uint256(until) - epochBlock) / BLOCKS_PER_DAY;
        for (; day <= last; ++day) {
            uint64 dawn = (epochBlock + day * BLOCKS_PER_DAY).toUint64();
            _dry(bed, dawn, interval);
            if (bed.dead) break;
            Weather w = weatherForDay(climate, day);
            uint256 credit =
                w == Weather.Rain ? RAIN_MOISTURE_BLOCKS : w == Weather.Thunderstorm ? STORM_MOISTURE_BLOCKS : 0;
            uint256 hydrated = uint256(bed.hydratedAt) + credit;
            bed.hydratedAt = hydrated > dawn ? dawn : hydrated.toUint64();
        }
        if (!bed.dead) _dry(bed, until, interval);
        bed.checkedAt = until;
    }

    function inspect(address player, uint8 plot) public view returns (Bed memory bed, bool mature) {
        if (plot >= PLOTS) revert InvalidPlot();
        bed = beds[player][plot];
        if (bed.clock.duration != 0) {
            (bed, mature) = _settleBed(bed, block.number.toUint64(), _rate(player));
            uint64 until = mature ? bed.matureAt : block.number.toUint64();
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
        Crop memory crop = crops[bed.crop];
        uint8 factor = climate == Climate.Plains ? crop.plains : climate == Climate.Coast ? crop.coast : crop.highlands;
        return productionResult(
            climate,
            factor,
            bed.matureAt,
            keccak256(abi.encode(player, plot, bed.crop, bed.plantedAt)),
            crop.units,
            bed.droughtDamaged
        );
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

    /// @notice One can holds at most three plot uses. Invalid batches revert atomically.
    function waterPlots(uint8[] calldata plots) external playing nonReentrant {
        if (plots.length == 0 || plots.length > 3) revert InvalidQuantity();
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
        if (fertilizer) {
            if (bed.fertilized) revert AlreadyTended();
            items.consume(msg.sender, FERTILIZER, 1);
            bed.fertilized = true;
            bonus = fertilizerCredit;
        } else {
            if (bed.watered && bed.hydratedAt == block.number) revert AlreadyTended();
            if (attributes.controller() != address(0)) wildlife.workshop().spendWater(msg.sender);
            if (!bed.watered) bonus = waterCredit;
            bed.watered = true;
            bed.hydratedAt = block.number.toUint64();
        }
        uint256 target = uint256(bed.clock.duration) * Growth.SCALE;
        uint256 credit = uint256(bed.clock.duration) * bonus;
        if (credit > target - bed.clock.progress) credit = target - bed.clock.progress;
        bed.clock.progress += credit;
        if (bed.clock.progress == target) bed.matureAt = block.number.toUint64();
        beds[msg.sender][plot] = bed;
        emit Tended(msg.sender, plot, fertilizer, credit);
    }

    function harvest(uint8 plot) external playing nonReentrant {
        (Bed memory bed, bool mature) = inspect(msg.sender, plot);
        if (!mature && !bed.dead) revert NotMature();
        (Weather weather, uint256 units, bool dead) = _cropResult(msg.sender, plot, bed);
        delete beds[msg.sender][plot];
        planted[msg.sender]--;
        emit CropResolved(msg.sender, plot, bed.crop, weather, units, dead);
        if (!dead) {
            harvests[msg.sender][equipped[msg.sender].farm]++;
            if (units != 0) farmGoods.issue(msg.sender, 4000 + uint256(bed.crop), units, Inventory.Route.Harvest);
            emit Harvested(msg.sender, plot, bed.crop, units);
        }
    }

    /// @notice Reserve consists solely of SEED explicitly transferred to this module.
    function redeem(uint8 crop, uint256 units) external playing nonReentrant {
        if (attributes.controller() != address(0)) revert InvalidCrop();
        uint256 price = crops[crop].buyback;
        if (price == 0) revert InvalidCrop();
        if (units == 0) revert InvalidQuantity();
        uint256 proceeds = price * units * 1 ether;
        if (currency.balanceOf(address(this)) < proceeds) revert BudgetExhausted();
        farmGoods.consume(msg.sender, 4000 + uint256(crop), units);
        currency.safeTransfer(msg.sender, proceeds);
        emit Redeemed(msg.sender, crop, units, proceeds);
    }
}

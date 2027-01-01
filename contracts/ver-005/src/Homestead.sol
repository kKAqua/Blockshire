// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";

import {FarmSupport} from "./FarmSupport.sol";
import {Cropland} from "./Cropland.sol";
import {FarmRoster} from "./FarmRoster.sol";
import {AnimalAppraisal} from "./AnimalAppraisal.sol";
import {IRoundAccess, IBoard} from "./IRoundAccess.sol";

import {FarmBalance, BalanceFactory} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {Seed, Inventory, PropertyCollection} from "./GenesisAssets.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {Growth} from "./Growth.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";

interface ITalentLogicFactory {
    function balanceFactory() external view returns (BalanceFactory);
    function createTalentLogic() external returns (TalentLogic);
    function createAppraisal() external returns (AnimalAppraisal);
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

interface IUnlockTarget {
    function applyUnlock(uint256 key, uint256 option, uint256 target) external;
}

interface ICare {
    function expansionOf(uint256 key) external view returns (uint8, uint8);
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
    Cropland public cropland;
    // Static round getters with one or two input words. Endpoints and
    // selectors are fixed here. Bubble reverts and require one result word.
    function _read(address source, bytes4 selector, uint256 key, uint256 second, uint256 size)
        private view returns (uint256 value)
    {
        assembly ("memory-safe") {
            let p := mload(64)
            mstore(p, selector)
            mstore(add(p, 4), key)
            mstore(add(p, 36), second)
            if iszero(staticcall(gas(), source, p, size, 0, 32)) {
                returndatacopy(p, 0, returndatasize())
                revert(p, returndatasize())
            }
            if iszero(eq(returndatasize(), 32)) { revert(0, 0) }
            value := mload(0)
        }
    }

    // Use the same exact-length static getter for every controller check.
    function _controller() private view returns (address) {
        uint256 word = _read(address(attributes), bytes4(keccak256("controller()")), 0, 0, 4);
        if (word > type(uint160).max) revert InvalidModule();
        return address(uint160(word));
    }

    function harvests(address, uint256 key) external view returns (uint256) { return _read(address(cropland), bytes4(keccak256("harvests(uint256)")), key, 0, 36); }
    function farmRevision(uint256 key) external view returns (uint256) { return _read(address(cropland), bytes4(keccak256("revision(uint256)")), key, 0, 36); }
    function plantedOn(uint256 key) public view returns (uint8) { return uint8(_read(address(cropland), bytes4(keccak256("planted(uint256)")), key, 0, 36)); }
    function planted(address player) external view returns (uint8) { return plantedOn(farmKey(player)); }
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

    /// The one-time round extension installs the catalogs together. Only
    /// the verified collection linked by Genesis can supply this address.
    function unlockCatalog() public view returns (address) {
        address registry = address(uint160(_read(address(houses), bytes4(keccak256("furniture()")), 0, 0, 4)));
        if (registry == address(0)) return address(0);
        return address(uint160(_read(registry, bytes4(keccak256("unlockCatalog()")), 0, 0, 4)));
    }

    // Stable Dashboard IDs. New paid upgrades must explicitly choose a
    // target, a scope, a pause group and a progress check. No caller-defined
    // address, method or calldata is accepted.
    uint8 private constant FIELDS = 1;
    uint8 private constant PENS = 2;
    uint8 private constant FEEDER = 3;
    uint8 private constant ROUTE = 4;
    error InvalidUnlock();
    event UnlockGranted(address indexed admin, address indexed player, uint256 indexed farmId,
        uint8 kind, uint8 slot, uint8 previous, uint8 target);

    function _checkOpen(uint8 group) private view {
        IRoundAccess(address(admission)).checkOpen(group);
    }

    /// @notice Raise one permanent upgrade on a Farm NFT, including while unequipped.
    /// Slot is the zero-based feeder pen or zero. Expected and target are totals.
    function grantUnlock(address player, uint256 farmId, uint8 kind, uint8 slot, uint8 expected, uint8 target)
        external onlyOwner nonReentrant
    {
        if (_read(address(farms), PropertyCollection.ownedBy.selector, uint160(player), farmId, 68) != 1) revert MissingAsset();
        _checkOpen(kind == ROUTE ? 6 : 4);
        if (expected >= target || (kind != FEEDER && slot != 0)) revert InvalidUnlock();
        address module = address(care);
        uint256 option;
        if (kind == ROUTE) {
            if (target != 1) revert InvalidUnlock();
            module = wildlife.habitat(); // Habitat checks the live repair flag.
        } else {
            (uint8 plots, uint8 pens) = care.expansionOf(farmId);
            if (kind == FEEDER) {
                if (target != 1 || slot >= pens ||
                    _read(address(balanceRules), bytes4(keccak256("feederOn(uint256,uint8)")), farmId, slot, 68) != 0) {
                    revert InvalidUnlock();
                }
                module = address(balanceRules);
                option = slot;
            } else if (kind == FIELDS) {
                if (expected != plots || target > PLOTS) revert InvalidUnlock();
            } else if (kind == PENS) {
                if (expected != pens || target > 3) revert InvalidUnlock();
                (bool active,) = farmRoster.assignment(player, 2, farmId);
                option = active ? 1 : 2; // Detached pens defer rain until equipment.
            } else revert InvalidUnlock();
        }
        IUnlockTarget(module).applyUnlock(farmId, option, target);
        cropland.recordUnlock(farmId);
        emit UnlockGranted(msg.sender, player, farmId, kind, slot, expected, target);
    }

    function checkpointPets(address player) external onlyWildlife {
        farmRoster.checkpoint(player);
    }

    function takeItem(address player, uint256 id, uint256 units) external onlyWildlife {
        if (!((id >= 4000 && id <= 4015) || (id >= 5000 && id <= 5010))) revert InvalidModule();
        farmGoods.consume(player, id, units);
    }

    function giveItem(address player, uint256 id, uint256 amount) external onlyWildlife {
        if (!((id >= 5000 && id <= 5010) || (id >= 6000 && id <= 6010))) revert InvalidModule();
        farmGoods.issue(player, id, amount, id < 6000 ? Inventory.Route.AnimalShopOrReturn : Inventory.Route.Collect);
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
        uint8 harvestsLeft;
        uint64 regrowTicks;
    }

    function cropExpiresAt(address player, uint8 plot) external view returns (uint256) {
        return _read(address(cropland), Cropland.expiration.selector, farmKey(player), plot, 68);
    }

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
        ITalentLogicFactory factory = ITalentLogicFactory(IInventoryFactory(engine.factory()).roundFactory());
        BalanceFactory tuning = factory.balanceFactory();
        talentLogic = factory.createTalentLogic();
        animalAppraisal = factory.createAppraisal();
        require(address(talentLogic.home()) == address(this) && address(animalAppraisal.home()) == address(this));
        landFactory = tuning.support();
        currency = token;
        treasury = shopTreasury;
        (farmGoods, items) = IEngineInventory(address(engine)).inventories();
        balanceRules = tuning.create(plan);
        require(address(balanceRules.home()) == address(this));
    }

    FarmSupport private landFactory;
    // Keep both creation frames below the per-transaction gas ceiling.
    // Only the linked Genesis can initialize these ledgers, atomically.
    function initializeLand() external returns (address) {
        if (msg.sender != address(admission) || address(farmRoster) != address(0)) revert InvalidModule();
        FarmSupport support = landFactory;
        farmRoster = support.createRoster();
        cropland = support.estates().createPlots();
        return address(support.paidFactory());
    }

    function canPlay(address player) public view returns (bool) {
        Loadout storage gear = equipped[player];
        return admission.active(player) && !farmRoster.releasing()
            && (_controller() == address(0) || (gear.hasCharacter && gear.hasHouse && gear.hasFarm));
    }
    modifier playing() {
        _checkPlayer();
        _;
    }
    function _checkPlayer() private view {
        if (!canPlay(sessionPlayer())) revert Inactive();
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
        if (msg.sender != _controller()) revert InvalidModule();
        (id < 7000 ? farmGoods : items).issue(
            recipient, id, 1, id > 7006 ? Inventory.Route.LaterItem : Inventory.Route.OfficialStock
        );
    }

    function crops(uint8 id) public view returns (
        uint32 baseBlocks, uint16 seedCost, uint16 buyback, uint8 units, uint8 plains, uint8 coast, uint8 highlands
    ) {
        // Seven static crop values followed by water cost.
        bytes memory data = _query(address(balanceRules), abi.encodeCall(FarmBalance.cropRule, (id)), 8 * 32);
        uint256[8] memory words;
        assembly ("memory-safe") { words := add(data, 32) }
        return (uint32(words[0]), uint16(words[1]), uint16(words[2]), uint8(words[3]),
            uint8(words[4]), uint8(words[5]), uint8(words[6]));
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
        address actor005 = sessionPlayer();
        _checkOpen(4);
        currency.safeTransferFrom(actor005, shop(), cost);
        farmGoods.issue(actor005, item, units, Inventory.Route.SeedShop);
        emit Purchased(actor005, item, units, cost);
    }

    function duration(uint8 crop, Climate climate) public view returns (uint64 ticks) {
        (ticks,,,) = balanceRules.planting(crop, uint8(climate));
    }

    function plant(uint8 plot, uint8 crop) external playing nonReentrant {
        address actor005 = sessionPlayer();
        if (plot >= (_controller() == address(0) ? PLOTS : _read(address(care), ICare.unlockedPlots.selector, uint160(actor005), 0, 36))) {
            revert InvalidPlot();
        }
        (uint64 target, bool covered) = cropland.sow(actor005, plot, crop, _climate(actor005));
        if (!covered) farmGoods.consume(actor005, 3000 + uint256(crop), 1);
        emit Planted(actor005, plot, crop, target);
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

    function _settleFarm(address player, uint256 key, bool dormant) internal override {
        cropland.checkpoint(player, key, dormant);
    }

    /// @notice Recommended watering interval in ticks for the selected crop and climate.
    /// Establish the target once at planting. Passive boosts and care never change it.
    function waterInterval(uint8 crop, Climate climate) external view returns (uint256) {
        (uint16 interval,,,) = balanceRules.cropCare(crop);
        // A uint64 duration times a uint16 interval plus 9999 fits uint256.
        unchecked { return (uint256(duration(crop, climate)) * interval + 9999) / 10000; }
    }

    // Only fixed calls to the linked round modules. Share the ABI length
    // check and bubble reverts unchanged. No external caller chooses a target.
    function _query(address source, bytes memory input, uint256 length) private view returns (bytes memory data) {
        bool ok;
        (ok, data) = source.staticcall(input);
        if (!ok) assembly ("memory-safe") { revert(add(data, 32), mload(data)) }
        if (data.length != length) revert InvalidModule();
    }

    // The linked Cropland returns 24 static Bed words followed by mature,
    // weather and units. Both views use that same response. Avoid decoding
    // and re-encoding every field in Homestead as well as in Cropland.
    function _inspection(address player, uint8 plot) private view returns (uint256[27] memory words) {
        bytes memory data = _query(address(cropland), abi.encodeCall(Cropland.inspect, (player, plot)), 27 * 32);
        assembly ("memory-safe") { words := add(data, 32) }
    }

    function inspect(address player, uint8 plot) external view returns (Bed memory bed, bool mature) {
        uint256[27] memory words = _inspection(player, plot);
        assembly ("memory-safe") { return(words, mul(25, 32)) }
    }

    function cropOutcome(address player, uint8 plot)
        external
        view
        returns (bool resolved, Weather weather, uint256 units, bool dead)
    {
        uint256[27] memory words = _inspection(player, plot);
        bool expired = words[12] != 0;
        resolved = expired || words[24] != 0;
        weather = Weather(words[25]);
        units = words[26];
        dead = expired || words[13] != 0;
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
        address actor005 = sessionPlayer();
        (uint256 credit, uint8 cost) = cropland.tend(actor005, plot, fertilizer);
        if (fertilizer) items.consume(actor005, FERTILIZER, 1);
        else {
            if (_controller() != address(0)) care.spendWater(actor005, cost);
            address board = IRoundAccess(address(admission)).npcBoard();
            if (board != address(0)) IBoard(board).recordWater(actor005);
        }
        emit Tended(actor005, plot, fertilizer, credit);
    }

    function harvest(uint8 plot) external playing nonReentrant {
        address actor005 = sessionPlayer();
        (uint8 crop, Weather weather, uint256 units, bool dead) = cropland.reap(actor005, plot);
        emit CropResolved(actor005, plot, crop, weather, units, dead);
        if (!dead) emit Harvested(actor005, plot, crop, units);
        farmGoods.issue(actor005, 4000 + uint256(crop), units, Inventory.Route.Harvest);
    }

    /// @notice Reserve consists solely of SEED explicitly transferred to this module.
    function redeem(uint8 crop, uint256 units) external playing nonReentrant {
        if (_controller() != address(0)) revert InvalidCrop();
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

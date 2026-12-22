// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmSupport} from "./FarmSupport.sol";

import {AnimalRenderer} from "./AnimalLife.sol";
import {TalentBook} from "./TalentBook.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {FarmRules} from "./FarmRules.sol";

import {FeedReserve, IFeedHome, FeedPlanner} from "./FeedReserve.sol";
import {WeatherRules} from "./WeatherRules.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {TestDollar, BASE_SEPOLIA_USDC} from "./testnet/TestDollar.sol";

interface IToolLimits {
    function durability(uint256 id) external view returns (uint32);
}

interface IFarmOwner {
    function talentLogic() external view returns (IToolLimits);
    function owner() external view returns (address);
}

/// @notice Per-world tuning. GenesisPlan is always the unmodified launch record.
/// Occupied beds and pens keep their terms until released.
contract FarmBalance is WeatherRules, FeedReserve {
    function _weatherHome() internal view override returns (address) { return address(home); }
    bytes16 public constant DEFAULT_WATER = hex"01010202020302010203030302030202";
    IFarmOwner public home;
    GenesisPlan private plan;
    uint64 public balanceRevision;

    struct SeedTerms {
        GenesisPlan.Crop spec;
        uint8 water;
    }
    struct AnimalTerms {
        GenesisPlan.Breed spec;
        uint16 thirst;
        uint8 units;
    }
    mapping(uint8 => SeedTerms) private seeds;
    mapping(uint8 => AnimalTerms) private livestock;

    error Unauthorized();
    error StaleRevision();
    error InvalidTerms();
    error InvalidCrop();
    error InvalidAnimal();
    error WrongClimate();
    error NoFarm();
    event CropRuleChanged(uint8 indexed id, uint64 indexed revision, GenesisPlan.Crop spec, uint8 water);
    event BreedRuleChanged(uint8 indexed id, uint64 indexed revision, GenesisPlan.Breed spec, uint16 thirst, uint8 units);

    // Lock the shared implementation. Each fixed-target clone has independent
    // storage, initialized in the factory's creation call before it is returned.
    constructor() { home = IFarmOwner(address(this)); }

    function initialize(GenesisPlan source, address farm) external {
        if (address(home) != address(0) || farm == address(0)) revert Unauthorized();
        home = IFarmOwner(farm);
        _initReserve();
        disposalBps = 500;
        lowerFee = 2;
        upperFee = 10;
        volume = FarmRules.TROUGH_CAPACITY;
        evaporation = 8;
        wellRecovery = FarmRules.REFILL_BLOCKS;
        encounterRate = 2000;
        // Genesis balancing preview, adjustable before opening a round.
        starterCounts = StarterCounts(6, 4, 3);
        plan = source;
    }

    modifier checked(uint64 expected) {
        _advance(expected);
        _;
    }

    function _advance(uint64 expected) private {
        if (msg.sender != home.owner()) revert Unauthorized();
        if (expected != balanceRevision) revert StaleRevision();
        ++balanceRevision;
    }

    struct Coat { uint64 revision; uint112 weights; uint168 colors; }
    mapping(uint8 => Coat[]) private coats;
    event PaletteChanged(uint8 indexed species, uint64 revision, uint112 weights, uint168 colors);

    // An append-only history pins the palette even when the species is not known at scout time.
    function paletteAt(uint8 species, uint64 rev) public view returns (uint112 weights,uint168 colors) {
        Coat[] storage list = coats[species];
        uint256 lo;
        uint256 hi = list.length;
        while (lo < hi) {
            uint256 mid = (lo+hi)/2;
            if (list[mid].revision > rev) hi = mid;
            else lo = mid+1;
        }
        if (lo == 0) return (0x2bc0c8044c15e1770,0x1e8eff14c178f9930ae11f41);
        Coat storage entry = list[lo-1];
        return (entry.weights,entry.colors);
    }

    function setPalette(uint8 species,uint112 weights,uint168 colors,uint64 expected) external checked(expected) {
        BalanceFactory(address(planner)).validatePalette(species, weights, colors);
        coats[species].push(Coat(balanceRevision,weights,colors));
        emit PaletteChanged(species,balanceRevision,weights,colors);
    }

    function rollCoat(uint8 species,uint64 rev,uint256 random) external view returns (uint64) {
        (uint112 weights,uint168 colors) = paletteAt(species,rev);
        uint256 r = random % 10000;
        // At most eight weights. The return guards both i-1 and r-w against underflow.
        unchecked {
            for (uint256 i; i < 8; ++i) {
                uint256 w = weights & 16383;
                if (r < w) return i == 0 ? 0 : uint64(i << 5) | (uint64(uint24(colors >> (24*(i-1)))) << 11);
                weights >>= 14;
                r -= w;
            }
        }
        revert InvalidTerms();
    }

    function cropRule(uint8 id) public view returns (GenesisPlan.Crop memory spec, uint8 water) {
        if (id >= 16) revert InvalidCrop();
        SeedTerms storage s = seeds[id];
        if (s.water == 0) return (plan.crop(id), uint8(DEFAULT_WATER[id]));
        return (s.spec, s.water);
    }

    function breedRule(uint8 id) public view returns (GenesisPlan.Breed memory spec, uint16 thirst, uint8 units) {
        if (id >= 11) revert InvalidAnimal();
        AnimalTerms storage b = livestock[id];
        if (b.units == 0) return (plan.breed(id), plan.thirst(id), 1);
        return (b.spec, b.thirst, b.units);
    }

    function planting(uint8 id, uint8 region) external view
        returns (uint64 duration, uint8 water, uint8 factor, uint8 units)
    {
        GenesisPlan.Crop memory c;
        (c, water) = cropRule(id);
        if (region == 0) revert NoFarm();
        factor = region == 1 ? c.plains : region == 2 ? c.coast : c.highlands;
        if (factor == 0) revert WrongClimate();
        // A uint32 duration scaled by a uint8 factor fits in 40 bits.
        unchecked {
            return (uint64((uint256(c.baseBlocks) * factor + 9) / 10), water, factor, c.units);
        }
    }

    struct PlantCare {
        uint16 intervalBps;
        uint16 damageBps;
        uint16 deathBps;
        uint8 tags;
    }

    struct Tier {
        uint32 price;
        uint16 wear;
    }

    mapping(uint8 => PlantCare) private growing;
    mapping(uint8 => FeedCare) private feeding;
    mapping(uint256 => uint16) private wear;
    mapping(bool => mapping(uint8 => Tier)) private tiers;
    uint16 private disposalBps;
    uint16 private lowerFee;
    uint16 private upperFee;
    uint32 private volume;
    uint16 private evaporation;
    uint32 public wellRecovery;
    uint16 public encounterRate;
    struct StarterCounts { uint8 plains; uint8 coast; uint8 highlands; }
    StarterCounts public starterCounts;

    event CropCareSet(uint8 indexed id, uint64 indexed revision, uint16 intervalBps, uint16 damageBps, uint16 deathBps, uint8 tags);
    event AnimalCareSet(uint8 indexed id, uint64 indexed revision, uint32 hungryAfter, uint32 stopAfter, uint32 criticalAfter, uint32 dieAfter, uint16 capacity);
    event FeederPriceSet(uint64 indexed revision, uint32 price);
    event DisposalRuleSet(uint64 indexed revision, uint16 bps, uint16 minFee, uint16 maxFee);
    event TroughRuleSet(uint64 indexed revision, uint32 capacity, uint16 evaporation);
    event WellRecoverySet(uint64 indexed revision, uint32 ticks);
    event ActionWearSet(uint256 indexed tool, uint64 indexed revision, uint16 points);
    event ExpansionSet(bool indexed pen, uint8 indexed index, uint64 indexed revision, uint256 cost, uint256 points);
    event StarterCountsSet(uint64 indexed revision, uint8 plains, uint8 coast, uint8 highlands);
    event EncounterRateSet(uint64 indexed revision, uint16 bps);

    function cropCare(uint8 id) public view returns (uint16 intervalBps, uint16 damageBps, uint16 deathBps, uint8 tags) {
        if (id >= 16) revert InvalidCrop();
        PlantCare storage r = growing[id];
        if (r.intervalBps == 0) return (2500, 5000, 7500, plan.cropTags(id));
        return (r.intervalBps, r.damageBps, r.deathBps, r.tags);
    }

    function setCropCare(uint8 id, uint16 intervalBps, uint16 damageBps, uint16 deathBps, uint8 tags, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (id >= 16 || intervalBps == 0 || intervalBps >= damageBps || damageBps >= deathBps ||
            deathBps > 10000 || tags > 7) revert InvalidTerms();
        growing[id] = PlantCare(intervalBps, damageBps, deathBps, tags);
        emit CropCareSet(id, balanceRevision, intervalBps, damageBps, deathBps, tags);
    }

    function _feedHome() internal view override returns (IFeedHome) { return IFeedHome(address(home)); }

    function animalCare(uint8 id) public view returns (
        uint32 hungryAfter, uint32 stopAfter, uint32 criticalAfter, uint32 dieAfter, uint16 capacity
    ) {
        if (id >= 11) revert InvalidAnimal();
        FeedCare storage c = feeding[id];
        if (c.hungryAfter == 0) return (9000, 18000, 540000, 1296000, 48);
        return (c.hungryAfter, c.stopAfter, c.criticalAfter, c.dieAfter, c.capacity);
    }

    function _slowest(GenesisPlan.Breed memory b) private pure returns (uint256) {
        uint256 max = b.plains > b.coast ? b.plains : b.coast;
        if (b.highlands > max) max = b.highlands;
        // The largest factor is uint8 and the period is uint16.
        unchecked {
            return (max * b.blocks + 9) / 10;
        }
    }

    function _beforeHunger(GenesisPlan.Breed memory b, uint32 h) private pure {
        if (_slowest(b) >= h) revert InvalidTerms();
    }

    function setAnimalCare(uint8 id, uint32 h, uint32 s, uint32 c, uint32 d, uint16 capacity, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (h >= s || s >= c || c >= d || d > 31536000 || capacity == 0 || capacity > 144) revert InvalidTerms();
        (GenesisPlan.Breed memory spec,,) = breedRule(id);
        _beforeHunger(spec, h);
        feeding[id] = FeedCare(h, s, c, d, capacity);
        emit AnimalCareSet(id, balanceRevision, h, s, c, d, capacity);
    }

    function setFeederPrice(uint32 price, uint64 expectedRevision) external checked(expectedRevision) {
        if (price == 0 || price > 65535) revert InvalidTerms();
        feederPrice = price;
        emit FeederPriceSet(balanceRevision, price);
    }

    function lockFeeding(address player, uint8 slot, uint8 breed) external returns (uint32 h, uint32 d) {
        if (msg.sender != address(_workshop())) revert Unauthorized();
        uint32 s;
        uint32 c;
        uint16 capacity;
        (h, s, c, d, capacity) = animalCare(breed);
        (GenesisPlan.Breed memory spec,,) = breedRule(breed);
        _beforeHunger(spec, h);
        _feeder(player, slot).terms = FeedCare(h, s, c, d, capacity);
    }


    function disposalRule() external view returns (uint16 bps, uint16 minFee, uint16 maxFee) {
        return (disposalBps, lowerFee, upperFee);
    }

    function disposal(uint256 price) external view returns (uint256) {
        uint256 fee = price * disposalBps / 10000;
        return fee < lowerFee ? lowerFee : fee > upperFee ? upperFee : fee;
    }

    function setDisposalRule(uint16 bps, uint16 minFee, uint16 maxFee, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (bps > 10000 || minFee == 0 || minFee > maxFee) revert InvalidTerms();
        (disposalBps, lowerFee, upperFee) = (bps, minFee, maxFee);
        emit DisposalRuleSet(balanceRevision, bps, minFee, maxFee);
    }

    function troughRule() external view returns (uint32 capacity, uint16 evaporationRate) {
        return (volume, evaporation);
    }

    /// @dev A smaller trough must still support every configured breed in every permitted climate.
    function setTroughRule(uint32 capacity, uint16 evaporationRate, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (capacity < 900 || capacity > 2_073_600 || evaporationRate < 8) revert InvalidTerms();
        if (capacity < volume) {
            for (uint8 i; i < 11; ++i) {
                (GenesisPlan.Breed memory b, uint16 thirst,) = breedRule(i);
                uint256 period = _slowest(b);
                if (period * 3 * thirst > uint256(capacity) * 4 / 5) revert InvalidTerms();
            }
        }
        (volume, evaporation) = (capacity, evaporationRate);
        emit TroughRuleSet(balanceRevision, capacity, evaporationRate);
    }

    function setWellRecovery(uint32 ticks, uint64 expectedRevision) external checked(expectedRevision) {
        if (ticks < 900 || ticks > 1_944_000) revert InvalidTerms();
        wellRecovery = ticks;
        emit WellRecoverySet(balanceRevision, ticks);
    }

    function actionWear(uint256 tool) public view returns (uint16 points) {
        if (tool != 7002 && tool != 7003 && tool != 7006) revert InvalidTerms();
        points = wear[tool];
        if (points == 0) points = 1;
    }

    function setActionWear(uint256 tool, uint16 points, uint64 expectedRevision) external checked(expectedRevision) {
        if (tool != 7002 && tool != 7003 && tool != 7006) revert InvalidTerms();
        if (points == 0 || points > home.talentLogic().durability(tool)) revert InvalidTerms();
        wear[tool] = points;
        emit ActionWearSet(tool, balanceRevision, points);
    }

    function expansion(bool pen, uint8 index) public view returns (uint256 cost, uint256 points) {
        if (pen ? index >= 3 : (index == 0 || index >= 9)) revert InvalidTerms();
        // Validated slots are 0..10. A uint32 price times 1 ether fits in 92 bits.
        unchecked {
            Tier storage t = tiers[pen][index];
            if (t.wear != 0) return (uint256(t.price) * 1 ether, t.wear);
            // Low to high: eight additional plots, then the three pens.
            // Two bytes per whole price, one per wear value. economy.mjs verifies each entry.
            uint256 slot = pen ? uint256(index) + 8 : uint256(index) - 1;
            cost = uint256(uint16(uint256(0x07d003200078177011940d4809c4070804b0032001f4) >> (slot * 16))) * 1 ether;
            points = uint8(uint256(0x01010137281e19140f0a05) >> (slot * 8));
        }
    }

    function setExpansion(bool pen, uint8 index, uint256 cost, uint256 points, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (pen ? index >= 3 : (index == 0 || index >= 9)) revert InvalidTerms();
        if (cost == 0 || cost > 1_000_000 ether || cost % 1 ether != 0 || points == 0 ||
            points > home.talentLogic().durability(pen ? 7005 : 7004)) revert InvalidTerms();
        tiers[pen][index] = Tier(uint32(cost / 1 ether), uint16(points));
        emit ExpansionSet(pen, index, balanceRevision, cost, points);
    }

    /// @notice A durability edit cannot make a required action impossible.
    function minimumDurability(uint256 tool) external view returns (uint256 floor) {
        if (tool != 7004 && tool != 7005) return actionWear(tool);
        bool pen = tool == 7005;
        for (uint8 i = pen ? 0 : 1; i < (pen ? 3 : 9); ++i) {
            (, uint256 points) = expansion(pen, i);
            if (points > floor) floor = points;
        }
    }

    /// Zero disables new assignments for that climate. Already bound plots keep their original allowance.
    function setStarterCounts(uint8 plains, uint8 coast, uint8 highlands, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (plains > 12 || coast > 12 || highlands > 12) revert InvalidTerms();
        starterCounts = StarterCounts(plains, coast, highlands);
        emit StarterCountsSet(balanceRevision, plains, coast, highlands);
    }

    function setEncounterRate(uint16 bps, uint64 expectedRevision) external checked(expectedRevision) {
        if (bps > 10000) revert InvalidTerms();
        encounterRate = bps;
        emit EncounterRateSet(balanceRevision, bps);
    }

    function _region(uint256 base, uint8 factor, uint256 thirst, uint256 capacity) private pure {
        if (factor == 0) return;
        // Callers pass at most uint32 base, uint8 factor, uint16 thirst, uint32 capacity.
        unchecked {
            uint256 ticks = (base * factor + 9) / 10;
            if (ticks < 900 || ticks > 324_000 || ticks * 3 * thirst > capacity * 4 / 5) {
                revert InvalidTerms();
            }
        }
    }

    function setCropRule(uint8 id, GenesisPlan.Crop calldata spec, uint8 water, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (id >= 16) revert InvalidCrop();
        GenesisPlan.Crop memory initial = plan.crop(id);
        if (spec.buyback != initial.buyback || spec.seedCost < 5 || spec.units == 0 || water == 0 || water > 3) {
            revert InvalidTerms();
        }
        if ((spec.plains | spec.coast | spec.highlands) == 0) revert InvalidTerms();
        _region(spec.baseBlocks, spec.plains, 0, volume);
        _region(spec.baseBlocks, spec.coast, 0, volume);
        _region(spec.baseBlocks, spec.highlands, 0, volume);
        seeds[id] = SeedTerms(spec, water);
        emit CropRuleChanged(id, balanceRevision, spec, water);
    }

    function setBreedRule(uint8 id, GenesisPlan.Breed calldata spec, uint16 thirst, uint8 units, uint64 expectedRevision)
        external checked(expectedRevision)
    {
        if (id >= 11) revert InvalidAnimal();
        GenesisPlan.Breed memory initial = plan.breed(id);
        if (spec.feedHours != initial.feedHours || spec.cost < 5 || spec.food >= 16 || spec.amount == 0
            || units == 0 || units > 20 || thirst < 8) revert InvalidTerms();
        if ((spec.plains | spec.coast | spec.highlands) == 0) revert InvalidTerms();
        _region(spec.blocks, spec.plains, thirst, volume);
        _region(spec.blocks, spec.coast, thirst, volume);
        _region(spec.blocks, spec.highlands, thirst, volume);
        (uint32 hunger,,,,) = animalCare(id);
        _beforeHunger(spec, hunger);
        livestock[id] = AnimalTerms(spec, thirst, units);
        emit BreedRuleChanged(id, balanceRevision, spec, thirst, units);
    }
}

/// @notice Isolates the tuning bytecode from Homestead's creation code.
/// Only the instance returned to a home's constructor is ever used by that home.
contract BalanceFactory is AnimalRenderer, FeedPlanner {
    FarmBalance public immutable implementation = new FarmBalance();
    FarmSupport public immutable support;
    IERC20Metadata public immutable usdc;

    constructor(address service) {
        require(service.code.length != 0);
        support = FarmSupport(service);
        if (block.chainid == 31337) {
            usdc = new TestDollar();
        } else {
            require(block.chainid == 84532);
            usdc = IERC20Metadata(BASE_SEPOLIA_USDC);
            require(usdc.decimals() == 6);
        }
    }

    function validatePalette(uint8 species, uint112 weights, uint168 colors) external pure {
        if (species == 0 || species > 15) revert FarmBalance.InvalidTerms();
        uint256 sum = weights & 16383;
        // At most eight 14-bit weights. Shift offsets are bounded by 144 bits.
        unchecked {
            for (uint256 i; i < 7; ++i) {
                uint256 weight = (weights >> (14*(i+1))) & 16383;
                uint24 rgb = uint24(colors >> (24*i));
                if (rgb == 0 && weight != 0) revert FarmBalance.InvalidTerms();
                for (uint256 j; j < i && rgb != 0; ++j) if (rgb == uint24(colors >> (24*j))) revert FarmBalance.InvalidTerms();
                sum += weight;
            }
        }
        if (sum != 10000) revert FarmBalance.InvalidTerms();
    }

    // Separate creation frame so the habitat can host the editable encounter rules.
    // No permissions: the controller and registry still verify each other's bindings.
    function createTalentBook(address registry, address home, address controller) external returns (TalentBook) {
        return new TalentBook(registry, home, controller);
    }

    function create(GenesisPlan plan) external returns (FarmBalance) {
        FarmBalance instance = FarmBalance(Clones.clone(address(implementation)));
        instance.initialize(plan, msg.sender);
        return instance;
    }
}

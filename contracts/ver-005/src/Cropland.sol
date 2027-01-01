// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IVitalLink, IVitalCurrency} from "./IVitality.sol";

import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {Homestead} from "./Homestead.sol";
import {ICharacterSource} from "./Equipment.sol";
import {IHarvestCurrency} from "./GenesisAssets.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {FarmRules} from "./FarmRules.sol";
import {WorldClock} from "./WorldClock.sol";
import {FarmBalance} from "./FarmBalance.sol";
import {Growth} from "./Growth.sol";

import {Bestiary} from "./Bestiary.sol";

interface IPlotActivity {
    function recordPlot(uint256 farm, uint256 plot) external;
}

interface ISpawnRules {
    function spawnRule(uint8 species) external view returns (Bestiary.Spawn memory);
}

/// @notice Production ledger indexed by the permanent Farm token. Only Homestead
/// manages crops. The bound unlock catalog can also advance the NFT revision. Ownership changes never rewind a roll, lifespan or harvest.
contract Cropland {
    using SafeCast for uint256;
    Homestead public home; // Set only by the constructor.
    // Three storage words per plot. Keep the public Homestead.Bed view unchanged.
    // Death and weather outcomes are projected at inspection, never persisted.
    struct Row {
        uint64 lastBlock;
        uint64 duration;
        uint80 progress;
        uint8 harvestsLeft;
        bool watered;
        bool fertilized;
        bool droughtDamaged;
        bool lucky;
        uint8 crop;
        // Hydration and care.
        uint64 hydratedAt;
        uint64 checkedAt;
        uint64 matureAt;
        uint16 intervalBps;
        uint16 damageBps;
        uint16 deathBps;
        uint8 waterCost;
        uint8 tags;
        // Immutable for this planting, including all regrowth cycles.
        uint64 plantedAt;
        uint64 talentVersion;
        uint64 regrowTicks;
        uint32 life;
        uint8 cropFactor;
        uint8 cropUnits;
        AssetRegistry.Climate climate;
    }

    mapping(uint256 => mapping(uint8 => Row)) private beds;
    mapping(uint256 => uint8) public planted;
    mapping(uint256 => uint256) public harvests;
    mapping(uint256 => uint256) public revision;

    constructor(address source) { home = Homestead(source); }

    modifier onlyHome() {
        if (msg.sender != address(home)) revert Homestead.InvalidModule();
        _;
    }

    function _changed(uint256 key) private {
        ++revision[key];
        home.animalAppraisal().refresh(2, key);
    }

    /// A grant or a purchase changes the market version and metadata of exactly this token.
    function recordUnlock(uint256 key) external {
        if (msg.sender != address(home) && msg.sender != home.unlockCatalog()) revert Homestead.InvalidModule();
        _changed(key);
    }

    /// Persisted token data only. Unlike a player's growth projection this
    /// view works for inactive, listed and transferred farms without focus.
    function snapshot(uint256 key, uint8 plot) external view returns
        (uint256 crop, uint64 plantedAt, uint64 hydratedAt, bool watered, bool fertilized, uint8 left)
    {
        Row storage row = beds[key][plot];
        return (row.duration == 0 ? 0 : 4000 + uint256(row.crop), row.plantedAt,
            row.hydratedAt, row.watered, row.fertilized, row.harvestsLeft);
    }

    function expiration(uint256 key, uint8 plot) public view returns (uint256) {
        Row storage r = beds[key][plot];
        return uint256(r.plantedAt) + r.life;
    }

    function _load(Row storage r) private view returns (Homestead.Bed memory b) {
        b.clock = Growth.Plot(r.lastBlock, r.duration, r.progress);
        if (b.clock.duration == 0) return b;
        b.crop = r.crop;
        b.watered = r.watered;
        b.fertilized = r.fertilized;
        b.plantedAt = r.plantedAt;
        b.talentVersion = r.talentVersion;
        b.matureAt = r.matureAt;
        b.hydratedAt = r.hydratedAt;
        b.checkedAt = r.checkedAt;
        b.droughtDamaged = r.droughtDamaged;
        b.lucky = r.lucky;
        b.waterCost = r.waterCost;
        b.cropFactor = r.cropFactor;
        b.cropUnits = r.cropUnits;
        b.intervalBps = r.intervalBps;
        b.damageBps = r.damageBps;
        b.deathBps = r.deathBps;
        b.tags = r.tags;
        b.harvestsLeft = r.harvestsLeft;
        b.regrowTicks = r.regrowTicks;
    }

    function _update(Row storage r, Homestead.Bed memory b) private {
        r.lastBlock = b.clock.lastBlock;
        r.duration = b.clock.duration;
        // Growth always caps progress at uint64(duration) * 10,000 (< 2**78).
        r.progress = b.clock.progress.toUint80();
        r.harvestsLeft = b.harvestsLeft;
        r.watered = b.watered;
        r.fertilized = b.fertilized;
        r.droughtDamaged = b.droughtDamaged;
        r.lucky = b.lucky;
        r.hydratedAt = b.hydratedAt;
        r.checkedAt = b.checkedAt;
        r.matureAt = b.matureAt;
    }

    function sow(address player, uint8 plot, uint8 crop, AssetRegistry.Climate climate)
        external onlyHome returns (uint64 target, bool covered)
    {
        uint256 key = home.farmKey(player);
        if (key == type(uint256).max) revert Homestead.NoFarm();
        Row storage bed = beds[key][plot];
        if (bed.duration != 0) revert Homestead.Occupied();
        FarmBalance rules = home.balanceRules();
        (target, bed.waterCost, bed.cropFactor, bed.cropUnits) = rules.planting(crop, uint8(climate));
        (bed.intervalBps, bed.damageBps, bed.deathBps, bed.tags) = rules.cropCare(crop);
        address admission = address(home.admission());
        bed.life = IRoundAccess(admission).maxLifespan(3000 + uint256(crop));
        if (bed.life <= target) revert Homestead.InvalidCrop();
        uint64 tick = home.gameTick().toUint64();
        bed.lastBlock = tick;
        bed.duration = target;
        bed.crop = crop;
        // Homestead supplies the immutable climate of the selected design.
        // Keep it in the spare byte of the final row word, also after a sale.
        bed.climate = climate;
        bed.talentVersion = home.attributes().talentRevision();
        bed.plantedAt = bed.hydratedAt = bed.checkedAt = tick;
        bed.lucky = home.talentLogic().lucky(player, bed.talentVersion);
        uint16 rate;
        (bed.harvestsLeft, rate) = home.farmRoster().regrowth(crop);
        bed.regrowTicks = ((uint256(target) * rate + 9999) / 10000).toUint64();
        address desk = IVitalCurrency(address(home.currency())).monetary();
        if (desk != address(0)) IVitalLink(desk).village().work(player, 0, 0);
        ++planted[key];
        _changed(key);
        covered = ICharacterSource(admission).paidDraw().usePlanting(player, key, plot, crop, uint8(climate));
    }

    function _settle(Homestead.Bed memory bed, address player, uint64 tick) private view {
        if (bed.matureAt == 0 && tick != bed.clock.lastBlock) {
            if (player == address(0)) {
                // Natural growth between removal and re-equipping, independent
                // of either wallet. Climate was included in duration at sowing.
                uint256 need = uint256(bed.clock.duration) * Growth.SCALE - bed.clock.progress;
                uint256 elapsed = tick - bed.clock.lastBlock;
                if (elapsed * Growth.SCALE >= need) {
                    bed.matureAt = bed.clock.lastBlock + uint64((need + Growth.SCALE - 1) / Growth.SCALE);
                    bed.clock.progress += need;
                } else bed.clock.progress += elapsed * Growth.SCALE;
            } else {
                (bed.clock.progress, bed.matureAt) =
                    home.talentLogic().settle(player, bed.talentVersion, bed.tags, bed.clock, tick);
            }
        }
        bed.clock.lastBlock = tick;
    }

    function checkpoint(address player, uint256 key, bool dormant) external onlyHome {
        if (planted[key] == 0) return;
        uint64 tick = home.gameTick().toUint64();
        for (uint8 i; i < 9; ++i) {
            Row storage saved = beds[key][i];
            if (saved.duration == 0 || saved.lastBlock == tick || saved.matureAt != 0 || tick >= expiration(key, i)) continue;
            Homestead.Bed memory bed = _load(saved);
            _settle(bed, dormant ? address(0) : player, tick);
            saved.lastBlock = tick;
            saved.progress = bed.clock.progress.toUint80();
            saved.matureAt = bed.matureAt;
        }
    }

    function _dry(Homestead.Bed memory bed, uint64 height) private pure {
        // Compare before rounding. Each boundary applies at its first whole tick.
        uint256 elapsed = uint256(height - bed.hydratedAt) * 10000;
        uint256 target = bed.clock.duration;
        if (elapsed >= bed.damageBps * target) bed.droughtDamaged = true;
        if (elapsed >= bed.deathBps * target) bed.dead = true;
    }

    // Integrate just the growing interval, including partial rainy days while offline.
    // Dry damage already incurred before a wet dawn cannot be reversed.
    function _hydrate(Homestead.Bed memory bed, AssetRegistry.Climate climate, uint64 until) private view {
        if (bed.dead) return;
        uint256 epochBlock = home.epochBlock();
        uint256 BLOCKS_PER_DAY = FarmRules.DAY_TICKS;
        uint256 day = (uint256(bed.checkedAt) - epochBlock) / BLOCKS_PER_DAY;
        uint256 last = (uint256(until) - epochBlock) / BLOCKS_PER_DAY;
        for (; day <= last; ++day) {
            uint64 end = day == last ? until : (epochBlock + (day + 1) * BLOCKS_PER_DAY).toUint64();
            WorldClock.Weather w = home.weatherForDay(climate, day);
            if (w == WorldClock.Weather.Rain || w == WorldClock.Weather.Thunderstorm) bed.hydratedAt = end;
            else _dry(bed, end);
            if (bed.dead) break;
        }
        bed.checkedAt = until;
    }

    struct Pool {
        uint256 harvests;
        uint8 kinds;
        uint16 ripe;
        uint8 mask;
        uint80 weights;
        uint8 count;
    }

    /// Use the same farm and crop settlement as the plot inspector. The
    /// caller only supplies read-only spawn rules, never production state.
    function scoutConditions(address player, uint256 farmId, uint8 region) external view returns (Pool memory p) {
        uint256 key = home.farmKey(player);
        p.harvests = harvests[key];
        uint256 seen;
        for (uint8 i; i < 9; ++i) {
            (Homestead.Bed memory bed, bool mature,,) = _inspect(key, player, i);
            if (bed.clock.duration == 0 || bed.dead || bed.weatherDead) continue;
            uint256 bit = uint256(1) << bed.crop;
            if ((seen & bit) == 0) {
                ++p.kinds;
                seen |= bit;
            }
            if (mature) p.ripe |= uint16(bit);
        }
        (WorldClock.Calendar memory cal, WorldClock.Weather weather, bool cleared) = home.currentWorld(farmId);
        for (uint8 i; i < 5; ++i) {
            Bestiary.Spawn memory r = ISpawnRules(msg.sender).spawnRule((region - 1) * 5 + i + 1);
            if (!r.enabled || p.harvests < r.harvests || p.kinds < r.kinds) continue;
            if (r.seasons & (1 << uint8(cal.season)) == 0 || r.weather & (1 << uint8(weather)) == 0) continue;
            if ((r.phases | (cleared ? r.clearPhases : 0)) & (1 << cal.phase) == 0) continue;
            if (r.matureCrop != 255 && p.ripe & (1 << r.matureCrop) == 0) continue;
            p.mask |= uint8(1 << i);
            p.weights |= uint80(r.weight) << (16 * i);
            ++p.count;
        }
    }

    function inspect(address player, uint8 plot) public view
        returns (Homestead.Bed memory bed, bool mature, WorldClock.Weather weather, uint256 units)
    {
        return _inspect(home.farmKey(player), player, plot);
    }

    /// The buyer can inspect an equipped or idle farm without changing anyone's selection.
    function inspectToken(uint256 key, uint8 plot) external view
        returns (Homestead.Bed memory bed, bool mature, WorldClock.Weather weather, uint256 units)
    {
        address player = home.farms().ownerOf(key);
        if (home.farmKey(player) != key) {
            (bool equipped,) = home.farmRoster().assignment(player, uint8(AssetRegistry.Kind.Farm), key);
            if (equipped) revert Homestead.NoFarm();
            player = address(0);
        }
        return _inspect(key, player, plot);
    }

    function _inspect(uint256 key, address player, uint8 plot) private view
        returns (Homestead.Bed memory bed, bool mature, WorldClock.Weather weather, uint256 units)
    {
        if (plot >= 9) revert Homestead.InvalidPlot();
        bed = _load(beds[key][plot]);
        if (bed.clock.duration == 0) return (bed, false, weather, 0);
        uint64 tick = home.gameTick().toUint64();
        if (tick >= expiration(key, plot)) {
            bed.dead = true;
            return (bed, false, weather, 0);
        }
        _settle(bed, player, tick);
        AssetRegistry.Climate climate = beds[key][plot].climate;
        _hydrate(bed, climate, bed.matureAt == 0 ? tick : bed.matureAt);
        if (bed.dead || bed.matureAt == 0) return (bed, false, weather, 0);
        mature = true;
        (weather, units, bed.weatherDead) = home.productionResult(
            climate, bed.cropFactor, bed.matureAt,
            keccak256(abi.encode(address(this), key, plot, bed.crop, bed.plantedAt, bed.harvestsLeft)),
            bed.cropUnits, bed.droughtDamaged
        );
        if (!bed.weatherDead && units != 0 && bed.lucky) ++units;
    }

    // Inspect has already settled rain, drought and growth up to this tick.
    // Watering never moves an existing deadline forward by a full interval.
    function _requireWaterWindow(address player, AssetRegistry.Climate climate, Homestead.Bed memory bed) private view {
        uint64 nowTick = bed.clock.lastBlock;
        if (!bed.watered) {
            // A new planting or regrowth also starts hydrated. Distinguish it
            // from a rainy tick so rain never spends the first manual credit.
            if (bed.hydratedAt == nowTick) {
                WorldClock.Weather w = home.weatherForDay(climate, (nowTick - home.epochBlock()) / FarmRules.DAY_TICKS);
                if (w == WorldClock.Weather.Rain || w == WorldClock.Weather.Thunderstorm) {
                    revert Homestead.AlreadyTended();
                }
            }
            return;
        }

        uint256 duration = bed.clock.duration;
        if (uint256(nowTick - bed.hydratedAt) * 10000 < duration * bed.intervalBps) {
            revert Homestead.AlreadyTended();
        }

        // Past damage is permanent. Once damaged, only death can still be prevented.
        // Damage on the maturity tick counts, so project only through the tick BEFORE
        // the next hazard. Reuse the growth engine (including pets and night rates).
        uint256 risk = bed.droughtDamaged ? bed.deathBps : bed.damageBps;
        uint64 lastSafe = (bed.hydratedAt + (duration * risk - 1) / 10000).toUint64();
        (, uint64 ripe) = home.talentLogic().settle(player, bed.talentVersion, bed.tags, bed.clock, lastSafe);
        if (ripe != 0) revert Homestead.AlreadyTended();
    }

    function tend(address player, uint8 plot, bool fertilizer)
        external onlyHome returns (uint256 credit, uint8 cost)
    {
        uint256 key = home.farmKey(player);
        (Homestead.Bed memory bed, bool mature,,) = _inspect(key, player, plot);
        if (bed.clock.duration == 0) revert Homestead.InvalidPlot();
        if (bed.dead) revert Homestead.CropDead();
        if (mature) revert Homestead.AlreadyMature();
        (,,uint256 waterCredit, uint256 fertilizerCredit,) = home.activeEffects(player);
        uint256 bonus;
        if (fertilizer) {
            if (bed.fertilized) revert Homestead.AlreadyTended();
            bed.fertilized = true;
            bonus = fertilizerCredit;
        } else {
            _requireWaterWindow(player, beds[key][plot].climate, bed);
            if (!bed.watered) bonus = waterCredit;
            bed.watered = true;
            bed.hydratedAt = bed.clock.lastBlock;
            cost = bed.waterCost;
        }
        uint256 target = uint256(bed.clock.duration) * Growth.SCALE;
        credit = uint256(bed.clock.duration) * bonus;
        if (credit > target - bed.clock.progress) credit = target - bed.clock.progress;
        bed.clock.progress += credit;
        if (bed.clock.progress == target) bed.matureAt = bed.clock.lastBlock;
        _update(beds[key][plot], bed);
        _changed(key);
    }

    function reap(address player, uint8 plot) external onlyHome
        returns (uint8 crop, WorldClock.Weather weather, uint256 units, bool dead)
    {
        Homestead.Bed memory bed;
        bool mature;
        uint256 key = home.farmKey(player);
        (bed, mature, weather, units) = _inspect(key, player, plot);
        if (!mature && !bed.dead) revert Homestead.NotMature();
        dead = bed.dead || bed.weatherDead;
        crop = bed.crop;
        _changed(key);
        ICharacterSource(address(home.admission())).paidDraw().resolvePlanting(player, key, plot, !dead && units > 0);
        if (!dead) {
            ++harvests[key];
            address ledger = IHarvestCurrency(address(home.currency())).monetary();
            if (ledger != address(0) && units != 0) IPlotActivity(ledger).recordPlot(key, plot);
        }
        if (!dead && bed.harvestsLeft > 1) {
            uint64 tick = bed.clock.lastBlock;
            --bed.harvestsLeft;
            bed.clock = Growth.Plot(tick, bed.regrowTicks, 0);
            bed.hydratedAt = bed.checkedAt = tick;
            bed.matureAt = 0;
            bed.watered = bed.fertilized = bed.droughtDamaged = false;
            bed.lucky = home.talentLogic().lucky(player, bed.talentVersion);
            _update(beds[key][plot], bed);
        } else {
            delete beds[key][plot];
            --planted[key];
        }
    }
}

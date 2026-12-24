// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IVitalLink, IVitalCurrency} from "./IVitality.sol";

import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {Homestead} from "./Homestead.sol";
import {ICharacterSource} from "./Equipment.sol";
import {IHarvestCurrency} from "./GenesisAssets.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";
import {Growth} from "./Growth.sol";

import {Bestiary} from "./Bestiary.sol";

interface IPlotActivity {
    function recordPlot(uint256 farm, uint256 plot) external;
}

interface ISpawnRules {
    function spawnRule(uint8 species) external view returns (Bestiary.Spawn memory);
}

/// @notice Production ledger indexed by the permanent Farm token. Only Homestead
/// can change it. Ownership changes never rewind a roll, lifespan or harvest.
contract Cropland {
    using SafeCast for uint256;
    Homestead public immutable home;
    mapping(uint256 => mapping(uint8 => Homestead.Bed)) private beds;
    mapping(uint256 => mapping(uint8 => uint256)) public expiration;
    mapping(uint256 => uint8) public planted;
    mapping(uint256 => uint256) public harvests;
    mapping(uint256 => uint256) public revision;

    constructor(address source) { home = Homestead(source); }

    modifier onlyHome() {
        if (msg.sender != address(home)) revert Homestead.InvalidModule();
        _;
    }

    function sow(address player, uint8 plot, uint8 crop, AssetRegistry.Climate climate)
        external onlyHome returns (uint64 target, bool covered)
    {
        uint256 key = home.farmKey(player);
        if (key == type(uint256).max) revert Homestead.NoFarm();
        Homestead.Bed storage bed = beds[key][plot];
        if (bed.clock.duration != 0) revert Homestead.Occupied();
        (target, bed.waterCost, bed.cropFactor, bed.cropUnits) = home.balanceRules().planting(crop, uint8(climate));
        (bed.intervalBps, bed.damageBps, bed.deathBps, bed.tags) = home.balanceRules().cropCare(crop);
        uint256 life = IRoundAccess(address(home.admission())).maxLifespan(3000 + uint256(crop));
        if (life <= target) revert Homestead.InvalidCrop();
        uint64 tick = home.gameTick().toUint64();
        expiration[key][plot] = tick + life;
        bed.clock = Growth.Plot(tick, target, 0);
        bed.crop = crop;
        bed.talentVersion = home.attributes().talentRevision();
        bed.plantedAt = bed.hydratedAt = bed.checkedAt = tick;
        bed.lucky = home.talentLogic().lucky(player, bed.talentVersion);
        uint16 rate;
        (bed.harvestsLeft, rate) = home.farmRoster().regrowth(crop);
        bed.regrowTicks = ((uint256(target) * rate + 9999) / 10000).toUint64();
        address desk = IVitalCurrency(address(home.currency())).monetary();
        if (desk != address(0)) IVitalLink(desk).village().work(player, 0, 0);
        ++planted[key];
        ++revision[key];
        covered = ICharacterSource(address(home.admission())).paidDraw().usePlanting(player, key, plot, crop, uint8(climate));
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
            if (tick >= expiration[key][i]) continue;
            Homestead.Bed storage saved = beds[key][i];
            if (saved.matureAt != 0 || saved.clock.lastBlock == tick) continue;
            Homestead.Bed memory bed = saved;
            _settle(bed, dormant ? address(0) : player, tick);
            saved.clock = bed.clock;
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
        uint256 BLOCKS_PER_DAY = home.BLOCKS_PER_DAY();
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
        p.harvests = harvests[home.farmKey(player)];
        uint256 seen;
        for (uint8 i; i < 9; ++i) {
            (Homestead.Bed memory bed, bool mature,,) = inspect(player, i);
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
            uint256[] memory keys = home.farmRoster().list(player);
            for (uint256 i; i < keys.length; ++i) if (keys[i] == key) revert Homestead.NoFarm();
            player = address(0);
        }
        return _inspect(key, player, plot);
    }

    function _inspect(uint256 key, address player, uint8 plot) private view
        returns (Homestead.Bed memory bed, bool mature, WorldClock.Weather weather, uint256 units)
    {
        if (plot >= 9) revert Homestead.InvalidPlot();
        bed = beds[key][plot];
        if (bed.clock.duration == 0) return (bed, false, weather, 0);
        uint64 tick = home.gameTick().toUint64();
        if (tick >= expiration[key][plot]) {
            bed.dead = true;
            return (bed, false, weather, 0);
        }
        _settle(bed, player, tick);
        (,,AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, uint32(key));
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

    function tend(address player, uint8 plot, bool fertilizer)
        external onlyHome returns (uint256 credit, uint8 cost)
    {
        (Homestead.Bed memory bed, bool mature,,) = inspect(player, plot);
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
            if (bed.watered && bed.hydratedAt == bed.clock.lastBlock) revert Homestead.AlreadyTended();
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
        uint256 key = home.farmKey(player);
        beds[key][plot] = bed;
        ++revision[key];
    }

    function reap(address player, uint8 plot) external onlyHome
        returns (uint8 crop, WorldClock.Weather weather, uint256 units, bool dead)
    {
        Homestead.Bed memory bed;
        bool mature;
        (bed, mature, weather, units) = inspect(player, plot);
        if (!mature && !bed.dead) revert Homestead.NotMature();
        dead = bed.dead || bed.weatherDead;
        crop = bed.crop;
        uint256 key = home.farmKey(player);
        ++revision[key];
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
            beds[key][plot] = bed;
        } else {
            delete beds[key][plot];
            delete expiration[key][plot];
            --planted[key];
        }
    }
}

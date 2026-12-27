// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Traits} from "./Traits.sol";
import {FarmBalance} from "./FarmBalance.sol";
import {Homestead} from "./Homestead.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

/// @notice Read-only inventory metadata. The engine supplies its own registry.
/// No asset management or settlement callback is exposed by this lens.
library InventoryLens {
    error UnknownType();

    function inventoryTraits(AttributeRegistry attributes, bool tools, uint256 id) internal view returns (Traits.Data memory t) {
        t.typeId = id;
        t.generation = 1;
        if (!tools) {
            if (id >= 8000) {
                id = attributes.designBase(id);
                t.generation = 2;
            }
            if (id >= 3000 && id <= 3015) {
                t.category = Traits.Category.Seed;
                t.variant = id - 3000;
                // Unplanted seeds show the neutral-climate reference. Each planted
                // bed uses its own climate-adjusted target for all care thresholds.
                FarmBalance rules = Homestead(address(attributes.game().homestead())).balanceRules();
                (GenesisPlan.Crop memory crop,) = rules.cropRule(uint8(t.variant));
                uint256 base = crop.baseBlocks;
                (uint16 interval,,,) = rules.cropCare(uint8(t.variant));
                t.waterCapacity = uint32((base * interval + 9999) / 10000);
                t.waterPerBlock = 1;
            } else if (id >= 4000 && id <= 4015) {
                t.category = Traits.Category.Crop;
                t.variant = id - 4000;
            } else if (id >= 5000 && id <= 5010) {
                t.category = Traits.Category.Livestock;
                t.variant = id - 5000;
                FarmBalance rules = Homestead(address(attributes.game().homestead())).balanceRules();
                (t.waterCapacity,) = rules.troughRule();
                (,t.waterPerBlock,) = rules.breedRule(uint8(t.variant));
            } else if ((id >= 6000 && id <= 6010) || id == 6100) {
                t.category = Traits.Category.Product;
                t.variant = id - 6000;
            } else {
                revert UnknownType();
            }
            if (t.generation == 2) t.variant = id;
        } else if (id >= 7000 && id <= 7003) {
            Homestead home = Homestead(address(attributes.game().homestead()));
            if (id <= 7002) {
                t.effect = id == 7000 ? Traits.Effect.FertilizerCredit
                    : id == 7001 ? Traits.Effect.FeedCredit : Traits.Effect.FirstWater;
                t.bonusBps = home.talentLogic().effectBps(id);
            }
            if (id < 7002) {
                t.category = id == 7000 ? Traits.Category.Fertilizer : Traits.Category.Feed;
            } else {
                t.category = id == 7002 ? Traits.Category.WateringCan : Traits.Category.Bucket;
                (t.wellCostBps, t.usesPerFill) = home.talentLogic().fill(id);
            }
        } else if (id >= 7004 && id <= 7006) {
            t.category = Traits.Category(uint8(Traits.Category.Hoe) + uint8(id - 7004));
        } else {
            t.generation = attributes.itemGeneration(id);
            if (t.generation == 0) revert UnknownType();
            t.category = Traits.Category.Item;
            t.variant = id;
        }
    }
}

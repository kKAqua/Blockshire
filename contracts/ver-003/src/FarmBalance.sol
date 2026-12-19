// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {GenesisPlan} from "./GenesisPlan.sol";
import {FarmRules} from "./FarmRules.sol";

interface IFarmOwner {
    function owner() external view returns (address);
}

/// @notice Per-world tuning. GenesisPlan is always the unmodified launch record.
/// New beds and empty pens copy their terms when occupied. The admin may never
/// change an item's identity or take a habitat away from a held seed or animal.
contract FarmBalance {
    bytes16 public constant DEFAULT_WATER = hex"01010202020302010203030302030202";
    IFarmOwner public immutable home;
    GenesisPlan private immutable plan;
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

    constructor(GenesisPlan source) {
        home = IFarmOwner(msg.sender);
        plan = source;
    }

    modifier checked(uint64 expected) {
        if (msg.sender != home.owner()) revert Unauthorized();
        if (expected != balanceRevision) revert StaleRevision();
        ++balanceRevision;
        _;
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
        return (uint64((uint256(c.baseBlocks) * factor + 9) / 10), water, factor, c.units);
    }

    function _region(uint256 base, uint8 factor, uint8 initial, uint256 thirst) private pure {
        if ((factor == 0) != (initial == 0)) revert InvalidTerms();
        if (factor == 0) return;
        uint256 ticks = (base * factor + 9) / 10;
        if (ticks < 900 || ticks > 1_944_000 || ticks * 3 * thirst > FarmRules.TROUGH_CAPACITY * 4 / 5) {
            revert InvalidTerms();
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
        _region(spec.baseBlocks, spec.plains, initial.plains, 0);
        _region(spec.baseBlocks, spec.coast, initial.coast, 0);
        _region(spec.baseBlocks, spec.highlands, initial.highlands, 0);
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
        _region(spec.blocks, spec.plains, initial.plains, thirst);
        _region(spec.blocks, spec.coast, initial.coast, thirst);
        _region(spec.blocks, spec.highlands, initial.highlands, thirst);
        livestock[id] = AnimalTerms(spec, thirst, units);
        emit BreedRuleChanged(id, balanceRevision, spec, thirst, units);
    }
}

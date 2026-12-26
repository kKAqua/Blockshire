// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMetadataHome} from "./MetadataNotification.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {FarmRules} from "./FarmRules.sol";

interface IMinimumWear {
    function minimumDurability(uint256 tool) external view returns (uint256);
}

interface IItemHome {
    function balanceRules() external view returns (IMinimumWear);
    function owner() external view returns (address);
    function plan() external view returns (GenesisPlan);
}

/// @notice Live tool and recipe terms. Changing a price or a tool must never
/// rewrite the signed genesis plan. Callers quote one revision for all edits.
abstract contract ItemBalance {
    function _itemHome() internal view virtual returns (IItemHome);
    uint64 public itemRevision;
    mapping(uint256 => uint16) private effects; // Stored plus one, allowing explicit zero.
    mapping(uint256 => GenesisPlan.Tool) private fills;
    mapping(uint256 => uint32) private points;
    mapping(uint256 => uint16) public materialCost;

    error InvalidItemRule();
    error StaleItemRule();
    error NotItemOwner();

    event EffectSet(uint256 indexed id, uint16 bps, uint64 revision);
    event FillSet(uint256 indexed id, uint16 costBps, uint8 uses, uint64 revision);
    event DurabilitySet(uint256 indexed id, uint32 points, uint64 revision);
    event MaterialSet(uint256 indexed input, uint16 amount, uint64 revision);

    constructor() {
        materialCost[4000] = 2;
        materialCost[4004] = 1;
        materialCost[6000] = 2;
        materialCost[6001] = 1;
    }

    function _advanceItem(uint64 expected) private returns (uint64) {
        if (msg.sender != _itemHome().owner()) revert NotItemOwner();
        if (expected != itemRevision) revert StaleItemRule();
        return ++itemRevision;
    }

    function _termsChanged(uint256 id) private {
        IMetadataHome(address(_itemHome())).animalAppraisal().refresh(5, id);
    }

    function effectBps(uint256 id) external view returns (uint16) {
        uint16 value = effects[id];
        if (value != 0) return value - 1;
        GenesisPlan plan = _itemHome().plan();
        if (id == 7000) return plan.fertilizerBps();
        if (id == 7001) return plan.feedBps();
        if (id == 7002) return plan.wateringBps();
        revert InvalidItemRule();
    }

    function setEffectBps(uint256 id, uint16 bps, uint64 expectedRevision) external {
        uint64 revision = _advanceItem(expectedRevision);
        if (id < 7000 || id > 7002 || bps > 10000 || (id == 7001 && bps == 10000)) revert InvalidItemRule();
        effects[id] = bps + 1;
        emit EffectSet(id, bps, revision);
        _termsChanged(id);
    }

    function fill(uint256 id) external view returns (uint16 costBps, uint8 uses) {
        GenesisPlan.Tool storage t = fills[id];
        if (t.uses == 0) return _itemHome().plan().fill(id);
        return (t.costBps, t.uses);
    }

    function setFill(uint256 id, uint16 costBps, uint8 uses, uint64 expectedRevision) external {
        uint64 revision = _advanceItem(expectedRevision);
        if (id == 7002 ? (uses < 3 || uses > 30) : (id != 7003 || uses == 0 || uses > 10)) revert InvalidItemRule();
        // Charge exactly for partially refilling a can.
        if (costBps == 0 || costBps > 10000 || uint256(FarmRules.REFILL_BLOCKS) * costBps % (10000 * uint256(uses)) != 0) {
            revert InvalidItemRule();
        }
        fills[id] = GenesisPlan.Tool(costBps, uses);
        emit FillSet(id, costBps, uses, revision);
        _termsChanged(id);
    }

    /// @return Human-readable points. One normal use costs one point.
    function durability(uint256 id) external view returns (uint32) {
        if (id < 7002 || id > 7006) revert InvalidItemRule();
        uint32 value = points[id];
        return value != 0 ? value : id == 7005 ? 1 : 100;
    }

    function setDurability(uint256 id, uint32 value, uint64 expectedRevision) external {
        uint64 revision = _advanceItem(expectedRevision);
        if (id < 7002 || id > 7006 || value == 0 || value > 10000 || (id == 7004 && value < 55)) {
            revert InvalidItemRule();
        }
        if (value < _itemHome().balanceRules().minimumDurability(id)) revert InvalidItemRule();
        points[id] = value;
        emit DurabilitySet(id, value, revision);
        _termsChanged(id);
    }

    /// @notice Crops produce feed, animal products produce fertilizer. Zero disables the input.
    function setMaterialCost(uint256 input, uint16 amount, uint64 expectedRevision) external {
        uint64 revision = _advanceItem(expectedRevision);
        if (!(input >= 4000 && input <= 4015 || input >= 6000 && input <= 6010)) revert InvalidItemRule();
        materialCost[input] = amount;
        emit MaterialSet(input, amount, revision);
    }
}

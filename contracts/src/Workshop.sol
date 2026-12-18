// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Homestead} from "./Homestead.sol";
import {FarmRules} from "./FarmRules.sol";

/// @notice Per-player production resources. A single immutable ranch owns animal hooks.
/// Water is a gameplay balance, never a transferable asset or a mintable token.
contract Workshop is ReentrancyGuard {
    Homestead public immutable home;
    GenesisPlan public immutable plan;
    address public immutable ranch = msg.sender;
    uint256 public constant WELL_CAPACITY = FarmRules.REFILL_BLOCKS;
    uint256 public constant TROUGH_CAPACITY = FarmRules.TROUGH_CAPACITY;
    uint256 public constant CAN = 7002;
    uint256 public constant BUCKET = 7003;

    struct Well {
        uint256 spent;
        uint256 checkpoint;
    }

    struct Charge {
        uint256 uses;
        uint256 version;
    }

    struct Trough {
        uint256 level;
        uint256 checkpoint;
        uint256 rate;
    }
    mapping(address => Well) private wells;
    mapping(address => mapping(uint256 => Charge)) private charges;
    mapping(address => mapping(uint8 => Trough)) private troughs;
    mapping(address => mapping(uint256 => bool)) public claimed;
    error Forbidden();
    error InvalidRecipe();
    error AlreadyClaimed();
    error UnavailableTool();
    error LowWater();
    error InvalidPen();
    event Crafted(address indexed player, uint256 indexed output, uint256 input, uint256 amount);
    event ToolClaimed(address indexed player, uint256 indexed tool);
    event Filled(address indexed player, uint256 indexed tool, uint256 cost, uint256 uses);
    event WaterUsed(address indexed player, uint256 indexed tool, uint256 remaining);
    event TroughChanged(address indexed player, uint8 indexed pen, uint256 level, uint256 rate);
    event Boosted(address indexed player, uint8 indexed pen, uint8 indexed position, uint256 duration);

    constructor(Homestead farm) {
        home = farm;
        plan = farm.plan();
    }
    modifier playing() {
        if (!home.canPlay(msg.sender) || address(home.wildlife()) != ranch) revert Forbidden();
        _;
    }
    modifier onlyRanch() {
        if (msg.sender != ranch) revert Forbidden();
        _;
    }

    /// @notice Each permitted input is consumed in full to produce exactly one item.
    function recipe(uint256 input) public pure returns (uint256 output, uint256 amount) {
        if (input == 6000) return (7000, 2);
        if (input == 6001) return (7000, 1);
        if (input == 4000) return (7001, 2);
        if (input == 4004) return (7001, 1);
        revert InvalidRecipe();
    }

    function craft(uint256 input) external playing nonReentrant {
        (uint256 output, uint256 amount) = recipe(input);
        home.makeSupply(msg.sender, output, input, amount);
        emit Crafted(msg.sender, output, input, amount);
    }

    function claimTool(uint256 id) external nonReentrant {
        if (!home.admission().active(msg.sender) || (id != CAN && id != BUCKET)) revert Forbidden();
        if (claimed[msg.sender][id]) revert AlreadyClaimed();
        claimed[msg.sender][id] = true;
        home.makeSupply(msg.sender, id, 0, 0);
        emit ToolClaimed(msg.sender, id);
    }

    function wellLevel(address player) public view returns (uint256) {
        Well memory w = wells[player];
        uint256 elapsed = block.number - w.checkpoint;
        return elapsed >= w.spent ? WELL_CAPACITY : WELL_CAPACITY - w.spent + elapsed;
    }

    /// @dev One active fill per tool type per wallet. An outgoing transfer voids
    /// the fill even if a tool of the same type is acquired in the same block.
    function usesLeft(address player, uint256 id) public view returns (uint256) {
        Charge memory c = charges[player][id];
        if (c.uses == 0 || home.items().outflow(player, id) != c.version || home.items().balanceOf(player, id) == 0) {
            return 0;
        }
        return c.uses;
    }

    function drawWater(uint256 id) external playing nonReentrant {
        (uint256 bps, uint256 uses) = plan.fill(id);
        if (home.items().balanceOf(msg.sender, id) == 0 || usesLeft(msg.sender, id) != 0) revert UnavailableTool();
        uint256 level = wellLevel(msg.sender);
        uint256 cost = WELL_CAPACITY * bps / 10000;
        if (level < cost) revert LowWater();
        wells[msg.sender] = Well(WELL_CAPACITY - level + cost, block.number);
        charges[msg.sender][id] = Charge(uses, home.items().outflow(msg.sender, id));
        emit Filled(msg.sender, id, cost, uses);
    }

    // 100 uses at full cost. Maintenance never consumes the reusable ERC-1155.
    uint256 public constant DURABILITY = 1000000;
    mapping(address => mapping(uint256 => uint256)) public wear;
    error MaintenanceDue();
    event WearChanged(address indexed player, uint256 indexed tool, uint256 spent);

    function serviceTool(uint256 id) external playing nonReentrant {
        if (wear[msg.sender][id] == 0 || home.items().balanceOf(msg.sender, id) == 0) revert UnavailableTool();
        delete wear[msg.sender][id];
        emit WearChanged(msg.sender, id, 0);
    }

    function _spend(address player, uint256 id) private {
        if (usesLeft(player, id) == 0) revert UnavailableTool();
        uint256 spent = wear[player][id] + home.talentLogic().wear(player);
        if (spent > DURABILITY) revert MaintenanceDue();
        wear[player][id] = spent;
        emit WearChanged(player, id, spent);
        emit WaterUsed(player, id, --charges[player][id].uses);
    }

    function spendWater(address player) external {
        if (msg.sender != address(home)) revert Forbidden();
        _spend(player, CAN);
    }

    /// @return level Remaining volume, with no rounding loss on frequent changes.
    /// @return rate Total units spent per block by this pen's current occupants.
    function trough(address player, uint8 pen) public view returns (uint256 level, uint256 rate) {
        if (pen >= 3) revert InvalidPen();
        Trough memory t = troughs[player][pen];
        uint256 spent = (block.number - t.checkpoint) * t.rate;
        return (spent >= t.level ? 0 : t.level - spent, t.rate);
    }

    function _save(address player, uint8 pen, uint256 level, uint256 rate) private {
        troughs[player][pen] = Trough(level, block.number, rate);
        emit TroughChanged(player, pen, level, rate);
    }

    function fillTrough(uint8 pen) external playing nonReentrant {
        (uint256 level, uint256 rate) = trough(msg.sender, pen);
        if (level == TROUGH_CAPACITY) revert LowWater();
        _spend(msg.sender, BUCKET);
        _save(msg.sender, pen, TROUGH_CAPACITY, rate);
    }

    /// @dev Settle the old population before changing its consumption rate.
    function resize(address player, uint8 pen, uint8 breed, uint8 count) external onlyRanch {
        (uint256 level,) = trough(player, pen);
        _save(player, pen, level, uint256(count) * plan.thirst(breed));
    }

    /// @dev Require coverage for a full pen until maturity, even if two more
    /// animals move in. This guarantees a started cycle without retroactive loss.
    function production(address player, uint8 pen, uint8 position, uint8 breed, uint256 duration, bool boost)
        external
        onlyRanch
        returns (uint256)
    {
        if (home.attributes().controller() == address(0)) {
            if (boost) revert Forbidden();
            return duration;
        }
        if (boost) duration = (duration * (10000 - plan.feedBps()) + 9999) / 10000;
        (uint256 level,) = trough(player, pen);
        if (level < duration * 3 * plan.thirst(breed)) revert LowWater();
        if (boost) {
            home.consumeFeed(player);
            emit Boosted(player, pen, position, duration);
        }
        return duration;
    }
}

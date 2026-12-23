// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IRoundAccess} from "./IRoundAccess.sol";

import {GenesisPlan} from "./GenesisPlan.sol";

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ITraitReader} from "./Traits.sol";

interface ITavernRound is ITraitReader {
    function homestead() external view returns (ITavernHome);
    function active(address player) external view returns (bool);
}

interface ITavernHome {
    function plan() external view returns (GenesisPlan);
    function epochBlock() external view returns (uint256);
    function BLOCKS_PER_DAY() external view returns (uint32);
    function farmGoods() external view returns (address);
    function items() external view returns (address);
}

interface ITavernGoods {
    function burnForTavern(address player, uint256 id, uint256 units) external;
}

/// @notice Compiled into this round's SEED. The only two input collections are fixed by Homestead.
/// No keeper builds the board, no admin chooses its targets, and the store has no mint role.
abstract contract Tavern is ReentrancyGuard {
    address public issuer; // assigned once in the constructor, no setter

    struct Request {
        address asset;
        uint256 item;
        uint256 units;
        uint256 reward;
    }

    struct Candidate {
        address asset;
        uint64 firstBlock;
        uint16 difficulty;
        uint8 initialRarity;
        uint256 item;
        // Each threshold is written once. Height + 1 keeps a zero sentinel even at genesis.
        uint64 reached2;
        uint64 reached10;
        uint64 reached100;
    }

    struct Deliveries {
        uint256 day;
        uint8 mask;
    }

    Candidate[] public candidates;
    mapping(address => mapping(uint256 => uint256)) public candidateIndex; // one-based
    mapping(address => Deliveries) private deliveries;

    error NotInventory();
    error Inactive();
    error InvalidRequest();
    error AlreadyDelivered();
    event Delivered(
        address indexed player,
        uint256 indexed day,
        uint8 indexed slot,
        address asset,
        uint256 item,
        uint256 units,
        uint256 reward
    );

    constructor(address game) {
        issuer = game;
    }

    function candidateCount() external view returns (uint256) {
        return candidates.length;
    }

    /// @dev Primary seed and animal purchases use one fifth of the base cost, rounded down.
    /// Other weights account for production time, input costs and habitat restrictions.
    function _difficulty(address asset, uint256 id, bool tools) private view returns (uint16) {
        if (tools) {
            if (id <= 7006) {
                uint16[7] memory station = [uint16(8), 6, 15, 24, 24, 16, 4];
                return station[id - 7000];
            }
            uint32 gen = ITavernRound(issuer).assetTraits(asset, id).generation;
            return gen >= 15 ? 100 : 25 + 5 * uint16(gen);
        }
        if (id < 4000) {
            return ITavernRound(issuer).homestead().plan().crop(uint8(id - 3000)).seedCost / 5;
        }
        if (id < 5000) {
            uint16[16] memory crops = [uint16(3), 6, 9, 15, 36, 120, 100, 8, 12, 16, 55, 36, 17, 23, 26, 26];
            return crops[id - 4000];
        }
        if (id < 6000) {
            return ITavernRound(issuer).homestead().plan().breed(uint8(id - 5000)).cost / 5;
        }
        uint16[11] memory produce = [uint16(3), 18, 5, 14, 4, 105, 18, 16, 13, 45, 60];
        return produce[id - 6000];
    }

    /// @dev Called by Inventory.issue on first issuance and each cumulative threshold crossing.
    /// Reverted receipts roll back this index too. Transfers and burns do not add designs.
    function recordIssue(uint256 item, uint256 total) external {
        if (IRoundAccess(issuer).npcBoard() != address(0)) return;
        ITavernHome home = ITavernRound(issuer).homestead();
        bool tools = msg.sender == home.items();
        if (!tools && msg.sender != home.farmGoods()) revert NotInventory();
        uint256 index = candidateIndex[msg.sender][item];
        if (index == 0) {
            uint8 rarity = total >= 100 ? 1 : total >= 10 ? 2 : total >= 2 ? 3 : 4;
            candidates.push(
                Candidate(
                    msg.sender,
                    SafeCast.toUint64(block.number),
                    _difficulty(msg.sender, item, tools),
                    rarity,
                    item,
                    0,
                    0,
                    0
                )
            );
            index = candidates.length;
            candidateIndex[msg.sender][item] = index;
        }
        Candidate storage c = candidates[index - 1];
        uint64 mark = SafeCast.toUint64(block.number + 1);
        if (total >= 2 && c.reached2 == 0) c.reached2 = mark;
        if (total >= 10 && c.reached10 == 0) c.reached10 = mark;
        if (total >= 100 && c.reached100 == 0) c.reached100 = mark;
    }

    /// @dev Read the last cumulative issuance band strictly before dawn. When filling a
    /// vacant launch slot the very first mint fixes that day's rarity, even within one block.
    function _rarity(Candidate storage c, uint256 dawn) private view returns (uint256) {
        if (c.firstBlock >= dawn) return c.initialRarity;
        if (c.reached100 != 0 && c.reached100 <= dawn) return 1;
        if (c.reached10 != 0 && c.reached10 <= dawn) return 2;
        if (c.reached2 != 0 && c.reached2 <= dawn) return 3;
        return 4;
    }

    // Binary search the first-mint log, never enumerate all items during a transaction.
    function _priorCount(uint256 dawn) private view returns (uint256 lo) {
        uint256 hi = candidates.length;
        while (lo < hi) {
            uint256 m = lo + (hi - lo) / 2;
            if (candidates[m].firstBlock < dawn) lo = m + 1;
            else hi = m;
        }
    }

    function _today() private view returns (uint256 day, uint256 dawn, uint256 refresh) {
        ITavernHome home = ITavernRound(issuer).homestead();
        uint256 epoch = home.epochBlock();
        uint256 length = home.BLOCKS_PER_DAY();
        day = (block.number - epoch) / length;
        dawn = epoch + day * length;
        refresh = dawn + length;
    }

    /// @dev Public schedule, keyed by round and day. Sample without replacement by skipping
    /// the (at most two) previously selected indices, ordered from smallest to largest.
    function _board(uint256 dawn) private view returns (Request[3] memory requests) {
        uint256 n = _priorCount(dawn);
        uint256[3] memory used;
        for (uint8 slot; slot < 3 && slot < candidates.length; ++slot) {
            uint256 roll = uint256(keccak256(abi.encode(block.chainid, address(this), dawn, slot)));
            uint256 index = slot;
            if (slot < n) {
                index = roll % (n - slot);
                for (uint8 j; j < slot; ++j) {
                    if (index >= used[j]) ++index;
                }
                used[slot] = index;
                if (slot == 1 && used[1] < used[0]) (used[1], used[0]) = (used[0], used[1]);
            }
            Candidate storage c = candidates[index];
            uint256 rarity = _rarity(c, dawn);
            uint256 score = c.difficulty * rarity;
            uint256 limit = score >= 100 ? 1 : score >= 20 ? 2 : 4;
            if (5 - rarity < limit) limit = 5 - rarity;
            uint256 units = 1 + (roll >> 64) % limit;
            // The legacy board also settles in whole SEED. Tiny configured
            // base costs may round to zero when converted to difficulty.
            uint256 reward = (score == 0 ? 1 : score) * 1 ether;
            requests[slot] = Request(c.asset, c.item, units, reward);
        }
    }

    function tavernBoard(address account)
        external
        view
        returns (uint256 day, uint256 refreshBlock, uint8 completedMask, Request[3] memory requests)
    {
        if (IRoundAccess(issuer).npcBoard() != address(0)) revert InvalidRequest();
        uint256 dawn;
        (day, dawn, refreshBlock) = _today();
        Deliveries storage done = deliveries[account];
        if (done.day == day) completedMask = done.mask;
        requests = _board(dawn);
    }

    function deliver(uint256 expectedDay, uint8 slot) external nonReentrant {
        if (IRoundAccess(issuer).npcBoard() != address(0)) revert InvalidRequest();
        if (!ITavernRound(issuer).active(msg.sender)) revert Inactive();
        (uint256 day, uint256 dawn,) = _today();
        if (expectedDay != day || slot >= 3) revert InvalidRequest();
        Deliveries storage done = deliveries[msg.sender];
        uint8 mask = done.day == day ? done.mask : 0;
        uint8 bit = uint8(1) << slot;
        if (mask & bit != 0) revert AlreadyDelivered();
        Request memory r = _board(dawn)[slot];
        if (r.asset == address(0)) revert InvalidRequest();
        done.day = day;
        done.mask = mask | bit;
        ITavernGoods(r.asset).burnForTavern(msg.sender, r.item, r.units);
        _reward(msg.sender, r.reward);
        emit Delivered(msg.sender, day, slot, r.asset, r.item, r.units, r.reward);
    }

    function _reward(address player, uint256 amount) internal virtual;
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @notice Settlement math used by MonetaryPolicy. Trade and fiscal amounts are in 0.01 SEED.
/// @dev All commodity amounts are item counts. Daily issuance limits use whole SEED.
/// An adapter must read actual token balances and exclude any sub-coin remainder
/// before quoting. A quote confers no ability to mint, burn, withdraw or transfer.
library NextEconomy {
    uint256 private constant BPS = 10_000;

    error InvalidPolicy();
    error InvalidTrade();
    error DayAlreadySettled();

    enum Side { PlayerSells, PlayerBuys }

    struct Pool {
        uint128 stock;
        uint128 seed;
    }

    struct Trade {
        Pool afterTrade;
        uint256 gross;
        uint256 tax;
        uint256 playerAmount;
    }

    /// @dev Both legs round in favour of the pool. Treasury receives the tax once
    /// per fill, outside the pool. A fill must be executed against fresh reserves
    /// with a player-specified minimum credit or maximum debit.
    function quote(Pool memory pool, Side side, uint128 quantity, uint16 taxBps)
        internal pure returns (Trade memory t)
    {
        uint256 x = pool.stock;
        uint256 y = pool.seed;
        if (taxBps >= BPS) revert InvalidPolicy();
        if (x == 0 || y == 0 || quantity == 0) revert InvalidTrade();
        // All terms start as uint128. Even y * quantity + y is < 2**256.
        // The buy branch checks x > quantity. On sells, gross < y. Check both
        // reserves again before calculating tax, which is bounded by gross.
        unchecked {
            if (side == Side.PlayerBuys) {
                if (quantity >= x) revert InvalidTrade();
                x -= quantity;
                t.gross = Math.ceilDiv(y * quantity, x);
                y += t.gross;
            } else {
                x += quantity;
                t.gross = y * quantity / x;
                y -= t.gross;
            }
            if (x > type(uint128).max || y > type(uint128).max) revert InvalidTrade();
            t.afterTrade = Pool(uint128(x), uint128(y));
            t.tax = Math.ceilDiv(t.gross * taxBps, BPS);
            if (side == Side.PlayerBuys) {
                t.playerAmount = t.gross + t.tax;
            } else {
                if (t.gross <= t.tax) revert InvalidTrade();
                t.playerAmount = t.gross - t.tax;
            }
        }
    }

    /// @dev Use disjoint encumbrances. Pool liquidity and player custody must
    /// never be included in the free treasury balance. Fail closed on a deficit.
    function withdrawable(uint256 balance, uint256 committed, uint256 reserved)
        internal pure returns (uint256)
    {
        if (balance <= committed) return 0;
        uint256 available = balance - committed;
        return available > reserved ? available - reserved : 0;
    }

    struct Budget {
        uint256 liquidity;
        uint256 publicSpending;
        uint256 reserve;
        uint256 operations;
        uint256 burn;
        uint256 remainder;
    }

    /// @dev Only unallocated SEED receipts enter here. USDC and NFTs stay separate.
    /// Reconcile actual totalSupply before and after burning the burn allocation.
    /// Neither a transfer nor a treasury withdrawal is a supply reduction.
    function allocate(uint128 receipts, uint16[5] memory weights) internal pure returns (Budget memory b) {
        // A sum of five uint16s fits. The validated weights total BPS, so
        // the sum of the five rounded-down allocations cannot exceed receipts.
        unchecked {
            uint256 sum;
            for (uint256 i; i < weights.length; ++i) sum += weights[i];
            if (sum != BPS) revert InvalidPolicy();
            uint256 amount = receipts;
            b.liquidity = amount * weights[0] / BPS;
            b.publicSpending = amount * weights[1] / BPS;
            b.reserve = amount * weights[2] / BPS;
            b.operations = amount * weights[3] / BPS;
            b.burn = amount * weights[4] / BPS;
            b.remainder = amount - b.liquidity - b.publicSpending - b.reserve - b.operations - b.burn;
        }
    }

    struct Policy {
        uint128 cap;
        uint128 dailyLimit;
        uint16 rateBps;
    }

    /// @dev The adapter must atomically persist the returned UTC day, including
    /// on days with zero release. Never multiply by elapsed days. Use supply
    /// before today's allocation so a burn cannot trigger immediate reissuance.
    function dailyRelease(
        Policy memory policy, uint128 supply, uint16 activityBps, uint256 timestamp, uint256 lastDay
    ) internal pure returns (uint256 day, uint256 amount) {
        day = timestamp / 1 days;
        if (day <= lastDay) revert DayAlreadySettled();
        amount = _release(policy, supply, activityBps, BPS);
    }

    function _release(Policy memory p, uint128 supply, uint16 activityBps, uint256 factorBps)
        private pure returns (uint256)
    {
        if (p.cap == 0 || supply > p.cap || p.rateBps > BPS || activityBps > BPS) revert InvalidPolicy();
        // Room is nonnegative and at most uint128. The only callers supply
        // BPS or sqrt(BPS**3 / positive CPI) <= 1e6. Product fits in 175 bits.
        unchecked {
            uint256 room = p.cap - supply;
            uint256 target = room * p.rateBps * activityBps * factorBps / (BPS ** 3);
            return Math.min(target, Math.min(room, p.dailyLimit));
        }
    }

    struct PriceSample {
        uint128 mean;
        uint128 baseline;
        uint16 weightBps;
    }

    /// @dev Each mean and baseline pair must share the same price scale. Supply
    /// finalized multi-day observations, never manipulable spot quotes.
    /// 10,000 means unchanged prices. Zero indicates no usable observation.
    function priceIndex(PriceSample[] memory samples) internal pure returns (uint256 index) {
        uint256 sum;
        bool missing;
        for (uint256 i; i < samples.length; ++i) {
            PriceSample memory s = samples[i];
            sum += s.weightBps;
            if (s.weightBps == 0) continue;
            if (s.baseline == 0 || s.mean == 0) missing = true;
            else index += uint256(s.weightBps) * s.mean / s.baseline;
        }
        if (sum != BPS) revert InvalidPolicy();
        if (missing) return 0;
        // The output can exceed uint128 for very small nonzero base prices.
    }

    /// @notice Observation only. dailyRelease has no CPI input.
    function shadowRelease(Policy memory policy, uint128 supply, uint16 activityBps, uint256 cpiBps)
        internal pure returns (bool available, uint256 projection)
    {
        if (cpiBps == 0) return (false, 0);
        uint256 factorBps = Math.sqrt(BPS ** 3 / cpiBps);
        return (true, _release(policy, supply, activityBps, factorBps));
    }

    /// @dev Apply to free market inventory only. Preserve at least one unit.
    function consumption(uint128 stock, uint128 floor, uint64 population, uint64 perPersonBps, uint64 seasonBps)
        internal pure returns (uint256)
    {
        if (floor == 0) revert InvalidPolicy();
        if (stock <= floor) return 0;
        uint256 demand = uint256(population) * perPersonBps * seasonBps / (BPS ** 2);
        return Math.min(stock - floor, demand);
    }
}

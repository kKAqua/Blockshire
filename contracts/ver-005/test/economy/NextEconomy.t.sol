// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {NextEconomy as Rules} from "../../src/economy/NextEconomy.sol";

/// Shared examples with tools/toolbox/economy.test.mjs. These fixture amounts
/// exercise the candidate equations without selecting production parameters.
contract NextEconomyTest {
    function testBuyAndSellUseOneTaxAndConservativeSettlement() external pure {
        Rules.Pool memory original = Rules.Pool(1000, 4000);
        Rules.Trade memory buy = Rules.quote(original, Rules.Side.PlayerBuys, 100, 100);
        assert(buy.gross == 445 && buy.tax == 5 && buy.playerAmount == 450);
        assert(buy.afterTrade.stock == 900 && buy.afterTrade.seed == 4445);
        Rules.Trade memory sale = Rules.quote(original, Rules.Side.PlayerSells, 100, 100);
        assert(sale.gross == 363 && sale.tax == 4 && sale.playerAmount == 359);
        assert(sale.afterTrade.stock == 1100 && sale.afterTrade.seed == 3637);
        assert(sale.playerAmount + sale.tax + sale.afterTrade.seed == original.seed);
    }

    function testFuzzRoundTripNeverCreatesCoins(uint64 seed, uint64 count, uint64 size, uint16 tax) external pure {
        // Repurchase the exact sold quantity. Keep the initial sale executable.
        Rules.Pool memory p = Rules.Pool(uint128(count) + 1, uint128(seed) + 1);
        uint128 q = uint128(size) + 1;
        uint16 bps = tax % 10_000;
        uint256 gross = uint256(p.seed) * q / (p.stock + q);
        if (gross * (10_000 - bps) < 10_000) return;
        Rules.Trade memory sale = Rules.quote(p, Rules.Side.PlayerSells, q, bps);
        Rules.Trade memory buy = Rules.quote(sale.afterTrade, Rules.Side.PlayerBuys, q, bps);
        assert(uint256(sale.afterTrade.seed) * sale.afterTrade.stock >= uint256(p.seed) * p.stock);
        assert(buy.afterTrade.stock == p.stock && buy.afterTrade.seed >= p.seed);
        assert(buy.playerAmount >= sale.playerAmount);
    }

    function testBudgetAndProtectedBalances() external pure {
        Rules.Budget memory b = Rules.allocate(10_000, [uint16(3500), 2000, 1500, 2000, 1000]);
        assert(b.liquidity == 3500 && b.publicSpending == 2000 && b.reserve == 1500);
        assert(b.operations == 2000 && b.burn == 1000 && b.remainder == 0);
        assert(Rules.withdrawable(1000, 150, 750) == 100);
        assert(Rules.withdrawable(1000, 1500, 0) == 0);
        assert(Rules.withdrawable(1000, 250, 800) == 0);
        assert(Rules.withdrawable(type(uint256).max, 1, type(uint256).max) == 0);
    }

    function testFuzzBudgetConservesEveryWholeCoin(uint128 receipts) external pure {
        Rules.Budget memory b = Rules.allocate(receipts, [uint16(3500), 2000, 1500, 2000, 1000]);
        assert(b.liquidity + b.publicSpending + b.reserve + b.operations + b.burn + b.remainder == receipts);
        assert(b.remainder < 5);
    }

    function testBurnOnlyReopensHeadroomAndMissedDaysDoNotAccumulate() external pure {
        Rules.Policy memory policy = Rules.Policy(160_000, 200, 10);
        (uint256 day, uint256 amount) = Rules.dailyRelease(policy, 160_000, 10_000, 2 days, 1);
        assert(day == 2 && amount == 0);
        Rules.Budget memory b = Rules.allocate(10_000, [uint16(3500), 2000, 1500, 2000, 1000]);
        uint128 postBurnSupply = uint128(160_000 - b.burn);
        (uint256 later, uint256 next) = Rules.dailyRelease(policy, postBurnSupply, 10_000, 17 days, day);
        assert(later == 17 && next == 1);
        (, uint256 inactive) = Rules.dailyRelease(policy, 32_000, 0, 18 days, later);
        assert(inactive == 0);
    }

    function testCPIIsObservationOnly() external pure {
        Rules.PriceSample[] memory samples = new Rules.PriceSample[](2);
        samples[0] = Rules.PriceSample(11, 10, 6000);
        samples[1] = Rules.PriceSample(8, 10, 4000);
        assert(Rules.priceIndex(samples) == 9800);
        samples[1].mean = 0;
        Rules.Policy memory policy = Rules.Policy(160_000, 200, 10);
        (bool missing, uint256 none) = Rules.shadowRelease(policy, 32_000, 10_000, Rules.priceIndex(samples));
        assert(!missing && none == 0);
        (bool available, uint256 projected) = Rules.shadowRelease(policy, 32_000, 10_000, 2500);
        assert(available && projected == 200);
        (, uint256 actual) = Rules.dailyRelease(policy, 32_000, 10_000, 5 days, 4);
        assert(actual == 128);
        (, uint256 half) = Rules.dailyRelease(policy, 32_000, 5000, 5 days, 4);
        assert(half == 64);
    }

    function testBasketHandlesThinOrMissingBaselines() external pure {
        Rules.PriceSample[] memory samples = new Rules.PriceSample[](2);
        samples[0] = Rules.PriceSample(type(uint128).max, 1, 10_000);
        assert(Rules.priceIndex(samples) == uint256(type(uint128).max) * 10_000);
        samples[0].baseline = 0;
        assert(Rules.priceIndex(samples) == 0);
    }

    function testFuzzReleaseCeilings(uint128 room, uint16 activity, uint16 rate, uint128 limit) external pure {
        Rules.Policy memory policy = Rules.Policy(type(uint128).max, limit, rate % 10_001);
        uint128 supply = policy.cap - room;
        (, uint256 amount) = Rules.dailyRelease(policy, supply, activity % 10_001, 2 days, 1);
        assert(amount <= room && amount <= limit);
        (, uint256 shadow) = Rules.shadowRelease(policy, supply, activity % 10_001, 1);
        assert(shadow <= room && shadow <= limit);
    }

    function testConsumptionHonorsInventoryReserve() external pure {
        assert(Rules.consumption(10, 1, 4, 5000, 15_000) == 3);
        assert(Rules.consumption(10, 8, 4, 5000, 15_000) == 2);
        assert(Rules.consumption(1, 1, 4, 5000, 15_000) == 0);
    }

    function testRejectsInvalidInputs() external view {
        for (uint8 i; i < 8; ++i) {
            (bool ok, bytes memory reason) = address(this).staticcall(abi.encodeCall(this.invalid, (i)));
            bytes4 expected = i < 4 ? Rules.InvalidTrade.selector :
                i == 4 ? Rules.DayAlreadySettled.selector : Rules.InvalidPolicy.selector;
            assert(!ok && bytes4(reason) == expected);
        }
    }

    function invalid(uint8 i) external pure {
        Rules.Pool memory pool = Rules.Pool(10, 10);
        if (i == 0) Rules.quote(pool, Rules.Side.PlayerBuys, 10, 0);
        if (i == 1) Rules.quote(pool, Rules.Side.PlayerSells, 0, 0);
        if (i == 2) Rules.quote(pool, Rules.Side.PlayerSells, 1, 0);
        if (i == 3) Rules.quote(pool, Rules.Side.PlayerSells, 2, 1);
        if (i == 4) Rules.dailyRelease(Rules.Policy(100, 10, 10), 20, 100, 2 days + 3600, 2);
        if (i == 5) Rules.allocate(100, [uint16(1000), 5000, 2000, 2000, 1]);
        if (i == 6) Rules.dailyRelease(Rules.Policy(100, 10, 10), 101, 100, 2 days, 1);
        if (i == 7) Rules.quote(pool, Rules.Side.PlayerBuys, 1, 10_000);
    }
}

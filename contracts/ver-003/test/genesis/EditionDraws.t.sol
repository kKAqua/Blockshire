// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {DrawPool} from "../../src/DrawPool.sol";
import {Traits} from "../../src/Traits.sol";

contract EditionDrawsTest is FarmScenario {
    AttributeRegistry private reg;
    Traits.Category private constant FARM = Traits.Category.Farm;
    AssetRegistry.Kind private constant KIND = AssetRegistry.Kind.Farm;

    function setUp() public override {
        super.setUp();
        reg = game.attributes();
    }

    function _add(uint32 gen, uint64 weight) private returns (uint256 id) {
        id = home.registerProperty(KIND, gen, AssetRegistry.Climate.Plains);
        reg.addDrawWeight(FARM, gen, id, weight);
    }

    function testSecondAndThirdGenerationDifferentLimits() public {
        assert(reg.openDrawSeries(FARM, address(this), 5, 8) == 2);
        for (uint64 i = 0; i < 5; ++i) {
            assert(_add(2, i + 1) == 3 + i);
        }
        for (uint64 i = 0; i < 8; ++i) {
            uint256 id = reg.reserveDraw(FARM, 2, 0);
            // Four identical rolls followed by four forced discoveries.
            assert(id == (i < 4 ? 3 : i));
            if (i != 7) home.issueProperty(ALICE, KIND, id);
        }
        (uint64 limit, uint64 configured, uint64 resolved, uint64 distinct) = reg.drawState(FARM, 2);
        assert(limit == 8 && configured == 5 && resolved == 8 && distinct == 5);
        assert(reg.edition(FARM, 2).completed == 4);
        vm.expectRevert(DrawPool.PoolUnavailable.selector);
        reg.reserveDraw(FARM, 2, 0);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        reg.openDrawSeries(FARM, address(this), 2, 2);
        vm.expectRevert();
        home.issueProperty(address(this), KIND, 7);
        assert(reg.drawPrize(FARM, 2, 7).claimed == 0);
        home.issueProperty(BOB, KIND, 7);
        vm.expectRevert(DrawPool.NoReservation.selector);
        home.issueProperty(BOB, KIND, 7);
        assert(reg.openDrawSeries(FARM, address(this), 2, 2) == 3);
        uint256 a = _add(3, 1);
        uint256 b = _add(3, 99);
        assert(reg.reserveDraw(FARM, 3, 99) == b);
        assert(reg.reserveDraw(FARM, 3, 99) == a);
        home.issueProperty(ALICE, KIND, a);
        home.issueProperty(BOB, KIND, b);
        assert(reg.edition(FARM, 3).completed == 2 && reg.edition(FARM, 2).totalMints == 8);
        assert(reg.latest(Traits.Category.House) == 1);
    }

    function testRemainingCopiesStayWithOriginalGeneration() public {
        reg.openDrawSeries(FARM, address(this), 1, 3);
        uint256 a = _add(2, 1);
        assert(reg.reserveDraw(FARM, 2, 7) == a);
        home.issueProperty(BOB, KIND, a);
        assert(reg.openDrawSeries(FARM, address(this), 5, 12) == 3);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.closeSeries(KIND, 2);
        for (uint64 i = 0; i < 2; ++i) {
            assert(reg.reserveDraw(FARM, 2, 20) == a);
            home.issueProperty(ALICE, KIND, a);
        }
        assert(reg.edition(FARM, 2).totalMints == 3 && reg.edition(FARM, 3).completed == 0);
        home.closeSeries(KIND, 2);
        assert(reg.edition(FARM, 2).closed);
    }

    function testInvalidSetupAndReservationChecks() public {
        vm.expectRevert(DrawPool.InvalidLimit.selector);
        reg.openDrawSeries(FARM, address(this), 3, 2);
        assert(reg.latest(FARM) == 1);
        vm.expectRevert(AttributeRegistry.InvalidSeries.selector);
        reg.openDrawSeries(Traits.Category.Pet, address(this), 1, 1);
        reg.openDrawSeries(FARM, address(this), 2, 4);
        uint256 a = _add(2, 4);
        vm.expectRevert(DrawPool.InvalidWeight.selector);
        reg.addDrawWeight(FARM, 2, a, 5);
        vm.expectRevert(DrawPool.PoolUnavailable.selector);
        reg.reserveDraw(FARM, 2, 5);
        vm.expectRevert(DrawPool.NoReservation.selector);
        home.issueProperty(BOB, KIND, a);
        uint256 b = home.registerProperty(KIND, 2, AssetRegistry.Climate.Coast);
        vm.expectRevert(DrawPool.InvalidWeight.selector);
        reg.addDrawWeight(FARM, 2, b, 0);
        vm.startPrank(BOB);
        vm.expectRevert(AttributeRegistry.Unauthorized.selector);
        reg.addDrawWeight(FARM, 2, b, 7);
        vm.expectRevert(AttributeRegistry.NotDistributor.selector);
        reg.reserveDraw(FARM, 2, 1);
        vm.stopPrank();
        reg.addDrawWeight(FARM, 2, b, 7);
        assert(reg.reserveDraw(FARM, 2, 4) == b);
        vm.expectRevert(DrawPool.NoReservation.selector);
        home.issueProperty(ALICE, KIND, a);
    }
}

contract DrawPoolTest {
    using DrawPool for DrawPool.Pool;
    DrawPool.Pool private pool;

    function testTwoHundredDesignsWithDuplicateRolls() public {
        pool.init(200, 250);
        for (uint64 i = 0; i < 200; ++i) {
            pool.add(200, 1000 + i, type(uint64).max);
        }
        for (uint64 i = 0; i < 250; ++i) {
            uint256 id = pool.reserve(200, 0);
            assert(id == (i < 51 ? 1000 : 950 + i));
            pool.consume(id);
        }
        assert(pool.distinct == 200 && pool.totals.missing == 0);
    }

    // Independent linear reference for both the ordinary and coverage phases.
    function testFuzzDrawMatchesRelativeWeights(uint256 seed, uint8 n, uint8 extras) public {
        uint64 qty = uint64(n % 12) + 1;
        uint64 limit = qty + extras % 12;
        pool.init(qty, limit);
        bool[] memory seen = new bool[](qty);
        uint64[] memory weights = new uint64[](qty);
        for (uint64 i = 0; i < qty; ++i) {
            weights[i] = uint64(uint256(keccak256(abi.encode(i, seed))) % 10_000) + 1;
            pool.add(qty, i, weights[i]);
        }
        uint64 missing = qty;
        for (uint64 turn = 0; turn < limit; ++turn) {
            uint256 word = uint256(keccak256(abi.encode(seed, turn)));
            bool forced = limit - turn == missing;
            uint256 sum;
            for (uint256 i = 0; i < qty; ++i) {
                if (!forced || !seen[i]) sum += weights[i];
            }
            uint256 ticket = word % sum;
            uint256 wanted;
            for (; wanted < qty; ++wanted) {
                if (forced && seen[wanted]) continue;
                if (ticket < weights[wanted]) break;
                ticket -= weights[wanted];
            }
            assert(pool.reserve(qty, word) == wanted);
            if (!seen[wanted]) {
                seen[wanted] = true;
                --missing;
            }
            assert(pool.distinct == qty - missing);
        }
        assert(missing == 0);
    }
}

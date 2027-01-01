// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "../../src/ActionGuard.sol";
import {EconomyFixture} from "./Economy.t.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {VillageEconomy} from "../../src/VillageEconomy.sol";
import {NextEconomy as Rules} from "../../src/economy/NextEconomy.sol";

interface ISettlementTime {
    function warp(uint256) external;
    function getBlockTimestamp() external view returns (uint256);
}

/// An ERC-1155 recipient may run other code while the policy is still settling.
contract SettlementReceiver {
    MonetaryPolicy private immutable ledger;
    uint256 public checked;

    constructor(MonetaryPolicy policy) { ledger = policy; }

    function onERC1155Received(address, address from, uint256 id, uint256 units, bytes calldata)
        external returns (bytes4)
    {
        require(msg.sender == address(ledger.goods()) && from == address(ledger) && id == 4000 && units == 1);
        (bool ok, bytes memory reason) = address(ledger).call(abi.encodeCall(MonetaryPolicy.settle, ()));
        assert(!ok && reason.length == 4 && bytes4(reason) == ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        ++checked;
        return this.onERC1155Received.selector;
    }
}

/// Rehearse the real bindings. Only the time and production sources are substituted.
contract SettlementPackingTest is EconomyFixture {
    MonetaryPolicy private ledger;
    ISettlementTime private constant clock = ISettlementTime(address(uint160(uint256(keccak256("hevm cheat code")))));

    function _beforeGenesis() internal override { source.enableProductionSeed(); }
    function _gameArtifact() internal pure override returns (string memory) { return "Genesis.sol:Genesis"; }

    function _beforeOpen() internal override {
        _configureRound(1);
        ledger = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy", abi.encode(seed, shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
    }

    function testNestedSettlementBlockedButNextTradeInSameTransactionSucceeds() public {
        SettlementReceiver receiver = new SettlementReceiver(ledger);
        address buyer = address(receiver);
        _activate(buyer);
        ledger.withdrawOperations(buyer, 20 ether, "sale fixture");
        vm.startPrank(buyer);
        seed.approve(address(ledger), 20 ether);
        uint256 total;
        for (uint256 i; i < 2; ++i) {
            (,, uint256 due) = ledger.quote(4000, true, 1);
            total += due;
            ledger.trade(4000, true, 1, due, clock.getBlockTimestamp() + 120);
        }
        vm.stopPrank();
        ledger.settle();
        assert(receiver.checked() == 2 && items.balanceOf(buyer, 4000) == 2);
        assert(seed.balanceOf(buyer) + total == 20 ether);
    }

    function testFarmAndPlotCountersAreIndependentAcrossDaysAndTransfers() public {
        uint256 day = clock.getBlockTimestamp() / 1 days;
        address land = address(home.cropland());
        vm.expectRevert();
        ledger.recordPlot(5, 0);
        vm.expectRevert();
        ledger.recordProduction(5, ALICE, 4000, 1);
        vm.startPrank(land);
        for (uint256 i; i < 9; ++i) ledger.recordPlot(5, i);
        ledger.recordPlot(5, 8);
        ledger.recordPlot(6, 0);
        vm.stopPrank();
        assert(ledger.activePlots(day) == 10 && ledger.activeFarms(day) == 0);
        vm.startPrank(address(items));
        ledger.recordProduction(5, ALICE, 4000, 1);
        ledger.recordProduction(5, BOB, 4000, 2);
        ledger.recordProduction(6, BOB, 6000, 3);
        vm.stopPrank();
        assert(ledger.activePlots(day) == 10 && ledger.activeFarms(day) == 2);
        assert(ledger.produced(BOB, 4000) == 2 && ledger.produced(ALICE, 4000) == 1);
        clock.warp((day + 1) * 1 days);
        vm.startPrank(address(items));
        ledger.recordProduction(5, BOB, 6001, 1);
        vm.stopPrank();
        vm.startPrank(land);
        ledger.recordPlot(5, 8);
        ledger.recordPlot(5, 8);
        vm.stopPrank();
        assert(ledger.activeFarms(day + 1) == 1 && ledger.activePlots(day + 1) == 1);
        assert(ledger.activePlots(day) == 10 && ledger.activeFarms(day) == 2);
    }

    function testDailyPricesRemainIndependentAcrossCommoditiesAndSkippedWindows() public {
        uint256 day = clock.getBlockTimestamp() / 1 days;
        uint256[27] memory prices;
        for (uint256 i; i < 27; ++i) {
            (uint128 x, uint128 y) = ledger.pools(i < 16 ? 4000 + i : 5984 + i);
            prices[i] = uint256(y) * 1e6 / x;
        }
        clock.warp((day + 1) * 1 days);
        ledger.settle();
        clock.warp((day + 4) * 1 days);
        ledger.settle();
        for (uint256 i; i < 27; ++i) {
            uint256 id = i < 16 ? 4000 + i : 5984 + i;
            assert(ledger.closePrice(id, day) == prices[i]);
            assert(ledger.closePrice(id, day + 1) == 0 && ledger.closePrice(id, day + 2) == 0);
            assert(ledger.closePrice(id, day + 3) == prices[i]);
        }
        assert(ledger.closePrice(4016, day) == 0 && ledger.closePrice(6011, day) == 0);
    }

    function testPackedMenuAndSeasonalLimitsRoundTripEveryLane() public {
        VillageEconomy v = ledger.village();
        uint16[4] memory factors = [uint16(8000), 9432, 12400, 13000];
        uint16[4] memory amounts = [uint16(20), 0, 3, 15];
        uint16[4] memory buffs = [uint16(5000), 4999, 1000, 3000];
        v.setSeasonRule(4003, factors, 500, 1);
        v.setMeal(3, amounts, buffs, 1 days, 5000, 1);
        (uint16[4] memory f, uint16 loss, uint64 sr) = v.seasonRule(4003);
        (uint16[4] memory a, uint16[4] memory b, uint32 duration, uint16 markup, uint64 mr) = v.meal(3);
        assert(sr == 2 && mr == 2 && loss == 500 && markup == 5000 && duration == 1 days);
        for (uint256 i; i < 4; ++i) assert(f[i] == factors[i] && a[i] == amounts[i] && b[i] == buffs[i]);
        (uint256[3] memory cash,,) = v.budgets();
        assert(v.livestockCents() == cash[1]);
        ledger.setConsumption(4003, type(uint16).max, true);
        (uint32 stock, uint32 reserveCents, uint16 need,, bool paused,,, uint32 pending) = ledger.terms(4003);
        (uint128 x, uint128 y) = ledger.pools(4003);
        assert(stock == x && reserveCents == y && need == type(uint16).max && paused && pending == 0);
    }
}

contract SettlementBoundsTest {
    function testFuzzFullWidthTradeUsesExactRounding(uint128 stock, uint128 money, uint128 raw, uint16 tax) public pure {
        if (stock < 2 || money == 0) return;
        uint128 count = raw % (stock - 1) + 1;
        uint16 rate = tax % 10000;
        uint256 n = uint256(money) * count;
        uint256 remaining = stock - count;
        uint256 cost = (n - 1) / remaining + 1;
        if (cost > type(uint128).max - money) return;
        Rules.Trade memory q = Rules.quote(Rules.Pool(stock, money), Rules.Side.PlayerBuys, count, rate);
        assert(q.afterTrade.stock == remaining && q.afterTrade.seed == money + cost);
        assert(q.gross == cost && q.tax == (cost * rate + 9999) / 10000 && q.playerAmount == cost + q.tax);
    }

    function testExtremeReleaseAndBudgetRemainBounded() public pure {
        uint128 top = type(uint128).max;
        Rules.Policy memory policy = Rules.Policy(top, top, 10000);
        (, uint256 projected) = Rules.shadowRelease(policy, 0, 10000, 1);
        assert(projected == top);
        Rules.Budget memory b = Rules.allocate(top, [uint16(0), 0, 0, 0, 10000]);
        assert(b.burn == top && b.remainder == 0);
    }
}

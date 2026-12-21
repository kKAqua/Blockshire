// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {MarketScenario, Marketplace} from "../MarketScenario.sol";
import {NpcFixture, NpcBoard} from "./NpcBoard.t.sol";
import {Admission} from "../../src/Admission.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {Homestead} from "../../src/Homestead.sol";

contract WorldEconomyTest is WorkshopFixture {
    function testSowingPinsClimateCareAndTalentTags() public {
        _open();
        _expandFarm(2, 0);
        FarmBalance b = home.balanceRules();
        (GenesisPlan.Crop memory c,) = b.cropRule(0);
        c.baseBlocks = 1500;
        c.plains = 10;
        b.setCropRule(0, c, 1, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.stopPrank();
        b.setCropCare(0, 1000, 2000, 4000, 7, 1);
        assert(home.waterInterval(0, AssetRegistry.Climate.Plains) == 150);
        assert(items.traits(3000).waterCapacity == 150);
        vm.startPrank(ALICE);
        home.plant(1, 0);
        vm.stopPrank();
        c.plains = 0;
        c.coast = 10;
        b.setCropRule(0, c, 1, 2);
        vm.expectRevert();
        home.duration(0, AssetRegistry.Climate.Plains);
        assert(home.duration(0, AssetRegistry.Climate.Coast) == 1500);
        _advance(299);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 1);
        assert(!bed.droughtDamaged && bed.tags == 7);
        _advance(1);
        (bed,) = home.inspect(ALICE, 1);
        assert(bed.droughtDamaged && !bed.dead);
        _advance(300);
        (bed,) = home.inspect(ALICE, 1);
        assert(bed.dead);
        (bed,) = home.inspect(ALICE, 0);
        assert(!bed.droughtDamaged && !bed.dead && bed.intervalBps == 2500 && bed.deathBps == 7500);
    }

    function testNewCareBoundsAndDurabilityAreCheckedBothWays() public {
        FarmBalance b = home.balanceRules();
        vm.startPrank(ALICE);
        vm.expectRevert(FarmBalance.Unauthorized.selector);
        b.setCropCare(1, 1000, 2000, 3000, 1, 0);
        vm.stopPrank();
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        b.setCropCare(1, 2500, 2500, 9000, 0, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        b.setCropCare(1, 2500, 5000, 7500, 8, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        b.setAnimalCare(1, 10000, 10000, 540000, 1296000, 48, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        b.setTroughRule(900, 8, 0);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        b.setExpansion(true, 0, 27 ether, 2, 0);
        b.setExpansion(false, 8, 60_000 ether, 99, 0);
        b.setActionWear(7006, 10, 1);
        vm.expectRevert(FarmBalance.StaleRevision.selector);
        b.setWellRecovery(3000, 1);
        vm.expectRevert(FarmBalance.InvalidTerms.selector);
        b.setActionWear(7006, 101, 2);
        assert(b.minimumDurability(7004) == 99 && b.minimumDurability(7006) == 10);
        (bool ok,) = address(home.talentLogic()).call(abi.encodeWithSignature(
            "setDurability(uint256,uint32,uint64)", 7004, 98, 0));
        assert(!ok);
        home.talentLogic().setDurability(7004, 99, 0);
        assert(home.talentLogic().durability(7004) == 99);
    }

    function testGrantQuoteRevertsBeforeAnyBalanceChange() public {
        FarmBalance b = home.balanceRules();
        b.setStarterGrant(700 ether, 0);
        address guest = address(555);
        game.setPrice(usdc, 2e6);
        usdc.faucet(guest, 2e6);
        vm.startPrank(guest);
        usdc.approve(address(game), 2e6);
        vm.expectRevert(Admission.StaleQuote.selector);
        game.activateAtGrant(usdc, 2e6, 2, 1000 ether);
        assert(!game.active(guest) && usdc.balanceOf(guest) == 2e6 && seed.balanceOf(guest) == 0);
        game.activateAtGrant(usdc, 2e6, 2, 700 ether);
        vm.stopPrank();
        assert(game.active(guest) && seed.balanceOf(guest) == 0 && seed.balanceOf(ALICE) == 0);
        assert(game.paidDraw().grantAmount(guest) == 700 ether && game.paidDraw().grantAmount(ALICE) == 1000 ether);
        _firstEquip(guest);
        _firstEquip(ALICE);
        assert(seed.balanceOf(guest) == 700 ether && seed.balanceOf(ALICE) == 1000 ether);
        b.setEncounterRate(0, 1);
        assert(home.talentLogic().encounterBps(ALICE) == 0);
    }
}

contract WorldMarketTest is MarketScenario {
    function testOldOfferKeepsFeeAndNewOfferChecksQuote() public {
        _wheat(ALICE, 1);
        uint256 id = _offer(4000, 3, 50 ether);
        market.setFee(500, 0);
        (,uint256 fee,) = market.quote(id, 2);
        assert(fee == 2 ether && market.orderFeeBps(id) == 200);
        vm.startPrank(ALICE);
        market.cancel(id);
        uint64 until = _expiry();
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.listAtFee(address(items), 4000, 2, 50 ether, until, 200);
        id = market.listAtFee(address(items), 4000, 2, 50 ether, until, 500);
        vm.stopPrank();
        (,fee,) = market.quote(id, 2);
        assert(fee == 5 ether);
        vm.expectRevert(Marketplace.InvalidTerms.selector);
        market.setFee(0, 0);
    }
}

contract WorldTaskTest is NpcFixture {
    function testQuestUnitQuoteAndLimits() public {
        (,NpcBoard board) = _start();
        NpcBoard.Task memory offer = _find(board, 4000);
        board.setQuestTerms(4000, 8, 35, 0);
        vm.expectRevert(NpcBoard.InvalidQuestTerms.selector);
        board.setQuestTerms(0, 8, 50, 1);
        vm.expectRevert(NpcBoard.InvalidQuestTerms.selector);
        board.setQuestTerms(7006, 2, 50, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.InvalidQuestTerms.selector);
        board.acceptAtTerms(offer.npcId, offer.day, offer.units, offer.reward);
        board.acceptAtTerms(offer.npcId, offer.day, 8, offer.reward + 10 ether);
        vm.stopPrank();
        board.setQuestTerms(4000, 4, 10, 1);
        assert(board.activeTasks(ALICE)[0].units == 8);
    }

    function testAcceptedRewardsStayReservedAtOldScale() public {
        (,NpcBoard board) = _start();
        NpcBoard.Task memory offer = board.dailyTask(1);
        vm.startPrank(ALICE);
        board.accept(1, offer.day);
        vm.stopPrank();
        board.setQuestScale(20000, 0);
        assert(board.activeTasks(ALICE)[0].reward == offer.reward);
        assert(board.dailyTask(1).reward == offer.reward * 2);
        vm.expectRevert(NpcBoard.InvalidScale.selector);
        board.setQuestScale(1000, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(NpcBoard.Unauthorized.selector);
        board.setQuestScale(1000, 1);
        vm.stopPrank();
    }
}

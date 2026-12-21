// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture, RejectOnce} from "../economy/Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {PaidDraw} from "../../src/PaidDraw.sol";
import {Treasury} from "../../src/Admission.sol";

/// A real round and its authenticated test relay. No direct writes to the
/// reservation, mint counters, ownership, allowance or equipment ledgers.
contract PaidDrawTest is EconomyFixture {
    uint256 private constant PAID = 1 << 254;
    PaidDraw private draw;
    Treasury private vault;

    function _gameArtifact() internal pure override returns (string memory) {
        return "Genesis.sol:Genesis";
    }

    function _beforeOpen() internal override {
        _configureRound(1);
        draw = game.paidDraw();
        vault = game.treasury();
    }

    function _founders() private {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.Character, 0);
        _equip(ALICE, 0);
        _equip(BOB, 12);
        for (uint160 i; i < 11; ++i) {
            address wallet = address(i + 301);
            _activate(wallet);
            _draw(wallet, Genesis.Category.Character, i);
        }
        assert(game.assigned() == 13 && draw.starterLeft(1) == 13);
    }

    function _equip(address player, uint256 tokenId) private {
        vm.startPrank(player);
        home.equip(AssetRegistry.Kind.Character, tokenId);
        vm.stopPrank();
    }

    function testEachTokenEarnsOnceEvenAfterTransferAndOneWalletCanEarnMany() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.Character, 0);
        assert(seed.balanceOf(ALICE) == 0 && draw.grantAmount(ALICE) == 1000 ether);
        assert(!draw.characterGranted(0));
        assert(game.characters().outflow(ALICE, 0) == 0);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.equipGrant(ALICE, 0);
        _equip(ALICE, 0);
        assert(draw.characterGranted(0));
        assert(game.characters().outflow(ALICE, 0) == 1);
        vm.startPrank(ALICE);
        home.unequip(AssetRegistry.Kind.Character);
        home.equip(AssetRegistry.Kind.Character, 0);
        assert(game.characters().outflow(ALICE, 0) == 1);
        home.characters().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        _equip(BOB, 0);
        assert(seed.balanceOf(BOB) == 0);
        assert(game.characters().outflow(BOB, 0) == 0);
        vm.startPrank(BOB);
        home.characters().transferFrom(BOB, ALICE, 12);
        vm.stopPrank();
        _equip(ALICE, 12);
        assert(seed.balanceOf(ALICE) == 2000 ether && draw.characterGranted(12));
        assert(game.characters().outflow(ALICE, 12) == 1);
        vm.startPrank(ALICE);
        home.characters().transferFrom(ALICE, BOB, 12);
        vm.stopPrank();
        uint256 beforeGrant = game.characters().outflow(BOB, 12);
        _equip(BOB, 12);
        assert(game.characters().outflow(BOB, 12) == beforeGrant);
        assert(seed.balanceOf(BOB) == 0 && draw.characterGranted(12));
    }

    function testReserveShortageDoesNotBlockEquipmentOrTurnIntoAnotherOwnersGrant() public {
        home.balanceRules().setStarterGrant(25 ether, home.balanceRules().balanceRevision());
        assert(draw.grantAmount(ALICE) == 1000 ether);
        uint256 cash = seed.availableReserve();
        shop.pool().withdraw(address(seed), address(this), cash);
        _draw(ALICE, Genesis.Category.Character, 0);
        _equip(ALICE, 0);
        assert(draw.pendingGrant(ALICE) == 1000 ether);
        assert(game.characters().outflow(ALICE, 0) == 1);
        assert(draw.characterGranted(0) && seed.balanceOf(ALICE) == 0);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.claimGrant();
        home.characters().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        seed.transfer(address(shop.pool()), 1000 ether);
        _equip(BOB, 0);
        assert(seed.balanceOf(BOB) == 0 && draw.pendingGrant(BOB) == 0);
        vm.startPrank(ALICE);
        draw.claimGrant();
        vm.expectRevert(PaidDraw.NotReady.selector);
        draw.claimGrant();
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == 1000 ether && draw.pendingGrant(ALICE) == 0);
    }

    function _open(uint8 supply) private {
        draw.openBatch(1, address(seed), 10 ether, supply, [uint64(0), 0, 1]);
    }

    function _buy(address who, uint256 batch) private returns (uint256 ticket) {
        vm.startPrank(who);
        seed.approve(address(draw), 10 ether);
        ticket = draw.buyDraw(batch, address(seed), 10 ether);
        vm.stopPrank();
    }

    function testUnrequestedStarterCannotBeTakenAndStockCannotInvadeRights() public {
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        game.requestDraw(Genesis.Category.House);
        vm.stopPrank();
        vm.expectRevert(PaidDraw.Unavailable.selector);
        _open(1);
        _founders();
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.openBatch(2, address(usdc), 1e6, 27, [uint64(1), 1, 1]);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        _open(4);
        _open(3);
        vm.expectRevert(AttributeRegistry.LockedSupply.selector);
        ctrl.mintStock(HOUSE, 1, 0);
        // A starter word that would normally draw a Treehouse cannot spend
        // any of the three units promised to buyers of the current release.
        _draw(ALICE, Genesis.Category.House, 99);
        assert(!game.houses().ownedBy(ALICE, 2));
        assert(draw.starterLeft(1) == 12);
        _buy(ALICE, 1);
        source.deliver(game, PAID | 1, 0);
        assert(game.houses().ownerOf(2) == ALICE);
        assert(draw.starterLeft(1) == 12);
        _buy(BOB, 1);
        source.deliver(game, PAID | 2, 0);
        _buy(ALICE, 1);
        source.deliver(game, PAID | 3, 0);
        assert(game.houses().ownerOf((1 << 32) | 2) == BOB);
        assert(game.houses().ownerOf((2 << 32) | 2) == ALICE);
        assert(reg.drawPrize(HOUSE, 1, 2).claimed == 3);
        vm.expectRevert(AttributeRegistry.SoldOut.selector);
        ctrl.mintStock(HOUSE, 1, 2);
        assert(seed.balanceOf(address(vault)) == 30 ether);
    }

    function testOnlyOwnerOpensAndTermsAreExact() public {
        _founders();
        vm.startPrank(BOB);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        _open(1);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.setWeights(1, [uint64(1), 2, 3]);
        vm.stopPrank();
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.openBatch(0, address(seed), 1 ether, 1, [uint64(1), 0, 0]);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.openBatch(1, address(seed), 1, 1, [uint64(1), 0, 0]);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.openBatch(2, address(usdc), 1000e6 + 1, 1, [uint64(1), 0, 0]);
        vm.expectRevert(PaidDraw.InvalidTerms.selector);
        draw.openBatch(2, address(home), 1e6, 1, [uint64(1), 0, 0]);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.openBatch(2, address(usdc), 1e6, 1, [uint64(0), 0, 0]);
        _open(2);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.closeBatch(1);
        vm.expectRevert(PaidDraw.StaleQuote.selector);
        draw.buyDraw(1, address(seed), 9 ether);
        vm.expectRevert(PaidDraw.StaleQuote.selector);
        draw.buyDraw(1, address(usdc), 10 ether);
        vm.expectRevert();
        draw.buyDraw(1, address(seed), 10 ether);
        vm.stopPrank();
        assert(draw.ticketCount() == 0 && draw.paidRequest(ALICE) == 0);
        (,, uint256 free) = reg.genesisAvailability(HOUSE);
        assert(free == 39 && seed.balanceOf(address(vault)) == 0);
        _buy(ALICE, 1);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.NotReady.selector);
        draw.buyDraw(1, address(seed), 10 ether);
        vm.stopPrank();
        draw.closeBatch(1);
        vm.expectRevert(AttributeRegistry.LockedSupply.selector);
        ctrl.mintStock(HOUSE, 1, 2);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        _open(1);
        game.policy().setPaused(2, true);
        source.deliver(game, PAID | 1, 0);
        assert(game.houses().ownerOf(2) == ALICE);
        game.policy().setPaused(2, false);
        _open(1);
        vm.startPrank(BOB);
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.buyDraw(1, address(seed), 10 ether);
        vm.stopPrank();
        assert(draw.currentBatch() == 2);
    }

    function testPaidWordsBindInSubmissionOrderAndRejectDuplicates() public {
        _founders();
        ctrl.mintStock(HOUSE, 1, 2);
        ctrl.mintStock(HOUSE, 1, 2);
        draw.openBatch(1, address(seed), 10 ether, 2, [uint64(0), 1, 1]);
        _buy(ALICE, 1);
        _buy(BOB, 1);
        vm.expectRevert(PaidDraw.Unauthorized.selector);
        draw.fulfill(1, 1);
        source.deliver(game, PAID | 2, 1);
        assert(draw.settled() == 0 && draw.received(2));
        vm.expectRevert(PaidDraw.NotReady.selector);
        source.deliver(game, PAID | 2, 0);
        source.deliver(game, PAID | 1, 1);
        assert(draw.settled() == 2);
        assert(game.houses().ownerOf((2 << 32) | 2) == ALICE);
        assert(game.houses().ownerOf(1) == BOB);
        vm.expectRevert(PaidDraw.NotReady.selector);
        draw.settlePaid();
        vm.expectRevert(PaidDraw.NotReady.selector);
        source.deliver(game, PAID | 1, 0);
    }

    function testUSDCDeferredReceiverRetainsOnlyItsOwnClaim() public {
        _founders();
        RejectOnce receiver = new RejectOnce();
        address who = address(receiver);
        _activate(who);
        assert(seed.balanceOf(who) == 0 && game.characters().balanceOf(who) == 0);
        uint256 beforeCash = usdc.balanceOf(address(vault));
        usdc.faucet(who, 1_250_000);
        draw.openBatch(2, address(usdc), 1_250_000, 1, [uint64(1), 0, 0]);
        vm.startPrank(who);
        usdc.approve(address(draw), 1_250_000);
        draw.buyDraw(1, address(usdc), 1_250_000);
        vm.stopPrank();
        assert(usdc.balanceOf(address(vault)) == beforeCash + 1_250_000);
        assert(source.deliveriesRequested(address(game), PAID | 1) == 1);
        source.deliver(game, PAID | 1, 0);
        (address recipient, uint256 batch, uint8 state, uint256 token) = draw.tickets(1);
        assert(state == 3 && token == 0 && batch == 1 && recipient == who);
        assert(reg.drawPrize(FARM, 1, 0).drawn == 1 && reg.drawPrize(FARM, 1, 0).claimed == 0);
        vm.startPrank(ALICE);
        vm.expectRevert(PaidDraw.NotReady.selector);
        draw.claimPaid();
        vm.stopPrank();
        _open(1);
        // After resolution the owner can issue *other* copies of this design,
        // but the deferred reservation remains part of the irreversible cap.
        for (uint256 i; i < 12; ++i) ctrl.mintStock(FARM, 1, 0);
        vm.expectRevert(AttributeRegistry.SoldOut.selector);
        ctrl.mintStock(FARM, 1, 0);
        receiver.accept();
        vm.startPrank(who);
        draw.claimPaid();
        vm.expectRevert(PaidDraw.NotReady.selector);
        draw.claimPaid();
        vm.stopPrank();
        assert(game.farms().ownerOf(12 << 32) == who && reg.drawPrize(FARM, 1, 0).claimed == 1);
        assert(game.status(who, Genesis.Category.Farm) == Genesis.State.Locked);
    }

    function testStarterWeightsFrozenDuringRequestsAndEquippedHouseReceivesMail() public {
        draw.setWeights(1, [uint64(1), 1, 1]);
        vm.startPrank(ALICE);
        game.drawGenesisBundle(7);
        vm.stopPrank();
        vm.expectRevert(PaidDraw.Unavailable.selector);
        draw.setWeights(1, [uint64(100), 1, 1]);
        source.deliver(game, 1, 0);
        source.deliver(game, 2, 2);
        source.deliver(game, 3, 0);
        assert(game.houses().ownerOf(2) == ALICE && home.canPlay(ALICE));
        for (uint256 i = 1; i < 13; ++i) ctrl.mintStock(CHARACTER, 1, i);
        assert(draw.starterLeft(1) == 0 && draw.starterLeft(2) == 0);
        _open(1);
        assert(home.farmRoster().mailCount(ALICE, 2) == 1);
        assert(home.farmRoster().mailAt(ALICE, 2, 0) == 1);
        vm.startPrank(ALICE);
        home.unequip(AssetRegistry.Kind.House);
        vm.stopPrank();
        draw.closeBatch(1);
        _open(1);
        assert(home.farmRoster().mailCount(ALICE, 2) == 1);
    }

    function testTreasuryWithdrawalsPreservePermissionsAndWholeSeed() public {
        _founders();
        _open(1);
        _buy(ALICE, 1);
        source.deliver(game, PAID | 1, 0);
        address houses = address(game.houses());
        vm.startPrank(ALICE);
        game.houses().safeTransferFrom(ALICE, address(vault), 2);
        vm.expectRevert();
        vault.withdraw721(houses, ALICE, 2);
        vm.expectRevert();
        vault.withdraw(seed, ALICE, 10 ether);
        vm.stopPrank();
        vm.expectRevert();
        vault.withdraw(seed, BOB, 1);
        vm.expectRevert();
        vault.withdraw721(houses, address(0), 2);
        uint256 start = seed.balanceOf(BOB);
        vault.withdraw(seed, BOB, 10 ether);
        vault.withdraw721(houses, BOB, 2);
        assert(seed.balanceOf(BOB) == start + 10 ether && game.houses().ownerOf(2) == BOB);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture} from "./economy/Economy.t.sol";
import {Genesis} from "../src/Genesis.sol";
import {Marketplace} from "../src/Marketplace.sol";
import {RoundPolicy} from "../src/RoundPolicy.sol";
import {UnlockCatalog} from "../src/UnlockCatalog.sol";
import {Habitat} from "../src/Wildlife.sol";

abstract contract UnlockCatalogFixture is EconomyFixture {
    UnlockCatalog internal ledger;
    RoundPolicy internal policy;
    uint128 internal constant PRICE = 125 ether;

    function _beforeOpen() internal override {
        (policy,) = _configureRound(1);
        address furniture = vm.deployCode("Furniture.sol:Furniture", abi.encode(game.houses(), game));
        game.bindWishingPool(vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, furniture)));
        ledger = UnlockCatalog(home.unlockCatalog());
        require(address(ledger).code.length != 0);
    }

    function _region() internal returns (uint32) {
        return ledger.create("pine-woods", "Pine Woods", 0, 0, 0, PRICE, true);
    }
}

contract UnlockCatalogRulesTest is UnlockCatalogFixture {
    function testStableKeysAndIndependentTerms() public {
        require(ledger.count() == 3);
        vm.expectRevert();
        ledger.requireAccess("missing", ALICE, 0);
        uint32 woods = _region();
        uint32 hut = ledger.create("hut-2", unicode"林间小屋", 1, 0, woods, 0, false);
        require(woods == 4 && hut == 5 && ledger.count() == 5);
        require(ledger.idOf("hut-2") == hut && ledger.idOf("pine-woods") == woods);
        UnlockCatalog.Entry memory e = ledger.get(hut);
        require(e.id == hut && e.revision == 1 && e.kind == 1 && e.scope == 0);
        require(keccak256(bytes(e.key)) == keccak256("hut-2"));
        require(keccak256(bytes(e.title)) == keccak256(bytes(unicode"林间小屋")));
        require(e.prerequisite == woods && !e.open && e.price == 0);
        ledger.setTerms(hut, PRICE, true, 1);
        e = ledger.get(hut);
        require(e.open && e.price == PRICE && e.revision == 2 && e.prerequisite == woods);
        require(ledger.get(woods).revision == 1 && ledger.idOf("hut-2") == hut);
        vm.expectRevert();
        ledger.create("pine-woods", "Duplicate", 2, 1, 0, 0, true);
        vm.expectRevert();
        ledger.setTerms(0, PRICE, true, 0);
        vm.expectRevert();
        ledger.setTerms(6, PRICE, true, 0);
        require(ledger.count() == 5);
    }

    function _invalid(string memory key, string memory title) private {
        vm.expectRevert();
        ledger.create(key, title, 0, 0, 0, PRICE, true);
    }

    function testInputBoundariesAndScopeIsolation() public {
        _invalid("", "A");
        _invalid("Forest", "A");
        _invalid("a/b", "A");
        _invalid("a_b", "A");
        _invalid("123456789012345678901234567890123", "A");
        _invalid("a", "");
        _invalid("a", " A");
        _invalid("a", "A ");
        _invalid("a", "A\nB");
        _invalid("a", "A\x7fB");
        string memory limit = "12345678901234567890123456789012";
        _invalid("a", string.concat(limit, limit, "x"));
        uint32 start = ledger.create(limit, string.concat(limit, limit), 2, 0, 0, 0, true);
        require(start == 4);
        vm.expectRevert();
        ledger.create("b", "B", 3, 0, 0, 0, true);
        vm.expectRevert();
        ledger.create("b", "B", 0, 2, 0, 0, true);
        vm.expectRevert();
        ledger.create("b", "B", 0, 1, start, 0, true);
        vm.expectRevert();
        ledger.create("b", "B", 0, 0, 5, 0, true);
        require(ledger.count() == 4);
    }

    function testOnlyCurrentHomeOwnerCanCreateChangeOrGrant() public {
        uint32 id = _region();
        vm.startPrank(BOB);
        vm.expectRevert();
        ledger.create("north", "North", 0, 0, 0, PRICE, true);
        vm.expectRevert();
        ledger.setTerms(id, 0, true, 1);
        vm.expectRevert();
        ledger.grant(id, BOB, 0, 1);
        vm.stopPrank();
        vm.expectRevert();
        ledger.grant(id, address(0xBAD), 0, 1);
        vm.expectRevert();
        ledger.grant(id, ALICE, 1, 1);
        home.transferOwnership(BOB);
        vm.startPrank(BOB);
        home.acceptOwnership();
        vm.stopPrank();
        vm.expectRevert();
        ledger.grant(id, ALICE, 0, 1);
        vm.startPrank(BOB);
        ledger.grant(id, ALICE, 0, 1);
        vm.stopPrank();
        require(ledger.hasAccess(id, ALICE, 0) && !ledger.hasAccess(id, BOB, 0));
        require(ledger.get(id).price == PRICE && ledger.count() == 4);
    }
}

contract UnlockCatalogRouteTest is UnlockCatalogFixture {
    function testBuiltInKeysSelectFarmClimateAndShareTheNativeFlag() public {
        require(ledger.idOf("plains-bridge") == 1 && ledger.idOf("coast-skiff") == 2);
        require(ledger.idOf("highlands-bridge") == 3);
        for (uint32 id = 1; id <= 3; ++id) {
            UnlockCatalog.Entry memory e = ledger.get(id);
            require(e.scope == 1 && e.open && e.price == 100 ether && e.revision == 1);
        }
        vm.expectRevert();
        ledger.create("plains-bridge", "Copy", 0, 1, 0, 0, true);
        // Farm #0 is coastal, farm #1 is in the highlands. Neither is equipped.
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.Farm, 34);
        _draw(BOB, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.Farm, 99);
        require(ledger.applicable(2, ALICE, 0) && !ledger.applicable(1, ALICE, 0));
        require(ledger.applicable(3, BOB, 1) && !ledger.applicable(2, BOB, 1));
        require(!ledger.applicable(2, BOB, 0));
        vm.expectRevert();
        ledger.grant(1, ALICE, 0, 1);
        vm.expectRevert();
        ledger.grant(2, BOB, 0, 1);
        uint256 beforeRevision = home.farmRevision(0);
        ledger.grant(2, ALICE, 0, 1);
        Habitat gate = wild.habitat();
        require(gate.repairedFarm(0) && !gate.repairedFarm(1));
        require(home.farmRevision(0) == beforeRevision + 1);
        require(ledger.hasAccess(2, ALICE, 0) && !ledger.hasAccess(1, ALICE, 0));
        vm.expectRevert();
        ledger.requireAccess("highlands-bridge", ALICE, 0);
        ledger.grant(3, BOB, 1, 1);
        require(gate.repairedFarm(1) && ledger.hasAccess(3, BOB, 1));
        vm.startPrank(ALICE);
        game.farms().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        ledger.requireAccess("coast-skiff", BOB, 0);
        require(!ledger.hasAccess(2, ALICE, 0) && !ledger.hasAccess(2, BOB, 1));
        vm.expectRevert();
        ledger.grant(2, BOB, 0, 1);
    }

    function testScoutPauseAndZeroPriceAreCheckedPerRoute() public {
        _openFarmFor(ALICE);
        Habitat gate = wild.habitat();
        uint256 cash = seed.balanceOf(ALICE);
        ledger.setTerms(1, 0, true, 1);
        require(ledger.get(2).price == 100 ether && ledger.get(3).revision == 1);
        policy.setPaused(6, true);
        vm.expectRevert();
        ledger.grant(1, ALICE, 0, 2);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ledger.purchase(1, 0, 0, 2);
        vm.stopPrank();
        policy.setPaused(6, false);
        require(!gate.repairedFarm(0));
        vm.startPrank(ALICE);
        vm.expectRevert();
        ledger.purchase(1, 0, 100 ether, 1);
        ledger.purchase(1, 0, 0, 2);
        vm.expectRevert();
        ledger.purchase(1, 0, 0, 2);
        vm.stopPrank();
        require(seed.balanceOf(ALICE) == cash && seed.allowance(ALICE, address(ledger)) == 0);
        require(gate.repaired(ALICE, 1) && gate.repairedFarm(0));
        ledger.setTerms(1, PRICE, false, 2);
        ledger.requireAccess("plains-bridge", ALICE, 0);
    }

    function testNewAreaUsesExistingRouteAsAPrerequisiteWithoutASecondRepair() public {
        _openFarmFor(ALICE);
        uint32 glade = ledger.create("glade", "Glade", 0, 1, 1, PRICE, true);
        vm.expectRevert();
        ledger.grant(glade, ALICE, 0, 1);
        vm.startPrank(ALICE);
        seed.approve(address(ledger), PRICE);
        vm.expectRevert();
        ledger.purchase(glade, 0, PRICE, 1);
        vm.stopPrank();
        ledger.grant(1, ALICE, 0, 1);
        require(wild.habitat().repairedFarm(0) && !ledger.hasAccess(glade, ALICE, 0));
        vm.startPrank(ALICE);
        ledger.purchase(glade, 0, PRICE, 1);
        vm.stopPrank();
        ledger.requireAccess("glade", ALICE, 0);
        require(seed.allowance(ALICE, address(ledger)) == 0 && wild.habitat().repairedFarm(0));
    }

    function testOnlyCatalogCanSellOrGrantRepairsAfterBinding() public {
        _openFarmFor(ALICE);
        Habitat gate = wild.habitat();
        uint64 revision = gate.petRevision();
        vm.expectRevert();
        gate.setRepairPrice(25, revision);
        vm.expectRevert();
        home.grantUnlock(ALICE, 0, 4, 0, 0, 1);
        uint256 cash = seed.balanceOf(ALICE);
        uint256 receipts = seed.balanceOf(home.shop());
        vm.startPrank(ALICE);
        seed.approve(address(gate), 100 ether);
        vm.expectRevert();
        gate.repair(1, 100);
        seed.approve(address(ledger), 100 ether);
        vm.expectRevert();
        ledger.purchase(2, 0, 100 ether, 1);
        require(!gate.repairedFarm(0) && seed.balanceOf(ALICE) == cash);
        ledger.purchase(1, 0, 100 ether, 1);
        vm.stopPrank();
        require(gate.repairedFarm(0) && ledger.hasAccess(1, ALICE, 0));
        require(seed.balanceOf(ALICE) == cash - 100 ether && seed.balanceOf(home.shop()) == receipts + 100 ether);
        home.grantUnlock(ALICE, 0, 1, 0, 1, 2);
        require(wild.workshop().unlockedPlots(ALICE) == 2);
    }
}

contract UnlockCatalogPaymentTest is UnlockCatalogFixture {
    function testPaymentFailureRollsBackAndOnlyOneChargeReachesShop() public {
        _openFarmFor(ALICE);
        uint32 id = _region();
        address pool = home.shop();
        uint256 cash = seed.balanceOf(ALICE);
        uint256 receipts = seed.balanceOf(pool);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ledger.purchase(id, 0, PRICE, 1);
        require(!ledger.hasAccess(id, ALICE, 0));
        seed.approve(address(ledger), PRICE * 2);
        ledger.purchase(id, 0, PRICE, 1);
        ledger.requireAccess("pine-woods", ALICE, 0);
        vm.expectRevert();
        ledger.purchase(id, 0, PRICE, 1);
        vm.stopPrank();
        vm.expectRevert();
        ledger.grant(id, ALICE, 0, 1);
        require(seed.balanceOf(ALICE) == cash - PRICE && seed.balanceOf(pool) == receipts + PRICE);
        require(seed.balanceOf(address(ledger)) == 0 && seed.allowance(ALICE, address(ledger)) == PRICE);
        require(!ledger.hasAccess(id, BOB, 0));
    }

    function testFreeGrantAndZeroPriceSharePrerequisitesWithoutApproval() public {
        _openFarmFor(ALICE);
        uint32 woods = _region();
        uint32 trail = ledger.create("trail", "Trail", 2, 0, woods, 0, true);
        uint256 beforeSeed = seed.balanceOf(ALICE);
        uint256 revision = home.farmRevision(0);
        vm.expectRevert();
        ledger.grant(trail, ALICE, 0, 1);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ledger.purchase(trail, 0, 0, 1);
        vm.stopPrank();
        ledger.grant(woods, ALICE, 0, 1);
        vm.startPrank(ALICE);
        ledger.purchase(trail, 0, 0, 1);
        ledger.requireAccess("trail", ALICE, 0);
        vm.expectRevert();
        ledger.purchase(trail, 0, 0, 1);
        vm.stopPrank();
        require(seed.allowance(ALICE, address(ledger)) == 0 && seed.balanceOf(ALICE) == beforeSeed);
        require(home.farmRevision(0) == revision && ledger.get(woods).price == PRICE);
    }

    function testStaleTermsAndPriceRejectBothOldAndReplayedQuotes() public {
        _openFarmFor(ALICE);
        uint32 id = _region();
        ledger.setTerms(id, 0, true, 1);
        ledger.setTerms(id, PRICE, true, 2);
        vm.expectRevert();
        ledger.setTerms(id, 0, false, 1);
        vm.expectRevert();
        ledger.grant(id, ALICE, 0, 1);
        vm.startPrank(ALICE);
        seed.approve(address(ledger), PRICE);
        vm.expectRevert();
        ledger.purchase(id, 0, PRICE, 1);
        vm.expectRevert();
        ledger.purchase(id, 0, 0, 3);
        require(seed.allowance(ALICE, address(ledger)) == PRICE && !ledger.hasAccess(id, ALICE, 0));
        ledger.purchase(id, 0, PRICE, 3);
        vm.stopPrank();
        require(ledger.hasAccess(id, ALICE, 0));
    }

    function testClosureAndPauseRetainRightsButBlockNewPurchasesAndGrants() public {
        _openFarmFor(ALICE);
        uint32 id = _region();
        ledger.grant(id, BOB, 0, 1);
        ledger.setTerms(id, PRICE, false, 1);
        ledger.requireAccess("pine-woods", BOB, 0);
        vm.expectRevert();
        ledger.grant(id, ALICE, 0, 2);
        vm.startPrank(ALICE);
        seed.approve(address(ledger), PRICE);
        vm.expectRevert();
        ledger.purchase(id, 0, PRICE, 2);
        vm.stopPrank();
        ledger.setTerms(id, PRICE, true, 2);
        policy.setPaused(4, true);
        ledger.requireAccess("pine-woods", BOB, 0);
        vm.expectRevert();
        ledger.grant(id, ALICE, 0, 3);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ledger.purchase(id, 0, PRICE, 3);
        vm.stopPrank();
        policy.setPaused(4, false);
        ledger.grant(id, ALICE, 0, 3);
        require(ledger.hasAccess(id, ALICE, 0) && seed.allowance(ALICE, address(ledger)) == PRICE);
    }
}

contract UnlockCatalogFarmTest is UnlockCatalogFixture {
    function testPaidRegionOnFarmZeroCannotUnlockOtherRegionsOrNativeRepairs() public {
        _openFarmFor(ALICE);
        _draw(BOB, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.Farm, 0);
        uint32 id = ledger.create("island", "Island", 0, 1, 0, PRICE, true);
        uint32 cave = ledger.create("cave", "Cave", 0, 1, id, 0, true);
        uint256 beforeSeed = seed.balanceOf(ALICE);
        uint256 beforeRevision = home.farmRevision(0);
        vm.startPrank(ALICE);
        seed.approve(address(ledger), PRICE * 2);
        vm.expectRevert();
        ledger.purchase(id, 1, PRICE, 1);
        ledger.purchase(id, 0, PRICE, 1);
        vm.stopPrank();
        require(home.farmRevision(0) == beforeRevision + 1 && seed.balanceOf(ALICE) == beforeSeed - PRICE);
        require(ledger.hasAccess(id, ALICE, 0) && !ledger.hasAccess(cave, ALICE, 0));
        require(!wild.habitat().repairedFarm(0));
        vm.startPrank(BOB);
        game.farms().transferFrom(BOB, ALICE, 1);
        vm.stopPrank();
        vm.expectRevert();
        ledger.grant(cave, ALICE, 1, 1);
        ledger.grant(cave, ALICE, 0, 1);
        require(ledger.hasAccess(cave, ALICE, 0) && !ledger.hasAccess(id, ALICE, 1));
    }

    function testUnequippedFarmGrantInvalidatesOnlyItsListingAndFollowsToken() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.Farm, 0);
        _draw(BOB, Genesis.Category.Character, 0);
        _draw(BOB, Genesis.Category.Farm, 0);
        uint32 pass = _region();
        uint32 mine = ledger.create("mine", "Mine", 0, 1, 0, PRICE, true);
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        vm.startPrank(ALICE);
        game.farms().approve(address(market), 0);
        uint256 order = market.list(address(game.farms()), 0, 1, 25 ether, uint64(block.number + 100));
        vm.stopPrank();
        uint256 initial = home.farmRevision(0);
        uint256 other = home.farmRevision(1);
        ledger.grant(pass, ALICE, 0, 1);
        require(market.status(order) == Marketplace.Status.Open && home.farmRevision(0) == initial);
        vm.expectRevert();
        ledger.grant(mine, BOB, 0, 1);
        ledger.grant(mine, ALICE, 0, 1);
        require(home.farmKey(ALICE) == type(uint256).max && home.farmRevision(0) == initial + 1);
        require(home.farmRevision(1) == other && market.status(order) == Marketplace.Status.Moved);
        vm.startPrank(BOB);
        vm.expectRevert(Marketplace.NotOpen.selector);
        market.buy(order, 1, 25 ether, BOB);
        vm.stopPrank();
        vm.startPrank(ALICE);
        game.farms().transferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        ledger.requireAccess("mine", BOB, 0);
        vm.expectRevert();
        ledger.requireAccess("mine", ALICE, 0);
        require(!ledger.hasAccess(mine, BOB, 1) && !ledger.hasAccess(pass, BOB, 0));
        require(ledger.hasAccess(pass, ALICE, 0) && !ledger.hasAccess(mine, ALICE, 0));
        vm.expectRevert();
        ledger.grant(mine, BOB, 0, 1);
    }
}

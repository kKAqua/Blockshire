// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Workshop} from "../../src/Workshop.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";

import {RoundPolicy} from "../../src/RoundPolicy.sol";
import {Examples} from "../PlanFixture.sol";

import {Genesis, IRandomSource} from "../../src/Genesis.sol";
import {Admission} from "../../src/Admission.sol";
import {Seed, Inventory} from "../../src/GenesisAssets.sol";
import {Homestead, IWildlife} from "../../src/Homestead.sol";
import {Wildlife} from "../../src/Wildlife.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {MintController} from "../../src/MintController.sol";
import {OfficialStore} from "../../src/OfficialStore.sol";
import {TriggerRegistry} from "../../src/TriggerRegistry.sol";
import {Traits} from "../../src/Traits.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {MockSource, MockDollar} from "../Fixtures.sol";
import {FarmVM} from "../FarmScenario.sol";

/// @dev Legacy tests roll block heights. Production Genesis requires the policy before opening.
contract EconomyGenesis is Genesis {
    constructor(address admin, IRandomSource source_) Genesis(admin, source_) {}

    function _requireSetup() internal view override {
        if (attributes.controller() == address(0)) revert InvalidHomestead();
    }
}

abstract contract EconomyFixture {
    FarmVM constant vm = FarmVM(address(uint160(uint256(keccak256("hevm cheat code")))));
    address constant ALICE = address(0xA11CE);
    address constant BOB = address(0xB0B);
    Traits.Category constant FARM = Traits.Category.Farm;
    Traits.Category constant HOUSE = Traits.Category.House;
    Traits.Category constant PET = Traits.Category.Pet;
    Traits.Category constant CHARACTER = Traits.Category.Character;
    Traits.Category constant ITEM = Traits.Category.Item;
    MockSource source;
    MockDollar usdc;
    Genesis game;
    Homestead home;
    AttributeRegistry reg;
    Wildlife wild;
    Seed seed;
    MintController ctrl;
    OfficialStore shop;
    Inventory items;
    address reserve;

    function _gameArtifact() internal pure virtual returns (string memory) {
        return "Economy.t.sol:EconomyGenesis";
    }

    function _beforeGenesis() internal virtual {}
    function _beforeOpen() internal virtual {}
    function _afterOpen() internal virtual {}

    /// Activation alone pays nothing. Use the real draw and equip path for
    /// tests of onboarding, settlement, admission and planting eligibility.
    /// Paid test cases simulate a prior trading balance independently of first equip.
    function _fundedEquip(address player) internal returns (uint256 id) {
        id = _firstEquip(player);
        _earn(player, 1000 ether);
    }

    function _firstEquip(address player) internal returns (uint256 id) {
        _draw(player, Genesis.Category.Character, 0);
        (,,,,, id) = game.draws(game.requestOf(player, Genesis.Category.Character));
        vm.startPrank(player);
        home.equip(AssetRegistry.Kind.Character, id);
        vm.stopPrank();
    }

    function _openFarmFor(address player) internal {
        _fundedEquip(player);
        for (uint8 i = 2; i > 0; --i) {
            Genesis.Category kind = Genesis.Category(i);
            _draw(player, kind, 0);
            (,,,,, uint256 id) = game.draws(game.requestOf(player, kind));
            vm.startPrank(player);
            home.equip(AssetRegistry.Kind(i), id);
            vm.stopPrank();
        }
        assert(home.canPlay(player));
    }

    /// Isolated item/market tests model prior earnings by moving existing
    /// supply. This never changes starter eligibility.
    function _earn(address player, uint256 amount) internal {
        address from = seed.reservePool();
        if (from == address(0)) from = address(seed);
        require(amount <= seed.availableReserve());
        vm.startPrank(from);
        assert(seed.transfer(player, amount));
        vm.stopPrank();
    }

    /// @dev Isolate inventory tests from crop production. Only the bound shop may
    /// receive official stock. Transfer that existing stock to the wallet under test.
    function _grantStock(Inventory token, address wallet, uint256 id, uint256 units) internal {
        vm.startPrank(address(home));
        token.issue(address(shop), id, units, Inventory.Route.OfficialStock);
        vm.stopPrank();
        vm.startPrank(address(shop));
        token.safeTransferFrom(address(shop), wallet, id, units, "");
        vm.stopPrank();
    }

    function _economyHome() internal pure virtual returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    /// @dev Isolated multi-slot tests use the real expansion and payment paths.
    /// Extra test transfers model several prior seasons of earnings.
    function _expandFarm(uint8 plotCount, uint8 penCount) internal {
        Workshop work = wild.workshop();
        _earn(ALICE, 3000 ether * (1 + uint256(penCount)));
        vm.startPrank(ALICE);
        seed.approve(address(work), type(uint256).max);
        if (plotCount > 1) work.claimTool(7004);
        for (uint8 i = 1; i < plotCount; ++i) {
            (uint256 cost,) = work.expansionCost(false, i);
            work.unlockPlot(i, cost);
        }
        if (penCount != 0) work.claimTool(7005);
        for (uint8 i; i < penCount; ++i) {
            if (i != 0) {
                (,, OfficialStore.Price memory quote) = shop.quote(address(home.items()), 7005);
                work.buyTool(7005, quote.sale, quote.version);
            }
            (uint256 cost,) = work.expansionCost(true, i);
            work.unlockPen(i, cost);
        }
        seed.approve(address(work), 0);
        vm.stopPrank();
    }

    function setUp() public {
        source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        _beforeGenesis();
        usdc = new MockDollar("MockUSDC");
        game = Genesis(vm.deployCode(_gameArtifact(), abi.encode(address(this), source)));
        Examples.load(game);
        seed = game.seed();
        home =
            Homestead(vm.deployCode(_economyHome(), abi.encode(address(this), seed, game.treasury(), game)));
        game.linkHomestead(home);
        reg = game.attributes();
        wild = Wildlife(vm.deployCode("Wildlife.sol:Wildlife", abi.encode(home, source)));
        home.linkWildlife(IWildlife(address(wild)));
        items = home.farmGoods();
        ctrl = MintController(vm.deployCode("MintController.sol:MintController", abi.encode(game)));
        shop = ctrl.store();
        reserve = address(shop.pool());
        vm.expectRevert(Genesis.InvalidHomestead.selector);
        game.setPrice(usdc, 1e6);
        reg.bindEconomy(address(ctrl));
        _beforeOpen();
        game.setPrice(usdc, 1e6);
        _activate(ALICE);
        _activate(BOB);
        _afterOpen();
    }

    function _configureRound(uint8 speed) internal returns (RoundPolicy policy, NpcBoard board) {
        policy = RoundPolicy(vm.deployCode("RoundPolicy.sol:RoundPolicy", abi.encode(address(game), speed)));
        board = NpcBoard(vm.deployCode("NpcBoard.sol:NpcBoard", abi.encode(address(game))));
        game.configureRound(address(policy), address(board));
    }

    function _activate(address p) internal {
        usdc.faucet(p, 1e6);
        vm.startPrank(p);
        usdc.approve(address(game), 1e6);
        game.activate(usdc, 1e6, 1);
        vm.stopPrank();
    }

    function _draw(address p, Genesis.Category kind, uint256 word) internal {
        vm.startPrank(p);
        uint256 req = game.requestDraw(kind);
        source.deliver(game, req, word);
        assert(game.status(p, kind) == Genesis.State.Minted);
        vm.stopPrank();
    }

    function _farm() internal returns (uint256 id) {
        reg.setGeneration(FARM, 2);
        reg.setDesignCapacity(FARM, 3);
        id = home.registerProperty(AssetRegistry.Kind.Farm, 2, AssetRegistry.Climate.Coast);
    }

    function _noCost(Traits.Category c, uint32 g, uint256 id, uint128 cap, uint128 perWallet, bool freeze) internal {
        TriggerRegistry.Rules memory conditions;
        ctrl.configure(
            c,
            g,
            id,
            MintController.Terms(cap, perWallet, true, freeze, false),
            conditions,
            new MintController.Ingredient[](0)
        );
    }
}

contract EligibilityTest is EconomyFixture {
    function testOneCurrencyAndPriceBounds() public {
        vm.expectRevert(Admission.InvalidToken.selector);
        game.setPrice(usdc, 1_000e6 + 1);
        game.setPrice(usdc, 2e6);
        MockDollar other = new MockDollar("SAMPLE");
        vm.expectRevert(Admission.InvalidToken.selector);
        game.setPrice(other, 1e6);
        assert(address(game.paymentTokens(0)) == address(usdc) && address(game.paymentTokens(1)) == address(0));
        vm.startPrank(ALICE);
        vm.expectRevert(Admission.AlreadyActive.selector);
        game.activate(usdc, 2e6, 2);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE) == 0 && game.admitted() == 2);
        assert(usdc.balanceOf(address(game.treasury())) == 2e6);
    }

    function testRoleReservationsFollowRequestOrderAndNeverBlockLaterWallets() public {
        for (uint160 i = 1; i <= 13; ++i) {
            address p = address(100 + i);
            _activate(p);
            vm.startPrank(p);
            game.requestDraw(Genesis.Category.Character);
            vm.stopPrank();
        }
        assert(game.seatsLeft() == 0 && game.admitted() == 15);
        vm.startPrank(ALICE);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestDraw(Genesis.Category.Character);
        vm.stopPrank();
        vm.expectRevert(Genesis.Unavailable.selector);
        ctrl.mintStock(CHARACTER, 1, 0);
        for (uint256 i = 13; i > 0; --i) {
            source.deliver{gas: 2_130_000}(game, i, 0);
        }
        assert(game.assigned() == 13);
        for (uint160 i = 1; i <= 13; i++) {
            assert(game.status(address(100 + i), Genesis.Category.Character) == Genesis.State.Minted);
        }
        vm.expectRevert(Genesis.Unavailable.selector);
        ctrl.mintStock(CHARACTER, 1, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        _draw(ALICE, Genesis.Category.Farm, 0);
        assert(!home.canPlay(ALICE));
    }

    function testThreeSlotsRequiredButTradeIsAllowed() public {
        _draw(ALICE, Genesis.Category.Farm, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        _draw(BOB, Genesis.Category.Character, 0);
        _earn(ALICE, 2 ether); // Buy an unused pass with prior earnings.
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        vm.startPrank(BOB);
        game.characters().approve(address(market), 0);
        market.list(address(game.characters()), 0, 1, 2 ether, uint64(block.number + 500));
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        seed.approve(address(home), 100 ether);
        vm.expectRevert();
        home.buy(3000, 1);
        vm.expectRevert();
        wild.buyAnimal(0);
        seed.approve(address(market), 2 ether);
        market.buy(1, 1, 2 ether, ALICE);
        assert(!home.canPlay(ALICE));
        home.equip(AssetRegistry.Kind.Character, 0);
        assert(home.canPlay(ALICE) && seed.balanceOf(ALICE) == 0);
        home.plant(0, 0);
        game.houses().safeTransferFrom(ALICE, BOB, 0);
        assert(!home.canPlay(ALICE));
        vm.expectRevert();
        home.water(0);
        vm.stopPrank();
    }

    function testEachGenesisCategoryIsFreeOnceEvenAfterTransfer() public {
        for (uint8 k; k < 3; ++k) {
            Genesis.Category category = Genesis.Category(k);
            vm.startPrank(ALICE);
            uint256 id = game.requestDraw(category);
            vm.expectRevert(Genesis.Unavailable.selector);
            game.requestDraw(category);
            source.deliver(game, id, 0);
            if (k == 0) game.characters().transferFrom(ALICE, BOB, 0);
            else if (k == 1) game.houses().safeTransferFrom(ALICE, BOB, 0);
            else game.farms().safeTransferFrom(ALICE, BOB, 0);
            vm.expectRevert(Genesis.Unavailable.selector);
            game.requestDraw(category);
            vm.stopPrank();
        }
        assert(seed.balanceOf(reserve) == 0 && seed.balanceOf(ALICE) == 0);
        assert(game.requestCount() == 3);
    }
}

contract CharacterIdentityTest is EconomyFixture {
    function _digest(uint256 id) private view returns (bytes32) {
        return keccak256(bytes(game.characters().tokenURI(id)));
    }

    function testNameAndFirstUseFollowTokenThroughTransferAndStudioLink() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        address collection = address(game.characters());
        game.setBaseURI(collection, "ipfs://studio/");
        vm.expectRevert();
        game.setImageURI(collection, 0, "ipfs://art/aqua.png");
        bytes32 virgin = _digest(0);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, 0);
        bytes32 equipped = _digest(0);
        assert(virgin != equipped && seed.balanceOf(ALICE) == 0);
        // Even spelling the original display label spends the one naming right.
        game.paidDraw().renameCharacter(0, "Aqua");
        bytes32 named = _digest(0);
        assert(equipped != named);
        game.characters().safeTransferFrom(ALICE, BOB, 0);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.equip(AssetRegistry.Kind.Character, 0);
        assert(named == _digest(0) && seed.balanceOf(BOB) == 0);
        vm.stopPrank();
    }

    function testOneWalletHasSeparateRightsForLaterCharactersOfTheSameDesign() public {
        reg.setGeneration(CHARACTER, 2);
        reg.setDesignCapacity(CHARACTER, 1);
        Traits.Bonuses memory empty;
        reg.registerCharacter(2, 55, 1, empty);
        _noCost(CHARACTER, 2, 55, 2, 2, false);
        vm.startPrank(ALICE);
        uint256 first = ctrl.mint(CHARACTER, 2, 55, 1);
        uint256 second = ctrl.mint(CHARACTER, 2, 55, 1);
        bytes32 untouched = _digest(second);
        home.equip(AssetRegistry.Kind.Character, first);
        game.paidDraw().renameCharacter(first, "River9");
        assert(_digest(second) == untouched && seed.balanceOf(ALICE) == 0);
        home.equip(AssetRegistry.Kind.Character, second);
        home.equip(AssetRegistry.Kind.Character, first);
        assert(_digest(second) != untouched && seed.balanceOf(ALICE) == 0);
        assert(bytes(game.paidDraw().characterName(second)).length == 0);
        assert(keccak256(bytes(game.paidDraw().characterName(first))) == keccak256("River9"));
        vm.stopPrank();
    }
}

contract GenesisCapsTest is EconomyFixture {
    function testAllThirtyNineGenesisAssetsMintDespiteIdenticalWords() public {
        for (uint160 i; i < 13; ++i) {
            address p = address(i + 200);
            _activate(p);
            for (uint8 k; k < 3; ++k) {
                _draw(p, Genesis.Category(k), 0);
            }
        }
        uint64[3] memory homes = [uint64(13), 0, 0];
        uint64[3] memory farms = [uint64(13), 0, 0];
        for (uint256 i; i < 3; ++i) {
            assert(reg.drawPrize(HOUSE, 1, i).claimed == homes[i]);
            assert(reg.drawPrize(FARM, 1, i).claimed == farms[i]);
        }
        for (uint256 i; i < 13; ++i) {
            assert(game.characters().ownerOf(i) != address(0));
        }
        assert(game.seatsLeft() == 0);
        for (uint8 k; k < 3; ++k) {
            assert(reg.edition(Traits.Category(k), 1).totalMints == 13);
        }
        vm.startPrank(ALICE);
        for (uint8 k; k < 3; ++k) {
            assert(game.status(ALICE, Genesis.Category(k)) == Genesis.State.Locked);
            vm.expectRevert(Genesis.Unavailable.selector);
            game.requestDraw(Genesis.Category(k));
        }
        assert(seed.balanceOf(ALICE) == 0 && seed.balanceOf(reserve) == 0);
        vm.stopPrank();
    }

    function testAdminStockAndPendingClaimsShareCap() public {
        RejectOnce receiver = new RejectOnce();
        address target = address(receiver);
        _activate(target);
        for (uint8 i; i < 3; ++i) ctrl.mintStock(HOUSE, 1, 2);
        vm.expectRevert(AttributeRegistry.SoldOut.selector);
        ctrl.mintStock(HOUSE, 1, 2);
        vm.startPrank(target);
        uint256 req = game.requestDraw(Genesis.Category.House);
        vm.stopPrank();
        vm.expectRevert(AttributeRegistry.LockedSupply.selector);
        ctrl.mintStock(HOUSE, 1, 0);
        source.deliver(game, req, 94);
        assert(reg.drawPrize(HOUSE, 1, 1).drawn == 1 && reg.drawPrize(HOUSE, 1, 1).claimed == 0);
        for (uint8 i; i < 11; ++i) {
            ctrl.mintStock(HOUSE, 1, 1);
        }
        vm.expectRevert(AttributeRegistry.SoldOut.selector);
        ctrl.mintStock(HOUSE, 1, 1);
        receiver.accept();
        game.deliverReserved(target, Genesis.Category.House);
        assert(game.houses().ownerOf(14) == target && game.houses().designOf(14) == 1 && game.houses().serialOf(14) == 11);
        vm.expectRevert(Genesis.NotReady.selector);
        game.deliverReserved(target, Genesis.Category.House);
    }

    function testAdminFounderCannotTakeReservedOrDuplicate() public {
        ctrl.mintStock(CHARACTER, 1, 0);
        vm.expectRevert(Genesis.Unavailable.selector);
        ctrl.mintStock(CHARACTER, 1, 0);
        _draw(ALICE, Genesis.Category.Character, 0);
        assert(game.characters().ownerOf(0) == address(shop));
        assert(game.characters().ownerOf(12) == ALICE && game.seatsLeft() == 11);
    }
}

contract CommerceTest is EconomyFixture {
    function testPriceDefaultsAndOldPathsClosed() public {
        vm.expectRevert(OfficialStore.Unauthorized.selector);
        shop.openPrices();
        vm.expectRevert(MintController.Unauthorized.selector);
        ctrl.bindStore();
        assert(shop.price(shop.keyOf(PET, 1, 5)).buyback == 50_000 ether);
        assert(shop.price(shop.keyOf(Traits.Category.Crop, 1, 4000)).buyback == 2 ether);
        OfficialStore.Price memory p = shop.price(shop.keyOf(Traits.Category.Product, 1, 6002));
        assert(p.enabled && p.buyback == 21 ether && p.sale == 42 ether && p.dailyUnits == 1200);
        vm.startPrank(ALICE);
        vm.expectRevert();
        shop.sell(address(items), 6002, 1, 1 ether, 0);
        vm.expectRevert();
        home.redeem(0, 1);
        vm.expectRevert();
        wild.recycle(1);
        vm.expectRevert();
        shop.list(address(items), 4000, 1);
        vm.stopPrank();
    }

    function _reference(Traits.Category c, uint256 id, uint256 sale) private view {
        OfficialStore.Price memory p = shop.price(shop.keyOf(c, 1, id));
        assert(p.sale == sale * 1 ether && !p.enabled && p.buyback == 1 ether && p.version == 0);
    }

    function testGenesisReferencePricesRespectSupplyAndInputCosts() public view {
        for (uint8 i; i < 16; ++i) {
            if (i < 13) _reference(CHARACTER, i, 8000);
            if (i < 3) {
                _reference(HOUSE, i, i == 0 ? 1000 : i == 1 ? 2000 : 8000);
                _reference(FARM, i, 1600);
            }
            (,uint16 price,,,,,) = home.crops(i);
            _reference(Traits.Category.Seed, 3000+i, price);
            if (i < 11) _reference(Traits.Category.Livestock, 5000+i, home.plan().breed(i).cost);
        }
        _reference(Traits.Category.Fertilizer, 7000, 40);
        _reference(Traits.Category.Feed, 7001, 16);
    }

    function testShopFundedBuybackAndVersionedBudgets() public {
        _fundedEquip(ALICE);
        address h = address(home.houses());
        ctrl.mintStock(HOUSE, 1, 0);
        shop.list(h, 0, 1);
        shop.setPrice(HOUSE, 1, 0, 10 ether, 7 ether, true, 1, 7 ether);
        shop.setCategoryBudget(HOUSE, 7 ether);
        vm.startPrank(ALICE);
        seed.approve(address(shop), 100 ether);
        vm.expectRevert(OfficialStore.Unavailable.selector);
        shop.buy(h, 0, 1, 10 ether, 0);
        shop.buy(h, 0, 1, 10 ether, 1);
        assert(seed.balanceOf(reserve) == 10 ether);
        home.houses().setApprovalForAll(address(shop), true);
        vm.expectRevert();
        shop.sell(h, 0, 1, 8 ether, 1);
        shop.sell(h, 0, 1, 7 ether, 1);
        assert(seed.balanceOf(reserve) == 3 ether && seed.balanceOf(ALICE) == 997 ether);
        assert(home.houses().ownerOf(0) == address(shop) && shop.listed(h, 0) == 0);
        vm.stopPrank();
        _draw(ALICE, Genesis.Category.House, 0);
        shop.setPrice(HOUSE, 1, 0, 10 ether, 7 ether, true, 1, 7 ether);
        vm.startPrank(ALICE);
        vm.expectRevert(OfficialStore.Limit.selector);
        shop.sell(h, 1, 1, 7 ether, 2);
        vm.stopPrank();
    }

    function testRevertingPayoutRollsBackRestockListingAndDailyCharges() public {
        _fundedEquip(ALICE);
        _buyItem(4000, Traits.Category.Crop, 1);
        shop.setPrice(Traits.Category.Crop, 1, 4000, 3 ether, 2 ether, true, 2, 4 ether);
        shop.setCategoryBudget(Traits.Category.Crop, 4 ether);
        (,, OfficialStore.Price memory offer) = shop.quote(address(items), 4000);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(shop), true);
        vm.expectRevert();
        shop.sell(address(items), 4000, 1, 2 ether, offer.version);
        assert(items.balanceOf(ALICE, 4000) == 1);
        assert(items.balanceOf(address(shop), 4000) == 0 && shop.listed(address(items), 4000) == 0);
        (,, uint256 sold, uint256 paid, uint256 groupPaid) = shop.pricing(Traits.Category.Crop, 1, 4000);
        assert(sold == 0 && paid == 0 && groupPaid == 0 && seed.balanceOf(reserve) == 1 ether);
        seed.transfer(reserve, 1 ether);
        shop.sell(address(items), 4000, 1, 2 ether, offer.version);
        assert(items.balanceOf(ALICE, 4000) == 0 && items.balanceOf(address(shop), 4000) == 1);
        assert(shop.listed(address(items), 4000) == 1 && seed.balanceOf(reserve) == 0);
        (, uint256 units, uint256 spent) = shop.categoryUsage(Traits.Category.Crop);
        assert(units == 1 && spent == 2 ether);
        vm.stopPrank();
    }

    function _buyItem(uint256 id, Traits.Category category, uint256 n) private {
        // Seed only this isolated commerce fixture with pre-existing inventory.
        vm.startPrank(address(home));
        items.issue(address(shop), id, n, Inventory.Route.OfficialStock);
        vm.stopPrank();
        shop.list(address(items), id, n);
        shop.setPrice(category, 1, id, 1 ether, 1 ether, false, 0, 0);
        (,, OfficialStore.Price memory p) = shop.quote(address(items), id);
        vm.startPrank(ALICE);
        seed.approve(address(shop), n * 1 ether);
        shop.buy(address(items), id, n, n * 1 ether, p.version);
        vm.stopPrank();
    }

    function testRecipeAndSummerGateRollbackAllPayments() public {
        _fundedEquip(ALICE);
        uint256 id = _farm();
        _buyItem(4000, Traits.Category.Crop, 25);
        _buyItem(6002, Traits.Category.Product, 25);
        MintController.Ingredient[] memory parts = new MintController.Ingredient[](3);
        parts[0] = MintController.Ingredient(address(seed), 0, 100 ether);
        parts[1] = MintController.Ingredient(address(items), 4000, 25);
        parts[2] = MintController.Ingredient(address(items), 6002, 25);
        TriggerRegistry.Rules memory rules;
        rules.seasons = 2;
        rules.activationAgeBlocks = 10;
        ctrl.configure(FARM, 2, id, MintController.Terms(10, 1, true, false, false), rules, parts);
        vm.startPrank(ALICE);
        seed.approve(address(ctrl), 100 ether);
        vm.expectRevert(MintController.ConditionsNotMet.selector);
        ctrl.mint(FARM, 2, id, 1);
        vm.roll(home.epochBlock() + 81_000);
        vm.expectRevert();
        ctrl.mint(FARM, 2, id, 1);
        assert(seed.balanceOf(ALICE) == 950 ether && items.balanceOf(ALICE, 4000) == 25);
        items.setApprovalForAll(address(ctrl), true);
        ctrl.mint(FARM, 2, id, 1);
        vm.stopPrank();
        address v = address(ctrl.vault(FARM));
        assert(seed.balanceOf(v) == 100 ether && items.balanceOf(v, 4000) == 25 && items.balanceOf(v, 6002) == 25);
        assert(game.farms().ownerOf(0) == ALICE && game.farms().designOf(0) == id);
    }
}

contract ManagedDesignsTest is EconomyFixture {
    function testManualAdvanceNoRollbackAndNoExternalDistributor() public {
        reg.setGeneration(HOUSE, 2);
        assert(reg.edition(HOUSE, 2).quantity == 0);
        vm.expectRevert();
        home.registerProperty(AssetRegistry.Kind.House, 2, AssetRegistry.Climate.None);
        reg.setDesignCapacity(HOUSE, 200);
        uint256 id = home.registerProperty(AssetRegistry.Kind.House, 2, AssetRegistry.Climate.None);
        assert(id == 3);
        vm.expectRevert();
        reg.setDesignCapacity(HOUSE, 0);
        reg.setGeneration(HOUSE, 3);
        assert(reg.latest(FARM) == 1 && reg.latest(PET) == 1 && reg.latest(CHARACTER) == 1);
        vm.expectRevert();
        reg.setGeneration(HOUSE, 2);
        vm.expectRevert();
        home.openSeries(AssetRegistry.Kind.Farm, address(this), 9);
        vm.expectRevert();
        home.issueProperty(ALICE, AssetRegistry.Kind.House, id);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ctrl.mint(HOUSE, 2, id, 0);
        vm.expectRevert();
        ctrl.mintStock(HOUSE, 2, id);
        vm.stopPrank();
    }

    function testFrozenSupplyAllowsBalanceUpdates() public {
        uint256 id = _farm();
        Traits.Bonuses memory b;
        b.growth = 800;
        b.taming = 400;
        reg.setBonuses(FARM, 2, id, b);
        vm.expectRevert(MintController.InvalidTerms.selector);
        _noCost(FARM, 2, id, 2_097_153, 1, true);
        vm.expectRevert(MintController.InvalidTerms.selector);
        _noCost(FARM, 2, id, 0, 2_097_153, false);
        _noCost(FARM, 2, id, 2, 1, true);
        vm.expectRevert(MintController.Unauthorized.selector);
        ctrl.mint(FARM, 2, id, 1);
        vm.startPrank(ALICE);
        vm.expectRevert();
        ctrl.mint(FARM, 2, id, 0);
        ctrl.mint(FARM, 2, id, 1);
        vm.expectRevert(MintController.AtLimit.selector);
        ctrl.mint(FARM, 2, id, 1);
        vm.stopPrank();
        ctrl.mintStock(FARM, 2, id);
        vm.expectRevert(MintController.AtLimit.selector);
        ctrl.mintStock(FARM, 2, id);
        b.growth = 900;
        reg.setBonuses(FARM, 2, id, b);
        vm.expectRevert();
        _noCost(FARM, 2, id, 3, 1, true);
        assert(game.farms().traits(0).bonuses.growth == 900);
        assert(game.farms().traits(0).bonuses.taming == 400);
        assert(game.farms().ownerOf(1) == address(shop) && game.farms().designOf(1) == id);
    }

    function testNewItemAndTwoCharacterIndividualsOneDesign() public {
        reg.setGeneration(ITEM, 2);
        reg.setDesignCapacity(ITEM, 2);
        uint256 newItem = reg.registerItem(2);
        _noCost(ITEM, 2, newItem, 0, 0, false);
        reg.setGeneration(CHARACTER, 2);
        reg.setDesignCapacity(CHARACTER, 1);
        Traits.Bonuses memory empty;
        reg.registerCharacter(2, 55, 1, empty);
        _noCost(CHARACTER, 2, 55, 2, 2, false);
        vm.startPrank(ALICE);
        ctrl.mint(ITEM, 2, newItem, 1);
        uint256 one = ctrl.mint(CHARACTER, 2, 55, 1);
        uint256 two = ctrl.mint(CHARACTER, 2, 55, 1);
        vm.stopPrank();
        assert(one == 13 && two == 14 && home.items().balanceOf(ALICE, newItem) == 1);
        assert(home.items().traits(newItem).generation == 2 && home.items().traits(newItem).category == ITEM);
        assert(home.characters().traits(one).typeId == 55);
        assert(reg.edition(CHARACTER, 2).completed == 1 && reg.edition(CHARACTER, 2).totalMints == 2);
    }

    function testStockNoSlotsOrBoostAndLaterPetClaim() public {
        _openFarmFor(ALICE);
        for (uint256 i; i < 6; ++i) {
            ctrl.mintStock(PET, 1, 5);
        }
        assert(wild.balanceOf(address(shop)) == 6 && wild.boost(address(shop)) == 0);
        reg.setGeneration(PET, 2);
        reg.setDesignCapacity(PET, 2);
        uint64 id = reg.registerPet(2, 1, 820);
        _noCost(PET, 2, id, 10, 0, false);
        vm.startPrank(ALICE);
        uint256 pet = ctrl.mint(PET, 2, id, 1);
        wild.habitat().setEquipped(pet, true);
        vm.stopPrank();
        assert(wild.boost(ALICE) == 820 && wild.ownerOf(pet) == ALICE && wild.traits(pet).generation == 2);
        assert(wild.generation() == 1);
    }

    function testTriggersUseCalendarAndEquippedStateAndCooldown() public {
        uint256 id = _farm();
        TriggerRegistry.Rules memory r;
        r.seasons = 3;
        r.daylight = 1;
        r.climates = 1;
        r.farmGeneration = 1;
        r.races = 1;
        r.houseGeneration = 1;
        _earn(ALICE, 900 ether);
        r.minSeed = 900 ether;
        r.cooldown = 10;
        ctrl.configure(
            FARM, 2, id, MintController.Terms(0, 0, true, false, false), r, new MintController.Ingredient[](0)
        );
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        _draw(ALICE, Genesis.Category.Farm, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(MintController.ConditionsNotMet.selector);
        ctrl.mint(FARM, 2, id, 1);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.equip(AssetRegistry.Kind.Farm, 0);
        home.equip(AssetRegistry.Kind.House, 0);
        ctrl.mint(FARM, 2, id, 1);
        vm.expectRevert(MintController.ConditionsNotMet.selector);
        ctrl.mint(FARM, 2, id, 1);
        vm.roll(vm.getBlockNumber() + 10);
        ctrl.mint(FARM, 2, id, 1);
        vm.stopPrank();
    }
}

interface ITriggerClock {
    function getBlockTimestamp() external view returns (uint256);
    function warp(uint256 timestamp) external;
}

contract AnimalTriggerTest is EconomyFixture {
    ITriggerClock private constant clock = ITriggerClock(address(vm));
    RoundPolicy private policy;
    uint256 private design;
    bytes32 private key;

    function _prepare() private {
        (policy,) = _configureRound(1);
        for (uint8 k; k < 3; ++k) _draw(ALICE, Genesis.Category(k), 0);
        Workshop station = wild.workshop();
        (uint256 penCost,) = station.expansionCost(true, 0);
        _earn(ALICE, penCost + 40 ether);
        vm.startPrank(ALICE);
        for (uint8 k; k < 3; ++k) home.equip(AssetRegistry.Kind(k == 0 ? 0 : 3 - k), 0);
        station.claimTool(7005);
        (uint256 cost,) = station.expansionCost(true, 0);
        seed.approve(address(station), cost);
        station.unlockPen(0, cost);
        seed.approve(address(wild), 40 ether); // Two chicken vouchers in PlanFixture.
        wild.buyAnimalAtPrice(0, 20 ether);
        wild.buyAnimalAtPrice(0, 20 ether);
        vm.stopPrank();

        design = _farm();
        key = shop.keyOf(FARM, 2, design);
        TriggerRegistry.Rules memory rules;
        rules.animals = 1; // Chicken is breed zero.
        ctrl.configure(
            FARM, 2, design, MintController.Terms(0, 0, true, false, false), rules,
            new MintController.Ingredient[](0)
        );
    }

    function _adopt(uint8 pos) private {
        vm.startPrank(ALICE);
        items.safeTransferFrom(ALICE, address(policy), 5000, 1, abi.encode(uint8(0), pos, policy.maxLifespan(5000)));
        vm.stopPrank();
    }

    function _advanceTicks(uint256 ticks) private {
        clock.warp(clock.getBlockTimestamp() + 2 * ticks);
    }

    function testAnimalTriggerSkipsExpiredOccupantAndFindsLiveAnimalAcrossGap() public {
        _prepare();
        assert(!ctrl.passes(key, ALICE, 0)); // Vouchers alone do not count.
        policy.setMaxLifespan(5000, 1000, policy.lifespanRevision());
        _adopt(0);
        _advanceTicks(999);
        assert(ctrl.passes(key, ALICE, 0));
        _advanceTicks(1);
        assert(wild.penCount(ALICE, 0) == 1 && !ctrl.passes(key, ALICE, 0));
        vm.startPrank(ALICE);
        vm.expectRevert(MintController.ConditionsNotMet.selector);
        ctrl.mint(FARM, 2, design, 1);
        vm.stopPrank();
        assert(ctrl.minted(key) == 0);
        _adopt(2);
        vm.startPrank(ALICE);
        ctrl.mint(FARM, 2, design, 1);
        policy.withdrawAnimal(policy.serialAt(ALICE, 0, 2));
        vm.stopPrank();
        assert(ctrl.minted(key) == 1 && !ctrl.passes(key, ALICE, 0));
    }

    function testAnimalTriggerAcceptsCriticalButNotStarvedOccupant() public {
        _prepare();
        _adopt(1);
        _advanceTicks(1_296_000 - 1);
        assert(ctrl.passes(key, ALICE, 0));
        _advanceTicks(1);
        assert(wild.penCount(ALICE, 0) == 1 && !ctrl.passes(key, ALICE, 0));
    }

    function testAnimalTriggerRecognizesWeatherLossBeforeCollection() public {
        _prepare();
        home.balanceRules().setWeights(1, 0, 100, 0, 0, 0);
        home.balanceRules().setProductionRates(1, 0, 10_000, 1);
        _advanceTicks(900); // Apply the queued rain and mortality at dawn.
        _adopt(0);
        _grantStock(items, ALICE, 4000, 1);
        vm.startPrank(ALICE);
        wild.feedAnimalAt(0, 0);
        vm.stopPrank();
        (,,uint256 ready) = wild.animalAt(ALICE, 0, 0);
        assert(ctrl.passes(key, ALICE, 0));
        _advanceTicks(ready - home.gameTick());
        (,,,,,bool dead) = wild.animalOutcome(ALICE, 0, 0);
        assert(dead && !ctrl.passes(key, ALICE, 0));
    }
}

contract RejectOnce {
    bool private ready;

    function accept() external {
        ready = true;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external view returns (bytes4) {
        require(ready);
        return this.onERC721Received.selector;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";
import {BoundReceiver} from "./BoundReceiver.sol";
import {AnimalAppraisal} from "./AnimalAppraisal.sol";
import {Economy} from "./Economy.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {Genesis} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {Traits} from "./Traits.sol";
import {IRoundAccess} from "./IRoundAccess.sol";

interface ISpendingPolicy {
    function spend(address player,uint256 amount,bool quest) external;
}
interface IReserveSeed {
    function monetary() external view returns(address);
    function availableReserve() external view returns (uint256);
}

interface IPoolFactory {
    function createPool() external returns (BuybackTreasury);
}

/// All three treasury locations share the same withdrawal policy. A transfer
/// to the administrator is still an outflow for purposes of wish reservations.
abstract contract TreasuryWithdrawals is ReentrancyGuard {
    using SafeERC20 for IERC20;

    event Withdrawn(address indexed token, address indexed recipient, uint256 id, uint256 amount);

    function _market() internal view virtual returns (OfficialStore);

    function _checkExit(address token, address recipient, uint256 id, uint256 units, uint8 kind) private {
        OfficialStore market = _market();
        require(msg.sender == market.home().owner() && units != 0);
        require(recipient != address(0) && recipient != address(this));
        if (kind == 0) {
            if (token == address(market.seed())) {
                require(units % 1 ether == 0);
                if (address(this) == address(market.pool())) require(units <= IReserveSeed(token).availableReserve());
            }
        } else {
            address well = market.game().wishingPool();
            if (well != address(0)) IWishStock(well).checkOutflow(token, id, units);
            _reduceListing(token, id, units, kind == 1);
        }
        emit Withdrawn(token, recipient, id, units);
    }

    function _reduceListing(address, uint256, uint256, bool) internal virtual {}

    function withdraw(address token, address recipient, uint256 amount) external nonReentrant {
        _checkExit(token, recipient, 0, amount, 0);
        IERC20(token).safeTransfer(recipient, amount);
    }

    function withdraw721(address token, address recipient, uint256 id) external nonReentrant {
        _checkExit(token, recipient, id, 1, 1);
        IERC721(token).safeTransferFrom(address(this), recipient, id);
    }

    function withdraw1155(address token, address recipient, uint256 id, uint256 amount) external nonReentrant {
        _checkExit(token, recipient, id, amount, 2);
        IERC1155(token).safeTransferFrom(address(this), recipient, id, amount, "");
    }
}

/// @dev Outstanding NPC rewards remain reserved against all pool outflows.
contract BuybackTreasury is TreasuryWithdrawals, BoundReceiver {
    function _houses() internal view override returns (address) {
        return address(OfficialStore(store).home().houses());
    }

    function _actors() internal view override returns (address) {
        return address(OfficialStore(store).home().characters());
    }

    /// Recover misdirected non-safe ERC-721 transfers into the official store only.
    function forward(address asset, uint256 id) external {
        IERC721(asset).transferFrom(address(this), store, id);
    }

    using SafeERC20 for IERC20;
    address public immutable store;
    constructor(OfficialStore market) {
        store = address(market);
    }

    // Created while the store constructor is running. The store binds its
    // SEED token before handing control back to any game module.
    function seed() public view returns (IERC20) {
        return OfficialStore(store).seed();
    }

    function _market() internal view override returns (OfficialStore) {
        return OfficialStore(store);
    }

    function pay(address seller, uint256 amount) external {
        IERC20 currency = seed();
        require(msg.sender == store || msg.sender == address(currency));
        require(seller != store && seller != address(this) && amount != 0 && amount % 1 ether == 0);

        address ledger = IReserveSeed(address(currency)).monetary();
        if (ledger != address(0)) ISpendingPolicy(ledger).spend(seller,amount,false);
        else {
            require(amount <= IReserveSeed(address(currency)).availableReserve());
            currency.safeTransfer(seller, amount);
        }
    }
}

interface IWishStock {
    function checkOutflow(address asset, uint256 id, uint256 units) external view;
}

/// @notice Stock held here is not player equipment. Listings identify actual tokens.
/// Prices and budgets are shared by every individual of the same registered design.
contract OfficialStore is ERC721Holder, ERC1155Holder, TreasuryWithdrawals {
    using SafeERC20 for IERC20;
    // These constructor-only links are stored once to keep MintController's
    // combined creation code within the chain's initcode limit.
    Genesis public game;
    Homestead public home;
    BuybackTreasury public pool;
    IERC20 public seed;

    struct Price {
        uint128 sale;
        uint128 buyback;
        uint64 dailyUnits;
        uint128 dailyBudget;
        bool enabled;
        uint64 version;
    }

    struct Usage {
        uint256 day;
        uint256 units;
        uint256 spent;
    }
    mapping(bytes32 => Price) private prices;
    mapping(bytes32 => Usage) public usage;
    mapping(address => mapping(uint256 => uint256)) public listed;
    mapping(Traits.Category => uint256) public categoryBudget;
    mapping(Traits.Category => Usage) public categoryUsage;
    event Priced(bytes32 indexed key, Price terms);
    event Listed(address indexed asset, uint256 indexed id, uint256 units);
    event ProduceBurned(uint256 indexed id, uint256 units, uint256 remaining);
    event Budget(Traits.Category indexed category, uint256 daily);
    event Settled(
        address indexed player,
        address indexed asset,
        uint256 indexed id,
        bool repurchase,
        uint256 units,
        uint256 amount,
        uint64 version
    );
    error Unauthorized();
    error InvalidTerms();
    error Limit();
    error Unavailable();

    constructor(Genesis g, address vaultFactory) {
        game = g;
        home = g.homestead();
        seed = g.seed();
        pool = IPoolFactory(vaultFactory).createPool();
    }

    function _market() internal view override returns (OfficialStore) {
        return this;
    }

    // Unlisted stock leaves first. A withdrawal can never leave a public
    // listing promising more units than the store actually owns.
    function _reduceListing(address token, uint256 id, uint256 units, bool single) internal override {
        uint256 n = listed[token][id];
        if (n == 0) return;
        uint256 left = single ? 0 : IERC1155(token).balanceOf(address(this), id) - units;
        if (left < n) _list(token, id, left);
    }

    /// Only the linked controller may initialize prices, inside the one-time
    /// registry binding and before admission opens.
    function openPrices() external {
        if (msg.sender != home.attributes().controller() || home.attributes().inventory() != address(0)) {
            revert Unauthorized();
        }
        categoryBudget[Traits.Category.Crop] = 50_000 ether;
        categoryBudget[Traits.Category.Product] = 30_000 ether;
        categoryBudget[Traits.Category.Livestock] = 120 ether;
        // The cheapest recipe is two eggs or two wheat at the official sale price.
        _reference(Traits.Category.Fertilizer, 7000, 40);
        _reference(Traits.Category.Feed, 7001, 16);
        GenesisPlan plan = home.plan();
        for (uint8 i = 0; i < 16; ++i) {
            (, uint16 seedCost, uint16 value,,,,) = home.crops(i);
            _reference(Traits.Category.Seed, 3000 + i, seedCost);
            if (i < 11) _reference(Traits.Category.Livestock, 5000 + i, plan.breed(i).cost);
            // Equal initial value per founder design, divided by its immutable cap.
            if (i < 13) _reference(Traits.Category.Character, i, 8000);
            if (i < 3) {
                _reference(Traits.Category.House, i, i == 0 ? 1000 : i == 1 ? 2000 : 8000);
                _reference(Traits.Category.Farm, i, 1600);
            }
            _produce(Traits.Category.Crop, 4000 + i, value, 5000, 20_000 ether);
            if (i < 11) _produce(Traits.Category.Product, 6000 + i, Economy.productPrice(i), 1200, 12_000 ether);
            if (i < 5) {
                Traits.Category c = Traits.Category(uint8(Traits.Category.WateringCan) + i);
                uint256 id = 7002 + i;
                prices[keccak256(abi.encode(c, uint32(1), id))] =
                    Price(Economy.toolPrice(id) * 1 ether, 1 ether, 0, 0, false, 1);
            }
            if (i != 0) {
                (,, uint256 petWei) = plan.stats((i - 1) % 5 + 1);
                _default(Traits.Category.Pet, i, uint128(petWei));
            }
        }
    }

    // Keep initial unlisted designs on revision zero. Setting a valuation
    // never turns on a buyback or lists anything for sale.
    function _reference(Traits.Category c, uint256 id, uint16 whole) private {
        // A uint16 whole-unit quote always fits into uint128 after scaling.
        unchecked {
            prices[keccak256(abi.encode(c, uint32(1), id))].sale = uint128(whole) * 1 ether;
        }
    }

    function _produce(Traits.Category c, uint256 id, uint128 value, uint64 units, uint128 budget) private {
        uint128 amount = value * 1 ether;
        prices[keccak256(abi.encode(c, uint32(1), id))] = Price(2 * amount, amount, units, budget, true, 1);
    }

    function _default(Traits.Category c, uint256 id, uint128 amount) private {
        prices[keccak256(abi.encode(c, uint32(1), id))] = Price(amount, amount, 0, 0, false, 1);
    }
    modifier admin() {
        if (msg.sender != home.owner()) revert Unauthorized();
        _;
    }
    modifier player() {
        address actor005 = sessionPlayer();
        if (!game.active(actor005) || actor005 == address(this) || home.attributes().inventory() != address(this)) {
            revert Unauthorized();
        }
        _;
    }

    function keyOf(Traits.Category c, uint32 gen, uint256 design) public view returns (bytes32) {
        if (c <= Traits.Category.Pet) {
            home.attributes().profile(c, gen, design);
        } else {
            Traits.Data memory t = game.assetTraits(
                c >= Traits.Category.Seed && c <= Traits.Category.Product
                    ? address(home.farmGoods())
                    : address(home.items()),
                design
            );
            if (t.category != c || gen != t.generation) revert InvalidTerms();
        }
        return keccak256(abi.encode(c, gen, design));
    }

    function price(bytes32 key) public view returns (Price memory p) {
        p = prices[key];
        if (p.version == 0) {
            // Later designs use the fallback valuation until the owner sets a quote.
            if (p.sale == 0) p.sale = 1000 ether;
            p.buyback = 1 ether;
        }
    }

    function setCategoryBudget(Traits.Category category, uint256 daily) public admin {
        if (daily % 1 ether != 0) revert InvalidTerms();
        categoryBudget[category] = daily;
        emit Budget(category, daily);
    }

    error StaleQuote();

    /// Returns today's UTC usage, including zero after a day boundary.
    function pricing(Traits.Category c, uint32 gen, uint256 design)
        external
        view
        returns (
            Price memory terms,
            uint256 dailyCategoryBudget,
            uint256 usedUnits,
            uint256 spent,
            uint256 categorySpent
        )
    {
        bytes32 key = keyOf(c, gen, design);
        Usage memory d = usage[key];
        Usage memory group = categoryUsage[c];
        uint256 today = block.timestamp / 1 days;
        return (
            price(key),
            categoryBudget[c],
            d.day == today ? d.units : 0,
            d.day == today ? d.spent : 0,
            group.day == today ? group.spent : 0
        );
    }

    function setPriceChecked(
        Traits.Category c,
        uint32 gen,
        uint256 design,
        uint128 sale,
        uint128 buyback,
        bool enabled,
        uint64 units,
        uint128 budget,
        uint64 expected
    ) external admin {
        if (prices[keyOf(c, gen, design)].version != expected) revert StaleQuote();
        setPrice(c, gen, design, sale, buyback, enabled, units, budget);
    }

    function setBudgetChecked(Traits.Category c, uint256 daily, uint256 expected) external admin {
        if (categoryBudget[c] != expected) revert StaleQuote();
        setCategoryBudget(c, daily);
    }

    /// Listings use actual token IDs even when many tokens share a design.
    function stock(address asset, uint256 id) public view returns (uint256 held, uint256 onSale, bytes32 key) {
        (key,,) = quote(asset, id);
        held = unique(asset)
            ? (IERC721(asset).ownerOf(id) == address(this) ? 1 : 0)
            : IERC1155(asset).balanceOf(address(this), id);
        onSale = listed[asset][id];
    }

    function listChecked(address asset, uint256 id, uint256 units, uint256 expectedListed, uint64 priceVersion)
        external
        admin
    {
        (, uint256 current, bytes32 key) = stock(asset, id);
        if (current != expectedListed || price(key).version != priceVersion) revert StaleQuote();
        list(asset, id, units);
    }

    function setPrice(
        Traits.Category c,
        uint32 gen,
        uint256 design,
        uint128 sale,
        uint128 buyback,
        bool enabled,
        uint64 units,
        uint128 budget
    ) public admin {
        bytes32 key = keyOf(c, gen, design);
        if (
            sale == 0 || buyback == 0 || buyback > sale || sale % 1 ether != 0
                || buyback % 1 ether != 0 || budget % 1 ether != 0
                || (enabled && (units == 0 || budget < buyback))
        ) {
            revert InvalidTerms();
        }
        prices[key] = Price(sale, buyback, units, budget, enabled, prices[key].version + 1);
        emit Priced(key, prices[key]);
    }

    function quote(address asset, uint256 id)
        public
        view
        returns (bytes32 key, Traits.Category category, Price memory terms)
    {
        Traits.Data memory t = game.assetTraits(asset, id);
        category = t.category;
        key = keccak256(abi.encode(category, t.generation, t.typeId));
        terms = price(key);
    }

    /// Validate the token with the same registry used for official quotes.
    /// Vaults and recipes need only its transfer standard, not the full trait record.
    function uniqueToken(address asset, uint256 id) external view returns (bool) {
        Traits.Category c = game.assetTraits(asset, id).category;
        return c <= Traits.Category.Pet;
    }

    function unique(address asset) private view returns (bool) {
        return asset != address(home.farmGoods()) && asset != address(home.items());
    }

    function list(address asset, uint256 id, uint256 units) public admin nonReentrant {
        if (units != 0) {
            quote(asset, id);
            if (unique(asset)) {
                if (units != 1 || IERC721(asset).ownerOf(id) != address(this)) revert Unavailable();
            } else if (IERC1155(asset).balanceOf(address(this), id) < units) {
                revert Unavailable();
            }
        }
        _list(asset, id, units);
    }

    function _list(address asset, uint256 id, uint256 units) private {
        listed[asset][id] = units;
        emit Listed(asset, id, units);
    }

    function _checkOutflow(address asset, uint256 id, uint256 units) private view {
        address well = game.wishingPool();
        if (well != address(0)) IWishStock(well).checkOutflow(asset, id, units);
    }

    /// @notice Release exactly one reserved unit to this round's bound pool.
    function releaseWish(address asset, uint256 id) external nonReentrant {
        if (msg.sender != game.wishingPool()) revert Unauthorized();
        _move(asset, address(this), msg.sender, id, 1);
        uint256 n = listed[asset][id];
        if (n != 0 && (unique(asset) || IERC1155(asset).balanceOf(address(this), id) < n)) _list(asset, id, n - 1);
    }

    function _produceCategory(Traits.Category c) private pure returns (bool) {
        return c == Traits.Category.Crop || c == Traits.Category.Product;
    }

    /// @notice Retire produce owned by this store. A sale or restock after review
    /// invalidates the request. Unlisted units are retired before listed units.
    function burnProduce(uint256 id, uint256 units, uint256 expectedHeld, uint256 expectedListed)
        external
        admin
        nonReentrant
    {
        address asset = address(home.farmGoods());
        (, Traits.Category c,) = quote(asset, id);
        if (!_produceCategory(c) || units == 0) revert Unavailable();
        uint256 held = IERC1155(asset).balanceOf(address(this), id);
        uint256 onSale = listed[asset][id];
        if (held != expectedHeld || onSale != expectedListed) revert StaleQuote();
        if (units > held) revert Unavailable();
        _checkOutflow(asset, id, units);
        uint256 remaining = held - units;
        if (onSale > remaining) _list(asset, id, remaining);
        home.farmGoods().burnHeld(id, units);
        emit ProduceBurned(id, units, remaining);
    }

    function _move(address asset, address from, address to, uint256 id, uint256 units) private {
        if (unique(asset)) {
            if (units != 1) revert InvalidTerms();
            IERC721(asset).safeTransferFrom(from, to, id);
        } else {
            IERC1155(asset).safeTransferFrom(from, to, id, units, "");
        }
    }

    function _service(uint256 npcId, Traits.Category category, uint8 action) private view {
        IRoundAccess access = IRoundAccess(address(game));
        access.checkOpen(4);
        access.requireService(npcId, uint8(category), action);
    }

    function buy(address asset, uint256 id, uint256 units, uint256 maxPayment, uint64 version) external {
        _buy(0, asset, id, units, maxPayment, version);
    }

    function buyAt(uint256 npcId, address asset, uint256 id, uint256 units, uint256 maxPayment, uint64 version)
        external
    {
        if (npcId == 0) revert Unavailable();
        _buy(npcId, asset, id, units, maxPayment, version);
    }

    function _buy(uint256 npcId, address asset, uint256 id, uint256 units, uint256 maxPayment, uint64 version)
        private
        nonReentrant
        player
    {
        address actor005 = sessionPlayer();
        (, Traits.Category category, Price memory p) = quote(asset, id);
        _service(npcId, category, 0);
        uint256 cost = units * p.sale;
        if (units == 0 || units > listed[asset][id] || cost > maxPayment || p.version != version) revert Unavailable();
        _checkOutflow(asset, id, units);
        listed[asset][id] -= units;
        seed.safeTransferFrom(actor005, address(pool), cost);
        _move(asset, address(this), actor005, id, units);
        emit Settled(actor005, asset, id, false, units, cost, version);
    }

    function _charge(Usage storage u, uint256 units, uint256 cost, uint256 budget) private {
        uint256 today = block.timestamp / 1 days;
        if (u.day != today) {
            u.day = today;
            u.spent = 0;
            u.units = 0;
        }
        u.units += units;
        u.spent += cost;
        if (u.spent > budget) revert Limit();
    }

    // Live individuals are never merchant inventory. Buying one retires the
    // original ERC-721 and the voucher held against it, atomically with payout.
    struct AnimalTerms {
        uint16[4] rates;
        uint16 units;
        uint32 budget;
        uint64 version;
    }
    mapping(uint8 => AnimalTerms) private herdTerms;
    mapping(uint8 => Usage) private herdUsage;

    event AnimalTermsChanged(uint8 indexed breed,uint16[4] rates,uint16 units,uint32 budget,uint64 version);
    event AnimalRepurchased(address indexed player,uint256 indexed id,uint8 indexed breed,uint8 grade,uint256 amount,uint64 version);

    /// Per-breed budget and spent are whole SEED. The shared category budget,
    /// settlement minimum and animalQuote amounts use the usual token units.
    function animalTerms(uint8 breed) public view returns (
        uint16[4] memory rates,uint16 units,uint32 budget,uint64 version,uint256 used,uint256 spent
    ) {
        if (breed >= 11) revert InvalidTerms();
        AnimalTerms storage terms = herdTerms[breed];
        Usage storage u = herdUsage[breed];
        if (u.day == block.timestamp / 1 days) {
            used = u.units;
            spent = u.spent;
        }
        if (terms.version == 0) return ([uint16(5000),3500,2000,500],1,120,0,used,spent);
        return (terms.rates,terms.units,terms.budget,terms.version,used,spent);
    }

    function setAnimalTerms(uint8 breed,uint16[4] calldata rates,uint16 units,uint32 budget,uint64 expected)
        external admin
    {
        if (breed >= 11 || rates[0] > 10000 || rates[0] <= rates[1] ||
            rates[1] <= rates[2] || rates[2] <= rates[3]) revert InvalidTerms();
        if (herdTerms[breed].version != expected) revert StaleQuote();
        herdTerms[breed] = AnimalTerms(rates,units,budget,expected + 1);
        emit AnimalTermsChanged(breed,rates,units,budget,expected + 1);
    }

    /// Reasons 1..6: absent/dead, listed, pending cycle, sub-unit value,
    /// daily quota, insufficient reserve. Only zero permits a sale.
    function animalQuote(uint256 id) external view returns (uint256 amount,uint64 version,uint8 grade,uint8 reason) {
        AnimalAppraisal.Quote memory q = home.animalAppraisal().assess(id);
        return (q.amount,q.version,q.grade,q.reason);
    }

    function sellAnimalAt(uint256 npcId,uint256 id,uint256 minPayment,uint64 version) external nonReentrant player {
        Traits.Category c = Traits.Category.Livestock;
        if (npcId == 0 || minPayment == 0 || minPayment % 1 ether != 0) revert InvalidTerms();
        _service(npcId,c,1);
        AnimalAppraisal.Quote memory q = home.animalAppraisal().assess(id);
        if (q.owner != msg.sender) revert Unauthorized();
        if (version != q.version || q.amount < minPayment || q.reason != 0) revert StaleQuote();
        // The immutable appraisal reads current limits and usage before any write.
        _charge(herdUsage[q.breed],1,q.amount / 1 ether,type(uint32).max);
        _charge(categoryUsage[c],1,q.amount,categoryBudget[c]);
        game.policy().retireForStore(id,msg.sender);
        pool.pay(msg.sender,q.amount);
        emit AnimalRepurchased(msg.sender,id,q.breed,q.grade,q.amount,version);
    }

    function sell(address asset, uint256 id, uint256 units, uint256 minPayment, uint64 version) external {
        _sell(0, asset, id, units, minPayment, version);
    }

    function sellAt(uint256 npcId, address asset, uint256 id, uint256 units, uint256 minPayment, uint64 version)
        external
    {
        if (npcId == 0) revert Unavailable();
        _sell(npcId, asset, id, units, minPayment, version);
    }

    function _sell(uint256 npcId, address asset, uint256 id, uint256 units, uint256 minPayment, uint64 version)
        private
        nonReentrant
        player
    {
        (bytes32 key, Traits.Category c, Price memory p) = quote(asset, id);
        _service(npcId, c, 1);
        uint256 amount = units * p.buyback;
        if (!p.enabled || units == 0 || p.version != version || amount < minPayment) revert Unavailable();
        _charge(usage[key], units, amount, p.dailyBudget);
        if (usage[key].units > p.dailyUnits) revert Limit();
        _charge(categoryUsage[c], units, amount, categoryBudget[c]);
        _move(asset, msg.sender, address(this), id, units);
        // List only this purchase. Never expose reserves held back by the owner.
        // If payment fails, the transfer, listing and both budget charges roll back.
        if (_produceCategory(c) && asset == address(home.farmGoods())) {
            _list(asset, id, listed[asset][id] + units);
        } else if (asset == address(home.items())) home.items().burnHeld(id, units);
        else if (asset == address(home.farmGoods())) home.farmGoods().burnHeld(id, units);
        pool.pay(msg.sender, amount);
        emit Settled(msg.sender, asset, id, true, units, amount, version);
    }
}

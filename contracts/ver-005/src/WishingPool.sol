// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";
import {RoundPolicy} from "./RoundPolicy.sol";
import {DesignCatalog} from "./DesignCatalog.sol";
import {Apparel} from "./Apparel.sol";
import {Furniture} from "./Furniture.sol";
import {Genesis} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {IERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Enumerable.sol";
import {OfficialStore} from "./OfficialStore.sol";
import {Habitat} from "./Wildlife.sol";
import {Traits} from "./Traits.sol";

interface IWishVaults {
    function vault(Traits.Category category) external view returns (address);
}

interface IWishRelay {
    function vrfId(address consumer, uint256 localId) external view returns (uint256);
    function receivedBlock(uint256 key) external view returns (uint256);
}

interface IWishForward {
    function forward(address asset, uint256 id, uint256 units) external;
}

interface IWishPets {
    function issued() external view returns (uint256);
}

/// @notice Inventory-backed wishes. No mint authority. A pending request reserves
/// one unit, freezes its own official prices and settles in submission order.
contract WishingPool is ERC721Holder, ERC1155Holder, ReentrancyGuard {
    using SafeERC20 for IERC20;

    Genesis public immutable game;
    OfficialStore public immutable store;
    address private immutable recipeVault;
    Homestead public immutable home;
    IERC20 public immutable seed;
    uint256 public constant MONTH = 30 * 900;
    uint256 public constant TIMEOUT = 1800;
    uint256 public constant DISCARD_VERSION = 1;

    struct Discard {
        address asset;
        uint256 id;
        uint256 units;
    }

    struct Lot {
        address asset;
        uint96 priorAwards;
        uint256 id;
        uint128 units;
        uint128 sale;
    }

    struct Wish {
        address player;
        uint8 amount;
        uint8 state; // 1 waiting, 2 awarded, 3 delivered, 4 refunded
        address asset;
        uint256 tokenId;
        uint256 word;
    }

    struct Snapshot {
        uint256 deadline;
        uint256 group;
        uint256 nextId;
        uint256 units;
        uint256 cursor;
        uint256 total;
        bool ready;
        bool picking;
        bool empty;
    }

    struct Floor {
        uint64 through;
        uint192 units;
    }

    uint256 public requested;
    uint256 public resolved;
    uint256 public unclaimed;
    uint256 public escrowedSeed;
    mapping(address => uint256) public latest;
    mapping(uint256 => uint256) public requestMonth;
    mapping(uint256 => mapping(address => uint256)) public monthlyUsage;
    mapping(uint256 => uint256) public monthlyTotal;
    mapping(uint256 => Wish) public wishes;
    mapping(uint256 => bool) public received;
    mapping(uint256 => Snapshot) public snapshots;
    mapping(uint256 => Lot[]) public lots;
    mapping(address => mapping(uint256 => uint256)) public assigned;
    mapping(address => mapping(uint256 => uint96)) private awards;
    mapping(address => mapping(uint256 => Floor)) private floors;

    error InvalidStock();
    error InvalidAmount();
    error Ineligible();
    error Unavailable();
    error Unauthorized();
    error NotReady();
    error MonthlyLimit();
    error InvalidDiscard();
    error EquippedPet();

    event Withdrawn(address indexed token, address indexed recipient, uint256 id, uint256 amount);
    event Requested(uint256 indexed id, address indexed player, uint8 amount);
    event Awarded(uint256 indexed id, address indexed asset, uint256 indexed tokenId);
    event Delivered(uint256 indexed id, address indexed player);
    event Refunded(uint256 indexed id, address indexed player);
    event Cancelled(uint256 indexed id, address indexed player);
    event SnapshotReady(uint256 indexed id, uint256 entries, uint256 deadline);
    event Discarded(address indexed player, address indexed asset, uint256 indexed id, uint256 units);

    // Furniture is a separate deployment to stay below the EIP-3860 initcode limit.
    // This is not pool stock. The pool has no right to mint or withdraw cosmetics.
    Apparel public wardrobe; // original discovery selector retained
    Furniture public furniture;

    /// Only the permanently bound pool provides the round's design references.
    /// The rig lookup returns base + 1 because rig zero is valid.
    function designBase(uint256 id) external view returns (uint256) {
        DesignCatalog source = furniture.catalog();
        if (id < 256) return source.exists(13,id) ? 1 + source.baseOf(13,id) : 0;
        return source.baseOf(source.exists(12,id) ? 12 : 10,id);
    }

    constructor(Genesis g, Furniture furnishings) {
        if (address(furnishings.game()) != address(g) || address(furnishings.houses()) != address(g.houses())) {
            revert InvalidStock();
        }
        wardrobe = new Apparel(address(g.characters()), address(g));
        furniture = furnishings;
        game = g;
        home = g.homestead();
        seed = g.seed();
        store = OfficialStore(g.attributes().inventory());
        if (address(store) == address(0) || store.game() != g) revert InvalidStock();
        IWishVaults controller = IWishVaults(g.attributes().controller());
        recipeVault = controller.vault(Traits.Category.Item);
        if (recipeVault.code.length == 0 || recipeVault == address(store) || recipeVault == address(store.pool())
            || recipeVault == address(g.treasury())) revert InvalidStock();
        for (uint8 i; i < 4; ++i) {
            if (controller.vault(Traits.Category(i)) != recipeVault) revert InvalidStock();
        }
    }

    function reserved() public view returns (uint256) {
        return requested - resolved + unclaimed;
    }

    function available() public view returns (uint256) {
        (uint256 count,,) = inventoryPage(0, type(uint256).max);
        return count > reserved() ? count - reserved() : 0;
    }

    function needsSnapshot(uint256 id) public view returns (bool) {
        return wishes[id].state == 1 && !snapshots[id].ready;
    }

    /// The relay records the original receipt height before attempting any
    /// callback. A cached on-time word is binding even after a long delay.
    function expired(uint256 id) public view returns (bool) {
        Snapshot storage s = snapshots[id];
        if (wishes[id].state != 1 || received[id]) return false;
        if (s.empty) return true;
        if (block.number <= s.deadline) return false;
        if (!s.ready) return true;
        IWishRelay relay = IWishRelay(address(game.source()));
        uint256 key = relay.vrfId(address(game), (1 << 255) | id);
        uint256 arrived = relay.receivedBlock(key);
        return arrived == 0 || arrived > s.deadline;
    }

    function status(address player)
        public view returns (bool active, uint256 ageTicks, uint256 pendingId, bool claimable)
    {
        active = game.active(player);
        if (active) {
            uint256 start = game.activationBlock(player);
            RoundPolicy policy = game.policy();
            ageTicks = address(policy) == address(0)
                ? block.number - start
                : policy.wishTickAt(block.number) - policy.wishTickAt(start);
        }
        uint256 id = latest[player];
        if (id != 0 && wishes[id].state < 3) {
            pendingId = id;
            claimable = wishes[id].state == 2;
        }
    }

    /// Months are shared by all accounts. Eligibility remains personal and
    /// strictly greater than MONTH. Neither clock uses the current speed retroactively.
    function quota(address player) public view returns (
        uint256 monthIndex, uint256 ticksLeft, uint256 playerUsed,
        uint256 playerLimit, uint256 globalUsed, uint256 globalLimit
    ) {
        RoundPolicy policy = game.policy();
        uint256 epoch = home.epochBlock();
        uint256 elapsed;
        if (address(policy) == address(0)) {
            elapsed = block.number - epoch;
            playerLimit = 1;
            globalLimit = 13;
        } else {
            elapsed = policy.wishTickAt(block.number) - policy.wishTickAt(epoch);
            (playerLimit, globalLimit) = policy.wishLimits();
        }
        monthIndex = elapsed / MONTH;
        ticksLeft = MONTH - elapsed % MONTH;
        playerUsed = monthlyUsage[monthIndex][player];
        globalUsed = monthlyTotal[monthIndex];
    }

    function _reserveQuota(uint256 id) private {
        (uint256 period,, uint256 used, uint256 limit, uint256 total, uint256 cap) = quota(msg.sender);
        if (used >= limit || (cap != 0 && total >= cap)) revert MonthlyLimit();
        requestMonth[id] = period;
        monthlyUsage[period][msg.sender] = used + 1;
        monthlyTotal[period] = total + 1;
    }

    function weight(uint128 sale, uint8 amount) public pure returns (uint256) {
        if (amount != 1 && amount != 5 && amount != 10) revert InvalidAmount();
        uint256 value = 1e36 / (uint256(sale) + (uint256(amount) - 1) * 1 ether);
        return value == 0 ? 1 : value;
    }

    /// While a page is incomplete, outbound sales and burns wait. Once sealed,
    /// only stock promised to pending snapshots is protected. Subsequent
    /// deposits can still be sold. Moving between treasury addresses is neutral.
    function _unique(address asset) private view returns (bool) {
        return asset != address(home.farmGoods()) && asset != address(home.items());
    }

    function checkOutflow(address asset, uint256 token, uint256 units) public view {
        if (requested == resolved) return;
        if (needsSnapshot(requested)) revert InvalidStock();
        Floor memory floor = floors[asset][token];
        if (floor.through <= resolved) return;
        bool unique = _unique(asset);
        uint256 held = _held(Range(asset, 0, 0, unique), token, _holders());
        if (held - assigned[asset][token] + awards[asset][token] < units + floor.units) revert InvalidStock();
    }

    /// The pool can receive assets directly, outside the official store.
    /// Preserve both the aggregate snapshot floor and prizes held here for
    /// recipients whose delivery callback has not succeeded yet.
    function _withdraw(address token, address recipient, uint256 id, uint256 amount) private {
        if (msg.sender != home.owner()) revert Unauthorized();
        if (recipient == address(0) || recipient == address(this) || amount == 0) revert InvalidAmount();
        emit Withdrawn(token, recipient, id, amount);
    }

    function withdraw(address token, address recipient, uint256 amount) external nonReentrant {
        _withdraw(token, recipient, 0, amount);
        if (token == address(seed)) {
            if (amount % 1 ether != 0 || amount > seed.balanceOf(address(this)) - escrowedSeed) revert InvalidAmount();
        }
        IERC20(token).safeTransfer(recipient, amount);
    }

    function withdraw721(address token, address recipient, uint256 id) external nonReentrant {
        _withdraw(token, recipient, id, 1);
        if (assigned[token][id] != 0) revert InvalidStock();
        checkOutflow(token, id, 1);
        IERC721(token).safeTransferFrom(address(this), recipient, id);
    }

    function withdraw1155(address token, address recipient, uint256 id, uint256 amount) external nonReentrant {
        _withdraw(token, recipient, id, amount);
        if (amount > IERC1155(token).balanceOf(address(this), id) - assigned[token][id]) revert InvalidStock();
        checkOutflow(token, id, amount);
        IERC1155(token).safeTransferFrom(address(this), recipient, id, amount, "");
    }

    /// @notice Deposit wallet assets as unlisted treasury stock without payment,
    /// minting, retirement or a wish. Sort by numeric collection address, then
    /// token ID, so each selection has only one quantity and validation is linear.
    function discard(Discard[] calldata entries) external nonReentrant {
        game.checkOpen(4);
        if (game.wishingPool() != address(this) || !game.active(msg.sender)) revert Ineligible();
        if (entries.length == 0) revert InvalidDiscard();
        address pets = address(home.wildlife());
        address goods = address(home.farmGoods());
        address items = address(home.items());
        Habitat.Held[] memory team;
        for (uint256 i; i < entries.length; ++i) {
            Discard calldata row = entries[i];
            if (row.units == 0) revert InvalidDiscard();
            if (i != 0) {
                Discard calldata prev = entries[i - 1];
                if (row.asset < prev.asset || (row.asset == prev.asset && row.id <= prev.id)) revert InvalidDiscard();
            }
            if (row.asset == pets) {
                if (row.units != 1) revert InvalidDiscard();
                if (i == 0 || entries[i - 1].asset != pets) {
                    team = Habitat(home.wildlife().habitat()).equipped(msg.sender);
                }
                for (uint256 j; j < team.length; ++j) {
                    if (team[j].id == row.id) revert EquippedPet();
                }
                IERC721(pets).safeTransferFrom(msg.sender, address(store), row.id);
            } else {
                // Positive holdings can only come from the bound inventories'
                // registered issuance paths. Their transfer hooks preserve tool wear.
                if (row.asset != goods && row.asset != items) revert InvalidDiscard();
                IERC1155(row.asset).safeTransferFrom(msg.sender, address(store), row.id, row.units, "");
            }
            emit Discarded(msg.sender, row.asset, row.id, row.units);
        }
    }

    function wish(uint8 amount) external nonReentrant returns (uint256 id) {
        if (amount != 1 && amount != 5 && amount != 10) revert InvalidAmount();
        game.checkOpen(4);
        (bool active, uint256 age, uint256 pending,) = status(msg.sender);
        if (!active || age <= MONTH || pending != 0) revert Ineligible();
        if (needsSnapshot(requested) || game.wishingPool() != address(this)) revert Unavailable();
        id = ++requested;
        _reserveQuota(id);
        latest[msg.sender] = id;
        wishes[id] = Wish(msg.sender, amount, 1, address(0), 0, 0);
        snapshots[id].deadline = block.number + TIMEOUT;
        emit Requested(id, msg.sender, amount);
        _snapshot(id, true);
        if (needsSnapshot(id) && !_funded(wishes[id])) revert Unavailable();
    }

    function _funded(Wish storage w) private view returns (bool) {
        uint256 cost = uint256(w.amount) * 1 ether;
        return seed.allowance(w.player, address(this)) >= cost && seed.balanceOf(w.player) >= cost;
    }

    /// Scan registered token identities, retaining just nonempty positions.
    /// The limits bound one transaction, never the number of eligible lots.
    function _snapshot(uint256 id, bool first) private {
        Snapshot storage s = snapshots[id];
        Range[9] memory ranges = _ranges();
        address[5] memory holders = _holders();
        uint256 scanned;
        uint256 added;
        for (uint256 i = s.group; i < ranges.length; ++i) {
            Range memory r = ranges[i];
            uint256 start = i == s.group && s.nextId != 0 ? s.nextId : r.start;
            for (uint256 index = start; index < r.end; ++index) {
                if (scanned == 128 || added == 56) {
                    s.group = i;
                    s.nextId = index;
                    return;
                }
                ++scanned;
                uint256 token = _token(i, r.asset, index);
                uint256 units = _held(r, token, holders) - assigned[r.asset][token];
                if (units == 0) continue;
                if (units > type(uint128).max) revert InvalidStock();
                (,, OfficialStore.Price memory p) = store.quote(r.asset, token);
                uint96 previous = awards[r.asset][token];
                lots[id].push(Lot(r.asset, previous, token, uint128(units), p.sale));
                floors[r.asset][token] = Floor(uint64(id), uint192(units + previous));
                s.units += units;
                ++added;
            }
        }
        s.ready = true;
        Wish storage w = wishes[id];
        if (s.units < id - resolved || (!first && !_funded(w))) {
            if (first) revert Unavailable();
            s.empty = true;
            return;
        }
        // Empty paginated inventories never debit the player. Payment and
        // the randomness request are atomic even when another wallet finishes the scan.
        uint256 cost = uint256(w.amount) * 1 ether;
        escrowedSeed += cost;
        seed.safeTransferFrom(w.player, address(this), cost);
        s.deadline = block.number + TIMEOUT;
        game.requestWish(id);
        emit SnapshotReady(id, lots[id].length, s.deadline);
    }

    function snapshotPrice(uint256 id, uint256 index) external view returns (uint128) {
        return lots[id][index].sale;
    }

    /// Always save the word first. If the optional small automatic settlement
    /// runs out of gas the word survives, and settle() resumes permissionlessly.
    function fulfill(uint256 id, uint256 word) external nonReentrant {
        if (msg.sender != address(game)) revert Unauthorized();
        if (wishes[id].state == 4 || expired(id)) return;
        if (!snapshots[id].ready || wishes[id].state != 1 || received[id]) revert NotReady();
        received[id] = true;
        wishes[id].word = word;
        if (id == resolved + 1 && !needsSnapshot(requested) && gasleft() > 200_000) {
            try this.advance{gas: gasleft() - 65_000}() {} catch {}
        }
    }

    function advance() external {
        if (msg.sender != address(this)) revert Unauthorized();
        _resolve(resolved + 1);
        uint256 next = resolved + 1;
        if (received[next] && gasleft() > 400_000) _resolve(next);
    }

    function settle() external nonReentrant {
        bool building = needsSnapshot(requested);
        if (building) {
            if (!expired(requested)) {
                _snapshot(requested, false);
                if (!snapshots[requested].empty) return;
            } else {
                snapshots[requested].ready = true;
                snapshots[requested].empty = true;
            }
        }
        uint256 id = resolved + 1;
        if (expired(id)) {
            Wish storage w = wishes[id];
            w.state = 4;
            resolved = id;
            uint256 period = requestMonth[id];
            --monthlyUsage[period][w.player];
            --monthlyTotal[period];
            if (snapshots[id].empty) {
                w.amount = 0;
                emit Cancelled(id, w.player);
            } else {
                _releaseSeed(w.player, w.amount);
                emit Refunded(id, w.player);
            }
        } else if (received[id]) {
            _resolve(id);
        } else if (!building) revert NotReady();
    }

    function _releaseSeed(address recipient, uint8 amount) private {
        uint256 cost = uint256(amount) * 1 ether;
        escrowedSeed -= cost;
        seed.safeTransfer(recipient, cost);
    }

    function _mass(Lot storage lot, uint8 amount) private view returns (uint256) {
        uint256 spent = awards[lot.asset][lot.id] - lot.priorAwards;
        return (uint256(lot.units) - spent) * weight(lot.sale, amount);
    }

    /// Bounded two-pass weighted selection. Earlier awards are removed in
    /// FIFO order. Price edits and new deposits cannot alter a sealed draw.
    function _resolve(uint256 id) private {
        Snapshot storage s = snapshots[id];
        Wish storage w = wishes[id];
        Lot[] storage rows = lots[id];
        uint256 cursor = s.cursor;
        uint256 total = s.total;
        uint256 budget = 48;
        if (!s.picking) {
            while (cursor < rows.length && budget != 0) {
                total += _mass(rows[cursor++], w.amount);
                --budget;
            }
            if (cursor == rows.length) {
                s.picking = true;
                cursor = 0;
                total = w.word % total;
            }
        }
        if (s.picking) {
            while (cursor < rows.length && budget != 0) {
                uint256 value = _mass(rows[cursor], w.amount);
                if (total < value) {
                    _award(id, rows[cursor]);
                    return;
                }
                total -= value;
                ++cursor;
                --budget;
            }
        }
        s.cursor = cursor;
        s.total = total;
    }

    function _take(address asset, uint256 token, bool unique) private {
        address[5] memory holders = _holders();
        address owner;
        if (unique) {
            owner = IERC721(asset).ownerOf(token);
            if (owner == address(this)) return;
            if (owner == holders[3]) {
                game.treasury().releaseWish(asset, token);
                return;
            }
            if (owner == holders[4]) {
                store.pool().forward(asset, token);
                owner = address(store);
            }
        } else {
            if (IERC1155(asset).balanceOf(address(this), token) > assigned[asset][token]) return;
            if (IERC1155(asset).balanceOf(address(store), token) != 0) owner = address(store);
            else owner = holders[2];
        }
        if (owner != address(store)) IWishForward(owner).forward(asset, token, 1);
        store.releaseWish(asset, token);
    }

    function _award(uint256 id, Lot storage lot) private {
        Wish storage w = wishes[id];
        bool unique = _unique(lot.asset);
        _take(lot.asset, lot.id, unique);
        ++awards[lot.asset][lot.id];
        ++assigned[lot.asset][lot.id];
        ++unclaimed;
        resolved = id;
        w.asset = lot.asset;
        w.tokenId = lot.id;
        w.state = 2;
        _releaseSeed(address(store.pool()), w.amount);
        emit Awarded(id, w.asset, w.tokenId);
        if (gasleft() > 200_000) {
            try this.deliverAutomatic{gas: 155_000}(id) {} catch {}
        }
    }

    function deliverAutomatic(uint256 id) external {
        if (msg.sender != address(this)) revert Unauthorized();
        _deliver(id);
    }

    function claim(uint256 id) external nonReentrant {
        _deliver(id);
    }

    function _deliver(uint256 id) private {
        Wish storage w = wishes[id];
        if (w.state != 2) revert NotReady();
        w.state = 3;
        --assigned[w.asset][w.tokenId];
        --unclaimed;
        if (_unique(w.asset)) {
            IERC721(w.asset).safeTransferFrom(address(this), w.player, w.tokenId);
        } else {
            IERC1155(w.asset).safeTransferFrom(address(this), w.player, w.tokenId, 1, "");
        }
        emit Delivered(id, w.player);
    }

    // Properties have sparse IDs. Scan their stable mint order instead of a
    // design range. They cannot burn, so transfer and resale preserve every index.
    function _token(uint256 group, address asset, uint256 index) private view returns (uint256) {
        return group == 1 || group == 2 ? IERC721Enumerable(asset).tokenByIndex(index) : index;
    }

    struct Range {
        address asset;
        uint256 start;
        uint256 end;
        bool unique;
    }

    function _ranges() private view returns (Range[9] memory r) {
        r[0] = Range(address(home.characters()), 0, home.characters().nextCharacter(), true);
        r[1] = Range(address(home.houses()), 0, home.houses().totalSupply(), true);
        r[2] = Range(address(home.farms()), 0, home.farms().totalSupply(), true);
        address pets = address(home.wildlife());
        r[3] = Range(pets, 1, IWishPets(pets).issued() + 1, true);
        address goods = address(home.farmGoods());
        r[4] = Range(goods, 3000, 3016, false);
        r[5] = Range(goods, 4000, 4016, false);
        r[6] = Range(goods, 5000, 5011, false);
        r[7] = Range(goods, 6000, 6011, false);
        r[8] = Range(address(home.items()), 7000, game.attributes().nextItem(), false);
    }

    // Count each custody address exactly once. All managed recipe categories
    // resolve to the same vault. A plain ERC-721 transfer can also put an NFT
    // in a currency reserve without calling a receiver hook.
    function _holders() private view returns (address[5] memory holders) {
        holders[0] = address(store);
        holders[1] = address(this);
        holders[2] = recipeVault;
        holders[3] = address(game.treasury());
        holders[4] = address(store.pool());
    }

    function _held(Range memory r, uint256 id, address[5] memory holders) private view returns (uint256 n) {
        if (r.unique) {
            // Genesis founder IDs are sparse and old pets may have been retired.
            try IERC721(r.asset).ownerOf(id) returns (address owner) {
                for (uint256 i; i < holders.length; ++i) if (owner == holders[i]) return 1;
            } catch {}
            return 0;
        }
        for (uint256 i; i < holders.length; ++i) n += IERC1155(r.asset).balanceOf(holders[i], id);
    }

    /// @notice Physical inventory includes listed items and unclaimed awards
    /// until their actual transfer. Only available() reports unreserved draws.
    /// Pin pages to the same block. Cursor zero starts at character #0.
    /// next == 0 means the final ID has been counted.
    function inventoryPage(uint256 cursor, uint256 limit)
        public view returns (uint256 count, uint256 value, uint256 next)
    {
        if (limit == 0) revert InvalidAmount();
        Range[9] memory ranges = _ranges();
        address[5] memory holders = _holders();
        uint256 offset;
        for (uint256 i; i < ranges.length; ++i) {
            Range memory r = ranges[i];
            uint256 length = r.end - r.start;
            if (cursor < offset + length) {
                for (uint256 index = r.start + (cursor - offset); index < r.end; ++index) {
                    if (limit == 0) return (count, value, cursor);
                    ++cursor;
                    --limit;
                    uint256 id = _token(i, r.asset, index);
                    uint256 units = _held(r, id, holders);
                    if (units != 0) {
                        (,, OfficialStore.Price memory p) = store.quote(r.asset, id);
                        count += units;
                        value += units * p.sale;
                    }
                }
            }
            offset += length;
        }
    }

    function reserveBalance() public view returns (uint256 balance) {
        address[5] memory holders = _holders();
        for (uint256 i; i < holders.length; ++i) balance += seed.balanceOf(holders[i]);
    }

    function treasury() external view returns (uint256 seedBalance, uint256 nftCount, uint256 nftValue, uint256 free) {
        seedBalance = reserveBalance();
        (nftCount, nftValue,) = inventoryPage(0, type(uint256).max);
        free = nftCount > reserved() ? nftCount - reserved() : 0;
    }
}

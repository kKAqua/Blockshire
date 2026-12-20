// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {RoundPolicy} from "./RoundPolicy.sol";
import {Genesis} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {OfficialStore} from "./OfficialStore.sol";
import {Traits} from "./Traits.sol";

interface IWishVaults {
    function vault(Traits.Category category) external view returns (address);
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
    Homestead public immutable home;
    IERC20 public immutable seed;
    uint256 public constant MONTH = 30 * 900;
    uint256 public constant MAX_LOTS = 32;

    struct Lot {
        address asset;
        uint256 id;
        bytes32 key;
        uint128 units;
        bool unique;
    }

    struct Wish {
        address player;
        uint8 amount;
        uint8 state; // 1 waiting, 2 awarded, 3 delivered
        address asset;
        uint256 tokenId;
        uint256 word;
    }

    Lot[] public lots;
    uint256 public stock;
    uint256 public requested;
    uint256 public resolved;
    mapping(address => uint256) public latest;
    mapping(uint256 => Wish) public wishes;
    mapping(uint256 => bool) public received;
    mapping(uint256 => uint128[]) private prices;
    mapping(address => mapping(uint256 => uint256)) public assigned;

    error InvalidStock();
    error InvalidAmount();
    error Ineligible();
    error Unavailable();
    error Unauthorized();
    error NotReady();

    event Allocated(address indexed asset, uint256 indexed id, uint256 units);
    event Returned(address indexed asset, uint256 indexed id, uint256 units);
    event Requested(uint256 indexed id, address indexed player, uint8 amount);
    event Awarded(uint256 indexed id, address indexed asset, uint256 indexed tokenId);
    event Delivered(uint256 indexed id, address indexed player);

    constructor(Genesis g) {
        game = g;
        home = g.homestead();
        seed = g.seed();
        store = OfficialStore(g.attributes().inventory());
        if (address(store) == address(0) || store.game() != g) revert InvalidStock();
    }

    function lotCount() external view returns (uint256) {
        return lots.length;
    }

    /// @dev Only the store's explicit unlisted-stock transfer can add lots.
    /// While any random word is outstanding, neither lot order nor membership
    /// can be changed by an administrator or by a player transferring a gift.
    function _receive(address from, uint256 id, uint256 units, bool unique) private {
        if (from != address(store) || requested != resolved || units == 0 || units > type(uint128).max) {
            revert InvalidStock();
        }
        (bytes32 key,,) = store.quote(msg.sender, id);
        stock += units;
        emit Allocated(msg.sender, id, units);
        for (uint256 i; i < lots.length; ++i) {
            Lot storage lot = lots[i];
            if (lot.asset == msg.sender && lot.id == id) {
                lot.units += uint128(units);
                return;
            }
        }
        Lot memory next = Lot(msg.sender, id, key, uint128(units), unique);
        for (uint256 i; i < lots.length; ++i) {
            if (lots[i].units == 0) {
                lots[i] = next;
                return;
            }
        }
        if (lots.length == MAX_LOTS) revert InvalidStock();
        lots.push(next);
    }

    function onERC721Received(address, address from, uint256 id, bytes memory)
        public override nonReentrant returns (bytes4)
    {
        _receive(from, id, 1, true);
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address, address from, uint256 id, uint256 units, bytes memory)
        public override nonReentrant returns (bytes4)
    {
        _receive(from, id, units, false);
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(address, address, uint256[] memory, uint256[] memory, bytes memory)
        public pure override returns (bytes4)
    {
        revert InvalidStock();
    }

    function returnStock(uint256 index, address asset, uint256 id, uint128 units) external nonReentrant {
        if (msg.sender != home.owner()) revert Unauthorized();
        Lot storage lot = lots[index];
        if (requested != resolved || lot.asset != asset || lot.id != id || units == 0 || units > lot.units) {
            revert InvalidStock();
        }
        lot.units -= units;
        stock -= units;
        _transfer(asset, id, lot.unique, address(store), units);
        emit Returned(asset, id, units);
    }

    function available() public view returns (uint256) {
        return stock - (requested - resolved);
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
        if (id != 0 && wishes[id].state != 3) {
            pendingId = id;
            claimable = wishes[id].state == 2 || (id == resolved + 1 && received[id]);
        }
    }

    /// @notice Price in SEED base units, pledge in whole SEED. A larger pledge
    /// flattens the curve but never gives a pricier unit a higher weight.
    function weight(uint128 sale, uint8 amount) public pure returns (uint256) {
        if (amount != 1 && amount != 5 && amount != 10) revert InvalidAmount();
        uint256 value = 1e36 / (uint256(sale) + (uint256(amount) - 1) * 1 ether);
        return value == 0 ? 1 : value;
    }

    function wish(uint8 amount) external nonReentrant returns (uint256 id) {
        if (amount != 1 && amount != 5 && amount != 10) revert InvalidAmount();
        game.checkOpen(4);
        (bool active, uint256 age, uint256 pending,) = status(msg.sender);
        if (!active || age <= MONTH || pending != 0) revert Ineligible();
        if (available() == 0 || game.wishingPool() != address(this)) revert Unavailable();

        id = ++requested;
        latest[msg.sender] = id;
        wishes[id] = Wish(msg.sender, amount, 1, address(0), 0, 0);
        for (uint256 i; i < lots.length; ++i) {
            prices[id].push(store.price(lots[i].key).sale);
        }
        seed.safeTransferFrom(msg.sender, address(store.pool()), uint256(amount) * 1 ether);
        game.requestWish(id);
        emit Requested(id, msg.sender, amount);
    }

    function snapshotPrice(uint256 id, uint256 index) external view returns (uint128) {
        return prices[id][index];
    }

    /// @dev A late callback can only store its own word. Zero is valid.
    /// Always retain enough gas to let the relay record successful delivery.
    function fulfill(uint256 id, uint256 word) external nonReentrant {
        if (msg.sender != address(game)) revert Unauthorized();
        if (wishes[id].state != 1 || received[id]) revert NotReady();
        received[id] = true;
        wishes[id].word = word;
        _settle();
    }

    function settle() external nonReentrant {
        uint256 before = resolved;
        _settle();
        if (resolved == before) revert NotReady();
    }

    function _settle() private {
        while (received[resolved + 1] && gasleft() > 220_000 + 7_000 * lots.length) {
            uint256 id = ++resolved;
            Wish storage w = wishes[id];
            uint256 total;
            uint256[] memory weights = new uint256[](lots.length);
            for (uint256 i; i < lots.length; ++i) {
                weights[i] = uint256(lots[i].units) * weight(prices[id][i], w.amount);
                total += weights[i];
            }
            uint256 ticket = w.word % total;
            uint256 index;
            while (ticket >= weights[index]) ticket -= weights[index++];
            Lot storage winner = lots[index];
            --winner.units;
            --stock;
            ++assigned[winner.asset][winner.id];
            w.asset = winner.asset;
            w.tokenId = winner.id;
            w.state = 2;
            emit Awarded(id, w.asset, w.tokenId);
            // A receiver refusal never undoes allocation or blocks the next wish.
            if (gasleft() > 200_000) {
                try this.deliverAutomatic{gas: 155_000}(id) {} catch {}
            }
        }
    }

    function deliverAutomatic(uint256 id) external {
        if (msg.sender != address(this)) revert Unauthorized();
        _deliver(id);
    }

    /// @notice Anyone can complete delivery, always to the original donor.
    function claim(uint256 id) external nonReentrant {
        if (wishes[id].state == 1) {
            _settle();
            if (wishes[id].state == 3) return;
        }
        _deliver(id);
    }

    function _deliver(uint256 id) private {
        Wish storage w = wishes[id];
        if (w.state != 2) revert NotReady();
        w.state = 3;
        --assigned[w.asset][w.tokenId];
        bool unique = w.asset == address(home.characters()) || w.asset == address(home.wildlife());
        _transfer(w.asset, w.tokenId, unique, w.player, 1);
        emit Delivered(id, w.player);
    }

    function _transfer(address asset, uint256 id, bool unique, address to, uint256 units) private {
        if (unique) IERC721(asset).safeTransferFrom(address(this), to, id);
        else IERC1155(asset).safeTransferFrom(address(this), to, id, units, "");
    }

    // Enumerate the six registered collections by their on-chain ID bounds.
    // These read-only scans are never on the gas path of a wish or callback.
    struct Range {
        address asset;
        uint256 start;
        uint256 end;
        bool unique;
    }

    function _ranges() private view returns (Range[9] memory r) {
        r[0] = Range(address(home.characters()), 0, home.characters().nextCharacter(), true);
        r[1] = Range(address(home.houses()), 0, home.nextPropertyId(AssetRegistry.Kind.House), false);
        r[2] = Range(address(home.farms()), 0, home.nextPropertyId(AssetRegistry.Kind.Farm), false);
        address pets = address(home.wildlife());
        r[3] = Range(pets, 1, IWishPets(pets).issued() + 1, true);
        address goods = address(home.farmGoods());
        r[4] = Range(goods, 3000, 3016, false);
        r[5] = Range(goods, 4000, 4016, false);
        r[6] = Range(goods, 5000, 5011, false);
        r[7] = Range(goods, 6000, 6011, false);
        r[8] = Range(address(home.items()), 7000, game.attributes().nextItem(), false);
    }

    function _holders() private view returns (address[7] memory holders) {
        holders[0] = address(store);
        holders[1] = address(this);
        IWishVaults controller = IWishVaults(game.attributes().controller());
        for (uint8 i; i < 4; ++i) holders[2 + i] = controller.vault(Traits.Category(i));
        holders[6] = controller.vault(Traits.Category.Item);
    }

    function _held(Range memory r, uint256 id, address[7] memory holders) private view returns (uint256 n) {
        if (r.unique) {
            // Genesis founder IDs are sparse and old pets may have been retired.
            try IERC721(r.asset).ownerOf(id) returns (address owner) {
                for (uint256 i; i < holders.length; ++i) if (owner == holders[i]) return 1 - assigned[r.asset][id];
            } catch {}
            return 0;
        }
        for (uint256 i; i < holders.length; ++i) n += IERC1155(r.asset).balanceOf(holders[i], id);
        n -= assigned[r.asset][id];
    }

    /// @notice Pin pages to the same block. Cursor zero starts at character #0.
    /// next == 0 means the final ID has been counted.
    function inventoryPage(uint256 cursor, uint256 limit)
        public view returns (uint256 count, uint256 value, uint256 next)
    {
        if (limit == 0) revert InvalidAmount();
        Range[9] memory ranges = _ranges();
        address[7] memory holders = _holders();
        uint256 offset;
        for (uint256 i; i < ranges.length; ++i) {
            Range memory r = ranges[i];
            uint256 length = r.end - r.start;
            if (cursor < offset + length) {
                for (uint256 id = r.start + (cursor - offset); id < r.end; ++id) {
                    if (limit == 0) return (count, value, cursor);
                    ++cursor;
                    --limit;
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
        balance = seed.balanceOf(address(store.pool())) + seed.balanceOf(address(game.treasury()));
        address[7] memory holders = _holders();
        for (uint256 i; i < holders.length; ++i) balance += seed.balanceOf(holders[i]);
    }

    function treasury() external view returns (uint256 seedBalance, uint256 nftCount, uint256 nftValue, uint256 free) {
        seedBalance = reserveBalance();
        (nftCount, nftValue,) = inventoryPage(0, type(uint256).max);
        free = available();
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Economy} from "./Economy.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";
import {Genesis} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {Outflow} from "./Outflow.sol";

interface IListedEstate {
    function farmRevision(uint256 tokenId) external view returns (uint256);
}

/// @notice Non-custodial fixed-price SEED orders. The six collections and treasury come
/// from one Genesis deployment. The market cannot mint assets, change prices or withdraw.
contract Marketplace is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Status {
        Unknown,
        Open,
        Filled,
        Cancelled,
        Expired,
        Moved,
        Unapproved
    }

    struct Order {
        address seller;
        uint64 expiry;
        bool cancelled;
        address asset;
        uint256 tokenId;
        uint128 quantity;
        uint128 remaining;
        uint128 unitPrice;
        uint256 version;
    }

    uint256 public FEE_BPS = 200;
    uint64 public feeRevision;
    // A rate fits 14 bits. Keep the public uint256 getter and fix the
    // quote at listing time. Sixteen orders share a storage word.
    mapping(uint256 => uint16[16]) private feePages;

    function orderFeeBps(uint256 id) public view returns (uint256) {
        return feePages[id >> 4][id & 15];
    }
    event FeeChanged(uint64 indexed revision, uint256 bps);

    function setFee(uint256 bps, uint64 expectedRevision) external {
        if (msg.sender != marketRound.homestead().owner() || feeRevision != expectedRevision || bps == 0 || bps >= 10000) {
            revert InvalidTerms();
        }
        FEE_BPS = bps;
        emit FeeChanged(++feeRevision, bps);
    }
    uint256 public constant PAGE_LIMIT = 50;
    // Constructor-only links. Store them once instead of embedding each
    // address repeatedly in the combined market and animal policy runtime.
    Genesis internal marketRound;

    function game() public view virtual returns (address) {
        return address(marketRound);
    }
    IERC20 public seed;
    // Stable activation treasury binding used to verify the round before the
    // store exists. Actual settlement uses the live buyback reserve below.
    address public treasury;
    address public characters;
    address public pets;
    address public houses;
    address public farms;
    address public farmGoods;
    address public items;

    uint256 public orderCount;
    mapping(uint256 => Order) private orders;
    mapping(address seller => mapping(address asset => mapping(uint256 tokenId => uint256 orderId))) public latest;

    error WildlifeNotLinked();
    error Inactive();
    error UnknownAsset();
    error InvalidTerms();
    error AlreadyListed();
    error InsufficientInventory();
    error MissingApproval();
    error NotOpen();
    error NotSeller();
    error InvalidQuantity();
    error InvalidRecipient();
    error PriceLimit();
    error InvalidPage();

    event Listed(
        uint256 indexed id,
        address indexed seller,
        address indexed asset,
        uint256 tokenId,
        uint128 quantity,
        uint128 unitPrice,
        uint64 expiry
    );
    event Filled(
        uint256 indexed id,
        address indexed seller,
        address indexed buyer,
        address recipient,
        uint128 units,
        uint256 paid,
        uint256 fee,
        uint128 remaining
    );
    event Cancelled(uint256 indexed id, address indexed seller, uint128 unfilled);

    constructor(Genesis genesis) {
        Homestead home = genesis.homestead();
        address wildlife = address(home.wildlife());
        if (wildlife == address(0)) revert WildlifeNotLinked();
        marketRound = genesis;
        seed = genesis.seed();
        treasury = address(genesis.treasury());
        characters = address(genesis.characters());
        pets = wildlife;
        houses = address(genesis.houses());
        farms = address(genesis.farms());
        farmGoods = address(home.farmGoods());
        items = address(home.items());
    }

    modifier onlyPlayer() {
        if (!marketRound.active(msg.sender)) revert Inactive();
        _;
    }

    function _is721(address asset) private view returns (bool) {
        if (asset == characters || asset == pets || asset == houses || asset == farms) return true;
        if (asset == farmGoods || asset == items) return false;
        revert UnknownAsset();
    }

    function _approved(address asset, address seller, uint256 tokenId, bool unique) private view returns (bool) {
        // Both token standards implement the same isApprovedForAll selector.
        return IERC1155(asset).isApprovedForAll(seller, address(this))
            || (unique && IERC721(asset).getApproved(tokenId) == address(this));
    }

    function _checkInventory(address asset, address seller, uint256 id, uint128 amount, bool unique) private view {
        if (unique) {
            if (IERC721(asset).ownerOf(id) != seller) revert InsufficientInventory();
        } else if (IERC1155(asset).balanceOf(seller, id) < amount) {
            revert InsufficientInventory();
        }
    }

    /// @notice Orders are numbered from one. Expiry is the first block where a purchase must fail.
    function list(address asset, uint256 tokenId, uint128 quantity, uint128 unitPrice, uint64 expiry)
        external
        onlyPlayer
        nonReentrant
        returns (uint256 id)
    {
        return _list(asset, tokenId, quantity, unitPrice, expiry);
    }

    function listAtFee(address asset, uint256 tokenId, uint128 quantity, uint128 unitPrice, uint64 expiry, uint256 expectedFeeBps)
        external onlyPlayer nonReentrant returns (uint256)
    {
        if (expectedFeeBps != FEE_BPS) revert InvalidTerms();
        return _list(asset, tokenId, quantity, unitPrice, expiry);
    }

    function _list(address asset, uint256 tokenId, uint128 quantity, uint128 unitPrice, uint64 expiry)
        private returns (uint256 id)
    {
        marketRound.checkOpen(3);
        bool unique = _is721(asset);
        // A one-unit fill must pay a positive fee and leave positive proceeds.
        uint256 rate = FEE_BPS;
        if (
            quantity == 0 || (unique && quantity != 1) || expiry <= block.number
                || unitPrice % 1 ether != 0 || unitPrice <= Economy.marketFee(unitPrice, rate)
        ) {
            revert InvalidTerms();
        }
        _checkInventory(asset, msg.sender, tokenId, quantity, unique);
        if (!_approved(asset, msg.sender, tokenId, unique)) revert MissingApproval();
        uint256 prior = latest[msg.sender][asset][tokenId];
        if (prior != 0 && status(prior) == Status.Open) revert AlreadyListed();
        id = ++orderCount;
        feePages[id >> 4][id & 15] = uint16(rate);
        latest[msg.sender][asset][tokenId] = id;
        orders[id] = Order(
            msg.sender,
            expiry,
            false,
            asset,
            tokenId,
            quantity,
            quantity,
            unitPrice,
            _version(asset, msg.sender, tokenId)
        );
        emit Listed(id, msg.sender, asset, tokenId, quantity, unitPrice, expiry);
    }

    // Both counters are monotonic. A new crop or harvest invalidates a farm
    // quote even without an ownership change. Time alone still advances growth.
    function _version(address asset, address seller, uint256 tokenId) private view returns (uint256 v) {
        v = Outflow(asset).outflow(seller, tokenId);
        if (asset == farms) v += IListedEstate(address(marketRound.homestead())).farmRevision(tokenId);
    }

    function order(uint256 id) external view returns (Order memory) {
        return orders[id];
    }

    /// @notice Open describes the listing only. Delivery also depends on live farm locks,
    /// recipient capacity and receiver callbacks, all of which are checked at settlement.
    function status(uint256 id) public view returns (Status) {
        Order storage o = orders[id];
        if (o.seller == address(0)) return Status.Unknown;
        if (o.remaining == 0) return Status.Filled;
        if (o.cancelled) return Status.Cancelled;
        if (block.number >= o.expiry) return Status.Expired;
        if (_version(o.asset, o.seller, o.tokenId) != o.version) return Status.Moved;
        if (!_approved(o.asset, o.seller, o.tokenId, _is721(o.asset))) return Status.Unapproved;
        return Status.Open;
    }

    /// @notice Read consecutive IDs without an indexer. The first record corresponds to firstId.
    function page(uint256 firstId, uint256 limit)
        external
        view
        returns (Order[] memory records, Status[] memory states)
    {
        if (firstId == 0 || limit == 0 || limit > PAGE_LIMIT) {
            revert InvalidPage();
        }
        uint256 count = firstId > orderCount ? 0 : Math.min(limit, orderCount - firstId + 1);
        records = new Order[](count);
        states = new Status[](count);
        for (uint256 i; i < count; ++i) {
            records[i] = orders[firstId + i];
            states[i] = status(firstId + i);
        }
    }

    /// @notice Whole-SEED settlement. Buying several units at once incurs a
    /// single fee. Separate purchases can cost the seller more in total.
    function quote(uint256 id, uint128 units) public view returns (uint256 paid, uint256 fee, uint256 proceeds) {
        if (status(id) != Status.Open) revert NotOpen();
        Order storage o = orders[id];
        if (units == 0 || units > o.remaining) revert InvalidQuantity();
        // Both factors are uint128.
        unchecked { paid = uint256(units) * o.unitPrice; }
        fee = Economy.marketFee(paid, orderFeeBps(id));
        proceeds = paid - fee;
    }

    function cancel(uint256 id) external nonReentrant {
        Order storage o = orders[id];
        if (o.seller != msg.sender) revert NotSeller();
        Status state = status(id);
        if (state != Status.Open && state != Status.Unapproved) revert NotOpen();
        o.cancelled = true;
        emit Cancelled(id, msg.sender, o.remaining);
    }

    /// @notice The buyer authorizes the market to spend SEED. Seller and buyback reserve are paid directly.
    function buy(uint256 id, uint128 units, uint256 maxPayment, address recipient) external onlyPlayer nonReentrant {
        marketRound.checkOpen(3);
        (uint256 paid, uint256 fee, uint256 proceeds) = quote(id, units);
        Order storage o = orders[id];
        if (paid > maxPayment) revert PriceLimit();
        if (msg.sender == o.seller || recipient == address(0) || recipient == o.seller) revert InvalidRecipient();
        bool unique = _is721(o.asset);
        _checkInventory(o.asset, o.seller, o.tokenId, units, unique);

        // Exactly one positive outgoing transfer is expected for this fill. Any other
        // departure during receiver callbacks invalidates the rest, even if inventory returns.
        o.remaining -= units;
        ++o.version;
        seed.safeTransferFrom(msg.sender, o.seller, proceeds);
        seed.safeTransferFrom(msg.sender, marketRound.homestead().shop(), fee);
        if (unique) IERC721(o.asset).safeTransferFrom(o.seller, recipient, o.tokenId);
        else IERC1155(o.asset).safeTransferFrom(o.seller, recipient, o.tokenId, units, "");
        emit Filled(id, o.seller, msg.sender, recipient, units, paid, fee, o.remaining);
    }
}

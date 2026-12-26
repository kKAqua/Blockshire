// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {PaidDraw, PaidDrawFactory, IWishReceiver} from "./PaidDraw.sol";
import {FarmRules} from "./FarmRules.sol";

import {IBoard} from "./IRoundAccess.sol";

import {RoundPolicy} from "./RoundPolicy.sol";

import {Homestead, IWildlife} from "./Homestead.sol";
import {Admission} from "./Admission.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {Traits} from "./Traits.sol";
import {Metadata} from "./Metadata.sol";
import {GenesisCharacters, PropertyCollection} from "./GenesisAssets.sol";

/// @dev Adapter must return the result asynchronously to the caller's fulfill method.
interface IRandomSource {
    function request(uint256 requestId) external;
    function requestFounder(uint256 requestId) external;
}

interface IStarterTools {
    function issueStarterTools(address player) external;
}

contract Genesis is Admission, Metadata {
    enum Category {
        Character,
        House,
        Farm
    }
    enum State {
        Locked,
        Available,
        Pending,
        Fulfilled,
        Minted
    }

    struct Draw {
        address player;
        Category category;
        State state;
        bool received;
        uint256 word;
        uint256 tokenId;
    }

    Homestead public homestead;
    RoundPolicy public policy;
    address public npcBoard;
    event RoundConfigured(address indexed policy, address indexed board);

    function configureRound(address policy_, address board_) external onlyOwner {
        if (
            address(policy) != address(0) || attributes.controller() == address(0)
                || RoundPolicy(policy_).game() != address(this) || IBoard(board_).game() != address(this)
                || policy_ == board_
        ) revert InvalidHomestead();
        policy = RoundPolicy(policy_);
        npcBoard = board_;
        seed.fundBuybacks(homestead.shop());
        emit RoundConfigured(policy_, board_);
    }

    function playTime() external view returns (uint256) {
        return address(policy) == address(0) ? block.number : policy.gameTick();
    }

    function maxLifespan(uint256 tokenId) external view returns (uint32) {
        if (address(policy) != address(0)) return policy.maxLifespan(tokenId);
        uint32 initial = FarmRules.defaultLife(tokenId);
        if (initial == 0) revert Unavailable();
        return initial;
    }

    function checkOpen(uint8 module) public view override {
        if (address(policy) != address(0)) policy.checkOpen(module);
    }

    function requireService(uint256 npcId, uint8 category, uint8 action) external view {
        if (npcBoard == address(0)) return;
        if (category == 5 || category == 7) {
            address desk = seed.monetary();
            if (desk != address(0) && msg.sender != desk) revert InvalidHomestead();
        }
        IBoard(npcBoard).requireService(npcId, category, action);
    }

    IRandomSource public source;
    PaidDraw public paidDraw;
    uint256 private constant PAID_FLAG = 1 << 254;
    address public wishingPool;
    uint256 private constant WISH_FLAG = 1 << 255;
    event WishingPoolBound(address indexed pool);

    /// @dev One pool per round. The existing authenticated relay still has
    /// just two consumers. Two top bits separate wishes, paid and starter draws.
    function bindWishingPool(address pool_) external onlyOwner {
        if (wishingPool != address(0)) revert Unavailable();
        (address room, address decor) = paidDraw.checkedCollections(pool_, address(characters), address(houses));
        wishingPool = pool_;
        characters.bindWardrobe(room);
        houses.bindFurniture(decor);
        emit WishingPoolBound(pool_);
    }

    function requestWish(uint256 id) external {
        if (msg.sender != wishingPool || id >= WISH_FLAG) revert Unavailable();
        source.request(WISH_FLAG | id);
    }

    function requestPaid(uint256 ticket) external {
        if (msg.sender != address(paidDraw)) revert Unavailable();
        source.request(PAID_FLAG | ticket);
    }

    GenesisCharacters public characters;
    PropertyCollection public houses;
    PropertyCollection public farms;

    mapping(address => mapping(Category => uint256)) public requestOf;
    mapping(uint256 => Draw) public draws;
    // Key by request, never by owner. Admin repeats must not inherit a starter's intent.
    mapping(uint256 => bool) public bundled;
    // While a full redraw is pending no single-pool request may supersede it.
    mapping(address => uint256) private replacing;
    uint256 public requestCount;
    uint256 public assigned;
    uint256[13] private characterQueue;
    uint256 private queued;
    uint8[13] private pool;

    error Unavailable();
    error InvalidHomestead();
    event HomesteadLinked(address indexed home);
    error UnauthorizedSource();
    error InvalidCallback();
    error NotReady();

    event Requested(address indexed player, Category indexed category, uint256 indexed requestId);
    event Received(uint256 indexed requestId);
    event Resolved(uint256 indexed requestId, uint256 tokenId);
    event Claimed(uint256 indexed requestId, address indexed player, uint256 tokenId);

    constructor(address admin, IRandomSource randomSource)
        Admission(admin, address(randomSource))
    {
        if (address(randomSource).code.length == 0) revert UnauthorizedSource();
        source = randomSource;
        for (uint8 i; i < CAPACITY; ++i) {
            pool[i] = i;
        }
    }

    /// @notice Publish exactly the full draft reviewed by the owner. No factory defaults.
    function finalizeGenesis(bytes32 expected) external onlyOwner {
        seed.plan().finalize(expected);
        attributes.bootstrap(seed.plan());
        _createEngine(address(source));
    }

    /// @notice Split creation keeps both initcodes within the EVM limit. One immutable link per round.
    function linkHomestead(Homestead home) external onlyOwner {
        if (
            !seed.plan().finalized() || address(homestead) != address(0) || address(home).code.length == 0
                || address(home.admission()) != address(this) || address(home.currency()) != address(seed)
                || home.shop() != address(treasury) || home.owner() != owner()
        ) revert InvalidHomestead();
        homestead = home;
        characters = home.characters();
        houses = home.houses();
        farms = home.farms();
        paidDraw = PaidDrawFactory(home.initializeLand()).create();
        emit HomesteadLinked(address(home));
    }

    function _registry() internal view override returns (Homestead) {
        return homestead;
    }

    function _checkEditor() internal view override {
        _checkOwner();
    }

    function _requireSetup() internal view virtual override {
        if (npcBoard == address(0) || seed.totalSupply() == 0) revert InvalidHomestead();
    }

    uint256 public administrativeFounders;

    function seatsLeft() public view returns (uint256) {
        return CAPACITY - queued - administrativeFounders;
    }

    /// @dev No administrator can take a pending or already assigned result.
    function issueStockFounder(uint256 id) external nonReentrant {
        if (msg.sender != attributes.controller() || assigned != queued || id >= CAPACITY) revert Unavailable();
        uint256 n = seatsLeft();
        for (uint256 i; i < n; ++i) {
            if (pool[i] == id) {
                pool[i] = pool[n - 1];
                ++administrativeFounders;
                homestead.issueFounder(attributes.inventory(), id);
                return;
            }
        }
        revert Unavailable();
    }

    function status(address player, Category category) public view returns (State) {
        if (!active[player]) return State.Locked;
        uint256 id = requestOf[player][category];
        return id == 0 ? _availability(player, category) : draws[id].state;
    }

    function _availability(address player, Category category) private view returns (State) {
        return paidDraw.canStart(player, uint8(category)) ? State.Available : State.Locked;
    }

    function requestDraw(Category category) external nonReentrant returns (uint256 id) {
        if (address(homestead) == address(0) || status(msg.sender, category) != State.Available) revert Unavailable();
        return _request(category);
    }

    /// @notice Pay the reviewed activation quote and reserve all three packs.
    /// Failure in any reservation or starter grant rolls back the entire payment.
    function activateAndDraw(IERC20 token, uint256 expectedPrice, uint256 expectedVersion) external nonReentrant {
        _activate(token, expectedPrice, expectedVersion);
        _bundle(7, false);
    }

    /// @notice Submit the exact reviewed subset in one transaction. Bits 0/1/2 = character/house/farm.
    /// A stale selection reverts the entire transaction, including bookings and prepaid requests.
    function drawGenesisBundle(uint8 mask) external nonReentrant {
        _bundle(mask, false);
    }

    /// @notice Request the whole next set and select it on delivery. An occupied
    /// roster can release a conflicting farm under the normal roster rules.
    function requestAdminBundle() external onlyOwner nonReentrant {
        replacing[msg.sender] = requestCount + 1;
        _bundle(7, true);
    }

    function _bundle(uint8 mask, bool repeat) private {
        if (mask == 0 || mask > 7 || address(homestead) == address(0)) revert Unavailable();
        if (block.chainid == 84532 && wishingPool == address(0)) revert Unavailable();
        for (uint8 i; i < 3; ++i) {
            if ((mask & (1 << i)) == 0) continue;
            Category category = Category(i);
            if (status(msg.sender, category) != (repeat ? State.Minted : State.Available)) revert Unavailable();
            if (repeat && _availability(msg.sender, category) != State.Available) revert Unavailable();
            bundled[_request(category)] = true;
        }
        IWildlife wildlife = homestead.wildlife();
        if (address(wildlife) != address(0)) IStarterTools(address(wildlife.workshop())).issueStarterTools(msg.sender);
    }

    /// @dev Homestead checks live balances after the recipient hook, including token ID zero.
    function ownsSlot(address player, uint8 kind, uint256 id) external view returns (bool) {
        if (kind == 0) return characters.ownerOf(id) == player;
        if (kind > 2) return false;
        return (kind == 1 ? houses : farms).ownedBy(player, id);
    }

    /// @notice Repeat a completed owner draw using the same finite player pool.
    /// @dev The first draw requires activation. Never replace an undelivered result.
    function requestAdminDraw(Category category) external onlyOwner nonReentrant returns (uint256 id) {
        if (replacing[msg.sender] != 0 || status(msg.sender, category) != State.Minted || _availability(msg.sender, category) != State.Available) {
            revert Unavailable();
        }
        return _request(category);
    }

    function _request(Category category) private returns (uint256 id) {
        checkOpen(2);
        paidDraw.bookStarter(msg.sender, uint8(category));
        id = ++requestCount;
        requestOf[msg.sender][category] = id;
        // Request IDs are monotonic. The unused fields are zero by construction.
        Draw storage draw = draws[id];
        draw.player = msg.sender;
        draw.category = category;
        draw.state = State.Pending;
        if (category == Category.Character) characterQueue[queued++] = id;
        emit Requested(msg.sender, category, id);
        if (category == Category.Character || replacing[msg.sender] != 0) source.requestFounder(id);
        else source.request(id);
    }

    /// @notice Store randomness separately from all ERC receiver calls.
    function fulfill(uint256 id, uint256 word) external nonReentrant {
        if (msg.sender != address(source)) revert UnauthorizedSource();
        if (id >= WISH_FLAG) {
            IWishReceiver(wishingPool).fulfill(id ^ WISH_FLAG, word);
            return;
        }
        if (id >= PAID_FLAG) {
            paidDraw.fulfill(id ^ PAID_FLAG, word);
            return;
        }
        Draw storage draw = draws[id];
        if (draw.state != State.Pending || draw.received) revert InvalidCallback();
        draw.received = true;
        emit Received(id);
        if (draw.category == Category.Character) {
            draw.word = word;
            if (attributes.controller() != address(0)) _settleCharacters();
            return;
        }
        uint256 propertyId = attributes.controller() == address(0)
            ? attributes.reserveDraw(Traits.Category(uint8(draw.category)), 1, word)
            : paidDraw.resolveStarter(uint8(draw.category), word);
        _resolve(id, propertyId);
    }

    /// @notice Permissionless, bounded to 13 entries, strictly in request order.
    function settleCharacters() external nonReentrant {
        _settleCharacters();
    }

    function _settleCharacters() private {
        while (assigned < queued) {
            uint256 id = characterQueue[assigned];
            Draw storage draw = draws[id];
            if (!draw.received) break;
            uint256 remaining = CAPACITY - assigned - administrativeFounders;
            uint256 index = draw.word % remaining;
            uint256 founder = pool[index];
            pool[index] = pool[remaining - 1];
            assigned++;
            _resolve(id, founder);
        }
    }

    function _resolve(uint256 id, uint256 tokenId) private {
        Draw storage draw = draws[id];
        draw.tokenId = tokenId;
        draw.state = State.Fulfilled;
        emit Resolved(id, tokenId);
        if (attributes.controller() == address(0)) return;
        // Keep enough gas to lock every remaining result even on reverse callbacks.
        // queued - assigned is at most CAPACITY, so the reserve never overflows.
        unchecked {
            uint256 reserve = draw.category == Category.Character ? (queued - assigned) * 42_000 + 40_000 : 40_000;
            if (gasleft() > reserve + 140_000) {
                uint256 stipend = gasleft() - reserve - 8000;
                // A complete redraw may switch the active farm after minting.
                uint256 cap = replacing[draw.player] != 0 ? 1_850_000 : 850_000;
                if (stipend > cap) stipend = cap;
                try this.deliverAutomatic{gas: stipend}(draw.player, draw.category) {
                    return;
                } catch {}
            }
        }
        emit DeliveryDeferred(id, draw.player);
    }
    event StarterSkipped(uint256 indexed requestId, address indexed player);
    event DeliveryDeferred(uint256 indexed requestId, address indexed player);

    /// @dev A receiver rejection undoes only the isolated mint, never the recorded draw.
    function deliverAutomatic(address player, Category category) external {
        if (msg.sender != address(this)) revert UnauthorizedSource();
        _deliver(player, category);
    }

    function claim(Category category) external nonReentrant {
        _deliver(msg.sender, category);
    }

    /// @notice Finish a fulfilled but unclaimed result for the original applicant only.
    function deliverReserved(address player, Category category) external onlyOwner nonReentrant {
        _deliver(player, category);
    }

    function _deliver(address player, Category category) private {
        uint256 id = requestOf[player][category];
        Draw storage draw = draws[id];
        if (draw.state != State.Fulfilled) revert NotReady();
        draw.state = State.Minted;
        if (category == Category.Character) {
            homestead.issueFounder(player, draw.tokenId);
        } else {
            draw.tokenId = homestead.issueProperty(player, AssetRegistry.Kind(uint8(category)), draw.tokenId);
        }
        emit Claimed(id, player, draw.tokenId);
        // Isolate optional first equip from minting, including late claim/owner delivery.
        if (bundled[id]) {
            uint256 first = replacing[player];
            if (first != 0) {
                // The three reservations are consecutive and cannot be overwritten.
                // All three checked increments of requestCount already succeeded.
                unchecked {
                    if (draws[first].state != State.Minted || draws[first + 1].state != State.Minted ||
                        draws[first + 2].state != State.Minted) return;
                    delete replacing[player];
                    try homestead.equipTrio(player, draws[first].tokenId, draws[first + 1].tokenId,
                        draws[first + 2].tokenId) {} catch { emit StarterSkipped(id, player); }
                }
                return;
            }
            uint256 left = gasleft();
            if (left > 35_000) {
                uint256 budget = left > 315_000 ? 295_000 : left - 20_000;
                try homestead.equipStarter{gas: budget}(player, AssetRegistry.Kind(uint8(category)), draw.tokenId) {
                    return;
                } catch {}
            }
            emit StarterSkipped(id, player);
        }
    }
}

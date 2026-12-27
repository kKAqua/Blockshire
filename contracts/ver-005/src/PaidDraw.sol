// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Treasury} from "./Admission.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";

interface IRoundWardrobe {
    function game() external view returns (address);
    function characters() external view returns (address);
}

interface IRoundFurniture {
    function game() external view returns (address);
    function houses() external view returns (address);
}

interface IWishReceiver {
    function furniture() external view returns (address);
    function wardrobe() external view returns (address);
    function game() external view returns (address);
    function fulfill(uint256 id, uint256 word) external;
}

interface IDrawRegistry {
    struct Supply {
        uint64[3] limits;
        uint64[3] stock;
        uint64 pending;
    }

    function controller() external view returns (address);
    function genesisAvailability(uint8 c)
        external view returns (Supply memory s, uint64[3] memory free, uint256 available);
    function book(uint8 c) external;
    function reserveDraw(uint8 c, uint32 generation, uint256 design) external returns (uint256);
}

interface IDrawRates {
    function starterCounts() external view returns (uint8, uint8, uint8);
}

interface IDrawCharacters {
    function ownerOf(uint256 id) external view returns (address);
    function invalidateNameListing(address player, uint256 id) external;
}

interface IDrawHome {
    function cropland() external view returns (address);
    function equipped(address player) external view returns (bool, uint256, uint256, uint256, bool, bool);
    function balanceRules() external view returns (IDrawRates);
    function issueProperty(address player, uint8 category, uint256 design) external returns (uint256);
}

interface IDrawGame {
    function characters() external view returns (IDrawCharacters);
    function owner() external view returns (address);
    function policy() external view returns (address);
    function seed() external view returns (address);
    function treasury() external view returns (address);
    function paymentTokens(uint256 i) external view returns (address);
    function active(address player) external view returns (bool);
    function attributes() external view returns (IDrawRegistry);
    function homestead() external view returns (IDrawHome);
    function requestPaid(uint256 ticket) external;
    function seatsLeft() external view returns (uint256);
    function assigned() external view returns (uint256);
    function administrativeFounders() external view returns (uint256);
    function checkOpen(uint8 module) external view;
}

/// @notice One immutable distribution service per game. Free sets, limited paid
/// releases and official stock consume the same per-design Genesis supply.
contract PaidDraw is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Batch {
        uint8 category;
        address token;
        uint256 price;
        uint8 supply;
        uint8 sold;
        uint8 pending;
        bool open;
        uint64[3] weights;
    }

    struct Ticket {
        address player;
        uint256 batchId;
        uint8 state;
        uint256 tokenId;
    }

    error Unauthorized();
    error Unavailable();
    error InvalidTerms();
    error StaleQuote();
    error IncorrectReceipt();
    error NotReady();

    // Constructor-only links shared by the draw and rendering deployment.
    IDrawGame public game;
    IDrawRegistry private registry;
    uint256 public currentBatch;
    mapping(uint256 => Batch) private batches;
    uint256 public ticketCount;
    mapping(address => uint256) public paidRequest;
    mapping(uint256 => Ticket) public tickets;
    mapping(uint256 => bool) public received;
    mapping(uint256 => uint256) private words;
    uint256 public settled;
    mapping(uint8 => uint64[3]) private odds;
    mapping(uint8 => uint256) private freeBooked;
    mapping(address => uint8[3]) private rights;

    event BatchOpened(uint256 indexed id, uint8 indexed category, address indexed token,
        uint256 price, uint8 supply, uint64[3] weights);
    event BatchClosed(uint256 indexed id);
    event WeightsChanged(uint8 indexed category, uint64[3] weights);
    event Purchased(uint256 indexed ticket, uint256 indexed batchId, address indexed player);
    event Reserved(uint256 indexed ticket, uint256 design);
    event Delivered(uint256 indexed ticket, uint256 tokenId);

    constructor(address genesis) {
        game = IDrawGame(genesis);
        registry = game.attributes();
        odds[1] = [uint64(70), 25, 5];
        odds[2] = [uint64(34), 33, 33];
    }

    modifier onlyGame() {
        if (msg.sender != address(game)) revert Unauthorized();
        _;
    }

    modifier onlyOwner() {
        if (msg.sender != game.owner()) revert Unauthorized();
        _;
    }

    struct Starter {
        address player;
        uint256 farm;
        uint8 crop;
        uint8 remaining;
        bool assigned;
    }

    // Every generation uses a global character id. The first player never changes,
    // even after sale, and only the free naming right can follow the character.
    mapping(uint256 => Starter) public starterPlanting;
    mapping(uint256 => string) public characterName;

    struct Recovery {
        uint64 expiresAt;
        uint8 pending;
        bool harvested;
        bool used;
    }
    mapping(uint256 => Recovery) public starterRecovery;
    // Use token id + 1. A living crop may be sold with its farm, be reaped
    // with a different character or regrow. Only its first result counts.
    mapping(uint256 => mapping(uint8 => uint256)) private starterPlots;
    event StarterReplanted(address indexed player, uint256 indexed tokenId, uint256 indexed farm);


    uint256 public renameFee = 100 ether;
    event RenameFeeChanged(uint256 amount);
    event RenamePaid(address indexed player, uint256 indexed tokenId, uint256 fee);
    event CharacterRenamed(address indexed player, uint256 indexed tokenId, string name);
    event FirstEquipped(address indexed player, uint256 indexed tokenId);
    event StarterUsed(address indexed player, uint256 indexed tokenId, uint256 indexed farm,
        uint8 crop, uint8 remaining);

    function everEquipped(uint256 id) public view returns (bool) {
        return starterPlanting[id].player != address(0);
    }

    function recordEquip(address player, uint256 tokenId) external returns (bool) {
        if (msg.sender != address(game.homestead())) revert Unauthorized();
        if (everEquipped(tokenId)) return false;
        starterPlanting[tokenId].player = player;
        emit FirstEquipped(player, tokenId);
        return true;
    }

    /// Called only from a successful sow in this round. The permanent farm key
    /// includes its serial. No ERC-1155 inventory is minted or transferable.
    function usePlanting(address player, uint256 key, uint8 plot, uint8 crop, uint8 climate) external returns (bool) {
        IDrawHome home = game.homestead();
        if (msg.sender != home.cropland()) revert Unauthorized();
        (bool equipped, uint256 id,,, bool house, bool farm) = home.equipped(player);
        Starter storage s = starterPlanting[id];
        if (!equipped || !house || !farm || s.player != player) return false;
        Recovery storage r = starterRecovery[id];
        if (!s.assigned) {
            if (climate == 0 || climate > 3 || crop != (climate == 1 ? 0 : climate == 2 ? 7 : 2)) return false;
            (uint8 plains, uint8 coast, uint8 highlands) = home.balanceRules().starterCounts();
            uint8 count = climate == 1 ? plains : climate == 2 ? coast : highlands;
            if (count == 0) return false;
            s.farm = key;
            s.crop = crop;
            s.remaining = count;
            s.assigned = true;
            r.expiresAt = uint64(block.timestamp + 7 days);
        }
        if (s.farm != key || s.crop != crop) return false;
        if (s.remaining == 0) {
            if (r.harvested || r.used || r.pending != 0 || block.timestamp >= r.expiresAt) return false;
            r.used = true;
            emit StarterReplanted(player, id, key);
        } else {
            --s.remaining;
        }
        starterPlots[key][plot] = id + 1;
        ++r.pending;
        emit StarterUsed(player, id, key, crop, s.remaining);
        return true;
    }

    function resolvePlanting(address player, uint256 key, uint8 plot, bool success) external {
        IDrawHome home = game.homestead();
        if (msg.sender != home.cropland()) revert Unauthorized();
        uint256 word = starterPlots[key][plot];
        if (word != 0) {
            delete starterPlots[key][plot];
            Recovery storage r = starterRecovery[word - 1];
            --r.pending;
            if (success) r.harvested = true;
        }
        if (success) {
            (bool equipped, uint256 current,,,,) = home.equipped(player);
            if (equipped && starterPlanting[current].player == player) starterRecovery[current].harvested = true;
        }
    }

    function setRenameFee(uint256 amount) external onlyOwner {
        if (amount > 10_000 ether || amount % 1 ether != 0) revert InvalidTerms();
        renameFee = amount;
        emit RenameFeeChanged(amount);
    }

    /// An empty string denotes the unused free right. The name stays with the token.
    function renameCharacter(uint256 id, string calldata name) external nonReentrant {
        _rename(id, name, 0);
    }

    function paidRename(uint256 id, string calldata name, uint256 expectedFee) external nonReentrant {
        if (renameFee == 0) revert Unavailable();
        if (expectedFee != renameFee) revert StaleQuote();
        _rename(id, name, expectedFee);
    }

    function _rename(uint256 id, string calldata name, uint256 fee) private {
        (bool hasCharacter, uint256 current,,,,) = game.homestead().equipped(msg.sender);
        IDrawCharacters collection = game.characters();
        if (!game.active(msg.sender) || !hasCharacter || current != id || collection.ownerOf(id) != msg.sender) {
            revert Unauthorized();
        }
        bytes memory prior = bytes(characterName[id]);
        if (!everEquipped(id) || (prior.length != 0) != (fee != 0)) revert Unavailable();
        bytes calldata text = bytes(name);
        if (text.length == 0 || text.length > 10) revert InvalidTerms();
        for (uint256 i; i < text.length; ++i) {
            uint8 b = uint8(text[i]);
            if (!(b >= 48 && b <= 57 || b >= 65 && b <= 90 || b >= 97 && b <= 122)) revert InvalidTerms();
        }
        if (fee != 0) {
            if (keccak256(prior) == keccak256(text)) revert InvalidTerms();
            IERC20 currency = IERC20(game.seed());
            address to = game.treasury();
            uint256 beforePayment = currency.balanceOf(to);
            currency.safeTransferFrom(msg.sender, to, fee);
            if (currency.balanceOf(to) != beforePayment + fee) revert IncorrectReceipt();
            emit RenamePaid(msg.sender, id, fee);
        }
        characterName[id] = name;
        collection.invalidateNameListing(msg.sender, id);
        emit CharacterRenamed(msg.sender, id, name);
    }

    function batch(uint256 id) external view returns (
        uint8 category, address token, uint256 price, uint8 supply, uint8 sold,
        uint8 pending, bool open, uint64[3] memory weights
    ) {
        Batch storage b = batches[id];
        return (b.category, b.token, b.price, b.supply, b.sold, b.pending, b.open, b.weights);
    }

    function starterWeights(uint8 c) external view returns (uint64[3] memory) {
        return odds[c];
    }

    /// Never change a pool while its received or unrevealed words are outstanding.
    function setWeights(uint8 c, uint64[3] calldata weights) external onlyOwner {
        if (c < 1 || c > 2 || weights[0] == 0 || weights[1] == 0 || weights[2] == 0) revert InvalidTerms();
        (IDrawRegistry.Supply memory s,,) = registry.genesisAvailability(c);
        if (s.pending != 0) revert Unavailable();
        odds[c] = weights;
        emit WeightsChanged(c, weights);
    }

    /// The immutable draw service checks the pool and both child collections.
    /// Only Genesis can commit these links, after the full check succeeds.
    function checkedCollections(address pool_, address actors, address homes)
        external view onlyGame returns (address, address)
    {
        if (IWishReceiver(pool_).game() != address(game)) revert Unavailable();
        IRoundWardrobe room = IRoundWardrobe(IWishReceiver(pool_).wardrobe());
        // Only the pool's first child, linked to this round and character collection.
        if (address(room) != address(uint160(uint256(keccak256(abi.encodePacked(hex"d694", pool_, hex"01")))))
            || room.game() != address(game) || room.characters() != actors) revert Unavailable();
        IRoundFurniture decor = IRoundFurniture(IWishReceiver(pool_).furniture());
        if (address(decor) == address(room) || decor.game() != address(game) || decor.houses() != homes) revert Unavailable();
        return (address(room), address(decor));
    }

    function starterLeft(uint8 c) public view returns (uint256) {
        if (c == 0) return game.seatsLeft();
        if (c > 2) revert InvalidTerms();
        uint256 quota = 13;
        if (game.policy() != address(0)) quota -= game.administrativeFounders();
        return quota - freeBooked[c];
    }

    /// When a fresh wallet can start a founder, present its full bundle.
    function canStart(address player, uint8 c) external view returns (bool) {
        if (starterLeft(c) == 0) return false;
        return c == 0 || game.policy() == address(0) || rights[player][0] > rights[player][c]
            || (rights[player][0] == 0 && game.seatsLeft() > 0);
    }

    /// Production property rights follow the original application, never the
    /// current owner of a transferred character. The founder can still be pending.
    function bookStarter(address player, uint8 c) external onlyGame {
        if (c != 0) {
            if (game.policy() != address(0) && rights[player][0] <= rights[player][c]) revert Unavailable();
            ++freeBooked[c];
            if (registry.controller() != address(0)) registry.book(c);
        }
        ++rights[player][c];
    }

    /// The registry calls this before minting official stock, with no requests pending.
    function stockAllowed(uint8 c) external view returns (bool) {
        (,,uint256 available) = registry.genesisAvailability(c);
        Batch storage b = batches[currentBatch];
        return !(b.category == c && b.open) && available > starterLeft(c);
    }

    function _capacity(uint64[3] memory free, uint64[3] memory weights) private pure returns (uint256 n) {
        for (uint256 i; i < 3; ++i) if (weights[i] != 0) n += free[i];
    }

    function openBatch(uint8 c, address token, uint256 price, uint8 supply, uint64[3] calldata weights)
        external onlyOwner nonReentrant
    {
        Batch storage prior = batches[currentBatch];
        // Deferred receiver hooks must not let a single wallet block all future batches.
        if (game.assigned() + game.administrativeFounders() != 13 || prior.open || prior.pending != 0) {
            revert Unavailable();
        }
        if (c < 1 || c > 2 || supply == 0 || price == 0 || token == address(0)) revert InvalidTerms();
        if (token == game.seed()) {
            if (price % 1 ether != 0 || price > 160_000 ether) revert InvalidTerms();
        } else if (token != game.paymentTokens(0) || price > 1_000e6) revert InvalidTerms();
        (IDrawRegistry.Supply memory s, uint64[3] memory free, uint256 available) = registry.genesisAvailability(c);
        if (s.pending != 0 || supply + starterLeft(c) > available || supply > _capacity(free, weights)) {
            revert Unavailable();
        }
        for (uint256 i; i < 3; ++i) if (weights[i] != 0 && free[i] == 0) revert InvalidTerms();
        uint256 id = ++currentBatch;
        batches[id] = Batch(c, token, price, supply, 0, 0, true, weights);
        emit BatchOpened(id, c, token, price, supply, weights);
    }

    /// No repricing, reopening or cancellation of an already funded reservation.
    function closeBatch(uint256 id) external onlyOwner nonReentrant {
        Batch storage b = batches[id];
        if (!b.open) revert Unavailable();
        b.open = false;
        emit BatchClosed(id);
    }

    function buyDraw(uint256 id, address token, uint256 price) external nonReentrant returns (uint256 ticket) {
        game.checkOpen(2);
        Batch storage b = batches[id];
        if (!b.open || !game.active(msg.sender)) revert Unavailable();
        if (token != b.token || price != b.price) revert StaleQuote();
        uint256 previous = paidRequest[msg.sender];
        if (previous != 0 && tickets[previous].state != 4) revert NotReady();
        ticket = ++ticketCount;
        paidRequest[msg.sender] = ticket;
        tickets[ticket] = Ticket(msg.sender, id, 2, 0);
        ++b.pending;
        if (++b.sold == b.supply) b.open = false;
        registry.book(b.category);

        address to = game.treasury();
        uint256 beforePayment = IERC20(token).balanceOf(to);
        IERC20(token).safeTransferFrom(msg.sender, to, price);
        if (IERC20(token).balanceOf(to) != beforePayment + price) revert IncorrectReceipt();
        emit Purchased(ticket, id, msg.sender);
        game.requestPaid(ticket);
    }

    /// Hold enough eligible units for every paid reservation and unsold ticket.
    /// Every free design has positive weight, so the remaining free rights are
    /// always satisfiable even when the paid pool includes only one rare design.
    function _pick(uint8 c, uint256 word, bool paid) private returns (uint256 design) {
        (, uint64[3] memory free,) = registry.genesisAvailability(c);
        Batch storage b = batches[currentBatch];
        uint64[3] memory weights = paid ? b.weights : odds[c];
        if (!paid && b.category == c) {
            uint256 held = b.pending + (b.open ? b.supply - b.sold : 0);
            if (held != 0 && _capacity(free, b.weights) == held) {
                for (uint256 i; i < 3; ++i) if (b.weights[i] != 0) weights[i] = 0;
            }
        }
        uint256 total;
        for (uint256 i; i < 3; ++i) {
            if (free[i] == 0) weights[i] = 0;
            total += weights[i];
        }
        uint256 point = word % total;
        while (point >= weights[design]) {
            point -= weights[design];
            ++design;
        }
        registry.reserveDraw(c, 1, design);
    }

    function resolveStarter(uint8 c, uint256 word) external onlyGame returns (uint256) {
        return _pick(c, word, false);
    }

    /// Out-of-order delivery never changes who gets first access to the
    /// last eligible copy. A zero word is valid. Never reroll or refund it.
    function fulfill(uint256 ticket, uint256 word) external onlyGame nonReentrant {
        if (tickets[ticket].state != 2 || received[ticket]) revert NotReady();
        received[ticket] = true;
        words[ticket] = word;
        if (received[settled + 1] && gasleft() > 220_000) _settle();
    }

    /// Bounded by the finite supply and completed one ticket at a time. A
    /// delayed receiver cannot block any later recipient's reservation.
    function settlePaid() external nonReentrant {
        if (!received[settled + 1]) revert NotReady();
        _settle();
    }

    function _settle() private {
        do {
            uint256 ticket = ++settled;
            Ticket storage t = tickets[ticket];
            Batch storage b = batches[t.batchId];
            t.tokenId = _pick(b.category, words[ticket], true);
            delete words[ticket];
            t.state = 3;
            --b.pending;
            emit Reserved(ticket, t.tokenId);
            if (gasleft() > 160_000) {
                uint256 gasBudget = gasleft() - 45_000;
                try this.deliver{gas: gasBudget > 520_000 ? 520_000 : gasBudget}(ticket) {} catch {}
            }
        } while (received[settled + 1] && gasleft() > 220_000);
    }

    function deliver(uint256 ticket) external {
        if (msg.sender != address(this)) revert Unauthorized();
        _deliver(ticket);
    }

    function claimPaid() external nonReentrant {
        _deliver(paidRequest[msg.sender]);
    }

    function _deliver(uint256 ticket) private {
        Ticket storage t = tickets[ticket];
        if (t.state != 3) revert NotReady();
        t.state = 4;
        t.tokenId = game.homestead().issueProperty(t.player, batches[t.batchId].category, t.tokenId);
        emit Delivered(ticket, t.tokenId);
    }
}

interface IPenRecord {
    function penRecord(uint256 key, uint8 slot) external view returns (uint256, uint256, uint256, uint256);
}
interface IPlantedLand {
    function planted(uint256 key) external view returns (uint8);
    function snapshot(uint256 key, uint8 plot) external view returns
        (uint256 crop, uint64 plantedAt, uint64 hydratedAt, bool watered, bool fertilized, uint8 left);
}

contract PaidDrawFactory {
    // Stateless farm rendering uses the existing deployment helper. It does
    // not alter draw eligibility or require a dedicated per-round deployment.
    function _number(string memory key, uint256 value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', key, '","value":', Strings.toString(value), "}");
    }

    function plotAttributes(address ledger, address assessor, uint256 id) external view returns (string memory attrs) {
        IPlantedLand land = IPlantedLand(ledger);
        uint8 occupied = land.planted(id);
        // Nine slots per token. Human-readable plot numbers start at one.
        unchecked {
            for (uint8 i; i < 9 && occupied > 0; ++i) {
                (uint256 crop, uint64 start, uint64 hydrated, bool watered, bool fertilized, uint8 left) =
                    land.snapshot(id, i);
                if (crop == 0) continue;
                --occupied;
                string memory prefix = string.concat("Plot ", Strings.toString(i + 1), " ");
                attrs = string.concat(attrs, _number(string.concat(prefix, "Crop ID"), crop),
                    _number(string.concat(prefix, "Planted (tick)"), start),
                    _number(string.concat(prefix, "Hydrated (tick)"), hydrated),
                    _number(string.concat(prefix, "Watered"), watered ? 1 : 0),
                    _number(string.concat(prefix, "Fertilized"), fertilized ? 1 : 0),
                    _number(string.concat(prefix, "Harvests Left"), left));
            }
            for (uint8 i; i < 3; ++i) {
                (uint256 count, uint256 water, uint256 tick, uint256 meals) = IPenRecord(assessor).penRecord(id, i);
                if (i >= count) break;
                string memory prefix = string.concat("Pen ", Strings.toString(i + 1), " ");
                attrs = string.concat(attrs, _number(string.concat(prefix, "Recorded water"), water),
                    _number(string.concat(prefix, "Water record (tick)"), tick),
                    _number(string.concat(prefix, "Settled meals"), meals));
            }
        }
    }

    function createTreasury(address admin, address game) external returns (Treasury) {
        return new Treasury(admin, game);
    }

    function create() external returns (PaidDraw) {
        return new PaidDraw(msg.sender);
    }
}

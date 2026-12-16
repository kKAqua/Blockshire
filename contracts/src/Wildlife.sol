// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IRandomSource} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {Bestiary} from "./Bestiary.sol";
import {Outflow} from "./Outflow.sol";
import {Traits, ReadableAsset} from "./Traits.sol";
import {Ranch} from "./Ranch.sol";
import {WorldClock} from "./WorldClock.sol";

/// @notice A wallet reserves one pet slot from scouting until loss, expiry, or successful claim.
/// @dev An adapter must key requests by consumer and id. Replays must serve the SAME random word.
contract Wildlife is Ranch, ERC721, Outflow, ReadableAsset {
    using SafeERC20 for IERC20;

    enum Stage {
        Idle,
        Scouting,
        Visiting,
        Feeding,
        Won
    }

    struct Encounter {
        Stage stage;
        uint8 region;
        uint8 eligible;
        uint8 species;
        uint8 attempts;
        uint16 chance;
        uint32 generation;
        uint256 deadline;
        uint256 request;
        uint256 requestedAt;
        uint256 wonAt;
    }

    struct Pet {
        address tamer;
        uint32 generation;
        uint8 species;
        uint16 bonus;
        uint256 born;
    }

    uint256 public constant PERIOD = 300;
    uint256 public constant RETRY_DELAY = 600;
    IRandomSource public immutable source;
    uint32 public generation = 1;
    uint256 public requestCount;
    uint256 public issued;
    mapping(address => Encounter) private visits;
    mapping(uint256 => address) public requester;
    mapping(address => uint256) public nextPeriod;
    mapping(address => uint256) public cooldown;
    mapping(uint256 => Pet) public pets;
    mapping(address => uint256) public boost;

    error Ineligible();
    error Busy();
    error NoSlot();
    error InvalidRequest();
    error WrongSource();
    error OutsideWindow();
    error NotWon();
    error NotOwner();
    error Unfunded();

    event GenerationOpened(uint32 indexed generation);
    event Scouted(address indexed player, uint256 indexed farm, uint8 eligible, uint256 period);
    event Requested(address indexed player, uint256 indexed id, Stage stage);
    event Retried(uint256 indexed id);
    event Arrived(address indexed player, uint8 species, uint256 deadline);
    event Fed(address indexed player, uint8 species, uint8 attempt, uint16 chance);
    event Result(address indexed player, uint256 indexed id, bool success);
    event Departed(address indexed player, uint256 cooldown);
    event Tamed(address indexed player, uint256 indexed tokenId, uint8 species, uint32 generation);
    event Recycled(address indexed player, uint256 indexed tokenId, uint256 amount);

    constructor(Homestead farm, IRandomSource randomSource)
        Ranch(farm)
        ERC721("BlockShire Pets", "BSP")
        ReadableAsset(address(farm.admission()))
    {
        if (address(randomSource).code.length == 0) revert WrongSource();
        source = randomSource;
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    /// @notice Future editions keep the roster and rules. A visit snapshots its edition before the roll.
    function nextGeneration() external {
        if (msg.sender != home.owner()) revert NotOwner();
        emit GenerationOpened(++generation);
    }

    function encounter(address player) external view returns (Encounter memory) {
        return visits[player];
    }

    function locked(address player) external view returns (bool) {
        Stage stage = visits[player].stage;
        return occupiedPens[player] != 0 || (stage != Stage.Idle && stage != Stage.Won);
    }

    function slotsUsed(address player) public view returns (uint256) {
        return balanceOf(player) + (visits[player].stage == Stage.Idle ? 0 : 1);
    }

    function recipe(uint8 species) external pure returns (Bestiary.Recipe memory) {
        return Bestiary.recipe(species);
    }

    function stats(uint8 tier) external pure returns (uint16 window, uint16 chance, uint16 bonus, uint256 price) {
        return Bestiary.stats(tier);
    }

    function _tier(uint8 species) private pure returns (uint8) {
        return (species - 1) % 5 + 1;
    }

    /// @notice Derived from on-chain crops, harvests and the shared farm calendar.
    function conditions(address player)
        public
        view
        returns (
            uint256 farmId,
            uint8 region,
            uint256 harvests,
            uint256 level,
            uint8 kinds,
            bool matureLocal,
            uint8 eligible
        )
    {
        (farmId, region) = _farm(player);
        harvests = home.harvests(player, farmId);
        level = harvests >= 350 ? 15 : 1 + harvests / 25;
        uint8 local = region == 1 ? 15 : region == 2 ? 10 : 14;
        uint256 seen;
        for (uint8 i; i < 9; ++i) {
            (Homestead.Bed memory bed, bool mature) = home.inspect(player, i);
            if (bed.clock.duration == 0 || bed.dead || bed.weatherDead) continue;
            uint256 bit = uint256(1) << bed.crop;
            if ((seen & bit) == 0) {
                ++kinds;
                seen |= bit;
            }
            if (mature && bed.crop == local) matureLocal = true;
        }
        (WorldClock.Calendar memory calendar,, bool clearedAfterRain) = home.worldAt(farmId, block.number);
        eligible = Bestiary.ceiling(harvests, kinds, matureLocal, calendar.phase, clearedAfterRain);
    }

    function scout() external admitted nonReentrant returns (uint256) {
        uint256 period = block.number / PERIOD;
        if (
            visits[msg.sender].stage != Stage.Idle || period < nextPeriod[msg.sender]
                || block.number < cooldown[msg.sender]
        ) revert Busy();
        if (slotsUsed(msg.sender) >= 3) revert NoSlot();
        (uint256 farmId, uint8 region,,,,, uint8 eligible) = conditions(msg.sender);
        if (eligible == 0) revert Ineligible();
        Encounter storage visit = visits[msg.sender];
        visit.stage = Stage.Scouting;
        visit.generation = generation;
        visit.region = region;
        visit.eligible = eligible;
        nextPeriod[msg.sender] = period + 1;
        emit Scouted(msg.sender, farmId, eligible, period);
        return _request(visit);
    }

    function feed() external admitted nonReentrant returns (uint256) {
        Encounter storage visit = visits[msg.sender];
        if (visit.stage != Stage.Visiting || block.number >= visit.deadline || visit.attempts >= 3) {
            revert OutsideWindow();
        }
        Bestiary.Recipe memory food = Bestiary.recipe(visit.species);
        home.takeItem(msg.sender, 4000 + uint256(food.crop), food.units);
        if (food.extraUnits != 0) home.takeItem(msg.sender, 4000 + uint256(food.extra), food.extraUnits);
        (, uint16 chance,,) = Bestiary.stats(_tier(visit.species));
        visit.chance =
            uint16(uint256(chance) * Traits.multiplier(home.raceOf(msg.sender), Traits.Effect.Taming) / Traits.BASE);
        visit.stage = Stage.Feeding;
        emit Fed(msg.sender, visit.species, ++visit.attempts, visit.chance);
        return _request(visit);
    }

    function _request(Encounter storage visit) private returns (uint256 id) {
        id = ++requestCount;
        visit.request = id;
        visit.requestedAt = block.number;
        requester[id] = msg.sender;
        emit Requested(msg.sender, id, visit.stage);
        source.request(id);
    }

    /// @notice Ask for redelivery without allocating a new request, consuming another meal or rolling again.
    function retry(uint256 id) external nonReentrant {
        address player = requester[id];
        Encounter storage visit = visits[player];
        if (player == address(0) || visit.request != id || block.number < visit.requestedAt + RETRY_DELAY) {
            revert InvalidRequest();
        }
        visit.requestedAt = block.number;
        emit Retried(id);
        source.request(id);
    }

    function fulfill(uint256 id, uint256 word) external nonReentrant {
        if (msg.sender != address(source)) revert WrongSource();
        address player = requester[id];
        Encounter storage visit = visits[player];
        if (player == address(0) || visit.request != id) revert InvalidRequest();
        delete requester[id];
        visit.request = 0;
        if (visit.stage == Stage.Scouting) {
            uint8 tier = Bestiary.pick(word, visit.eligible);
            if (tier == 0) {
                _end(player);
                return;
            }
            visit.species = (visit.region - 1) * 5 + tier;
            (uint16 window,,,) = Bestiary.stats(tier);
            visit.stage = Stage.Visiting;
            visit.deadline = block.number + window;
            emit Arrived(player, visit.species, visit.deadline);
        } else {
            if (visit.stage != Stage.Feeding) revert InvalidRequest();
            bool success = word % 10000 < visit.chance;
            emit Result(player, id, success);
            if (success) {
                visit.stage = Stage.Won;
                visit.wonAt = block.number;
                cooldown[player] = block.number + PERIOD;
            } else if (visit.attempts == 3 || block.number >= visit.deadline) {
                _end(player);
            } else {
                visit.stage = Stage.Visiting;
            }
        }
    }

    function expire(address player) external nonReentrant {
        Encounter storage visit = visits[player];
        if (visit.stage != Stage.Visiting || block.number < visit.deadline) revert OutsideWindow();
        _end(player);
    }

    function _end(address player) private {
        delete visits[player];
        cooldown[player] = block.number + PERIOD;
        emit Departed(player, cooldown[player]);
    }

    /// @dev Separating ERC-721 delivery from fulfillment preserves wins if the receiver rejects a transfer.
    function claimPet() external nonReentrant returns (uint256 id) {
        Encounter memory visit = visits[msg.sender];
        if (visit.stage != Stage.Won) revert NotWon();
        delete visits[msg.sender];
        (,, uint16 bonus,) = Bestiary.stats(_tier(visit.species));
        id = ++issued;
        pets[id] = Pet(msg.sender, visit.generation, visit.species, bonus, visit.wonAt);
        _safeMint(msg.sender, id);
        emit Tamed(msg.sender, id, visit.species, visit.generation);
    }

    /// @notice Pet reserves are held here, separately from the crop buyback budget.
    function recycle(uint256 id) external admitted nonReentrant {
        if (ownerOf(id) != msg.sender) revert NotOwner();
        (,,, uint256 price) = Bestiary.stats(_tier(pets[id].species));
        IERC20 seed = home.currency();
        if (seed.balanceOf(address(this)) < price) revert Unfunded();
        _burn(id);
        seed.safeTransfer(msg.sender, price);
        emit Recycled(msg.sender, id, price);
    }

    /// @dev Credit both farms for the old interval before any transfer, mint or burn changes boosts.
    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = _ownerOf(id);
        if (from != to) {
            if (to != address(0) && slotsUsed(to) >= 3) revert NoSlot();
            uint256 amount = pets[id].bonus;
            if (from != address(0)) {
                ++outflow[from][id];
                home.checkpointPets(from);
                boost[from] -= amount;
            }
            if (to != address(0)) {
                home.checkpointPets(to);
                boost[to] += amount;
            }
        }
        return super._update(to, id, auth);
    }
}

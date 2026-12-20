// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IRoundAccess} from "./IRoundAccess.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {TalentBook} from "./TalentBook.sol";

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IRandomSource} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {Bestiary} from "./Bestiary.sol";
import {Outflow} from "./Outflow.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits, IGameEngine, ReadableAsset} from "./Traits.sol";
import {Ranch} from "./Ranch.sol";
import {WorldClock} from "./WorldClock.sol";

/// @notice A wallet reserves one pet slot from scouting until loss, expiry, or successful claim.
/// @dev An adapter must key requests by consumer and id. Replays must serve the SAME random word.
interface ICustody {
    function custody(address wallet) external view returns (bool);
}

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
        uint64 design;
        uint256 deadline;
        uint256 request;
        uint256 requestedAt;
        uint256 wonAt;
    }

    struct Pet {
        address tamer;
        uint32 generation;
        uint8 species;
        uint256 born;
    }

    uint256 public constant PERIOD = 300;
    uint256 public constant RETRY_DELAY = 600;
    // Linked once in construction. Storage keeps Wildlife within the runtime limit.
    Habitat public habitat;
    IRandomSource public source; // Set once at creation.
    AttributeRegistry private attributes;
    IGameEngine private engine;
    GenesisPlan private rules;
    uint256 public requestCount;
    uint256 public issued;
    mapping(address => Encounter) private visits;
    mapping(uint256 => address) public requester;
    mapping(address => uint256) public nextPeriod;
    mapping(address => uint256) public cooldown;
    mapping(uint256 => Pet) private records;

    function pets(uint256 id)
        external
        view
        returns (address tamer, uint32 generation_, uint8 species, uint16 bonus, uint256 born)
    {
        Pet storage p = records[id];
        return (p.tamer, p.generation, p.species, p.generation == 0 ? 0 : habitat.current(id, p.generation), p.born);
    }

    function boost(address player) external view returns (uint256) {
        return habitat.boostAt(player, type(uint64).max);
    }

    error Ineligible();
    error Busy();
    error NoSlot();
    error InvalidRequest();
    error WrongSource();
    error OutsideWindow();
    error NotWon();
    error NotOwner();
    error Unfunded();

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
        attributes = farm.attributes();
        habitat = new Habitat(attributes);
        engine = farm.engine();
        rules = farm.plan();
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    function generation() public view returns (uint32) {
        return attributes.activePetGeneration();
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

    function recipe(uint8 species) public view returns (Bestiary.Recipe memory) {
        return habitat.recipe(species);
    }

    /// @notice Original tier defaults. Read Habitat.petRule for live species terms.
    function stats(uint8 tier) public view returns (uint16 window, uint16 chance, uint256 price) {
        return rules.stats(tier);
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
        return habitat.scan(home, player, farmId, region);
    }

    function scout() external admitted nonReentrant returns (uint256) {
        IRoundAccess(address(home.admission())).checkOpen(6);
        uint256 tick = _tick();
        uint256 period = tick / PERIOD;
        if (visits[msg.sender].stage != Stage.Idle || period < nextPeriod[msg.sender] || tick < cooldown[msg.sender]) {
            revert Busy();
        }
        if (slotsUsed(msg.sender) >= Bestiary.SLOTS) revert NoSlot();
        (uint256 farmId, uint8 region,,,,, uint8 eligible) = conditions(msg.sender);
        if (eligible == 0) revert Ineligible();
        Encounter storage visit = visits[msg.sender];
        visit.stage = Stage.Scouting;
        visit.chance = home.talentLogic().encounterBps(msg.sender);
        visit.generation = generation();
        visit.region = region;
        visit.eligible = eligible;
        nextPeriod[msg.sender] = period + 1;
        emit Scouted(msg.sender, farmId, eligible, period);
        return _request(visit, tick);
    }

    function feed() external admitted nonReentrant returns (uint256) {
        Encounter storage visit = visits[msg.sender];
        uint256 tick = _tick();
        if (visit.stage != Stage.Visiting || tick >= visit.deadline || visit.attempts >= 3) {
            revert OutsideWindow();
        }
        (Bestiary.Recipe memory food, uint16 chance) = habitat.visitMeal(msg.sender);
        home.takeItem(msg.sender, 4000 + uint256(food.crop), food.units);
        if (food.extraUnits != 0) home.takeItem(msg.sender, 4000 + uint256(food.extra), food.extraUnits);
        visit.chance = engine.tamingChance(msg.sender, chance);
        visit.stage = Stage.Feeding;
        emit Fed(msg.sender, visit.species, ++visit.attempts, visit.chance);
        return _request(visit, tick);
    }

    function _request(Encounter storage visit, uint256 tick) private returns (uint256 id) {
        id = ++requestCount;
        visit.request = id;
        visit.requestedAt = tick;
        requester[id] = msg.sender;
        emit Requested(msg.sender, id, visit.stage);
        source.request(id);
    }

    /// @notice Ask for redelivery without allocating a new request, consuming another meal or rolling again.
    function retry(uint256 id) external nonReentrant {
        address player = requester[id];
        Encounter storage visit = visits[player];
        uint256 tick = _tick();
        if (player == address(0) || visit.request != id || tick < visit.requestedAt + RETRY_DELAY) {
            revert InvalidRequest();
        }
        visit.requestedAt = tick;
        emit Retried(id);
        source.request(id);
    }

    function fulfill(uint256 id, uint256 word) external nonReentrant {
        if (msg.sender != address(source)) revert WrongSource();
        address player = requester[id];
        Encounter storage visit = visits[player];
        if (player == address(0) || visit.request != id) revert InvalidRequest();
        uint256 tick = _tick();
        delete requester[id];
        visit.request = 0;
        if (visit.stage == Stage.Scouting) {
            // Separate the boosted encounter roll from the unchanged conditional species roll.
            if (visit.chance != 2000) {
                if (word % 10000 >= visit.chance) {
                    _end(player, tick);
                    return;
                }
                // Drop the four encounter digits and reserve 00 for Bestiary's legacy spawn gate.
                // forge-lint: disable-next-line(divide-before-multiply)
                word = (word / 10000) * 100;
            }
            visit.chance = 0;
            (visit.species,, visit.generation, visit.design) =
                attributes.resolvePet(visit.generation, visit.region, visit.eligible, word);
            if (visit.species == 0) {
                _end(player, tick);
                return;
            }
            visit.stage = Stage.Visiting;
            visit.deadline = tick + habitat.arrive(player, visit.species);
            emit Arrived(player, visit.species, visit.deadline);
        } else {
            if (visit.stage != Stage.Feeding) revert InvalidRequest();
            bool success = word % 10000 < visit.chance;
            emit Result(player, id, success);
            if (success) {
                visit.stage = Stage.Won;
                visit.wonAt = tick;
                cooldown[player] = tick + PERIOD;
            } else if (visit.attempts == 3 || tick >= visit.deadline) {
                _end(player, tick);
            } else {
                visit.stage = Stage.Visiting;
            }
        }
    }

    function expire(address player) external nonReentrant {
        Encounter storage visit = visits[player];
        uint256 tick = _tick();
        if (visit.stage != Stage.Visiting || tick < visit.deadline) revert OutsideWindow();
        _end(player, tick);
    }

    function _end(address player, uint256 tick) private {
        delete visits[player];
        cooldown[player] = tick + PERIOD;
        emit Departed(player, cooldown[player]);
    }

    /// @dev Separating ERC-721 delivery from fulfillment preserves wins if the receiver rejects a transfer.
    function claimPet() external nonReentrant returns (uint256 id) {
        Encounter memory visit = visits[msg.sender];
        if (visit.stage != Stage.Won) revert NotWon();
        delete visits[msg.sender];
        id = ++issued;
        _deliver(msg.sender, id, visit.generation, visit.design, visit.species, visit.wonAt);
    }

    function issueCompanion(address player, uint32 gen, uint64 design, uint8 species)
        external
        nonReentrant
        returns (uint256 id)
    {
        if (msg.sender != attributes.controller()) revert NotOwner();
        id = ++issued;
        _deliver(player, id, gen, design, species, _tick());
    }

    function _deliver(address player, uint256 id, uint32 gen, uint64 design, uint8 species, uint256 born) private {
        attributes.recordPet(gen, design, id, species);
        records[id] = Pet(player, gen, species, born);
        _safeMint(player, id);
        emit Tamed(player, id, species, gen);
    }

    /// @notice Pet reserves are held here, separately from the crop buyback budget.
    function recycle(uint256 id) external admitted nonReentrant {
        if (attributes.controller() != address(0) || ownerOf(id) != msg.sender) revert NotOwner();
        uint256 price = habitat.payout(records[id].species);
        IERC20 seed = home.currency();
        if (seed.balanceOf(address(this)) < price) revert Unfunded();
        _burn(id);
        seed.safeTransfer(msg.sender, price);
        emit Recycled(msg.sender, id, price);
    }

    /// @dev Credit both farms for the old interval before any transfer, mint or burn changes boosts.
    /// Only our immutable ownership index may request a pre-transfer checkpoint.
    function checkpointPets(address player) external {
        if (msg.sender != address(habitat)) revert WrongSource();
        home.checkpointPets(player);
    }

    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = _ownerOf(id);
        if (from != to && habitat.move(from, to, id, records[id].generation)) ++outflow[from][id];
        return super._update(to, id, auth);
    }
}

/// @notice Bound pet ownership index and crop and region checks.
contract Habitat {
    address public immutable wildlife = msg.sender;
    AttributeRegistry public immutable registry;


    // A meal and its base chance are fixed for all attempts of a single visit.
    // Fitness boosts are still evaluated on feed, before the VRF request.
    struct Meal {
        Bestiary.Recipe food;
        uint16 chance;
    }
    struct Terms {
        Bestiary.Recipe food;
        uint16 window;
        uint16 chance;
        uint256 price;
    }
    uint64 public petRevision;
    mapping(uint8 => Terms) private visitor;
    mapping(address => Meal) private meals;

    error NotPetAdmin();
    error StalePetRule();
    error InvalidPetRule();
    event PetRuleChanged(
        uint8 indexed species, uint64 indexed revision, Bestiary.Recipe food, uint16 window, uint16 chance, uint256 price
    );

    /// @notice Species are numbered 1 to 15. Price is the legacy reserve payout
    /// in SEED wei. Live store offers remain under OfficialStore's limits.
    function petRule(uint8 species)
        public
        view
        returns (Bestiary.Recipe memory food, uint16 window, uint16 chance, uint256 price)
    {
        Terms storage t = visitor[species];
        if (t.window != 0) return (t.food, t.window, t.chance, t.price);
        food = Bestiary.recipe(species);
        (window, chance, price) = Bestiary.stats((species - 1) % 5 + 1);
    }

    function setPetRule(
        uint8 species,
        Bestiary.Recipe calldata food,
        uint16 window,
        uint16 chance,
        uint256 price,
        uint64 expectedRevision
    ) external {
        if (msg.sender != Wildlife(wildlife).home().owner()) revert NotPetAdmin();
        if (expectedRevision != petRevision) revert StalePetRule();
        if (
            species == 0 || species > 15 || food.crop >= 16 || food.units == 0 || food.extra >= 16
                || (food.extraUnits != 0 && food.extra == food.crop) || window == 0 || chance > 10_000
                || price == 0 || price > 1_000_000 ether || price % 1 ether != 0
        ) revert InvalidPetRule();
        visitor[species] = Terms(food, window, chance, price);
        emit PetRuleChanged(species, ++petRevision, food, window, chance, price);
    }

    function arrive(address player, uint8 species) external returns (uint16 window) {
        if (msg.sender != wildlife) revert NotPetAdmin();
        Bestiary.Recipe memory food;
        uint16 chance;
        (food, window, chance,) = petRule(species);
        meals[player] = Meal(food, chance);
    }

    /// @notice No active visitor returns an empty meal. Pending feeds retain their quote.
    function visitMeal(address player) external view returns (Bestiary.Recipe memory food, uint16 chance) {
        if (msg.sender != wildlife) {
            Wildlife.Stage stage = Wildlife(wildlife).encounter(player).stage;
            if (stage != Wildlife.Stage.Visiting && stage != Wildlife.Stage.Feeding) return (food, 0);
        }
        Meal storage m = meals[player];
        return (m.food, m.chance);
    }

    function recipe(uint8 species) external view returns (Bestiary.Recipe memory food) {
        (food,,,) = petRule(species);
    }

    function payout(uint8 species) external view returns (uint256 price) {
        (,,,price) = petRule(species);
    }

    struct Held {
        uint256 id;
        uint32 generation;
        uint64 design;
    }
    mapping(address => Held[]) private held;

    constructor(AttributeRegistry r) {
        registry = r;
    }

    /// Split deployment bytecode across creation frames. The registry binds
    /// only the book returned by the owner-selected controller. No binding here.
    function createTalentBook() external returns (TalentBook) {
        return new TalentBook(address(registry), address(Wildlife(wildlife).home()), msg.sender);
    }

    function current(uint256 id, uint32 gen) external view returns (uint16) {
        return registry.petBonus(gen, registry.petDesignOf(id));
    }

    function move(address from, address to, uint256 id, uint32 gen) external returns (bool outgoing) {
        require(msg.sender == wildlife);
        address control = registry.controller();
        Wildlife token = Wildlife(wildlife);
        if (from != address(0) && (control == address(0) || !ICustody(control).custody(from))) {
            outgoing = true;
            token.checkpointPets(from);
            _remove(from, id);
        }
        if (to != address(0) && (control == address(0) || !ICustody(control).custody(to))) {
            if (token.slotsUsed(to) >= Bestiary.SLOTS) revert Wildlife.NoSlot();
            token.checkpointPets(to);
            held[to].push(Held(id, gen, registry.petDesignOf(id)));
        }
    }

    function _remove(address player, uint256 id) private {
        Held[] storage list = held[player];
        for (uint256 i; i < list.length; ++i) {
            if (list[i].id == id) {
                list[i] = list[list.length - 1];
                list.pop();
                return;
            }
        }
        revert();
    }

    function holdings(address player) external view returns (Held[] memory) {
        return held[player];
    }

    function boostAt(address player, uint64 version) external view returns (uint256 amount) {
        Held[] storage list = held[player];
        for (uint256 i; i < list.length; ++i) {
            Held storage a = list[i];
            amount += registry.profileAt(Traits.Category.Pet, a.generation, a.design, version).bonuses.growth;
        }
        if (amount > Bestiary.GROWTH_CAP) amount = Bestiary.GROWTH_CAP;
    }

    function scan(Homestead home, address player, uint256 farmId, uint8 region)
        external
        view
        returns (uint256, uint8, uint256 harvests, uint256 level, uint8 kinds, bool matureLocal, uint8 eligible)
    {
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
        (WorldClock.Calendar memory calendar,, bool clearedAfterRain) = home.currentWorld(farmId);
        eligible = Bestiary.ceiling(region, harvests, kinds, matureLocal, calendar.phase, clearedAfterRain);
        return (farmId, region, harvests, level, kinds, matureLocal, eligible);
    }
}

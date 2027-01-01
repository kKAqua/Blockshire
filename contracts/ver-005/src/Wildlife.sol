// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";

import {GameEngine} from "./GameEngine.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {TalentBook} from "./TalentBook.sol";

import {IERC165} from "@openzeppelin/contracts/interfaces/IERC165.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IRandomSource} from "./Genesis.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Homestead, IInventoryFactory, ITalentLogicFactory} from "./Homestead.sol";
import {Bestiary} from "./Bestiary.sol";
import {Outflow} from "./Outflow.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits, ReadableAsset, ReadableNFT} from "./Traits.sol";
import {Ranch} from "./Ranch.sol";
import {FarmScope} from "./FarmScope.sol";
import {PetMetadata} from "./PetMetadata.sol";
import {Cropland} from "./Cropland.sol";

/// @notice Custodial inventory is never part of a player loadout.
/// @dev An adapter must key requests by consumer and id. Replays must serve the SAME random word.
interface ICustody {
    function custody(address wallet) external view returns (bool);
}

contract Wildlife is Ranch, ERC721, Outflow, ReadableNFT {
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
    uint256 public requestCount;
    uint256 public issued;
    mapping(address => Encounter) private visits;
    mapping(uint256 => address) public requester;
    mapping(address => uint256) public nextPeriod;
    mapping(address => uint256) public cooldown;
    mapping(uint256 => Pet) private records;
    mapping(address => uint256) private wins;

    function pets(uint256 id)
        external
        view
        returns (address tamer, uint32 generation_, uint8 species, uint16 bonus, uint256 born)
    {
        Pet storage p = records[id];
        return (p.tamer, p.generation, p.species, p.generation == 0 ? 0 : habitat.current(id, p.generation), p.born);
    }

    // Keep the original token's public view ABI while delegating all decoding
    // and reads to the linked Habitat with exactly matching view selectors.
    function _habitatView() private view {
        address target = address(habitat);
        assembly ("memory-safe") {
            let ptr := mload(0x40)
            calldatacopy(ptr, 0, calldatasize())
            let ok := staticcall(gas(), target, ptr, calldatasize(), 0, 0)
            returndatacopy(ptr, 0, returndatasize())
            if iszero(ok) { revert(ptr, returndatasize()) }
            return(ptr, returndatasize())
        }
    }

    function boost(address) external view returns (uint256) {
        _habitatView();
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
        ERC721("", "")
        ReadableAsset(address(farm.admission()))
    {
        if (address(randomSource).code.length == 0) revert WrongSource();
        source = randomSource;
        attributes = farm.attributes();
        habitat = new Habitat(attributes, farm);
    }

    function name() public pure override returns (string memory) { return "BlockShire Pets"; }
    function symbol() public pure override returns (string memory) { return "BSP"; }

    function supportsInterface(bytes4 key) public view override(ERC721, IERC165) returns (bool) {
        return key == ERC4906_INTERFACE_ID || super.supportsInterface(key);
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
        return occupiedPens(player) != 0 || (stage != Stage.Idle && stage != Stage.Won && habitat.visitingHere(player));
    }

    function slotsUsed(address) external view returns (uint256) {
        _habitatView();
    }

    function recipe(uint8) external view returns (Bestiary.Recipe memory) {
        _habitatView();
    }

    /// @notice Derived from on-chain crops, harvests and the shared farm calendar.
    function conditions(address)
        external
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
        _habitatView();
    }

    function scout() external admitted nonReentrant returns (uint256) {
        address actor005 = sessionPlayer();
        uint256 tick = _tick();
        uint256 period = tick / PERIOD;
        if (visits[actor005].stage != Stage.Idle || period < nextPeriod[actor005] || tick < cooldown[actor005]) {
            revert Busy();
        }
        Encounter storage visit = visits[actor005];
        uint256 farmId;
        (farmId, visit.region, visit.eligible, visit.chance, visit.generation) = habitat.reserve(actor005);
        visit.stage = Stage.Scouting;
        nextPeriod[actor005] = period + 1;
        emit Scouted(actor005, farmId, visit.eligible, period);
        return _request(visit, tick, actor005);
    }

    function feed() external admitted nonReentrant returns (uint256) {
        Encounter storage visit = visits[msg.sender];
        uint256 tick = _tick();
        if (visit.stage != Stage.Visiting || tick >= visit.deadline) {
            revert OutsideWindow();
        }
        (Bestiary.Recipe memory food, uint16 chance) = habitat.visitMeal(msg.sender);
        home.takeItem(msg.sender, 4000 + uint256(food.crop), food.units);
        if (food.extraUnits != 0) home.takeItem(msg.sender, 4000 + uint256(food.extra), food.extraUnits);
        visit.chance = chance;
        visit.stage = Stage.Feeding;
        emit Fed(msg.sender, visit.species, ++visit.attempts, visit.chance);
        return _request(visit, tick, msg.sender);
    }

    function _request(Encounter storage visit, uint256 tick, address player) private returns (uint256 id) {
        id = ++requestCount;
        visit.request = id;
        visit.requestedAt = tick;
        requester[id] = player;
        emit Requested(player, id, visit.stage);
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
            uint16 window;
            (visit.species, visit.generation, visit.design, window) =
                habitat.resolve(player, visit.generation, visit.region, visit.chance, word);
            visit.chance = 0;
            if (visit.species == 0) {
                _end(player, tick);
                return;
            }
            visit.stage = Stage.Visiting;
            visit.deadline = tick + window;
            emit Arrived(player, visit.species, visit.deadline);
        } else {
            if (visit.stage != Stage.Feeding) revert InvalidRequest();
            bool success = word % 10000 < visit.chance;
            emit Result(player, id, success);
            if (success) {
                // The win uses the remainder. Reserve independent upper digits for potential.
                // Neither claim timing nor the order of other claims changes this roll.
                wins[player] = word / 10000 + 1;
                visit.stage = Stage.Won;
                visit.wonAt = tick;
                cooldown[player] = tick + habitat.lockedCooldown(player);
            } else if (visit.attempts >= habitat.visitLimit(player) || tick >= visit.deadline) {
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
        uint256 until = tick + habitat.lockedCooldown(player);
        cooldown[player] = until;
        emit Departed(player, until);
    }

    /// @dev Separating ERC-721 delivery from fulfillment preserves wins if the receiver rejects a transfer.
    function claimPet() external nonReentrant returns (uint256 id) {
        Encounter memory visit = visits[msg.sender];
        if (visit.stage != Stage.Won) revert NotWon();
        delete visits[msg.sender];
        id = ++issued;
        habitat.birth(id, visit.species, wins[msg.sender], msg.sender, visit.wonAt);
        delete wins[msg.sender];
        _deliver(msg.sender, id, visit.generation, visit.design, visit.species, visit.wonAt);
    }

    function issueCompanion(address player, uint32 gen, uint64 design, uint8 species)
        external
        nonReentrant
        returns (uint256 id)
    {
        if (msg.sender != attributes.controller()) revert NotOwner();
        id = ++issued;
        uint256 born = _tick();
        habitat.birth(id, species, 0, player, born);
        _deliver(player, id, gen, design, species, born);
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
contract Habitat is FarmScope {
    function _focus(uint256 key) internal override { farm.focusFarm(sessionPlayer(), key); }

    using SafeERC20 for IERC20;

    // Constructor-only links in storage to keep deployment and runtime bytecode small.
    address public wildlife = msg.sender;

    /// One permanent repair per farm token, included in transfers.
    /// 1: Plains bridge, 2: Coast skiff, 3: Highlands bridge. Prices are whole SEED.
    uint256 public repairPrice = 100;
    mapping(uint256 => bool) public repairedFarm;
    function repaired(address player, uint8 region) public view returns (bool) {
        uint256 key = farm.farmKey(player);
        if (!repairedFarm[key]) return false;
        (,uint8 current) = Wildlife(wildlife).workshop().farmOf(player);
        return current == region;
    }

    error RepairRequired();
    error InvalidRepair();
    event RepairPriceChanged(uint64 indexed revision, uint256 price);
    event RouteRepaired(address indexed player, uint8 indexed region, uint256 price);

    function _notify(uint8 group, uint256 id) private {
        farm.animalAppraisal().refresh(group, id);
    }

    function _checkAdmin(uint64 expected) private view {
        if (msg.sender != farm.owner()) revert NotPetAdmin();
        if (expected != petRevision) revert StalePetRule();
    }

    // Prior to catalog installation, retain the standalone round API.
    // Once installed, only its revision-checked route operations may write.
    function _routes() private view returns (address) { return farm.unlockCatalog(); }

    function setRepairPrice(uint256 price, uint64 expectedPetRevision) external {
        if (_routes() != address(0)) revert InvalidRepair();
        _checkAdmin(expectedPetRevision);
        if (price == 0 || price > 9999) revert InvalidRepair();
        repairPrice = price;
        emit RepairPriceChanged(++petRevision, price);
    }

    /// Only the bound catalog may settle native routes once it is installed.
    /// Keep the same progress for scouting, metadata and ownership transfers.
    function applyUnlock(uint256 key, uint256, uint256) external {
        address book = _routes();
        if (msg.sender != (book == address(0) ? address(farm) : book)) revert InvalidRepair();
        _repair(key);
    }

    function _repair(uint256 key) private {
        if (repairedFarm[key]) revert InvalidRepair();
        repairedFarm[key] = true;
    }

    function repair(uint8 expectedRegion, uint256 expectedPrice) external {
        Wildlife token = Wildlife(wildlife);
        Homestead home = farm;
        if (_routes() != address(0) || !home.canPlay(msg.sender) || expectedPrice != repairPrice) revert InvalidRepair();
        IRoundAccess(address(home.admission())).checkOpen(6);
        (, uint8 region) = token.workshop().farmOf(msg.sender);
        uint256 key = home.farmKey(msg.sender);
        if (expectedRegion != region || region == 0 || region > 3) {
            revert InvalidRepair();
        }
        _repair(key);
        home.currency().safeTransferFrom(msg.sender, home.shop(), expectedPrice * 1 ether);
        emit RouteRepaired(msg.sender, region, expectedPrice);
        _notify(2, key);
    }
    AttributeRegistry public registry;


    // A meal and its base chance are fixed for all attempts of a single visit.
    // Fitness boosts are still evaluated on feed, before the VRF request.
    struct Meal {
        uint8 limit;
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
    // One scouting clock per account. The requested encounter stays on its origin farm
    // even when its owner is operating another farm during random delivery.
    mapping(address => uint256) public visitFarm;
    error WrongFarm();

    function visitingHere(address player) public view returns (bool) {
        return visitFarm[player] == farm.farmKey(player);
    }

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
        food = plan.recipe(species);
        (window, chance, price) = plan.stats((species-1)%5+1);
    }

    function setPetRule(
        uint8 species,
        Bestiary.Recipe calldata food,
        uint16 window,
        uint16 chance,
        uint256 price,
        uint64 expectedRevision
    ) external {
        _checkAdmin(expectedRevision);
        if (
            species == 0 || species > 15 || food.crop >= 16 || food.units == 0 || food.extra >= 16
                || (food.extraUnits != 0 && food.extra == food.crop) || window == 0 || chance > 10_000
                || price == 0 || price > 1_000_000 ether || price % 1 ether != 0
        ) revert InvalidPetRule();
        visitor[species] = Terms(food, window, chance, price);
        emit PetRuleChanged(species, ++petRevision, food, window, chance, price);
        _notify(3, type(uint256).max);
    }

    function arrive(address player, uint8 species) public returns (uint16 window) {
        if (msg.sender != wildlife) revert NotPetAdmin();
        Bestiary.Recipe memory food;
        uint16 chance;
        (food, window, chance,) = petRule(species);
        meals[player] = Meal(spawnRule(species).maxFeeds, food, chance);
    }

    function _showVisit(address player) private view returns (bool) {
        if (msg.sender == wildlife) return true;
        Wildlife.Stage stage = Wildlife(wildlife).encounter(player).stage;
        return stage == Wildlife.Stage.Visiting || stage == Wildlife.Stage.Feeding;
    }

    function visitLimit(address player) external view returns (uint8) {
        return _showVisit(player) ? meals[player].limit : 0;
    }

    /// @notice No active visitor returns an empty meal. Pending feeds retain their quote.
    function visitMeal(address player) external view returns (Bestiary.Recipe memory food, uint16 chance) {
        if (!_showVisit(player)) return (food, 0);
        Meal storage m = meals[player];
        // Public quotes show the unmodified base rate. Apply the originating
        // farm's talents exactly once, on the actual feed, before requesting VRF.
        if (msg.sender != wildlife) return (m.food, m.chance);
        if (!visitingHere(player)) revert WrongFarm();
        return (m.food, farm.engine().tamingChance(player, m.chance));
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

    Homestead private farm;
    GenesisPlan private plan;
    constructor(AttributeRegistry r, Homestead h) {
        farm = h;
        plan = h.plan();
        registry = r;
    }

    /// Split deployment bytecode across creation frames. The registry binds
    /// only the book returned by the owner-selected controller. No binding here.
    function createTalentBook() external returns (TalentBook) {
        return _factory().balanceFactory().createTalentBook(address(registry), address(farm), msg.sender);
    }

    // Keep an O(1) ownership index separate from the ordered, bounded party.
    mapping(uint256 => uint256) private position;
    mapping(address => Held[]) private party;
    // The account-wide party determines whether an assignment is active. Key 0
    // is a real farm, so never infer membership from this mapping alone.
    mapping(uint256 => uint256) public petFarm;
    mapping(address => uint64) private synced;
    mapping(uint256 => uint64) private removedAt;
    uint8 public equipLimit = 3;
    event EquipLimitChanged(uint64 indexed revision, uint8 limit);
    event Equipped(address indexed player, uint256 indexed tokenId, bool enabled);
    error InvalidLoadout();

    function setEquipLimit(uint8 n, uint64 expected) external {
        _checkAdmin(expected);
        if (n == 0 || n > Bestiary.SLOTS || n == equipLimit) revert InvalidLoadout();
        ++petRevision;
        for (uint256 i = n; i < equipLimit; ++i) removedAt[i] = petRevision;
        equipLimit = n;
        emit EquipLimitChanged(petRevision, n);
        _notify(3, type(uint256).max);
    }

    // A later expansion never silently re-equips a previously dropped pet.
    function activeCount(address player) public view returns (uint256 n) {
        n = party[player].length;
        while (n != 0 && removedAt[n-1] > synced[player]) --n;
    }

    /// A zero farm key is valid. Read effective membership as well, so
    /// lowering the equip limit immediately removes excess slots from JSON.
    function assigned(address owner, uint256 id) external view returns (bool, uint256) {
        uint256 n = activeCount(owner);
        while (n != 0) if (party[owner][--n].id == id) return (true, petFarm[id]);
        return (false, 0);
    }

    function equipped(address player) external view returns (Held[] memory list) {
        list = new Held[](activeCount(player));
        for (uint256 i; i < list.length; ++i) list[i] = party[player][i];
    }

    function equippedForFarm(address player) public view returns (Held[] memory list) {
        uint256 n = activeCount(player);
        list = new Held[](n);
        if (n == 0) return list;
        uint256 key = farm.farmKey(player);
        uint256 used;
        for (uint256 i; i < n; ++i) {
            Held storage pet = party[player][i];
            if (petFarm[pet.id] == key) list[used++] = pet;
        }
        // The filtered prefix has at most n elements.
        assembly ("memory-safe") { mstore(list, used) }
    }

    /// The roster already settled every planted plot at the old rate. Remove
    /// only this farm's assignments, in reverse so that party order is stable.
    function releasePets(address player, uint256 key) external {
        if (msg.sender != address(farm.farmRoster())) revert InvalidLoadout();
        Held[] storage team = party[player];
        for (uint256 n = activeCount(player); n > 0; ) {
            uint256 id = team[--n].id;
            if (petFarm[id] == key) _change(player, id, false, false);
        }
    }

    function setEquipped(uint256 id, bool enable) external {
        address actor005 = sessionPlayer();
        if (enable && (!farm.canPlay(actor005) || farm.farmKey(actor005) == type(uint256).max))
            revert InvalidLoadout();
        if (position[id] == 0 || Wildlife(wildlife).ownerOf(id) != actor005) revert InvalidLoadout();
        _change(actor005, id, enable, false);
    }

    function _change(address player, uint256 id, bool enable, bool leaving) private {
        Held[] storage team = party[player];
        uint256 n = activeCount(player);
        uint256 i;
        while (i < n && team[i].id != id) ++i;
        if (i == n && leaving) {
            delete petFarm[id];
            return;
        }
        if (enable != (i == n)) revert InvalidLoadout();
        if (enable && n >= equipLimit) revert Wildlife.NoSlot();
        if (msg.sender != address(farm.farmRoster())) Wildlife(wildlife).checkpointPets(player);
        while (team.length > n) team.pop();
        synced[player] = petRevision;
        if (enable) {
            petFarm[id] = farm.farmKey(player);
            team.push(held[player][position[id]-1]);
        } else {
            delete petFarm[id];
            for (; i + 1 < n; ++i) team[i] = team[i+1];
            team.pop();
        }
        emit Equipped(player, id, enable);
        _notify(3, id);
    }

    // 16 little-endian bps lanes. Last choice in each distribution takes the remainder.
    // Reserved for palette snapshot 0..6, potential 7..8, male 9, personality 10..12, size 13..14, Shimmer 15.
    uint256 public petOdds = 0xc80d060d0509c409c409c4138809c41b580000000000000000000000000000;
    // A and S thresholds (10 bits each), growth cap (16 bps bits), follower slots (8 bits).
    uint48 public petTuning = 0x11d4c07d0c8;
    mapping(address => uint256) private reservedOdds;
    mapping(address => uint48) private reservedTuning;
    event PetTuningChanged(uint64 indexed revision, uint256 odds, uint48 tuning);

    function setPetTuning(uint256 odds, uint48 tuning, uint64 expected) external {
        _checkAdmin(expected);
        if (!plan.validCurve(odds,tuning)
            || uint16(tuning >> 24) > 10000 || tuning >> 40 > Bestiary.SLOTS) revert InvalidLoadout();
        petOdds = odds;
        petTuning = tuning;
        emit PetTuningChanged(++petRevision, odds, tuning);
    }

    struct Individual { uint64 serial; uint64 appearance; uint16 talentValue; bool caught; }
    mapping(uint8 => uint64) public issuedBySpecies;
    mapping(uint256 => Individual) public individual;

    function birth(uint256 id, uint8 species, uint256 roll, address player, uint256 tick) external {
        require(msg.sender == wildlife);
        uint256 odds = roll == 0 ? petOdds : reservedOdds[player];
        uint256 tuning = roll == 0 ? petTuning : reservedTuning[player];
        uint256 r = uint256(keccak256(abi.encode(roll, species, player, tick, roll == 0 ? id : 0)));
        (uint64 appearance, uint16 tv) = plan.individualRoll(roll,odds,tuning,r);
        appearance |= farm.balanceRules().rollCoat(species,roll == 0 ? type(uint64).max : uint64(odds),r >> 144);
        individual[id] = Individual(++issuedBySpecies[species], appearance, tv, roll != 0);
    }

    function _adjust(uint256 id, uint256 value) private view returns (uint16) {
        return Traits.scaled(value,individual[id].talentValue);
    }

    function current(uint256 id, uint32 gen) external view returns (uint16) {
        return _adjust(id, registry.petBonus(gen, registry.petDesignOf(id)));
    }

    function move(address from, address to, uint256 id, uint32 gen) external returns (bool outgoing) {
        require(msg.sender == wildlife);
        address control = registry.controller();
        if (from != address(0) && position[id] != 0) {
            outgoing = true;
            _change(from, id, false, true);
            Held[] storage list = held[from];
            uint256 index = position[id]-1;
            list[index] = list[list.length-1];
            position[list[index].id] = index+1;
            list.pop();
            delete position[id];
        }
        if (to != address(0) && (control == address(0) || !ICustody(control).custody(to))) {
            held[to].push(Held(id, gen, registry.petDesignOf(id)));
            position[id] = held[to].length;
        }
    }

    function holdings(address player) external view returns (Held[] memory) {
        return held[player];
    }

    function terrain(uint32 gen, uint64 design, uint64 version, uint8 climate) public view returns (uint16) {
        return _support().terrain(registry.talents(),plan,gen,design,version,climate);
    }

    // Five lanes of 32 bits. Only equipped pets benefit the player.
    function partyStats(address player, uint64 version, uint8 climate) public view returns (uint256 stats) {
        Held[] memory petsHere = equippedForFarm(player);
        uint256 growth;
        for (uint256 i; i < petsHere.length; ++i) {
            Held memory a = petsHere[i];
            Traits.Bonuses memory b = registry.profileAt(Traits.Category.Pet, a.generation, a.design, version).bonuses;
            growth += _adjust(a.id,b.growth);
            if (climate != 0) growth += _adjust(a.id,climate == 2 ? b.coastGrowth : terrain(a.generation,a.design,version,climate));
            stats += (uint256(_adjust(a.id,b.firstWater)) << 32) | (uint256(_adjust(a.id,b.fertilize)) << 64)
                | (uint256(_adjust(a.id,b.taming)) << 96) | (uint256(_adjust(a.id,b.petAmplifier)) << 128);
        }
        uint256 cap = uint16(petTuning >> 24);
        stats |= growth > cap ? cap : growth;
    }

    function boost(address player) external view returns (uint256) {
        return uint32(partyStats(player,type(uint64).max,0));
    }

    function slotsUsed(address player) external view returns (uint256) {
        return activeCount(player);
    }

    // A nonzero weight distinguishes a saved rule, even when the species is disabled.
    mapping(uint8 => Bestiary.Spawn) private rules;
    mapping(address => uint80) private pendingWeights;
    event SpawnRuleChanged(uint8 indexed species, uint64 indexed revision, Bestiary.Spawn rule);

    function spawnRule(uint8 species) public view returns (Bestiary.Spawn memory rule) {
        rule = rules[species];
        if (rule.weight == 0) return GameEngine(address(farm.engine())).defaultSpawn(species);
    }

    function setSpawnRule(uint8 species, Bestiary.Spawn calldata rule, uint64 expectedRevision) external {
        _checkAdmin(expectedRevision);
        if (species == 0 || species > 15 || rule.harvests > 1_000_000 || rule.kinds > 9
            || (rule.phases | rule.clearPhases) == 0 || (rule.phases | rule.clearPhases) > 4095
            || rule.seasons == 0 || rule.seasons > 15 || rule.weather == 0 || rule.weather > 15
            || (rule.matureCrop != 255 && rule.matureCrop >= 16) || rule.weight == 0 || rule.weight > 10_000
            || rule.maxFeeds == 0 || rule.maxFeeds > 5) revert InvalidPetRule();
        rules[species] = rule;
        emit SpawnRuleChanged(species, ++petRevision, rule);
        _notify(3, type(uint256).max);
    }

    function _pool(address player)
        private view returns (uint256 farmId, uint8 region, Cropland.Pool memory p)
    {
        (farmId, region) = Wildlife(wildlife).workshop().farmOf(player);
        p = farm.cropland().scoutConditions(player, farmId, region);
    }

    function conditions(address player)
        external view returns (uint256, uint8, uint256 harvests, uint256 level, uint8 kinds, bool matureLocal, uint8 eligible)
    {
        (uint256 farmId, uint8 region, Cropland.Pool memory p) = _pool(player);
        level = p.harvests >= 350 ? 15 : 1 + p.harvests / 25;
        uint8 local = region == 1 ? 15 : region == 2 ? 10 : 14;
        return (farmId, region, p.harvests, level, p.kinds, p.ripe & (1 << local) != 0, p.count);
    }

    /// Local species 1..5 use bits 0..4, and 16-bit weight lanes in the same order.
    function scoutPool(address player) external view returns (uint8 mask, uint80 weights) {
        (,,Cropland.Pool memory p) = _pool(player);
        return (p.mask, p.weights);
    }

    function reserve(address player) external returns (uint256 farmId, uint8 region, uint8 count, uint16 rate, uint32 gen) {
        if (msg.sender != wildlife) revert NotPetAdmin();
        Homestead home = farm;
        IRoundAccess(address(home.admission())).checkOpen(6);
        Cropland.Pool memory p;
        (farmId, region, p) = _pool(player);
        rate = home.talentLogic().encounterBps(player);
        if (p.count == 0 || rate == 0) revert Wildlife.Ineligible();
        // Leave conditions() and scoutPool() readable before purchase for discovery hints.
        uint256 route = home.farmKey(player);
        if (!repairedFarm[route]) revert RepairRequired();
        reservedOdds[player] = petOdds | home.balanceRules().balanceRevision();
        reservedTuning[player] = petTuning;
        pendingWeights[player] = p.weights;
        visitFarm[player] = route;
        lockedCooldown[player] = scoutCooldown;
        return (farmId, region, p.count, rate, registry.activePetGeneration());
    }

    /// No live rules are consulted to change a previously requested draw.
    function resolve(address player, uint32 gen, uint8 region, uint16 rate, uint256 word)
        external returns (uint8 species, uint32 generation, uint64 design, uint16 window)
    {
        if (msg.sender != wildlife) revert NotPetAdmin();
        uint80 weights = pendingWeights[player];
        delete pendingWeights[player];
        uint256 scale = rate == 2000 ? 100 : 10_000;
        if (word % scale >= (scale == 100 ? 20 : rate)) return (0, 0, 0, 0);
        uint256 total;
        for (uint8 i; i < 5; ++i) total += uint16(weights >> (16 * i));
        uint256 roll = (word / scale) % total;
        for (uint8 i; i < 5; ++i) {
            uint16 weight = uint16(weights >> (16 * i));
            if (roll < weight) {
                species = (region - 1) * 5 + i + 1;
                (generation, design) = registry.petDesign(gen, species, word);
                return (species, generation, design, arrive(player, species));
            }
            roll -= weight;
        }
        revert InvalidPetRule();
    }

    uint16 public scoutCooldown = 300;
    mapping(address => uint16) public lockedCooldown;
    event ScoutCooldownChanged(uint64 indexed revision, uint16 ticks);

    function setScoutCooldown(uint16 ticks, uint64 expectedRevision) external {
        _checkAdmin(expectedRevision);
        if (ticks == 0) revert InvalidPetRule();
        scoutCooldown = ticks;
        emit ScoutCooldownChanged(++petRevision, ticks);
    }

    function _factory() private view returns (ITalentLogicFactory) {
        return ITalentLogicFactory(IInventoryFactory(farm.engine().factory()).roundFactory());
    }

    function _support() private view returns (PetMetadata) {
        return _factory().balanceFactory().support();
    }

    function petAttributes(uint8 species) external view returns (string memory) {
        return _support().speciesAttributes(address(this), species);
    }

    function tokenAttributes(uint256 id) external view returns (string memory) {
        return _support().tokenAttributes(wildlife, address(this), id);
    }
}

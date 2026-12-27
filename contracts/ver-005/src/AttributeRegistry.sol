// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {IStyleLookup} from "./CatalogRules.sol";
import {TalentBook} from "./TalentBook.sol";

import {GenesisPlan} from "./GenesisPlan.sol";

import {Traits} from "./Traits.sol";
import {DrawPool} from "./DrawPool.sol";
import {Bestiary} from "./Bestiary.sol";

interface IController {
    function talents() external view returns (TalentBook);
    function registry() external view returns (address);
    function bindStore() external returns (address);
}

interface IRegistryHome {
    function owner() external view returns (address);
    function wildlife() external view returns (address);
}

interface IGenesisDistributor {
    function stockAllowed(uint8 c) external view returns (bool);
}

interface IRegistryGame {
    function wishingPool() external view returns (IStyleLookup);
    function paidDraw() external view returns (IGenesisDistributor);
    function homestead() external view returns (IRegistryHome);
}

/// @notice Permanent design identity. Talent updates are versioned independently of issuance.
/// Genesis creates this registry once. The owner of its bound Homestead manages later designs.
contract AttributeRegistry {
    IGenesisDistributor private draws;
    address public controller;
    address public inventory;
    mapping(uint256 => uint32) public itemGeneration;
    uint256 public nextItem = 7007;

    function registerItem(uint32 generation) external returns (uint256 id) {
        _adminHome();
        if (controller == address(0) || generation < 2) revert InvalidGeneration();
        id = nextItem++;
        itemGeneration[id] = generation;
        Traits.Bonuses memory empty;
        _write(Traits.Category.Item, generation, id, 0, empty);
    }

    function recordItem(uint32 generation, uint256 id) external {
        if (msg.sender != controller) revert Unauthorized();
        _record(Traits.Category.Item, generation, id);
    }

    struct Supply {
        uint64[3] limits;
        uint64[3] stock;
        uint64 pending;
    }
    mapping(Traits.Category => Supply) private genesisSupply;
    error SoldOut();
    error LockedSupply();

    /// @notice Genesis caps are fixed at binding, without an administrative setter.
    function genesisAvailability(Traits.Category c)
        public
        view
        returns (Supply memory s, uint64[3] memory free, uint256 available)
    {
        s = genesisSupply[c];
        for (uint256 i; i < 3; ++i) {
            free[i] = s.limits[i] - s.stock[i] - pools[c][1].prizes[i].drawn;
            available += free[i];
        }
        available -= s.pending;
    }

    /// @dev Reserve a slot before submitting randomness. Claims never spend a second slot.
    function book(Traits.Category c) external {
        if (msg.sender != address(draws)) revert Unauthorized();
        (,, uint256 available) = genesisAvailability(c);
        if (available == 0) revert SoldOut();
        ++genesisSupply[c].pending;
    }

    /// In managed rounds the authenticated service has already applied
    /// weights and holds. Recheck the hard cap before recording its choice.
    function _reserve(Traits.Category c, uint256 id, DrawPool.Pool storage p) private {
        Supply storage s = genesisSupply[c];
        --s.pending;
        if (p.prizes[id].drawn + s.stock[id] >= s.limits[id]) revert SoldOut();
        if (p.prizes[id].drawn++ == 0) ++p.distinct;
        ++p.resolved;
    }

    event EconomyBound(address indexed controller, address indexed inventory);
    event DesignCapacity(Traits.Category indexed category, uint32 indexed generation, uint64 capacity);
    event ProfileChanged(
        Traits.Category indexed category, uint32 indexed generation, uint256 indexed id, Traits.Bonuses bonuses
    );

    /// @dev One irreversible transition. A round with external distributors cannot enter managed mode.
    function bindEconomy(address next) external {
        if (
            _adminHome().wildlife() == address(0) || controller != address(0)
                || IController(next).registry() != address(this)
        ) {
            revert InvalidSeries();
        }
        for (uint8 i; i < 4; ++i) {
            if (latest[Traits.Category(i)] != 1) revert InvalidSeries();
        }
        latest[Traits.Category.Item] = 1;
        editions[Traits.Category.Item][1] = Edition(address(game.homestead()), false, 7, 7, 0, 0);
        for (uint256 id = 7000; id <= 7006; ++id) {
            itemGeneration[id] = 1;
        }
        genesisSupply[Traits.Category.House].limits = [uint64(24), 12, 3];
        genesisSupply[Traits.Category.Farm].limits = [uint64(13), 13, 13];
        draws = game.paidDraw();
        talents = IController(next).talents();
        if (address(talents.registry()) != address(this) || talents.controller() != next) revert InvalidSeries();
        controller = next;
        inventory = IController(next).bindStore();
        if (inventory.code.length == 0) revert InvalidSeries();
        emit EconomyBound(next, inventory);
    }

    function setGeneration(Traits.Category c, uint32 generation) external {
        _adminHome();
        if (
            controller == address(0) || (c > Traits.Category.Pet && c != Traits.Category.Item)
                || generation <= latest[c]
        ) revert InvalidGeneration();
        latest[c] = generation;
        editions[c][generation].distributor = controller;
        emit EditionOpened(c, generation, 0);
    }

    function setDesignCapacity(Traits.Category c, uint64 capacity) external {
        _adminHome();
        uint32 g = latest[c];
        Edition storage e = editions[c][g];
        if (controller == address(0) || g < 2 || capacity < e.registered) revert DesignLimit();
        e.quantity = capacity;
        emit DesignCapacity(c, g, capacity);
    }

    TalentBook public talents;

    function talentRevision() public view returns (uint64) {
        return address(talents) == address(0) ? 0 : talents.revision();
    }

    function hasDesign(Traits.Category c, uint32 g, uint256 id) external view returns (bool) {
        return profiles[c][g][id].registered;
    }

    function setBonuses(Traits.Category c, uint32 g, uint256 id, Traits.Bonuses calldata b) external {
        _adminHome();
        if (controller == address(0)) revert InvalidSeries();
        talents.replace(c, g, id, b);
        emit ProfileChanged(c, g, id, b);
    }

    using DrawPool for DrawPool.Pool;
    mapping(Traits.Category => mapping(uint32 => DrawPool.Pool)) private pools;
    event DrawPoolOpened(Traits.Category indexed category, uint32 indexed generation, uint64 drawLimit);
    event WeightAdded(
        Traits.Category indexed category, uint32 indexed generation, uint256 indexed typeId, uint64 weight
    );
    event Reserved(
        Traits.Category indexed category, uint32 indexed generation, uint256 indexed typeId, uint64 drawNumber
    );

    struct Profile {
        bool registered;
        uint8 variant;
        Traits.Bonuses bonuses;
    }

    struct Edition {
        address distributor;
        bool closed;
        uint64 quantity;
        uint64 registered;
        uint64 completed;
        uint256 totalMints;
    }

    mapping(Traits.Category => uint32) public latest;
    mapping(Traits.Category => mapping(uint32 => Edition)) private editions;
    mapping(Traits.Category => mapping(uint32 => mapping(uint256 => bool))) public minted;
    mapping(uint32 => mapping(uint8 => uint64[])) private petDesigns;
    mapping(uint32 => mapping(uint8 => uint32)) private sourceEdition;
    mapping(uint256 => uint64) public petDesignOf;
    uint32 public activePetGeneration = 1;

    error IncompleteGeneration();
    error QuantityRequired();
    error DesignLimit();
    error NotDistributor();
    error SeriesUnavailable();
    error InvalidSeries();
    event EditionOpened(Traits.Category indexed category, uint32 indexed generation, uint64 quantity);
    event EditionCompleted(Traits.Category indexed category, uint32 indexed generation);
    event Counted(
        Traits.Category indexed category, uint32 indexed generation, uint256 indexed typeId, uint64 completed
    );
    event PetRosterActivated(uint32 indexed generation);
    IRegistryGame public game;
    mapping(Traits.Category => mapping(uint32 => mapping(uint256 => Profile))) private profiles;

    error Unauthorized();
    error AlreadyRegistered();
    error UnknownDesign();
    error InvalidGeneration();
    error InvalidRace();
    error InvalidCategory();

    event Registered(
        Traits.Category indexed category,
        uint32 indexed generation,
        uint256 indexed typeId,
        uint8 variant,
        Traits.Bonuses bonuses
    );

    constructor() {
        game = IRegistryGame(msg.sender);
    }

    function bootstrap(GenesisPlan plan) external {
        if (msg.sender != address(game) || latest[Traits.Category.Character] != 0) revert Unauthorized();
        _begin(Traits.Category.Character, msg.sender, 13);
        _beginDraw(Traits.Category.House, msg.sender, 3, 13);
        _beginDraw(Traits.Category.Farm, msg.sender, 3, 13);
        // Pet issuance always uses the one bound Wildlife contract.
        _begin(Traits.Category.Pet, address(0), 15);
        // One write path keeps the original event order: 13 characters,
        // 3 interleaved pairs of properties and 15 one-based pet species.
        for (uint8 row; row < 34; ++row) {
            Traits.Category c;
            uint8 id;
            uint8 variant;
            Traits.Bonuses memory bonuses;
            if (row < 13) {
                c = Traits.Category.Character;
                id = row;
                variant = plan.race(id);
                bonuses = plan.character(id);
            } else if (row < 19) {
                id = (row - 13) / 2;
                if (row % 2 == 1) {
                    c = Traits.Category.House;
                    bonuses = plan.house(id);
                } else {
                    c = Traits.Category.Farm;
                    bonuses = plan.farm(id);
                }
            } else {
                c = Traits.Category.Pet;
                id = row - 18;
                variant = id;
                bonuses = plan.petBase(id - 1);
            }
            _write(c, 1, id, variant, bonuses);
            if (c == Traits.Category.Farm) {
                _addWeight(Traits.Category.House, 1, id, id == 0 ? 70 : id == 1 ? 25 : 5);
                _addWeight(Traits.Category.Farm, 1, id, id == 0 ? 34 : 33);
            }
        }
    }

    function _adminHome() private view returns (IRegistryHome home) {
        home = game.homestead();
        if (address(home) == address(0) || msg.sender != home.owner()) revert Unauthorized();
    }

    modifier onlyHome() {
        if (msg.sender != address(game.homestead())) revert Unauthorized();
        _;
    }

    function edition(Traits.Category category, uint32 generation) external view returns (Edition memory e) {
        e = editions[category][generation];
        if (e.quantity == 0 && e.distributor == address(0)) revert InvalidGeneration();
        if (category == Traits.Category.Pet && (generation == 1 || controller == address(0))) {
            e.distributor = game.homestead().wildlife();
        }
    }

    function _begin(Traits.Category category, address distributor, uint64 quantity)
        private
        returns (uint32 generation)
    {
        if (controller != address(0)) revert InvalidSeries();
        if (quantity == 0) revert QuantityRequired();
        uint32 prior = latest[category];
        Edition storage last = editions[category][prior];
        if (prior != 0 && last.completed != last.quantity) revert IncompleteGeneration();
        generation = prior + 1;
        latest[category] = generation;
        editions[category][generation] = Edition(distributor, false, quantity, 0, 0, 0);
        emit EditionOpened(category, generation, quantity);
    }

    function _beginDraw(Traits.Category category, address distributor, uint64 quantity, uint64 drawLimit)
        private
        returns (uint32 generation)
    {
        generation = _begin(category, distributor, quantity);
        pools[category][generation].init(quantity, drawLimit);
        emit DrawPoolOpened(category, generation, drawLimit);
    }

    /// @notice Use for a finite randomized property release. Direct issuance is a separate mode.
    function openDrawSeries(Traits.Category category, address distributor, uint64 quantity, uint64 drawLimit)
        external
        returns (uint32)
    {
        _adminHome();
        if ((category != Traits.Category.House && category != Traits.Category.Farm) || distributor.code.length == 0) {
            revert InvalidSeries();
        }
        return _beginDraw(category, distributor, quantity, drawLimit);
    }

    function _addWeight(Traits.Category category, uint32 generation, uint256 typeId, uint64 weight) private {
        pools[category][generation].add(editions[category][generation].quantity, typeId, weight);
        emit WeightAdded(category, generation, typeId, weight);
    }

    /// @notice Set each weight once. No draws until every registered design is included.
    function addDrawWeight(Traits.Category category, uint32 generation, uint256 typeId, uint64 weight) external {
        _adminHome();
        if (!profiles[category][generation][typeId].registered) revert UnknownDesign();
        _addWeight(category, generation, typeId, weight);
    }

    function drawState(Traits.Category category, uint32 generation)
        external
        view
        returns (uint64 drawLimit, uint64 configured, uint64 resolved, uint64 distinct)
    {
        DrawPool.Pool storage p = pools[category][generation];
        bool expanded = generation == 1 && controller != address(0) && p.drawLimit != 0;
        return (expanded ? 39 : p.drawLimit, p.configured, p.resolved, p.distinct);
    }

    function drawPrize(Traits.Category category, uint32 generation, uint256 typeId)
        external
        view
        returns (DrawPool.Prize memory)
    {
        return pools[category][generation].prizes[typeId];
    }

    /// @dev The permanently selected distributor verifies randomness and binds the result to a recipient.
    function reserveDraw(Traits.Category category, uint32 generation, uint256 word) external returns (uint256 typeId) {
        Edition storage e = editions[category][generation];
        if (msg.sender != (controller == address(0) ? e.distributor : address(draws))) revert NotDistributor();
        if (e.closed) revert SeriesUnavailable();
        DrawPool.Pool storage p = pools[category][generation];
        if (controller == address(0)) typeId = p.reserve(e.quantity, word);
        else {
            _reserve(category, word, p);
            typeId = word;
        }
        emit Reserved(category, generation, typeId, p.resolved);
    }

    function openSeries(Traits.Category category, address distributor, uint64 quantity)
        external
        onlyHome
        returns (uint32)
    {
        if (category > Traits.Category.Farm || distributor.code.length == 0) revert InvalidSeries();
        return _begin(category, distributor, quantity);
    }

    function closeSeries(Traits.Category category, uint32 generation) external onlyHome {
        Edition storage e = editions[category][generation];
        if (
            controller != address(0) || generation < 2 || e.quantity == 0 || e.closed || category > Traits.Category.Farm
        ) {
            revert InvalidSeries();
        }
        if (e.completed != e.quantity) revert IncompleteGeneration();
        if (pools[category][generation].drawLimit > e.totalMints) revert IncompleteGeneration();
        e.closed = true;
    }

    function _write(Traits.Category category, uint32 generation, uint256 typeId, uint8 variant, Traits.Bonuses memory b)
        private
    {
        if (profiles[category][generation][typeId].registered) revert AlreadyRegistered();
        Edition storage e = editions[category][generation];
        if (e.quantity == 0 || generation != latest[category] || e.closed) revert InvalidGeneration();
        if (e.registered >= e.quantity || e.completed >= e.quantity) revert DesignLimit();
        ++e.registered;
        profiles[category][generation][typeId] = Profile(true, variant, b);
        emit Registered(category, generation, typeId, variant, b);
    }

    /// @dev Called in the mint transaction before safe delivery. Any receiver revert undoes all counters.
    function _record(Traits.Category category, uint32 generation, uint256 typeId) private returns (Profile memory p) {
        Edition storage e = editions[category][generation];
        bool managed = controller != address(0) && generation > 1;
        bool unique = !managed && category == Traits.Category.Character;
        if (!managed && (e.closed || (unique && e.completed >= e.quantity))) revert SeriesUnavailable();
        p = profileAt(category, generation, typeId, 0);
        ++e.totalMints;
        if (!unique && minted[category][generation][typeId]) return p;
        if (!managed && e.completed >= e.quantity) revert SeriesUnavailable();
        minted[category][generation][typeId] = true;
        emit Counted(category, generation, typeId, ++e.completed);
        if (!managed && e.completed == e.quantity) emit EditionCompleted(category, generation);
    }

    function recordMint(Traits.Category category, uint32 generation, uint256 typeId, address issuer)
        external
        onlyHome
        returns (uint8)
    {
        if (
            generation == 1 && controller != address(0) && issuer == controller
                && (category == Traits.Category.House || category == Traits.Category.Farm)
        ) {
            Supply storage supply = genesisSupply[category];
            if (supply.pending != 0 || !draws.stockAllowed(uint8(category))) revert LockedSupply();
            if (supply.stock[typeId] + pools[category][1].prizes[typeId].drawn >= supply.limits[typeId]) {
                revert SoldOut();
            }
            ++supply.stock[typeId];
            return _record(category, generation, typeId).variant;
        }
        if (category > Traits.Category.Farm || (editions[category][generation].distributor != issuer
            && !(generation == 1 && category != Traits.Category.Character && issuer == address(draws)))) {
            revert NotDistributor();
        }
        DrawPool.Pool storage p = pools[category][generation];
        if (p.configured != 0) p.consume(typeId);
        return _record(category, generation, typeId).variant;
    }

    /// @notice Template registration and successful mint counts are independent.
    function designBase(uint256 id) public view returns (uint256) {
        IStyleLookup pool = game.wishingPool();
        return address(pool) == address(0) ? 0 : pool.designBase(id);
    }

    function registerCharacter(uint32 generation, uint256 typeId, uint8 race, Traits.Bonuses calldata bonuses)
        external
    {
        _adminHome();
        if (generation < 2) revert InvalidGeneration();
        if (race >= 13 && designBase(race) == 0) revert InvalidRace();
        _write(Traits.Category.Character, generation, typeId, race, bonuses);
    }

    function registerProperty(
        Traits.Category category,
        uint32 generation,
        uint256 typeId,
        Traits.Bonuses calldata bonuses
    ) external onlyHome {
        if (generation < 2) revert InvalidGeneration();
        if (category != Traits.Category.House && category != Traits.Category.Farm) revert InvalidCategory();
        _write(category, generation, typeId, 0, bonuses);
    }

    function openPetSeries(uint64 quantity) external returns (uint32) {
        if (_adminHome().wildlife() == address(0)) revert InvalidGeneration();
        return _begin(Traits.Category.Pet, address(0), quantity);
    }

    /// @notice Any number of designs may use the same species' habitat, encounter rules and food.
    /// Activate only complete rosters so a pending scout never sees edits to its pool.
    function registerPet(uint32 generation, uint8 species, uint16 growth) external returns (uint64 typeId) {
        _adminHome();
        if (generation < 2 || generation != latest[Traits.Category.Pet]) revert InvalidGeneration();
        if (species == 0 || species > 15) revert UnknownDesign();
        Edition storage e = editions[Traits.Category.Pet][generation];
        if (e.registered == e.quantity) revert DesignLimit();
        typeId = e.registered + 1;
        Traits.Bonuses memory b;
        b.growth = growth;
        _write(Traits.Category.Pet, generation, typeId, species, b);
        // Managed companions are minted through recipes. Scouting preserves the Genesis roster.
        if (controller != address(0)) return typeId;
        petDesigns[generation][species].push(typeId);
        if (e.registered == e.quantity) {
            for (uint8 i = 1; i <= 15; ++i) {
                // Zero points to the original Genesis species.
                sourceEdition[generation][i] =
                    petDesigns[generation][i].length > 0 ? generation : sourceEdition[activePetGeneration][i];
            }
            activePetGeneration = generation;
            emit PetRosterActivated(generation);
        }
    }

    function resolvePet(uint32 snapshot, uint8 region, uint8 eligible, uint256 word)
        external
        view
        returns (uint8 species, uint16 window, uint32 generation, uint64 typeId)
    {
        if (snapshot == 0 || snapshot > activePetGeneration || region == 0 || region > 3) {
            revert InvalidGeneration();
        }
        uint8 tier = Bestiary.pick(word, eligible);
        if (tier == 0) return (0, 0, 0, 0);
        species = (region - 1) * 5 + tier;
        (window,,) = Bestiary.stats(tier);
        (generation, typeId) = petDesign(snapshot, species, word);
    }

    /// Select a design from the exact roster active at scout time, including legacy species.
    function petDesign(uint32 snapshot, uint8 species, uint256 word)
        public view returns (uint32 generation, uint64 typeId)
    {
        if (snapshot == 0 || snapshot > activePetGeneration || species == 0 || species > 15) revert InvalidGeneration();
        generation = sourceEdition[snapshot][species];
        if (generation == 0) return (1, species);
        uint64[] storage choices = petDesigns[generation][species];
        typeId = choices[uint256(keccak256(abi.encode(word, snapshot, species))) % choices.length];
    }

    function recordPet(uint32 generation, uint64 typeId, uint256 tokenId, uint8 species) external {
        if (msg.sender != game.homestead().wildlife()) revert Unauthorized();
        if (petDesignOf[tokenId] != 0) revert AlreadyRegistered();
        Profile memory p = _record(Traits.Category.Pet, generation, typeId);
        if (p.variant != species) revert UnknownDesign();
        petDesignOf[tokenId] = typeId;
    }

    function profile(Traits.Category category, uint32 generation, uint256 typeId)
        public
        view
        returns (Profile memory p)
    {
        return profileAt(category, generation, typeId, type(uint64).max);
    }

    function profileAt(Traits.Category category, uint32 generation, uint256 typeId, uint64 version)
        public
        view
        returns (Profile memory p)
    {
        p = profiles[category][generation][typeId];
        if (!p.registered) revert UnknownDesign();
        if (version != 0 && address(talents) != address(0) && category <= Traits.Category.Pet) {
            p.bonuses = talents.resolve(category, generation, typeId, p.variant, p.bonuses, version);
        }
    }

    function petBonus(uint32 generation, uint64 typeId) external view returns (uint16) {
        return profile(Traits.Category.Pet, generation, typeId).bonuses.growth;
    }
}

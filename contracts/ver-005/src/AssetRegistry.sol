// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {GenesisPlan} from "./GenesisPlan.sol";

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {LaunchOwnership} from "./LaunchOwnership.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";
import {GenesisCharacters, PropertyCollection, Seed} from "./GenesisAssets.sol";

import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits, IGameEngine} from "./Traits.sol";

interface IRigNames { function raceName(uint8 race) external view returns (string memory); }

interface IAdmission {
    function ownsSlot(address player, uint8 kind, uint256 id) external view returns (bool);
    function seed() external view returns (Seed);
    function attributes() external view returns (AttributeRegistry);
    function engine() external view returns (IGameEngine);
    function active(address wallet) external view returns (bool);
}

/// @dev Category order matches Genesis.Category. Each series has one immutable distribution contract.
abstract contract AssetRegistry is LaunchOwnership, ReentrancyGuard {
    enum Kind {
        Character,
        House,
        Farm
    }
    enum Climate {
        None,
        Plains,
        Coast,
        Highlands
    }

    struct Property {
        Kind kind;
        uint32 generation;
        Climate climate;
    }

    // These links are assigned only in the constructor. Storage avoids embedding
    // each repeated 32-byte address in the deployed Homestead bytecode.
    IAdmission public admission;
    GenesisPlan public plan;
    AttributeRegistry public attributes;
    IGameEngine public engine;
    GenesisCharacters public characters;
    PropertyCollection public houses;
    PropertyCollection public farms;
    mapping(Kind => uint256) public nextPropertyId;
    mapping(Kind => mapping(uint256 => Property)) public propertyInfo;

    error InvalidSeries();
    error InvalidProperty();
    error NotDistributor();
    error SeriesUnavailable();
    error InvalidRace();
    event CharacterBound(uint256 indexed id, uint32 indexed generation, uint256 indexed typeId);

    event SeriesOpened(Kind indexed kind, uint32 indexed generation, address distributor, uint64 cap);
    event SeriesClosed(Kind indexed kind, uint32 indexed generation);
    event PropertyRegistered(uint256 indexed id, Kind kind, uint32 generation, Climate climate);
    event Issued(address indexed player, Kind indexed kind, uint32 indexed generation, uint256 id);

    constructor(address admin, address game) Ownable(admin) {
        admission = IAdmission(game);
        plan = admission.seed(); // Seed is the finalized GenesisPlan.
        if (!plan.finalized()) revert InvalidSeries();
        attributes = admission.attributes();
        engine = admission.engine();
        characters = new GenesisCharacters(game);
        houses = new PropertyCollection(game, false);
        farms = new PropertyCollection(game, true);
        for (uint256 i; i < 3; ++i) {
            _register(Kind.House, 1, Climate.None);
            _register(Kind.Farm, 1, Climate(plan.climate(uint8(i))));
        }
    }

    function raceName(uint8 race) external view returns (string memory) {
        return IRigNames(race < 13 ? address(plan) : houses.furniture()).raceName(race);
    }

    function latest(Kind kind) external view returns (uint32) {
        return attributes.latest(Traits.Category(uint8(kind)));
    }

    function series(Kind kind, uint32 generation)
        external
        view
        returns (address distributor, uint64 cap, uint64 issued, bool closed)
    {
        AttributeRegistry.Edition memory e = attributes.edition(Traits.Category(uint8(kind)), generation);
        return (e.distributor, e.quantity, e.completed, e.closed);
    }

    function openSeries(Kind kind, address distributor, uint64 quantity)
        external
        onlyOwner
        returns (uint32 generation)
    {
        generation = attributes.openSeries(Traits.Category(uint8(kind)), distributor, quantity);
        emit SeriesOpened(kind, generation, distributor, quantity);
    }

    function closeSeries(Kind kind, uint32 generation) external onlyOwner {
        attributes.closeSeries(Traits.Category(uint8(kind)), generation);
        emit SeriesClosed(kind, generation);
    }

    /// @notice Each collection allocates its own consecutive type IDs, across all generations.
    function registerProperty(Kind kind, uint32 generation, Climate climate) external onlyOwner returns (uint256) {
        Traits.Bonuses memory empty;
        return _registerLater(kind, generation, climate, empty);
    }

    function registerPropertyWithBonuses(Kind kind, uint32 generation, Climate climate, Traits.Bonuses calldata bonuses)
        external
        onlyOwner
        returns (uint256)
    {
        return _registerLater(kind, generation, climate, bonuses);
    }

    function _registerLater(Kind kind, uint32 generation, Climate climate, Traits.Bonuses memory bonuses)
        private
        returns (uint256 id)
    {
        if (generation < 2) revert InvalidSeries();
        id = _register(kind, generation, climate);
        attributes.registerProperty(Traits.Category(uint8(kind)), generation, id, bonuses);
    }

    function _register(Kind kind, uint32 generation, Climate climate) private returns (uint256 id) {
        if (kind == Kind.Character || (kind == Kind.House) != (climate == Climate.None)) revert InvalidProperty();
        id = nextPropertyId[kind];
        if (id > type(uint32).max) revert InvalidProperty();
        unchecked { nextPropertyId[kind] = id + 1; }
        propertyInfo[kind][id] = Property(kind, generation, climate);
        emit PropertyRegistered(id, kind, generation, climate);
    }

    function issueFounder(address player, uint256 id) external nonReentrant {
        attributes.recordMint(Traits.Category.Character, 1, id, msg.sender);
        characters.mint(player, id);
        emit CharacterBound(id, 1, id);
        emit Issued(player, Kind.Character, 1, id);
    }

    function issueCharacter(address player, uint32 generation, uint256 typeId)
        external
        nonReentrant
        returns (uint256 id)
    {
        if (generation < 2) revert InvalidSeries();
        uint8 race = attributes.recordMint(Traits.Category.Character, generation, typeId, msg.sender);
        id = characters.mintLater(player, generation, race, typeId);
        emit CharacterBound(id, generation, typeId);
        emit Issued(player, Kind.Character, generation, id);
    }

    function issueProperty(address player, Kind kind, uint256 id) external nonReentrant returns (uint256 tokenId) {
        uint32 generation = propertyInfo[kind][id].generation;
        if (generation == 0) revert InvalidProperty();
        attributes.recordMint(Traits.Category(uint8(kind)), generation, id, msg.sender);
        tokenId = (kind == Kind.House ? houses : farms).mint(player, id);
        emit Issued(player, kind, generation, tokenId);
    }
}

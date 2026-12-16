// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {GenesisCharacters, PropertyCollection} from "./GenesisAssets.sol";

interface IAdmission {
    function active(address wallet) external view returns (bool);
}

/// @dev Category order matches Genesis.Category. Each series has one immutable distribution contract.
abstract contract AssetRegistry is Ownable2Step, ReentrancyGuard {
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

    struct Series {
        address distributor;
        uint64 cap;
        uint64 issued;
        bool closed;
    }

    struct Property {
        Kind kind;
        uint32 generation;
        Climate climate;
    }

    IAdmission public immutable admission;
    GenesisCharacters public immutable characters;
    PropertyCollection public immutable houses;
    PropertyCollection public immutable farms;
    mapping(Kind => uint256) public nextPropertyId;
    mapping(Kind => uint32) public latest;
    mapping(Kind => mapping(uint32 => Series)) public series;
    mapping(Kind => mapping(uint256 => Property)) public propertyInfo;

    error InvalidSeries();
    error InvalidProperty();
    error NotDistributor();
    error SeriesUnavailable();
    error InvalidRace();

    event SeriesOpened(Kind indexed kind, uint32 indexed generation, address distributor, uint64 cap);
    event SeriesClosed(Kind indexed kind, uint32 indexed generation);
    event PropertyRegistered(uint256 indexed id, Kind kind, uint32 generation, Climate climate);
    event Issued(address indexed player, Kind indexed kind, uint32 indexed generation, uint256 id);

    constructor(address admin, address game) Ownable(admin) {
        admission = IAdmission(game);
        characters = new GenesisCharacters(game);
        houses = new PropertyCollection(game, false);
        farms = new PropertyCollection(game, true);
        _open(Kind.Character, game, 13);
        _open(Kind.House, game, 13);
        _open(Kind.Farm, game, 13);
        for (uint256 i; i < 3; ++i) {
            _register(Kind.House, 1, Climate.None);
            _register(Kind.Farm, 1, Climate(i + 1));
        }
    }

    /// @notice Immutable race ordering shared by all character generations.
    function raceName(uint8 race) external pure returns (string memory) {
        if (race >= 13) revert InvalidRace();
        string[13] memory names = [
            "Human",
            "Sylvan",
            "Drakari",
            "Lunari",
            "Astravian",
            "Noctari",
            "Terran",
            "Maridian",
            "Wildkin",
            "Floralis",
            "Automata",
            "Nivara",
            "Aetherborn"
        ];
        return names[race];
    }

    function openSeries(Kind kind, address distributor, uint64 cap) external onlyOwner returns (uint32) {
        if (distributor.code.length == 0 || cap == 0) revert InvalidSeries();
        return _open(kind, distributor, cap);
    }

    function _open(Kind kind, address distributor, uint64 cap) private returns (uint32 generation) {
        generation = ++latest[kind];
        series[kind][generation] = Series(distributor, cap, 0, false);
        emit SeriesOpened(kind, generation, distributor, cap);
    }

    /// @notice Genesis reservations must remain redeemable even after later releases.
    function closeSeries(Kind kind, uint32 generation) external onlyOwner {
        Series storage target = series[kind][generation];
        if (generation < 2 || target.distributor == address(0) || target.closed) revert InvalidSeries();
        target.closed = true;
        emit SeriesClosed(kind, generation);
    }

    /// @notice Each collection allocates its own consecutive type IDs, across all generations.
    function registerProperty(Kind kind, uint32 generation, Climate climate) external onlyOwner returns (uint256) {
        Series storage target = series[kind][generation];
        if (generation < 2 || target.distributor == address(0) || target.closed) revert InvalidSeries();
        return _register(kind, generation, climate);
    }

    function _register(Kind kind, uint32 generation, Climate climate) private returns (uint256 id) {
        if (kind == Kind.Character || (kind == Kind.House) != (climate == Climate.None)) revert InvalidProperty();
        id = nextPropertyId[kind]++;
        propertyInfo[kind][id] = Property(kind, generation, climate);
        emit PropertyRegistered(id, kind, generation, climate);
    }

    function _reserve(Kind kind, uint32 generation) private {
        Series storage target = series[kind][generation];
        if (msg.sender != target.distributor) revert NotDistributor();
        if (target.closed || target.issued >= target.cap) revert SeriesUnavailable();
        ++target.issued;
    }

    function issueFounder(address player, uint256 id) external nonReentrant {
        _reserve(Kind.Character, 1);
        characters.mint(player, id);
        emit Issued(player, Kind.Character, 1, id);
    }

    function issueCharacter(address player, uint32 generation, uint8 race) external nonReentrant returns (uint256 id) {
        if (generation < 2) revert InvalidSeries();
        if (race >= 13) revert InvalidRace();
        _reserve(Kind.Character, generation);
        id = characters.mintLater(player, generation, race);
        emit Issued(player, Kind.Character, generation, id);
    }

    function issueProperty(address player, Kind kind, uint256 id) external nonReentrant {
        Property memory info = propertyInfo[kind][id];
        if (info.generation == 0) revert InvalidProperty();
        _reserve(info.kind, info.generation);
        (kind == Kind.House ? houses : farms).mint(player, id);
        emit Issued(player, info.kind, info.generation, id);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMetadataHome} from "./MetadataNotification.sol";
import {Checkpoints} from "@openzeppelin/contracts/utils/structs/Checkpoints.sol";
import {Traits} from "./Traits.sol";

interface IDesignLookup {
    function hasDesign(Traits.Category category, uint32 generation, uint256 id) external view returns (bool);
    function controller() external view returns (address);
}

interface ITalentOwner {
    function owner() external view returns (address);
}

/// @notice Sparse, versioned overrides. A present zero disables a talent,
/// while clearing an override restores inheritance. Tokens never need a rewrite.
contract TalentBook {
    using Checkpoints for Checkpoints.Trace160;
    IDesignLookup public immutable registry;
    ITalentOwner public home; // Set only by the constructor.
    address public immutable controller;
    uint64 public revision;
    // One checkpoint holds six uint16 values and six presence flags.
    mapping(bytes32 => Checkpoints.Trace160) private edits;
    mapping(bytes32 => Checkpoints.Trace160) private special;
    error Unauthorized();
    error InvalidTarget();
    event TalentChanged(
        bytes32 indexed scope, uint64 indexed revision, uint8 indexed effect, uint16 value, bool present
    );

    constructor(address registry_, address home_, address controller_) {
        controller = controller_;
        registry = IDesignLookup(registry_);
        home = ITalentOwner(home_);
    }
    modifier admin() {
        if (msg.sender != home.owner() || registry.controller() != controller) revert Unauthorized();
        _;
    }

    function raceKey(uint8 race) public pure returns (bytes32) {
        if (race >= 13) revert InvalidTarget();
        return keccak256(abi.encode("race", race));
    }

    function designKey(Traits.Category c, uint32 g, uint256 id) public pure returns (bytes32) {
        return keccak256(abi.encode("design", c, g, id));
    }

    function _design(Traits.Category c, uint32 g, uint256 id) private view returns (bytes32) {
        if (c > Traits.Category.Pet || !registry.hasDesign(c, g, id)) revert InvalidTarget();
        return designKey(c, g, id);
    }

    error StaleRevision();

    /// Keep a preview consistent across both inheritance layers.
    function editRaceChecked(uint8 race, Traits.Effect effect, uint16 bps, bool present, uint64 expected) public admin {
        if (revision != expected) revert StaleRevision();
        if (effect > Traits.Effect.ColdGrowth) revert InvalidTarget();
        _edit(raceKey(race), effect, present ? bps : 0, present);
        _notify(Traits.Category.Character);
    }

    function editDesignChecked(
        Traits.Category c,
        uint32 g,
        uint256 id,
        Traits.Effect effect,
        uint16 bps,
        bool present,
        uint64 expected
    ) public admin {
        if (revision != expected) revert StaleRevision();
        if (c != Traits.Category.Pet && effect > Traits.Effect.ColdGrowth) {
            revert InvalidTarget();
        }
        _edit(_design(c, g, id), effect, present ? bps : 0, present);
        _notify(c);
    }

    function setRaceTalent(uint8 race, Traits.Effect effect, uint16 bps) external {
        editRaceChecked(race, effect, bps, true, revision);
    }

    function clearRaceTalent(uint8 race, Traits.Effect effect) external {
        editRaceChecked(race, effect, 0, false, revision);
    }

    function setTalent(Traits.Category c, uint32 g, uint256 id, Traits.Effect effect, uint16 bps) external {
        editDesignChecked(c, g, id, effect, bps, true, revision);
    }

    function clearTalent(Traits.Category c, uint32 g, uint256 id, Traits.Effect effect) external {
        editDesignChecked(c, g, id, effect, 0, false, revision);
    }

    function _index(Traits.Effect effect) private pure returns (uint8) {
        if (effect >= Traits.Effect.TropicalGrowth) return uint8(effect) - 9;
        if (effect < Traits.Effect.Growth || effect > Traits.Effect.PetAmplifier) revert InvalidTarget();
        return uint8(effect) - 1;
    }

    function _edit(bytes32 key, Traits.Effect e, uint16 value, bool present) private {
        uint8 i = _index(e);
        if ((e == Traits.Effect.LuckyHarvest || e == Traits.Effect.WearReduction) && value > 10000) {
            revert InvalidTarget();
        }
        bool extended = e >= Traits.Effect.TropicalGrowth;
        Checkpoints.Trace160 storage history = extended ? special[key] : edits[key];
        uint160 flag = uint160(1) << ((extended ? 144 : 96) + i);
        uint160 next = history.latest() & ~(flag | (uint160(65535) << (16 * i)));
        if (present) next |= flag | (uint160(value) << (16 * i));
        history.push(++revision, next);
        emit TalentChanged(key, revision, uint8(e), value, present);
    }

    /// Full replacement through the registry is intentionally explicit, including zero fields.
    function replace(Traits.Category c, uint32 g, uint256 id, Traits.Bonuses calldata b) external {
        if (msg.sender != address(registry)) revert Unauthorized();
        bytes32 key = _design(c, g, id);
        uint8 length = 6;
        uint16[6] memory vals = _values(b);
        uint160 next;
        ++revision;
        for (uint8 i; i < length; ++i) {
            next |= (uint160(1) << (96 + i)) | (uint160(vals[i]) << (16 * i));
            emit TalentChanged(key, revision, i + 1, vals[i], true);
        }
        edits[key].push(revision, next);
        _notify(c);
    }

    function _notify(Traits.Category c) private {
        IMetadataHome(address(home)).animalAppraisal().refresh(uint8(c), type(uint256).max);
    }

    function _values(Traits.Bonuses memory b) private pure returns (uint16[6] memory) {
        return [b.growth, b.firstWater, b.fertilize, b.coastGrowth, b.taming, b.petAmplifier];
    }

    function overrideAt(bytes32 key, Traits.Effect effect, uint64 version)
        external
        view
        returns (bool present, uint16 value)
    {
        uint8 i = _index(effect);
        bool extended = effect >= Traits.Effect.TropicalGrowth;
        uint160 word = (extended ? special[key] : edits[key]).upperLookupRecent(version);
        return ((word & (uint160(1) << ((extended ? 144 : 96) + i))) != 0, uint16(word >> (16 * i)));
    }

    function specialWords(Traits.Category c, uint32 g, uint256 id, uint8 race, uint64 version)
        external
        view
        returns (uint160 one, uint160 all)
    {
        one = special[designKey(c, g, id)].upperLookupRecent(version);
        if (c == Traits.Category.Character) all = special[raceKey(race)].upperLookupRecent(version);
    }

    function resolve(Traits.Category c, uint32 g, uint256 id, uint8 race, Traits.Bonuses calldata base, uint64 version)
        external
        view
        returns (Traits.Bonuses memory)
    {
        uint160 one = edits[designKey(c, g, id)].upperLookupRecent(version);
        uint160 all = c == Traits.Category.Character ? edits[raceKey(race)].upperLookupRecent(version) : 0;
        if ((one | all) == 0) return base;
        uint16[6] memory vals = _values(base);
        for (uint8 i; i < 6; ++i) {
            uint160 flag = uint160(1) << (96 + i);
            if (one & flag != 0) vals[i] = uint16(one >> (16 * i));
            else if (all & flag != 0) vals[i] = uint16(all >> (16 * i));
        }
        return Traits.Bonuses(vals[0], vals[1], vals[2], vals[3], vals[4], vals[5]);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ItemBalance, IItemHome} from "./ItemBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Homestead, IWildlife} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {Traits} from "./Traits.sol";
import {Growth} from "./Growth.sol";
import {TalentBook} from "./TalentBook.sol";

interface IHeldPets {
    struct Held {
        uint256 id;
        uint32 generation;
        uint64 design;
    }
    function individual(uint256 id) external view returns (uint64,uint64,uint16,bool);
    function equippedForFarm(address player) external view returns (Held[] memory);
}

/// @notice Conditional effects 9..15. Resolve from the same historical revision as the
/// six basic fields. Only the paired Homestead can commit a harvest roll.
contract TalentLogic is ItemBalance {
    // Constructor-only link. One storage reference replaces repeated embedded
    // addresses in the round factory's size-constrained creation bytecode.
    Homestead public home;

    constructor(Homestead farm) {
        home = farm;
    }

    function _itemHome() internal view override returns (IItemHome) {
        return IItemHome(address(home));
    }

    error InvalidCategory();

    struct ReadContext {
        AttributeRegistry registry;
        GenesisPlan plan;
        TalentBook book;
        uint64 version;
    }

    // Load the same references once for the full outfit, never across calls.
    function _readAt(uint64 version) private view returns (ReadContext memory r) {
        r.registry = home.attributes();
        r.plan = home.plan();
        r.version = version;
        if (version != 0) r.book = r.registry.talents();
    }

    function specialAt(Traits.Category c, uint32 g, uint256 id, uint64 version)
        external view returns (uint16[7] memory v)
    {
        if (c > Traits.Category.Pet) revert InvalidCategory();
        return _special(_readAt(version), c, g, id);
    }

    function _special(ReadContext memory r, Traits.Category c, uint32 g, uint256 id)
        private view returns (uint16[7] memory v)
    {
        // Keep profile validation even at revision zero. A missing design must revert.
        uint8 race = r.registry.profileAt(c, g, id, 0).variant;
        if (g == 1) {
            uint8 offset = c == Traits.Category.Character
                ? 0
                : c == Traits.Category.House ? 13 : c == Traits.Category.Farm ? 16 : 18;
            v = r.plan.special(offset + uint8(id));
        }
        if (address(r.book) == address(0)) return v;
        (uint160 one, uint160 all) = r.book.specialWords(c, g, id, race, r.version);
        // The high presence bits distinguish an explicit zero from no override.
        if ((one | all) == 0) return v;
        // Seven fields, so the last presence bit is 150 and the last shift is 96.
        uint160 flag = uint160(1) << 144;
        for (uint256 i; i < 7; ++i) {
            if (one & flag != 0) v[i] = uint16(one >> (i << 4));
            else if (all & flag != 0) v[i] = uint16(all >> (i << 4));
            flag <<= 1;
        }
    }

    function _add(ReadContext memory r, uint256[7] memory total, Traits.Category c, uint32 g, uint256 id) private view {
        uint16[7] memory v = _special(r, c, g, id);
        // Called at most three times before pets, each addend fits in uint16.
        for (uint256 i; i < 7; ++i) {
            unchecked { total[i] += v[i]; }
        }
    }

    function activeAt(address player, uint64 version) external view returns (uint256[7] memory total) {
        return _active(player, _readAt(version));
    }

    function _active(address player, ReadContext memory r) private view returns (uint256[7] memory total) {
        (bool hasChar, uint256 character, uint256 house, uint256 farm, bool hasHouse, bool hasFarm) =
            home.equipped(player);
        if (hasChar) {
            (uint32 g, uint256 id) = home.characters().designOf(character);
            _add(r, total, Traits.Category.Character, g, id);
        }
        if (hasHouse) {
            (, uint32 g,) = home.propertyInfo(AssetRegistry.Kind.House, house);
            _add(r, total, Traits.Category.House, g, house);
        }
        if (hasFarm) {
            (, uint32 g,) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
            _add(r, total, Traits.Category.Farm, g, farm);
        }
        IWildlife wildlife = home.wildlife();
        if (address(wildlife) != address(0)) {
            IHeldPets habitat = IHeldPets(wildlife.habitat());
            IHeldPets.Held[] memory pets = habitat.equippedForFarm(player);
            for (uint256 i; i < pets.length; ++i) {
                (,,uint16 tv,) = habitat.individual(pets[i].id);
                uint16[7] memory v = _special(r, Traits.Category.Pet, pets[i].generation, pets[i].design);
                for (uint256 j; j < 7; ++j) total[j] += Traits.scaled(v[j], tv);
            }
        }
        if (total[1] > 10000) total[1] = 10000;
        if (total[5] > 10000) total[5] = 10000;
    }

    function encounterBps(address player) external view returns (uint16) {
        uint256 chance = uint256(home.balanceRules().encounterRate()) * (10000 + _active(player, _readAt(type(uint64).max))[2]) / 10000;
        return uint16(chance > 10000 ? 10000 : chance);
    }

    function wear(address player) external view returns (uint256) {
        return 10000 - _active(player, _readAt(type(uint64).max))[5];
    }

    // Per-wallet QA roll committed at sowing. Public entropy is predictable to
    // block builders. Never use these rolls for high-value rewards.
    event HarvestRoll(address indexed player, uint256 serial, uint256 chance, uint256 roll);
    mapping(address => uint256) public sowings;

    function lucky(address player, uint64 version) external returns (bool) {
        require(msg.sender == address(home) || msg.sender == address(home.cropland()));
        uint256 chance = _active(player, _readAt(version))[1];
        if (chance == 0) return false;
        uint256 serial = sowings[player]++;
        uint256 roll = uint256(keccak256(abi.encode(block.prevrandao, address(home), player, serial))) % 10000;
        emit HarvestRoll(player, serial, chance, roll);
        return roll < chance;
    }

    function ratesAt(address player, uint8 crop, uint64 version)
        public
        view
        returns (uint256 dayRate, uint256 nightRate)
    {
        (,,, uint8 mask) = home.balanceRules().cropCare(crop);
        return ratesForTags(player, mask, version);
    }

    function ratesForTags(address player, uint8 mask, uint64 version)
        public view returns (uint256 dayRate, uint256 nightRate)
    {
        dayRate = home.engine().growthAt(player, version);
        uint256[7] memory t = _active(player, _readAt(version));
        if (mask & 1 != 0) dayRate += t[0];
        if (mask & 2 != 0) dayRate += t[4];
        if (mask & 4 != 0) dayRate += t[6];
        nightRate = dayRate + t[3];
    }

    /// @dev Both height and p.lastBlock come from the same game clock as the day/night epoch.
    function settle(address player, uint64 version, uint8 mask, Growth.Plot memory p, uint64 height)
        external
        view
        returns (uint256 progress, uint64 maturity)
    {
        (uint256 rate, uint256 night) = ratesForTags(player, mask, version);
        return
            home.plan().integrate(p, height, rate, night, p.lastBlock - home.epochBlock(), home.BLOCKS_PER_HALF_DAY());
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Bestiary} from "./Bestiary.sol";
import {Genesis} from "./Genesis.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {WorldClock} from "./WorldClock.sol";
import {Wildlife} from "./Wildlife.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";

/// @notice The mint controller inherits this rulebook and evaluates predicates before payment.
/// Zero masks omit the predicate. Bits within a mask are alternatives.
contract TriggerRegistry {
    // Written once. Share the controller's links instead of embedding a copy
    // of each address at every call site in the combined runtime.
    Genesis public game;
    Homestead public home;
    Wildlife public pets;

    struct Rules {
        uint64 startBlock;
        uint64 endBlock;
        uint64 worldDay;
        uint64 activationAgeBlocks;
        uint64 cooldown;
        uint8 seasons;
        uint8 daylight; // bit 0 day, bit 1 night
        uint16 phases;
        uint8 climates; // bit 0 Plains
        uint8 weather;
        bool afterRain;
        uint16 races;
        uint32 characterGeneration;
        uint32 houseGeneration;
        uint32 farmGeneration;
        uint64 minHarvests;
        uint8 minCropKinds;
        uint16 plantedCrops;
        uint16 animals;
        uint128 minSeed;
        uint64 minPets;
        uint32 petGeneration;
        uint256 petToken; // ERC-721 IDs start at one
        address inventory;
        uint256 item;
        uint128 minUnits;
    }
    mapping(bytes32 => Rules) private predicates;
    error InvalidRule();

    constructor(Genesis g) {
        game = g;
        home = g.homestead();
        pets = Wildlife(address(home.wildlife()));
    }

    function controller() external view returns (address) {
        return address(this);
    }

    function get(bytes32 key) public view returns (Rules memory) {
        return predicates[key];
    }

    // Only the checked issuance path writes rules, terms and recipe in one revision.
    function _setRules(bytes32 key, Rules calldata r) internal {
        if (
            r.seasons > 15 || r.climates > 7 || r.weather > 15 || r.phases > 4095
                || r.daylight > 3 || r.races > 8191 || r.animals > 2047 || r.minPets > Bestiary.SLOTS || r.minCropKinds > 9
                || (r.endBlock != 0 && (r.endBlock < r.startBlock || r.endBlock < block.number))
                || (r.petGeneration != 0 && r.petToken == 0)
        ) revert InvalidRule();
        if (r.minUnits != 0) {
            if (r.inventory != address(home.farmGoods()) && r.inventory != address(home.items())) revert InvalidRule();
            game.assetTraits(r.inventory, r.item);
        }
        predicates[key] = r;
    }

    function _allows(uint256 mask, uint256 index) private pure returns (bool) {
        return mask == 0 || mask & (1 << index) != 0;
    }

    function _farm(address player, uint256 id, Rules memory r) private view returns (bool) {
        (, uint32 gen, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, id);
        if (!_allows(r.climates, uint8(climate) - 1) || (r.farmGeneration != 0 && gen != r.farmGeneration)) {
            return false;
        }
        if (r.minHarvests != 0 && home.harvests(player, home.farmKey(player)) < r.minHarvests) return false;
        if (r.weather != 0 || r.afterRain) {
            (, WorldClock.Weather w, bool cleared) = home.currentWorld(id);
            if (!_allows(r.weather, uint8(w)) || (r.afterRain && !cleared)) return false;
        }
        if (r.minCropKinds != 0 || r.plantedCrops != 0) {
            uint256 mask;
            uint256 kinds;
            for (uint8 i; i < 9; ++i) {
                (Homestead.Bed memory b,) = home.inspect(player, i);
                if (b.clock.duration == 0 || b.dead || b.weatherDead) continue;
                uint256 bit = 1 << b.crop;
                if (mask & bit == 0) {
                    mask |= bit;
                    ++kinds;
                }
            }
            if (kinds < r.minCropKinds || (r.plantedCrops != 0 && mask & r.plantedCrops == 0)) return false;
        }
        if (r.animals == 0) return true;
        uint256 tick = home.gameTick();
        for (uint8 i; i < 3; ++i) {
            // Each pen holds one breed. Empty positions return zero and dead
            // occupants stop drinking at starvation, weather loss or expiry.
            (uint8 animal, bool occupied,) = pets.pens(player, i);
            if (!occupied || !_allows(r.animals, animal)) continue;
            for (uint8 j; j < 3; ++j) {
                if (pets.drinkUntil(player, i, j, tick) > tick) return true;
            }
        }
        return false;
    }

    function passes(bytes32 key, address player, uint256 lastMint) public view returns (bool) {
        Rules memory r = get(key);
        if (
            !game.active(player) || block.number < r.startBlock || (r.endBlock != 0 && block.number > r.endBlock)
                || block.number < game.activationBlock(player) + r.activationAgeBlocks
                || (lastMint != 0 && block.number < lastMint + r.cooldown)
        ) return false;
        if (r.seasons != 0 || r.phases != 0 || r.daylight != 0 || r.worldDay != 0) {
            // Calendar predicates follow the round speed. The mint limits above use native blocks.
            WorldClock.Calendar memory cal = home.calendarAt(home.gameTick());
            if (
                cal.dayIndex < r.worldDay || !_allows(r.seasons, uint8(cal.season))
                    || !_allows(r.daylight, cal.night ? 1 : 0) || !_allows(r.phases, cal.phase)
            ) return false;
        }
        if (r.minSeed != 0 && game.seed().balanceOf(player) < r.minSeed) return false;
        if (r.minUnits != 0 && IERC1155(r.inventory).balanceOf(player, r.item) < r.minUnits) return false;
        if (r.minPets != 0 && pets.balanceOf(player) < r.minPets) return false;
        if (r.petToken != 0) {
            try pets.ownerOf(r.petToken) returns (address holder) {
                if (holder != player) return false;
            } catch {
                return false;
            }
            if (r.petGeneration != 0 && !game.holdsGeneration(player, address(pets), r.petToken, r.petGeneration)) {
                return false;
            }
        }
        (bool ch, uint256 character, uint256 house, uint256 farm, bool h, bool f) = home.equipped(player);
        if (r.races != 0 || r.characterGeneration != 0) {
            if (!ch) return false;
            (uint256 gen, uint256 race) = home.characters().identity(character);
            if (!_allows(r.races, race) || (r.characterGeneration != 0 && gen != r.characterGeneration)) return false;
        }
        if (r.houseGeneration != 0) {
            if (!h) return false;
            // The equipped projection is the bound design. ERC-721 transfer
            // hooks detach exactly that token before the recipient is called.
            (, uint32 gen,) = home.propertyInfo(AssetRegistry.Kind.House, house);
            if (gen != r.houseGeneration) return false;
        }
        if (
            r.climates != 0 || r.weather != 0 || r.afterRain || r.minHarvests != 0 || r.farmGeneration != 0
                || r.plantedCrops != 0 || r.minCropKinds != 0 || r.animals != 0
        ) {
            return f && _farm(player, farm, r);
        }
        return true;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IMetadataHome, IMetadataRanch, IMetadataRegistry, IMetadataPublisher} from "./MetadataNotification.sol";
import {IRoundAccess} from "./IRoundAccess.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {AnimalLife, ILifeRanch, ILifeRegistry} from "./AnimalLife.sol";
import {FarmBalance} from "./FarmBalance.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

interface IWaterRecords {
    function waterRecord(uint256 key, uint8 slot) external view returns (uint256, uint256, uint256);
}
interface IAppraisalStore {
    struct Reference { uint128 sale; uint128 buyback; uint64 units; uint128 budget; bool enabled; uint64 version; }
    function pricing(uint8 category,uint32 generation,uint256 design) external view returns (
        Reference memory,uint256,uint256,uint256,uint256
    );
    function animalTerms(uint8 breed) external view returns (uint16[4] memory,uint16,uint32,uint64,uint256,uint256);
}
interface IAppraisalReserve { function availableReserve() external view returns (uint256); }
interface IAppraisalHome {
    function farmKey(address player) external view returns (uint256);
    function attributes() external view returns (ILifeRegistry);
    function currency() external view returns (IAppraisalReserve);
    function admission() external view returns (IRoundAccess);
    function balanceRules() external view returns (FarmBalance);
    function wildlife() external view returns (ILifeRanch);
    function gameTick() external view returns (uint256);
}

/// @notice One ledger per farm world, created by Homestead. This contract
/// cannot transfer assets, edit shop policy, mint, burn or pay out SEED.
contract AnimalAppraisal {
    IAppraisalHome public home;

    constructor(address farm) { home = IAppraisalHome(farm); }

    // Resolve a getter on a fixed, round-owned module. Sharing the ABI check
    // keeps the factory small without accepting any caller-supplied addresses.
    function _read(address target, bytes4 selector) private view returns (address) {
        // Getters have no arguments and return exactly one ABI word.
        // Restrict IO to scratch memory and reject absent or malformed data.
        address result;
        assembly ("memory-safe") {
            mstore(0, selector)
            if iszero(staticcall(gas(), target, 0, 4, 0, 32)) { revert(0, 0) }
            if or(iszero(eq(returndatasize(), 32)), shr(160, mload(0))) { revert(0, 0) }
            result := mload(0)
        }
        return result;
    }

    /// Dispatch an indexer notice only from a module of this same round.
    function refresh(uint8 group, uint256 id) external {
        address h = address(home);
        address game = address(home.admission());
        address sender = msg.sender;
        bool batch = group <= 3 && id == type(uint256).max &&
            sender == _read(address(home.attributes()), IMetadataRegistry.talents.selector);
        bytes4 selector;
        // Only the linked roster changes assignments. It supplies full IDs,
        // even during a transfer, when the seller's selected farm may differ.
        bool roster = group <= 2 && sender == _read(h, IMetadataHome.farmRoster.selector);
        if (group <= 1) {
            require(batch || roster);
            selector = group == 0 ? IMetadataHome.characters.selector : IMetadataHome.houses.selector;
        } else if (group <= 3) {
            address ranch = _read(h, IAppraisalHome.wildlife.selector);
            if (!batch && !roster && !(group == 2 && sender == _read(h, IMetadataHome.cropland.selector))
                && sender != _read(ranch, IMetadataRanch.habitat.selector)) {
                require(group == 2 && (sender == _read(h, IAppraisalHome.balanceRules.selector) ||
                    sender == _read(ranch, IMetadataRanch.workshop.selector)));
                // These two modules always act on the selected farm. Resolve
                // it before the scoped gameplay call restores the prior slot.
                bytes4 lookup = IAppraisalHome.farmKey.selector;
                assembly ("memory-safe") {
                    mstore(0, lookup)
                    mstore(4, id)
                    if iszero(staticcall(gas(), h, 0, 36, 0, 32)) { revert(0, 0) }
                    if iszero(eq(returndatasize(), 32)) { revert(0, 0) }
                    id := mload(0)
                }
            }
            selector = group == 2 ? IMetadataHome.farms.selector : IAppraisalHome.wildlife.selector;
        } else if (group == 4) {
            require(sender == _read(h, IAppraisalHome.balanceRules.selector) ||
                sender == _read(h, IMetadataHome.farmRoster.selector) ||
                sender == _read(game, IRoundAccess.policy.selector));
            selector = IMetadataHome.farmGoods.selector;
        } else {
            require(group == 5 && sender == _read(h, IMetadataHome.talentLogic.selector));
            selector = IMetadataHome.items.selector;
        }
        IMetadataPublisher(game).publishMetadata(_read(h, selector), id);
    }

    /// Only persisted values here. Rain, evaporation and projected meals are
    /// time-dependent and remain available through the live simulation views.
    function penRecord(uint256 key, uint8 slot) external view returns (uint256, uint256, uint256, uint256) {
        address ranch = address(home.wildlife());
        if (ranch == address(0)) return (0, 0, 0, 0);
        IWaterRecords station = IWaterRecords(_read(ranch, IMetadataRanch.workshop.selector));
        (uint256 count, uint256 water, uint256 tick) = station.waterRecord(key, slot);
        return (count, water, tick, home.balanceRules().settledMeals(key, slot));
    }

    // Run infrequent cross-climate validation on this world's read-only assessor.
    // All writes, owner checks, version changes and events stay on FarmBalance.
    error InvalidTerms();

    function _region(uint256 base, uint8 factor, uint256 thirst, uint256 capacity) private pure {
        if (factor == 0) return;
        // Callers pass at most uint32 base, uint8 factor, uint16 thirst, uint32 capacity.
        unchecked {
            uint256 ticks = (base * factor + 9) / 10;
            if (ticks < 900 || ticks > 324_000 || ticks * 3 * thirst > capacity * 4 / 5) {
                revert InvalidTerms();
            }
        }
    }

    function checkCrop(GenesisPlan plan, uint8 id, GenesisPlan.Crop calldata spec, uint8 water) external view {
        GenesisPlan.Crop memory initial = plan.crop(id);
        if (spec.buyback != initial.buyback || spec.seedCost < 5 || spec.units == 0 || water == 0 || water > 3) {
            revert InvalidTerms();
        }
        if ((spec.plains | spec.coast | spec.highlands) == 0) revert InvalidTerms();
        _region(spec.baseBlocks, spec.plains, 0, 0);
        _region(spec.baseBlocks, spec.coast, 0, 0);
        _region(spec.baseBlocks, spec.highlands, 0, 0);
    }

    function checkBreed(GenesisPlan plan, uint8 id, GenesisPlan.Breed calldata spec, uint16 thirst,
        uint8 units, uint32 volume, uint32 hunger) external view
    {
        GenesisPlan.Breed memory initial = plan.breed(id);
        if (spec.feedHours != initial.feedHours || spec.cost < 5 || spec.food >= 16 || spec.amount == 0
            || units == 0 || units > 20 || thirst < 8) revert InvalidTerms();
        if ((spec.plains | spec.coast | spec.highlands) == 0) revert InvalidTerms();
        _region(spec.blocks, spec.plains, thirst, volume);
        _region(spec.blocks, spec.coast, thirst, volume);
        _region(spec.blocks, spec.highlands, thirst, volume);
        if (_longest(spec.blocks, spec.plains, spec.coast, spec.highlands) >= hunger) revert InvalidTerms();
    }

    function checkCapacity(uint32 capacity) external view {
        FarmBalance rules = home.balanceRules();
        for (uint8 i; i < 11; ++i) {
            (GenesisPlan.Breed memory b, uint16 thirst,) = rules.breedRule(i);
            uint256 period = _longest(b.blocks, b.plains, b.coast, b.highlands);
            // Inputs are uint32 blocks × uint8 factor × uint16 thirst.
            unchecked {
                if (period * 3 * thirst > uint256(capacity) * 4 / 5) revert InvalidTerms();
            }
        }
    }

    function _longest(uint256 base, uint8 a, uint8 b, uint8 c) private pure returns (uint256) {
        // Both crop and breed durations use at most 32 bits.
        unchecked { return (base * Math.max(Math.max(a,b),c) + 9) / 10; }
    }

    /// A fresh lifetime must leave time to finish a cycle in every supported climate.
    function validLife(uint256 tokenId,uint32 ticks) external view returns (bool) {
        FarmBalance rules = home.balanceRules();
        uint256 longest;
        if (tokenId >= 3000 && tokenId <= 3015) {
            (GenesisPlan.Crop memory c,) = rules.cropRule(uint8(tokenId-3000));
            longest = _longest(c.baseBlocks,c.plains,c.coast,c.highlands);
        } else if (tokenId >= 5000 && tokenId <= 5010) {
            (GenesisPlan.Breed memory a,,) = rules.breedRule(uint8(tokenId-5000));
            longest = _longest(a.blocks,a.plains,a.coast,a.highlands);
        } else return false;
        return ticks > longest;
    }

    struct History {
        uint16 entryPrice;
        uint8 grade;
        uint64 checkpoint;
    }
    mapping(uint256 => History) public history;

    function _price(uint8 breed) private view returns (uint16) {
        (GenesisPlan.Breed memory spec,,) = home.balanceRules().breedRule(breed);
        return spec.cost;
    }

    // Before an idle animal eats automatically at the critical threshold it
    // passed through the stopped stage. A meal due exactly at hunger during
    // production prevents hunger. A transfer never changes this checkpoint.
    function _grade(History memory record, uint8 stage, uint256 fed, uint256 ready)
        private pure returns (uint8)
    {
        if (ready == 0 && fed > record.checkpoint && stage < 2) stage = 2;
        return stage > record.grade ? stage : record.grade;
    }

    /// Called only by the home, via its fixed balance, before a manual meal,
    /// collection or admission. The underlying meal clock is still readable.
    function observe(address player,uint8 slot,uint8 pos,uint8 action) external {
        require(msg.sender == address(home));
        AnimalLife policy = AnimalLife(home.admission().policy());
        if (address(policy) == address(0)) return;
        uint256 id = policy.serialAt(player,slot,pos);
        require(id != 0);
        History storage record = history[id];
        if (record.entryPrice == 0) {
            require(action == 4);
            (uint8 breed,,) = home.wildlife().animalAt(player,slot,pos);
            record.entryPrice = _price(breed);
            record.checkpoint = uint64(home.gameTick());
            return;
        }
        (address owner,,,,,uint256 fed,,uint8 stage,uint256 ready,) = policy.animalView(id);
        require(owner == player && stage < 4);
        uint8 grade = _grade(record,stage,fed,ready);
        if (action == 3 && stage == 0 && grade != 0) {
            (,,,,uint256 units,) = home.wildlife().animalOutcome(player,slot,pos);
            if (units != 0) --grade;
        }
        record.grade = grade;
        record.checkpoint = uint64(action == 0 ? home.gameTick() : fed);
        // The pen is about to commit the new meal or production clock.
        // Reverting that operation rolls this signal back in the same transaction.
        if (action != 4) policy.animalNFT().careChanged(id);
    }

    struct Quote {
        address owner;
        uint8 breed;
        uint8 grade;
        uint8 reason;
        uint64 version;
        uint256 amount;
    }
    function assess(uint256 id) external view returns (Quote memory q) {
        AnimalLife policy = AnimalLife(home.admission().policy());
        uint256 born;
        uint256 fed;
        uint256 end;
        uint256 ready;
        (q.owner,q.breed,,,born,fed,end,q.grade,ready,) = policy.animalView(id);
        if (q.grade == 4) {
            q.reason = 1;
            return q;
        }
        History memory record = history[id];
        q.grade = _grade(record,q.grade,fed,ready);
        (uint256 price,,,) = policy.animalSale(id);
        if (price != 0) q.reason = 2;
        else if (ready != 0) q.reason = 3;
        if (q.reason == 0) {
            uint256 base = Math.min(_price(q.breed),record.entryPrice);
            _value(q,base,end - home.gameTick(),end - born);
        }
    }

    function _value(Quote memory q,uint256 base,uint256 left,uint256 life) private view {
        IAppraisalStore store = IAppraisalStore(home.attributes().inventory());
        (uint16[4] memory rates,uint16 units,uint32 budget,uint64 version,uint256 used,uint256 spent) =
            store.animalTerms(q.breed);
        q.version = version;
        (IAppraisalStore.Reference memory sale,uint256 categoryLimit,,,uint256 categorySpent) =
            store.pricing(6,1,5000 + uint256(q.breed));
        base = Math.min(base,sale.sale / 1 ether);
        uint256 whole = base * rates[q.grade] * left / (10000 * life);
        q.amount = whole * 1 ether;
        if (whole == 0) q.reason = 4;
        else if (used >= units || spent + whole > budget || categorySpent + q.amount > categoryLimit) q.reason = 5;
        else if (q.amount > home.currency().availableReserve()) q.reason = 6;
    }
}

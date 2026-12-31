// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {IMetadataHome, IMetadataNotification} from "./MetadataNotification.sol";
import {FarmScope} from "./FarmScope.sol";

import {ReentrancyGuard} from "./ActionGuard.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IRoundAccess} from "./IRoundAccess.sol";

interface IFeedGoods {
    function safeTransferFrom(address from, address to, uint256 id, uint256 units, bytes calldata data) external;
    function burnHeld(uint256 id, uint256 units) external;
}

interface IFeedWorkshop {
    function unlockedPens(address player) external view returns (uint8);
    function penRules(address player, uint8 slot) external view returns (uint32, uint16, uint8, uint8, uint8, uint8);
    function livestockResult(address, uint256, uint8, uint8, uint8, uint256, uint256, bool)
        external view returns (uint8, uint256, bool);
}

interface IFeedRanch {
    function workshop() external view returns (IFeedWorkshop);
    function animalOutcome(address player, uint8 slot, uint8 position)
        external view returns (uint256, bool, bool, uint8, uint256, bool);
    function animalFor(address player,uint256 key,uint8 slot,uint8 position) external view returns (uint8,bool,uint256);
    function animalAt(address player, uint8 slot, uint8 position) external view returns (uint8, bool, uint256);
}

interface IFeedHome {
    function farmKey(address player) external view returns (uint256);
    function focusFarm(address player, uint256 key) external;
    function observeCare(address player,uint8 slot,uint8 position,uint8 action) external;
    function canPlay(address player) external view returns (bool);
    function currency() external view returns (IERC20);
    function farmGoods() external view returns (IFeedGoods);
    function shop() external view returns (address);
    function admission() external view returns (IRoundAccess);
    function wildlife() external view returns (IFeedRanch);
    function gameTick() external view returns (uint256);
}

/// @notice Each fixed balance instance escrows one crop inventory per pen.
/// All animal clocks, inventory, quotes and the tie cursor belong to this world.
abstract contract FeedReserve is ReentrancyGuard, FarmScope {
    function _focus(uint256 key) internal override { _feedHome().focusFarm(msg.sender, key); }
    using SafeERC20 for IERC20;

    struct FeedCare {
        uint32 hungryAfter;
        uint32 stopAfter;
        uint32 criticalAfter;
        uint32 dieAfter;
        uint16 capacity;
    }

    struct Reserve {
        uint16 meals;
        uint8 food;
        uint8 portion;
        uint8 cursor;
        uint64 revision;
        uint256 checkpoint;
        uint256[3] last;
        // High 128 bits: exclusive lifetime end. Low 128: manual meal tick.
        // Keep the expiry independent of automatic meals and production resets.
        uint256[3] manual;
    }

    struct Projection {
        uint256[3] last;
        uint256[3] next;
        uint8[3] stage;
        uint16 meals;
        uint8 cursor;
        uint8 eligible;
    }

    FeedPlanner public planner;
    struct Feeder {
        FeedCare terms;
        Reserve bin;
        bool unlocked;
    }

    // A permanent upgrade belongs to a unique farm. Its escrow must be
    // settled and returned before the farm is detached or transferred.
    mapping(uint256 => mapping(uint8 => Feeder)) internal feeders;

    function feederOn(uint256 key, uint8 slot) external view returns (bool) {
        return feeders[key][slot].unlocked;
    }

    /// Stored, settled meals only. feedStock() additionally projects time.
    function settledMeals(uint256 key, uint8 slot) external view returns (uint256) {
        return feeders[key][slot].bin.meals;
    }

    function _feeder(address player, uint8 slot) internal view returns (Feeder storage) {
        return feeders[_feedHome().farmKey(player)][slot];
    }

    function penFeeding(address player, uint8 slot) external view returns (
        uint32 hungryAfter, uint32 stopAfter, uint32 criticalAfter, uint32 dieAfter, uint16 capacity
    ) {
        FeedCare storage c = _feeder(player, slot).terms;
        return (c.hungryAfter, c.stopAfter, c.criticalAfter, c.dieAfter, c.capacity);
    }

    function feederUnlocked(address player, uint8 slot) external view returns (bool) {
        return _feeder(player, slot).unlocked;
    }


    uint32 public feederPrice; // whole SEED, not wei

    function _initReserve() internal { feederPrice = 80; planner = FeedPlanner(msg.sender); }

    event FeederUnlocked(address indexed player, uint8 indexed slot, uint32 price);
    event FeedStored(address indexed player, uint8 indexed slot, uint256 units);
    event FeedConsumed(address indexed player, uint8 indexed slot, uint256 units);
    event FeedReturned(address indexed player, uint8 indexed slot, uint256 units);
    error InvalidFeeder();

    function _feedHome() internal view virtual returns (IFeedHome);

    function _workshop() internal view returns (IFeedWorkshop) {
        return _feedHome().wildlife().workshop();
    }

    function unlockFeeder(uint8 slot, uint32 expectedPrice) external nonReentrant {
        Feeder storage feeder = _feeder(msg.sender, slot);
        IFeedHome h = _feedHome();
        if (expectedPrice != feederPrice || feeder.unlocked || !h.canPlay(msg.sender)
            || slot >= _workshop().unlockedPens(msg.sender)) revert InvalidFeeder();
        h.admission().checkOpen(4);
        feeder.unlocked = true;
        h.currency().safeTransferFrom(msg.sender, h.shop(), uint256(expectedPrice) * 1 ether);
        emit FeederUnlocked(msg.sender, slot, expectedPrice);
        _farmChanged(msg.sender);
    }

    function _farmChanged(address player) private {
        _notify(2, uint160(player));
    }

    function _notify(uint8 group, uint256 id) internal {
        address farm = address(_feedHome());
        bytes4 getter = IMetadataHome.animalAppraisal.selector;
        bytes4 publish = IMetadataNotification.refresh.selector;
        // The only recipient is this home's constructor-bound module.
        // Share a single small ABI encoder across all farm rule updates.
        assembly ("memory-safe") {
            let p := mload(0x40)
            mstore(p, getter)
            if iszero(staticcall(gas(), farm, p, 4, p, 32)) { revert(0, 0) }
            let target := mload(p)
            if or(iszero(eq(returndatasize(), 32)), iszero(extcodesize(target))) { revert(0, 0) }
            mstore(p, publish)
            mstore(add(p, 4), and(group, 0xff))
            mstore(add(p, 36), id)
            if iszero(call(gas(), target, 0, p, 68, 0, 0)) { revert(0, 0) }
        }
    }

    function _project(address player, uint8 slot, uint256 tick, bool forecast)
        private view returns (Projection memory)
    {
        uint256 key = _feedHome().farmKey(player);
        Feeder storage f = feeders[key][slot];
        return planner.project(_feedHome(), player, key, slot, tick, f.bin, f.terms, forecast);
    }

    // The first meal is always later than production. Evaluate weather using the
    // original production tick and seed even after an automatic meal or withdrawal.
    function livestockState(
        address player, uint8 slot, uint8 position, uint8 breed, uint256 key, uint256 ready, uint256 tick
    ) external view returns (
        uint256 lastFed, bool hungry, bool resolved, uint8 weather, uint256 units, bool dead, uint256 drinkEnd
    ) {
        Feeder storage feeder = feeders[key][slot];
        return planner.evaluate(
            FeedPlanner.Job(_feedHome(),player,key,slot,position,breed,ready,tick), feeder.bin, feeder.terms
        );
    }

    /// @notice Eligible is a three-bit mask, not the number of occupants.
    function feedStock(address player, uint8 slot) external view returns (uint16 meals, uint256 revision, uint8 eligible) {
        // Keep the uint256 quote ABI. The upper bits bind the exact farm copy
        // and the low 64 bits are the local, monotonically increasing nonce.
        uint256 key = _feedHome().farmKey(player);
        Projection memory p = _project(player, slot, _feedHome().gameTick(), false);
        return (p.meals, (key << 64) | feeders[key][slot].bin.revision, p.eligible);
    }

    /// @notice Next meal is zero when other animals would exhaust the shared stock first.
    function feederState(address player, uint8 slot, uint8 position) external view returns (
        uint8 stage, uint256 lastFed, uint256 nextMeal
    ) {
        Projection memory p = _project(player, slot, _feedHome().gameTick(), true);
        return (p.stage[position], p.last[position], p.next[position]);
    }

    function _burn(address player, uint8 slot, Reserve storage r, uint16 left) private {
        if (left == r.meals) return;
        uint256 units = uint256(r.meals - left) * r.portion;
        r.meals = left;
        _feedHome().farmGoods().burnHeld(4000 + uint256(r.food), units);
        emit FeedConsumed(player, slot, units);
    }

    // Settle the whole pen before a clock, roster or inventory change. A checkpoint
    // also prevents a later deposit from buying back missed meals.
    function _settle(address player, uint8 slot, Reserve storage r, bool depositing) private returns (uint8 eligible) {
        uint256 tick = _feedHome().gameTick();
        // This also covers a same-tick withdrawal. The last exit uses the
        // workshop's water checkpoint to refresh the emptied pen.
        if (depositing || r.meals != 0) _farmChanged(player);
        // No meal can be due twice at the same checkpoint. Deposits always
        // project eligibility, even after another operation in this tick.
        if ((r.meals != 0 && r.checkpoint != tick) || depositing) {
            Projection memory p = _project(player, slot, tick, false);
            r.last = p.last;
            r.cursor = p.cursor;
            _burn(player, slot, r, p.meals);
            eligible = p.eligible;
        }
        r.checkpoint = tick;
        ++r.revision;
    }

    function onERC1155Received(address operator, address from, uint256 id, uint256 units, bytes calldata data)
        external nonReentrant returns (bytes4)
    {
        IFeedHome h = _feedHome();
        if (msg.sender != address(h.farmGoods()) || from != operator || units == 0 || data.length != 128)
            revert InvalidFeeder();
        (uint8 slot, uint256 expected, uint16 quoted, uint8 size) =
            abi.decode(data, (uint8, uint256, uint16, uint8));
        // Only the player's own direct transfer can select a destination.
        uint256 key = expected >> 64;
        h.focusFarm(from, key);
        Feeder storage feeder = feeders[key][slot];
        Reserve storage r = feeder.bin;
        if (!h.canPlay(from) || !feeder.unlocked || uint64(expected) != r.revision) revert InvalidFeeder();
        (,,uint8 food,uint8 portion,,) = _workshop().penRules(from, slot);
        if (id != 4000 + uint256(food) || portion == 0 || size != portion || units % portion != 0
            || _settle(from, slot, r, true) == 0 || r.meals != quoted) revert InvalidFeeder();
        uint256 total = uint256(r.meals) + units / portion;
        if (total > feeder.terms.capacity) revert InvalidFeeder();
        r.food = food;
        r.portion = portion;
        r.meals = uint16(total);
        emit FeedStored(from, slot, units);
        return this.onERC1155Received.selector;
    }

    function _refund(address player, uint8 slot, Reserve storage r) private {
        uint256 units = uint256(r.meals) * r.portion;
        if (units != 0) {
            r.meals = 0;
            _feedHome().farmGoods().safeTransferFrom(address(this), player, 4000 + uint256(r.food), units, "");
            emit FeedReturned(player, slot, units);
        }
    }

    function withdrawFeed(uint8 slot) external nonReentrant {
        Reserve storage r = _feeder(msg.sender, slot).bin;
        if (r.meals == 0 || !_feedHome().canPlay(msg.sender)) revert InvalidFeeder();
        _settle(msg.sender, slot, r, false);
        _refund(msg.sender, slot, r);
    }

    /// @dev 0 feed, 1 remove, 2 last exit, 3 collect, 4 enter. Only the ranch can
    /// change a clock. On last exit, resize has cleared the pen's climate, so use
    /// the exact outcome already computed by the ranch with the old climate.
    function syncFeeder(address player, uint8 slot, uint8 pos, uint256 fed, uint8 action) external nonReentrant {
        Feeder storage feeder = _feeder(player, slot);
        IFeedRanch ranch = _feedHome().wildlife();
        if (msg.sender != address(ranch)) revert InvalidFeeder();
        _feedHome().observeCare(player,slot,pos,action);
        Reserve storage r = feeder.bin;
        if (action == 2) {
            if (r.meals != 0) {
                (,,uint256 ready) = ranch.animalAt(player, slot, pos);
                FeedCare storage c = feeder.terms;
                uint256 gap = ready == 0 ? c.criticalAfter : c.hungryAfter;
                _burn(player, slot, r, r.meals - uint16((fed - r.last[pos]) / gap));
                _refund(player, slot, r);
            }
            delete feeder.terms;
            r.cursor = 0;
            ++r.revision;
        } else {
            _settle(player, slot, r, false);
        }
        if (action != 3) {
            // Re-entry restores the actual meal tick. A legacy zero entry starts
            // now without a natural lifetime. Only a new meal resets hunger.
            if (action == 0) fed = (r.manual[pos] >> 128 << 128) | r.checkpoint;
            else if (action != 4) fed = 0;
            else if (fed == 0) fed = (type(uint256).max << 128) | r.checkpoint;
            if (uint128(fed) > r.checkpoint) revert InvalidFeeder();
            r.last[pos] = uint128(fed);
            r.manual[pos] = fed;
        }
    }
}

/// @dev Read-only scheduler on the creating factory. All state lives on the
/// balance clone. Work is bounded by three occupants and at most 144 meals.
abstract contract FeedPlanner {
    struct Job {
        IFeedHome home;
        address player;
        uint256 key;
        uint8 slot;
        uint8 position;
        uint8 breed;
        uint256 ready;
        uint256 tick;
    }

    // Read the actual location of a serial even while a seller is on another farm.
    // The same scheduler evaluates both market quotes and live ranch actions.
    function evaluate(Job calldata job, FeedReserve.Reserve calldata r, FeedReserve.FeedCare calldata c)
        external view returns (
            uint256 lastFed, bool hungry, bool resolved, uint8 weather, uint256 units, bool dead, uint256 drinkEnd
        )
    {
        lastFed = r.meals == 0 ? r.last[job.position] :
            project(job.home, job.player, job.key, job.slot, job.tick, r, c, false).last[job.position];
        uint256 age = job.tick - lastFed;
        hungry = age >= c.hungryAfter;
        drinkEnd = lastFed + c.dieAfter;
        uint256 clock = r.manual[job.position];
        uint256 end = clock >> 128;
        if (end < drinkEnd) drinkEnd = end;
        if (job.ready != 0 && job.tick >= job.ready && job.ready < drinkEnd) {
            (weather, units, dead) = job.home.wildlife().workshop().livestockResult(
                job.player, job.key, job.slot, job.position, job.breed, uint128(clock), job.ready, hungry
            );
            if (dead) return (uint128(clock), false, true, weather, 0, true, job.ready);
            resolved = true;
            if (age >= c.stopAfter) units = 0;
        }
        if (job.tick >= drinkEnd) return (lastFed, true, true, 0, 0, true, drinkEnd);
    }

    struct Schedule {
        uint256[3] due;
        uint256[3] period;
        uint256[3] end;
        uint256 hungry;
        uint256 paused;
        uint256 critical;
        uint256 death;
    }

    function project(IFeedHome home, address player, uint256 key, uint8 slot, uint256 tick,
        FeedReserve.Reserve calldata r, FeedReserve.FeedCare calldata care, bool forecast)
        public view returns (FeedReserve.Projection memory p)
    {
        Schedule memory s;
        s.hungry = care.hungryAfter;
        s.paused = care.stopAfter;
        s.critical = care.criticalAfter;
        s.death = care.dieAfter;
        if (s.hungry == 0) return p;
        IFeedRanch ranch = home.wildlife();
        p.meals = r.meals;
        p.cursor = r.cursor;
        p.last = r.last;
        for (uint8 i; i < 3; ++i) {
            (uint8 breed, bool present, uint256 ready) = ranch.animalFor(player, key, slot, i);
            if (!present) continue;
            s.end[i] = r.manual[i] >> 128;
            // Maturity always precedes hunger. Dead animals never compete for food.
            if (ready != 0 && ready <= tick && ready < s.end[i]) {
                (,,bool dead) = ranch.workshop().livestockResult(player, key, slot, i, breed, uint128(r.manual[i]), ready, false);
                if (dead) { p.stage[i] = 4; continue; }
            }
            uint256 gap = ready == 0 ? s.critical : s.hungry;
            s.period[i] = gap;
            uint256 due = r.last[i] + gap;
            if (due > r.checkpoint && due < s.end[i]) s.due[i] = due;
        }
        while (p.meals != 0) {
            uint256 due = _first(s.due);
            if (due == 0 || due > tick) break;
            _serve(p, s, due);
        }
        for (uint8 i; i < 3; ++i) {
            if (s.period[i] == 0) continue;
            // Resolve the eligible meals *before* declaring a late inspection dead.
            if (tick >= s.end[i]) { p.stage[i] = 4; continue; }
            uint256 age = tick - p.last[i];
            p.stage[i] = age >= s.death ? 4 : age >= s.critical ? 3 : age >= s.paused ? 2 : age >= s.hungry ? 1 : 0;
            if (age < s.period[i]) p.eligible |= uint8(1 << i);
        }
        if (forecast && p.meals != 0) _forecast(p, s);
    }

    function _first(uint256[3] memory due) private pure returns (uint256 earliest) {
        for (uint256 i; i < 3; ++i) {
            uint256 d = due[i];
            if (d != 0 && (earliest == 0 || d < earliest)) earliest = d;
        }
    }

    function _serve(FeedReserve.Projection memory p, Schedule memory s, uint256 due) private pure {
        uint8 last;
        for (uint8 j; j < 3; ++j) {
            uint8 i = (p.cursor + j) % 3;
            if (s.due[i] != due) continue;
            if (p.meals == 0) {
                // Only an actual shortage moves the cursor.
                p.cursor = (last + 1) % 3;
                return;
            }
            --p.meals;
            last = i;
            p.last[i] = due;
            uint256 next = due + s.period[i];
            s.due[i] = next < s.end[i] ? next : 0;
        }
    }

    // Count all earlier meals, including faster animals' repeat meals and
    // equal deadlines ahead of this animal in the tie order.
    function _forecast(FeedReserve.Projection memory p, Schedule memory s) private pure {
        for (uint8 j; j < 3; ++j) {
            uint8 i = (p.cursor + j) % 3;
            uint256 d = s.due[i];
            if (d == 0) continue;
            uint256 before;
            for (uint8 k; k < 3; ++k) {
                uint8 other = (p.cursor + k) % 3;
                uint256 first = s.due[other];
                if (first == 0 || first > d) continue;
                // Include ties ahead of i, excluding all meals at or after death.
                uint256 last = k < j ? d : d - 1;
                if (last >= s.end[other]) last = s.end[other] - 1;
                if (first <= last) before += 1 + (last - first) / s.period[other];
            }
            if (before < p.meals) p.next[i] = d;
        }
    }
}

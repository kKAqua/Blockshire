// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IRoundAccess} from "./IRoundAccess.sol";

interface IFeedGoods {
    function safeTransferFrom(address from, address to, uint256 id, uint256 units, bytes calldata data) external;
    function burnHeld(uint256 id, uint256 units) external;
}

interface IFeedWorkshop {
    function unlockedPens(address player) external view returns (uint8);
    function penRules(address player, uint8 slot) external view returns (uint32, uint16, uint8, uint8, uint8, uint8);
    function livestockResult(address, uint8, uint8, uint8, uint256, uint256, bool)
        external view returns (uint8, uint256, bool);
}

interface IFeedRanch {
    function workshop() external view returns (IFeedWorkshop);
    function animalOutcome(address player, uint8 slot, uint8 position)
        external view returns (uint256, bool, bool, uint8, uint256, bool);
    function animalAt(address player, uint8 slot, uint8 position) external view returns (uint8, bool, uint256);
}

interface IFeedHome {
    function canPlay(address player) external view returns (bool);
    function currency() external view returns (IERC20);
    function farmGoods() external view returns (IFeedGoods);
    function shop() external view returns (address);
    function admission() external view returns (IRoundAccess);
    function wildlife() external view returns (IFeedRanch);
    function gameTick() external view returns (uint256);
}

/// @notice The balance contract holds real crop units. A meal protects one animal;
/// it never starts a cycle, mints produce, draws water or dispatches a transaction.
/// Project elapsed meals in constant time. Burn the exact debt on the next change
/// to this position's food, including before any refund, manual feed or exit.
abstract contract FeedReserve is ReentrancyGuard {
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
        uint32 interval; // locked to the current production state, never chosen by a player
        uint256 anchor;
    }

    mapping(address => mapping(uint8 => FeedCare)) public penFeeding;
    mapping(address => mapping(uint8 => bool)) public feederUnlocked;
    mapping(address => mapping(uint8 => mapping(uint8 => Reserve))) private bins;
    uint32 public feederPrice; // whole SEED, not wei

    function _initReserve() internal { feederPrice = 120; }

    event FeederUnlocked(address indexed player, uint8 indexed slot, uint32 price);
    event FeedStored(address indexed player, uint8 indexed slot, uint8 indexed position, uint256 units);
    event FeedConsumed(address indexed player, uint8 indexed slot, uint8 indexed position, uint256 units);
    event FeedReturned(address indexed player, uint8 indexed slot, uint8 indexed position, uint256 units);
    error InvalidFeeder();

    function _feedHome() internal view virtual returns (IFeedHome);

    function unlockFeeder(uint8 slot, uint32 expectedPrice) external nonReentrant {
        IFeedHome h = _feedHome();
        if (expectedPrice != feederPrice || feederUnlocked[msg.sender][slot] || !h.canPlay(msg.sender)
            || slot >= h.wildlife().workshop().unlockedPens(msg.sender)) revert InvalidFeeder();
        h.admission().checkOpen(4);
        feederUnlocked[msg.sender][slot] = true;
        h.currency().safeTransferFrom(msg.sender, h.shop(), uint256(expectedPrice) * 1 ether);
        emit FeederUnlocked(msg.sender, slot, expectedPrice);
    }

    function _stage(FeedCare storage c, uint256 gap) private view returns (uint8) {
        if (gap >= c.dieAfter) return 4;
        if (gap >= c.criticalAfter) return 3;
        if (gap >= c.stopAfter) return 2;
        return gap >= c.hungryAfter ? 1 : 0;
    }

    function _interval(FeedCare storage c, uint256 ready) private view returns (uint256) {
        return ready == 0 ? c.criticalAfter : c.hungryAfter;
    }

    // The first meal is always later than production. Evaluate weather using the
    // original production tick and seed even after an automatic meal or withdrawal.
    function livestockState(
        address player, uint8 slot, uint8 position, uint8 breed, uint256 manual, uint256 ready, uint256 tick
    ) external view returns (
        uint256 lastFed, bool hungry, bool resolved, uint8 weather, uint256 units, bool dead, uint256 drinkEnd
    ) {
        FeedCare storage c = penFeeding[player][slot];
        Reserve storage r = bins[player][slot][position];
        lastFed = r.anchor > manual ? r.anchor : manual;
        if (r.meals != 0) {
            uint256 count = (tick - lastFed) / r.interval;
            if (count > r.meals) count = r.meals;
            lastFed += count * r.interval;
        }
        uint8 stage = _stage(c, tick - lastFed);
        hungry = stage != 0;
        drinkEnd = lastFed + c.dieAfter;
        if (ready != 0 && tick >= ready) {
            (weather, units, dead) = _feedHome().wildlife().workshop().livestockResult(
                player, slot, position, breed, manual, ready, hungry
            );
            if (dead) return (manual, false, true, weather, 0, true, ready);
            resolved = true;
            if (stage >= 2) units = 0;
        }
        if (stage == 4) return (lastFed, true, true, 0, 0, true, drinkEnd);
    }

    /// @notice Stage 0 healthy, 1 hungry, 2 paused, 3 critical, 4 dead.
    function feederState(address player, uint8 slot, uint8 position) public view returns (
        uint8 stage, uint256 lastFed, uint16 meals, uint256 nextMeal
    ) {
        IFeedHome h = _feedHome();
        IFeedRanch ranch = h.wildlife();
        (,bool occupied,) = ranch.animalAt(player, slot, position);
        if (!occupied) return (0,0,0,0);
        bool dead;
        (lastFed,,,,,dead) = ranch.animalOutcome(player, slot, position);
        FeedCare storage c = penFeeding[player][slot];
        stage = dead ? 4 : _stage(c, h.gameTick() - lastFed);
        Reserve storage r = bins[player][slot][position];
        if (r.meals != 0) {
            uint256 gap = r.interval;
            meals = r.meals - uint16((lastFed - r.anchor) / gap);
            if (!dead && meals != 0) nextMeal = lastFed + gap;
        }
    }

    function _settle(address player, uint8 slot, uint8 position) private returns (uint8 stage, uint256 lastFed) {
        (stage,lastFed,,) = feederState(player, slot, position);
        if (bins[player][slot][position].meals != 0) _burnTo(player, slot, position, lastFed);
    }

    function _burnTo(address player, uint8 slot, uint8 position, uint256 lastFed) private {
        Reserve storage r = bins[player][slot][position];
        if (lastFed > r.anchor) {
            uint256 count = (lastFed - r.anchor) / r.interval;
            uint256 used = count * r.portion;
            r.meals -= uint16(count);
            r.anchor = lastFed;
            _feedHome().farmGoods().burnHeld(4000 + uint256(r.food), used);
            emit FeedConsumed(player, slot, position, used);
        }
    }

    /// @dev A direct, single ERC-1155 transfer needs no blanket operator approval.
    /// Reject accidental deposits, stale quotes, partial portions and third-party transfers.
    function onERC1155Received(address operator, address from, uint256 id, uint256 units, bytes calldata data)
        external nonReentrant returns (bytes4)
    {
        IFeedHome h = _feedHome();
        if (msg.sender != address(h.farmGoods()) || from != operator || units == 0 || data.length != 160
            || !h.canPlay(from)) revert InvalidFeeder();
        (uint8 slot, uint8 pos, uint256 expected, uint8 size, uint256 expectedReady) =
            abi.decode(data, (uint8, uint8, uint256, uint8, uint256));
        if (!feederUnlocked[from][slot]) revert InvalidFeeder();
        IFeedRanch ranch = h.wildlife();
        (, bool occupied, uint256 ready) = ranch.animalAt(from, slot, pos);
        (,,uint8 food,uint8 portion,,) = ranch.workshop().penRules(from, slot);
        if (!occupied || id != 4000 + uint256(food) || size != portion || units % portion != 0) revert InvalidFeeder();
        (uint8 stage, uint256 fed) = _settle(from, slot, pos);
        Reserve storage r = bins[from][slot][pos];
        uint256 total = uint256(r.meals) + units / portion;
        if (fed != expected || ready != expectedReady || stage >= (ready == 0 ? 3 : 1)
            || total > penFeeding[from][slot].capacity) revert InvalidFeeder();
        r.anchor = fed;
        r.food = food;
        r.portion = portion;
        r.meals = uint16(total);
        r.interval = uint32(_interval(penFeeding[from][slot], ready));
        emit FeedStored(from, slot, pos, units);
        return this.onERC1155Received.selector;
    }

    function _refund(address player, uint8 slot, uint8 pos) private {
        Reserve storage r = bins[player][slot][pos];
        uint256 units = uint256(r.meals) * r.portion;
        if (units != 0) {
            r.meals = 0;
            _feedHome().farmGoods().safeTransferFrom(address(this), player, 4000 + uint256(r.food), units, "");
            emit FeedReturned(player, slot, pos, units);
        }
    }

    function withdrawFeed(uint8 slot, uint8 position) external nonReentrant {
        if (bins[msg.sender][slot][position].meals == 0) revert InvalidFeeder();
        _settle(msg.sender, slot, position);
        _refund(msg.sender, slot, position);
    }

    /// @dev The ranch supplies the last effective meal from the outcome it
    /// already verified, before resize clears the final animal's climate factor.
    /// Action 0 starts a cycle, 1 releases one spot, 2 empties a pen.
    /// Action 3 collects. Settle the old interval before switching to idle;
    /// collection never grants free food or restarts the hunger timer.
    function syncFeeder(address player, uint8 slot, uint8 pos, uint256 fed, uint8 action) external nonReentrant {
        if (msg.sender != address(_feedHome().wildlife())) revert InvalidFeeder();
        Reserve storage r = bins[player][slot][pos];
        if (r.meals != 0) _burnTo(player, slot, pos, fed);
        if (action == 3) {
            if (r.meals != 0) r.interval = penFeeding[player][slot].criticalAfter;
        } else if (action != 0) {
            _refund(player, slot, pos);
            delete bins[player][slot][pos];
            if (action == 2) delete penFeeding[player][slot];
        } else {
            r.anchor = _feedHome().gameTick();
            if (r.meals != 0) r.interval = penFeeding[player][slot].hungryAfter;
        }
    }
}

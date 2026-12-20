// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AnimalLife} from "./AnimalLife.sol";

interface IPolicyGame {
    function owner() external view returns (address);
    function homestead() external view returns (IPolicyHome);
}

interface IPolicyHome {
    function epochBlock() external view returns (uint256);
}

/// @notice Speed changes preserve the elapsed calendar. Only new business may be paused.
/// @dev 1 admission, 2 draws and minting, 3 player trading, 4 official commerce,
/// 5 new tasks, 6 wildlife scouting. Pending claims do not consult this switch.
contract RoundPolicy is AnimalLife {
    address private immutable policyRound;

    function game() public view virtual returns (address) {
        return policyRound;
    }

    uint8 public immutable initialSpeed;
    uint8 public speed;
    uint64 public speedRevision;
    uint64 public wishRevision;
    struct WishLimits {
        uint32 playerLimit;
        uint32 globalLimit; // zero leaves the treasury inventory as the only global cap
    }
    WishLimits public wishLimits = WishLimits(1, 13);
    uint256 private lastChange;
    uint256 private elapsedHalfTicks;
    uint256 public immutable start;
    uint256 private immutable epoch;
    mapping(uint8 => bool) public paused;

    // Wishes use actual blocks. Checkpoints keep historical heights valid
    // across speed changes without altering the existing farming calendar.
    struct SpeedAtBlock {
        uint256 height;
        uint256 tick;
        uint8 multiplier;
    }
    SpeedAtBlock[] private speeds;

    function wishTickAt(uint256 height) public view returns (uint256) {
        require(height <= block.number);
        uint256 low;
        uint256 high = speeds.length;
        while (low < high) {
            uint256 mid = (low + high) / 2;
            if (speeds[mid].height <= height) low = mid + 1;
            else high = mid;
        }
        if (low == 0) return height;
        SpeedAtBlock storage point = speeds[low - 1];
        return point.tick + (height - point.height) * point.multiplier;
    }

    event PauseChanged(uint8 indexed module, bool paused);
    event SpeedChanged(uint64 indexed revision, uint8 previous, uint8 speed, uint256 tick);
    event WishLimitsChanged(uint64 indexed revision, uint32 playerLimit, uint32 globalLimit);
    error InvalidWishLimit();
    error StaleWishLimits();
    error InvalidSpeed();
    error StaleSpeed();
    error InvalidModule();
    error Unauthorized();
    error Paused(uint8 module);

    constructor(address game_, uint8 speed_) AnimalLife(game_) {
        if (speed_ != 1 && speed_ != 10 && speed_ != 100) revert InvalidSpeed();
        policyRound = game_;
        speeds.push(SpeedAtBlock(block.number, block.number, speed_));
        initialSpeed = speed_;
        speed = speed_;
        lastChange = block.timestamp;
        start = block.timestamp;
        epoch = IPolicyGame(game_).homestead().epochBlock();
    }

    function _halfTicks() private view returns (uint256) {
        return elapsedHalfTicks + (block.timestamp - lastChange) * speed;
    }

    function gameTick() external view returns (uint256) {
        return epoch + _halfTicks() / 2;
    }

    /// @notice Only time after this transaction runs at the new multiplier.
    /// A change at an odd second must not discard the fractional tick.
    function setSpeed(uint8 multiplier, uint64 expected) external {
        if (msg.sender != IPolicyGame(game()).owner()) revert Unauthorized();
        if (expected != speedRevision) revert StaleSpeed();
        if (multiplier == 0 || multiplier > 100) revert InvalidSpeed();
        elapsedHalfTicks = _halfTicks();
        lastChange = block.timestamp;
        emit SpeedChanged(++speedRevision, speed, multiplier, epoch + elapsedHalfTicks / 2);
        speeds.push(SpeedAtBlock(block.number, wishTickAt(block.number), multiplier));
        speed = multiplier;
    }

    /// A limit edit changes admission only. The pool retains all existing usage.
    function setWishLimits(uint32 playerLimit, uint32 globalLimit, uint64 expected) external {
        if (msg.sender != IPolicyGame(game()).owner()) revert Unauthorized();
        if (expected != wishRevision) revert StaleWishLimits();
        if (playerLimit == 0) revert InvalidWishLimit();
        wishLimits = WishLimits(playerLimit, globalLimit);
        emit WishLimitsChanged(++wishRevision, playerLimit, globalLimit);
    }

    function setPaused(uint8 module, bool value) external {
        if (msg.sender != IPolicyGame(game()).owner()) revert Unauthorized();
        if (module == 0 || module > 6) revert InvalidModule();
        paused[module] = value;
        emit PauseChanged(module, value);
    }

    function checkOpen(uint8 module) external view {
        if (paused[module]) revert Paused(module);
    }
}

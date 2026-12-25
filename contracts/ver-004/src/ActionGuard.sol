// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Cancun only. One compiler-assigned transient word per contract, shared by
/// all inherited entry points. Clear on success (including early returns) so a
/// batch can perform independent actions. Reverts restore the previous value.
abstract contract ReentrancyGuard {
    error ReentrancyGuardReentrantCall();
    uint256 transient private entered;

    modifier nonReentrant() {
        if (entered != 0) revert ReentrancyGuardReentrantCall();
        entered = 1;
        _;
        entered = 0;
    }
}

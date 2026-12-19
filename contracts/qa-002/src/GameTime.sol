// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice The admission contract supplies one clock for all gameplay in this round.
interface IPlayTime {
    /// @return Current game tick. At normal speed one tick spans two seconds.
    function playTime() external view returns (uint256);
}

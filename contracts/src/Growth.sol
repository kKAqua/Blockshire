// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice A caller must derive rates and timestamps from authoritative game state.
/// @dev Use block × 10,000 as the progress unit to preserve fractional progress.
library Growth {
    uint256 internal constant SCALE = 10_000;
    error InvalidInterval();
    error TooManyPets();

    struct Plot {
        uint64 lastBlock;
        uint64 duration;
        uint256 progress;
    }

    function settle(Plot memory prior, uint64 atBlock, uint16[] memory petBoostsBps)
        internal
        pure
        returns (Plot memory next, bool mature)
    {
        if (atBlock < prior.lastBlock || prior.duration == 0) revert InvalidInterval();
        if (petBoostsBps.length > 3) revert TooManyPets();
        uint256 rate = SCALE;
        for (uint256 i; i < petBoostsBps.length; i++) {
            rate += petBoostsBps[i];
        }
        uint256 target = uint256(prior.duration) * SCALE;
        uint256 gain = uint256(atBlock - prior.lastBlock) * rate;
        mature = prior.progress >= target || gain >= target - prior.progress;
        next = Plot(atBlock, prior.duration, mature ? target : prior.progress + gain);
    }
}

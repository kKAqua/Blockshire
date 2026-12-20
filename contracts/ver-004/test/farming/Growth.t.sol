// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Growth} from "../../src/Growth.sol";

contract GrowthTest {
    function testMidCycleBoostUsesOnlyFutureBlocks() public pure {
        Growth.Plot memory plot = Growth.Plot(0, 100, 0);
        (Growth.Plot memory half,) = Growth.settle(plot, 50, new uint16[](0));
        uint16[] memory boosts = new uint16[](1);
        boosts[0] = 2500;
        (, bool early) = Growth.settle(half, 89, boosts);
        (Growth.Plot memory end, bool ready) = Growth.settle(half, 90, boosts);
        assert(!early && ready && end.progress == 1_000_000);
    }

    function testThreeMythicPetsMatureAt572() public pure {
        Growth.Plot memory plot = Growth.Plot(0, 1_000, 0);
        uint16[] memory boosts = new uint16[](3);
        for (uint256 i; i < 3; i++) {
            boosts[i] = 2500;
        }
        (, bool early) = Growth.settle(plot, 571, boosts);
        (, bool ready) = Growth.settle(plot, 572, boosts);
        assert(!early && ready);
    }

    function testFiveSlotsRespectCombinedGrowthCap() public pure {
        Growth.Plot memory plot = Growth.Plot(0, 1000, 0);
        uint16[] memory boosts = new uint16[](5);
        for (uint256 i; i < 5; ++i) boosts[i] = 300;
        (Growth.Plot memory regular,) = Growth.settle(plot, 1, boosts);
        assert(regular.progress == 11500);
        for (uint256 i; i < 5; ++i) boosts[i] = 2500;
        (Growth.Plot memory capped,) = Growth.settle(plot, 1, boosts);
        assert(capped.progress == 17500);
    }

    function testFuzzSplittingAnIntervalPreservesFractions(uint32 duration, uint32 split, uint32 tail, uint16 rate)
        public
        pure
    {
        Growth.Plot memory plot = Growth.Plot(0, uint64(duration) + 1, 0);
        uint16[] memory boosts = new uint16[](1);
        boosts[0] = rate;
        uint64 end = uint64(split) + tail;
        (Growth.Plot memory first,) = Growth.settle(plot, split, boosts);
        (Growth.Plot memory second, bool mature) = Growth.settle(first, end, boosts);
        (Growth.Plot memory once, bool singleMature) = Growth.settle(plot, end, boosts);
        assert(mature == singleMature && second.progress == once.progress);
        assert(once.progress <= uint256(plot.duration) * 10_000);
    }

    function preview(uint64 lastBlock, uint64 duration, uint64 endBlock, uint8 count) external pure {
        Growth.settle(Growth.Plot(lastBlock, duration, 0), endBlock, new uint16[](count));
    }

    function testRejectInvalidInputs() public view {
        try this.preview(0, 1, 1, 6) {
            revert("Sixth pet accepted");
        } catch (bytes memory reason) {
            assert(keccak256(reason) == keccak256(abi.encodeWithSelector(Growth.TooManyPets.selector)));
        }
        try this.preview(10, 1, 9, 0) {
            revert("Time reversed");
        } catch (bytes memory reason) {
            assert(keccak256(reason) == keccak256(abi.encodeWithSelector(Growth.InvalidInterval.selector)));
        }
        try this.preview(0, 0, 1, 0) {
            revert("Zero duration");
        } catch (bytes memory reason) {
            assert(keccak256(reason) == keccak256(abi.encodeWithSelector(Growth.InvalidInterval.selector)));
        }
    }
}

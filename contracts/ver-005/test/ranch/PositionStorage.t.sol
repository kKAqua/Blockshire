// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FeederFixture} from "./Feeder.t.sol";

contract PositionStorageTest is FeederFixture {
    function testSameTickFeedingCollectionReentryAndStaleQuote() public {
        uint256 start = _begin(12);
        _supply(4);
        bytes memory old = _quote(1);
        wild.feedAnimalAt(0, 0);
        _rejectQuote(1, old);
        _supply(1);
        _check(0, 0, start, 5);
        (, bool present, uint256 due) = wild.animalAt(ALICE, 0, 0);
        assert(present && due > start);
        vm.roll(due);
        wild.collectAt(0, 0);
        (, present, due) = wild.animalAt(ALICE, 0, 0);
        assert(present && due == 0);
        wild.feedAnimalAt(0, 0);
        _check(0, 0, home.gameTick(), 5);
        assert(_ready(0) > home.gameTick());
        vm.roll(_ready(0));
        wild.collectAt(0, 0);
        wild.removeAnimalAt(0, 0);
        (, present, due) = wild.animalAt(ALICE, 0, 0);
        assert(!present && due == 0 && items.balanceOf(ALICE, 4000) == 10);
        wild.stableAnimalAt(0, 0, 0);
        (, present, due) = wild.animalAt(ALICE, 0, 0);
        assert(present && due == 0);
        _check(0, 0, home.gameTick(), 0);
        vm.stopPrank();
    }
}

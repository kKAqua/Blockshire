// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "../../src/ActionGuard.sol";
import {FarmScope} from "../../src/FarmScope.sol";

contract RoutedAction is ReentrancyGuard, FarmScope {
    error InvalidAction();
    uint256 public farm;
    uint256 public count;
    address public actor;

    function _focus(uint256 key) internal override { farm = key; }

    function perform(bool fail) external nonReentrant returns (uint256) {
        actor = msg.sender;
        ++count;
        if (fail) revert InvalidAction();
        (bool ok, bytes memory reason) = address(this).call(abi.encodeCall(this.perform, (false)));
        assert(!ok && bytes4(reason) == ReentrancyGuardReentrantCall.selector);
        return farm;
    }
}

contract RoutedActionTest {
    function testIndependentLocksAcrossFarmSelectionAndRevert() external {
        RoutedAction game = new RoutedAction();
        bytes memory action = abi.encodeCall(game.perform, (false));
        assert(abi.decode(game.atFarm(17, action), (uint256)) == 17);
        (bool ok, bytes memory reason) = address(game).call(
            abi.encodeCall(game.atFarm, (19, abi.encodeCall(game.perform, (true))))
        );
        assert(!ok && bytes4(reason) == RoutedAction.InvalidAction.selector);
        assert(game.farm() == 17 && game.count() == 1);
        (ok, reason) = address(game).call(abi.encodeCall(game.atFarm, (23, abi.encodeCall(game.atFarm, (24, action)))));
        assert(!ok && bytes4(reason) == FarmScope.NestedFarmCall.selector);
        assert(abi.decode(game.atFarm(28, action), (uint256)) == 28);
        assert(game.perform(false) == 28 && game.count() == 3 && game.actor() == address(this));
    }
}

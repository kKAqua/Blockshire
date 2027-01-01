// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {LaunchOwnership} from "../../src/LaunchOwnership.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract LaunchChild is LaunchOwnership {
    constructor(address who) Ownable(who) {}
}

contract LaunchCoordinatorMock {
    address public immutable admin;

    constructor(address who) {
        admin = who;
    }

    function launch() external returns (LaunchChild) {
        return new LaunchChild(address(this));
    }

    function finish(LaunchChild child) external {
        child.finishSetup();
    }

    function nominate(LaunchChild child, address target) external {
        child.transferOwnership(target);
    }

    function accept(LaunchChild child) external {
        child.acceptOwnership();
    }
}

contract LaunchOwnershipTest {
    function testHandoffLocksPermanentlyAndCancelsPending() public {
        LaunchCoordinatorMock coord = new LaunchCoordinatorMock(address(this));
        LaunchChild child = coord.launch();
        assert(child.owner() == address(coord));
        coord.nominate(child, address(12));
        assert(child.pendingOwner() == address(12));
        try child.finishSetup() {
            assert(false);
        }
            catch {}
        coord.finish(child);
        assert(child.owner() == address(this) && child.pendingOwner() == address(0));
        try coord.finish(child) {
            assert(false);
        }
            catch {}
        try child.finishSetup() {
            assert(false);
        }
            catch {}
        child.transferOwnership(address(coord));
        assert(child.owner() == address(this) && child.pendingOwner() == address(coord));
        coord.accept(child);
        try coord.finish(child) {
            assert(false);
        }
            catch {}
        assert(child.owner() == address(coord) && child.pendingOwner() == address(0));
    }

    function testNormalTransferBeforeFinishingExpiresLaunch() public {
        LaunchCoordinatorMock coord = new LaunchCoordinatorMock(address(this));
        LaunchChild child = coord.launch();
        coord.nominate(child, address(this));
        child.acceptOwnership();
        child.transferOwnership(address(coord));
        coord.accept(child);
        try coord.finish(child) {
            assert(false);
        }
            catch {}
    }

    function testZeroCannotReceive() public {
        LaunchCoordinatorMock coord = new LaunchCoordinatorMock(address(0));
        LaunchChild child = coord.launch();
        try coord.finish(child) {
            assert(false);
        }
            catch {}
    }

    function testStandardInitialOwner() public {
        LaunchChild child = new LaunchChild(address(this));
        try child.finishSetup() {
            assert(false);
        }
            catch {}
        assert(child.owner() == address(this));
        child.renounceOwnership();
        assert(child.owner() == address(0));
    }
}

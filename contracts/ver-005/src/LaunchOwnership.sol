// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

interface ILaunchOwner {
    function admin() external view returns (address);
}

/// One handover from this deployment's coordinator to its original admin.
/// An ordinary ownership transfer or renunciation also expires the handover.
abstract contract LaunchOwnership is Ownable2Step {
    address private _launchAdmin;

    constructor() {
        address initial = owner();
        bytes4 selector = ILaunchOwner.admin.selector;
        address recipient;
        // Only a canonical, single address response enables the handover.
        // EOAs and other deployers can still use ordinary two-step ownership.
        assembly ("memory-safe") {
            mstore(0, selector)
            if staticcall(12000, initial, 0, 4, 0, 32) {
                let value := mload(0)
                if and(eq(returndatasize(), 32), iszero(shr(160, value))) { recipient := value }
            }
        }
        if (recipient != initial) _launchAdmin = recipient;
    }

    function finishSetup() external onlyOwner {
        address recipient = _launchAdmin;
        require(recipient != address(0));
        _transferOwnership(recipient);
    }

    function _transferOwnership(address next) internal override {
        delete _launchAdmin;
        super._transferOwnership(next);
    }
}

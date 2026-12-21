// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmRoster} from "./FarmRoster.sol";
import {PetMetadata} from "./PetMetadata.sol";
import {PaidDrawFactory} from "./PaidDraw.sol";
import {EstateFactory} from "./EstateFactory.sol";

/// @notice Deployment helper. The roster trusts the creating Homestead alone.
/// Neither this helper nor its deployer can change farms or their parameters.
contract FarmSupport is PetMetadata {
    EstateFactory public immutable estates;
    PaidDrawFactory public immutable paidFactory = new PaidDrawFactory();
    constructor(address factory) { estates = EstateFactory(factory); }
    function createRoster() external returns (FarmRoster) {
        return new FarmRoster(msg.sender, address(paidFactory), estates.vaultFactory());
    }
}

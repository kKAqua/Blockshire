// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {VaultFactory} from "./VaultFactory.sol";
import {AnimalAppraisal} from "./AnimalAppraisal.sol";
import {BalanceFactory} from "./FarmBalance.sol";
import {Treasury} from "./Admission.sol";
import {Inventory} from "./GenesisAssets.sol";
import {Homestead} from "./Homestead.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {Workshop, WorkshopFactory} from "./Workshop.sol";

/// @notice Separate creation frames keep the relay and gameplay contracts deployable.
/// The factory has no issuance or administrative permissions. Each caller binds its own instances.
contract RoundFactory {
    BalanceFactory public balanceFactory;

    constructor(address tuning) {
        require(tuning.code.length != 0);
        balanceFactory = BalanceFactory(tuning);
    }

    WorkshopFactory public workshopFactory = new WorkshopFactory();

    function createInventories(address game) external returns (Inventory goods, Inventory tools) {
        goods = new Inventory(game, false);
        tools = new Inventory(game, true);
    }

    function createTreasury(address admin) external returns (Treasury) {
        return balanceFactory.support().paidFactory().createTreasury(admin, msg.sender);
    }

    function createTalentLogic() external returns (TalentLogic) {
        return VaultFactory(balanceFactory.support().estates().vaultFactory()).createTalentLogic(Homestead(msg.sender));
    }

    function createAppraisal() external returns (AnimalAppraisal) {
        return new AnimalAppraisal(msg.sender);
    }

    function createWorkshop(Homestead farm, address ranch) external returns (Workshop) {
        return workshopFactory.createWorkshop(farm, ranch);
    }
}

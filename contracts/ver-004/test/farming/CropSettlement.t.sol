// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {FarmBalance} from "../../src/FarmBalance.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {Homestead} from "../../src/Homestead.sol";
import {WeatherRules} from "../../src/WeatherRules.sol";
import {WorldClock} from "../../src/WorldClock.sol";

interface CropSettlementVM {
    function expectCall(address callee, bytes calldata data, uint64 count) external;
}

contract CropSettlementTest is FarmScenario {
    function _homeArtifact() internal pure override returns (string memory) {
        return "Homestead.sol:Homestead";
    }

    function _checkSettlement(bool fatal) private {
        FarmBalance rules = home.balanceRules();
        GenesisPlan.Crop memory wheat = home.plan().crop(0);
        wheat.baseBlocks = home.BLOCKS_PER_DAY();
        wheat.plains = wheat.coast = wheat.highlands = 10;
        rules.setCropRule(0, wheat, 1, rules.balanceRevision());
        rules.setWeights(1, 0, 100, 0, 0, rules.weatherRevision());
        rules.setProductionRates(1, 10_000, fatal ? 10_000 : 0, rules.weatherRevision());
        uint256 start = home.epochBlock() + 2 * uint256(home.BLOCKS_PER_DAY());
        vm.roll(start);
        _sow(ALICE, 0, 0);
        vm.roll(start + wheat.baseBlocks);

        // Exactly one call for each of inspect, cropOutcome and harvest.
        CropSettlementVM(address(vm)).expectCall(
            address(rules), abi.encodeWithSelector(WeatherRules.weatherOutcome.selector), 3
        );
        (Homestead.Bed memory bed, bool mature) = home.inspect(ALICE, 0);
        assert(mature && !bed.dead && bed.weatherDead == fatal);
        (bool resolved, WorldClock.Weather weather, uint256 units, bool dead) = home.cropOutcome(ALICE, 0);
        assert(resolved && weather == WorldClock.Weather.Rain && dead == fatal);
        assert(units == (fatal ? 0 : wheat.units));

        vm.startPrank(ALICE);
        home.harvest(0);
        vm.stopPrank();
        assert(home.farmGoods().balanceOf(ALICE, 4000) == units);
        assert(home.harvests(ALICE, 0) == (fatal ? 0 : 1));
        assert(home.planted(ALICE) == 0 && home.cropExpiresAt(ALICE, 0) == 0);
    }

    function testSingleWeatherOutcomePerMatureInspectionPreviewAndHarvest() public {
        _checkSettlement(false);
    }

    function testWeatherCasualtyRemainsMatureButGivesNoHarvestCredit() public {
        _checkSettlement(true);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Genesis} from "../src/Genesis.sol";
import {GenesisPlan} from "../src/GenesisPlan.sol";
import {Traits} from "../src/Traits.sol";

interface IPlanVM {
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
}

/// Test-only mirror of config/genesis.example.json.
contract PlanFixture {
    function example() public pure returns (GenesisPlan.Plan memory p) {
        for (uint8 i; i < 13; ++i) {
            p.races[i] = i;
            p.characters[i] = Examples.genesis(i);
        }
        p.cropTags = [uint8(0), 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 4, 4, 6, 0];
        p.special[2][0] = 1500;
        p.special[3][1] = 500;
        p.special[4][2] = 1000;
        p.special[5][3] = 1500;
        p.special[9][4] = 2000;
        p.special[10][5] = 2000;
        p.special[11][6] = 1500;
        p.climates = [uint8(1), 2, 3];
        p.petGrowth = [uint16(300), 600, 1000, 1500, 2500, 300, 600, 1000, 1500, 2500, 300, 600, 1000, 1500, 2500];
        p.thirst = [uint16(3), 8, 5, 6, 4, 2, 4, 9, 5, 8, 6];
        p.wateringBps = 1000;
        p.fertilizerBps = p.feedBps = 2000;
        p.can = GenesisPlan.Tool(1000, 3);
        p.bucket = GenesisPlan.Tool(2000, 1);
        p.crops[0] = GenesisPlan.Crop(99000, 5, 2, 3, 8, 10, 15, 3);
        p.crops[1] = GenesisPlan.Crop(58500, 10, 5, 3, 8, 15, 10, 2);
        p.crops[2] = GenesisPlan.Crop(81000, 20, 8, 4, 10, 15, 8, 3);
        p.crops[3] = GenesisPlan.Crop(90000, 40, 14, 5, 8, 10, 15, 2);
        p.crops[4] = GenesisPlan.Crop(72000, 100, 35, 5, 8, 10, 15, 3);
        p.crops[5] = GenesisPlan.Crop(90000, 200, 120, 3, 10, 15, 8, 3);
        p.crops[6] = GenesisPlan.Crop(108000, 400, 100, 8, 10, 10, 8, 2);
        p.crops[7] = GenesisPlan.Crop(324000, 8, 3, 4, 10, 8, 0, 3);
        p.crops[8] = GenesisPlan.Crop(324000, 12, 5, 4, 15, 8, 0, 2);
        p.crops[9] = GenesisPlan.Crop(432000, 24, 9, 4, 15, 8, 0, 7);
        p.crops[10] = GenesisPlan.Crop(1620000, 40, 14, 5, 0, 8, 0, 7);
        p.crops[11] = GenesisPlan.Crop(972000, 60, 20, 5, 15, 8, 0, 4);
        p.crops[12] = GenesisPlan.Crop(648000, 12, 5, 4, 10, 15, 8, 3);
        p.crops[13] = GenesisPlan.Crop(648000, 24, 9, 4, 15, 0, 8, 3);
        p.crops[14] = GenesisPlan.Crop(54000, 40, 14, 5, 0, 0, 8, 4);
        p.crops[15] = GenesisPlan.Crop(54000, 40, 14, 5, 8, 0, 0, 4);
        p.breeds[0] = GenesisPlan.Breed(20, 300, 0, 1, 8, 8, 10, 24);
        p.breeds[1] = GenesisPlan.Breed(60, 900, 4, 2, 8, 10, 10, 24);
        p.breeds[2] = GenesisPlan.Breed(45, 750, 0, 2, 10, 15, 8, 24);
        p.breeds[3] = GenesisPlan.Breed(40, 600, 2, 2, 8, 10, 15, 24);
        p.breeds[4] = GenesisPlan.Breed(25, 300, 0, 1, 10, 8, 15, 24);
        p.breeds[5] = GenesisPlan.Breed(35, 600, 6, 1, 8, 10, 0, 48);
        p.breeds[6] = GenesisPlan.Breed(50, 900, 4, 2, 15, 8, 0, 24);
        p.breeds[7] = GenesisPlan.Breed(70, 1200, 7, 2, 10, 8, 0, 24);
        p.breeds[8] = GenesisPlan.Breed(55, 900, 1, 2, 10, 0, 8, 24);
        p.breeds[9] = GenesisPlan.Breed(80, 1200, 2, 2, 0, 0, 8, 24);
        p.breeds[10] = GenesisPlan.Breed(90, 1500, 12, 2, 0, 0, 8, 24);
    }

    function payload() external pure returns (bytes memory) {
        return abi.encodeCall(GenesisPlan.prepare, (example()));
    }
}

library Examples {
    function genesis(uint8 race) internal pure returns (Traits.Bonuses memory b) {
        if (race == 0) b.growth = 500;
        if (race == 1) b.firstWater = 2000;
        if (race == 6) b.fertilize = 2000;
        if (race == 7) b.coastGrowth = 1200;
        if (race == 8) b.taming = 1500;
        if (race == 12) b.petAmplifier = 1000;
    }

    function load(Genesis game) internal {
        PlanFixture provider = PlanFixture(
            IPlanVM(address(uint160(uint256(keccak256("hevm cheat code")))))
                .deployCode("PlanFixture.sol:PlanFixture", "")
        );
        GenesisPlan plan = game.seed().plan();
        (bool ok,) = address(plan).call(provider.payload());
        require(ok);
        game.finalizeGenesis(plan.digest());
    }
}

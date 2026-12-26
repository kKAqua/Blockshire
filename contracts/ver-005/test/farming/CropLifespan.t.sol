// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Traits} from "../../src/Traits.sol";
import {TimeFixture} from "../world/GameTime.t.sol";
import {FarmScenario} from "../FarmScenario.sol";
import {Homestead} from "../../src/Homestead.sol";
import {GenesisPlan} from "../../src/GenesisPlan.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";

contract CropLifespanTest is TimeFixture {
    function testLifetimeLockedAndRipeCropDiesAtExactTick() public {
        (RoundPolicy policy,) = _configureRound(1);
        _open();
        uint256 t = clock.getBlockTimestamp();
        uint256 start = home.gameTick();
        policy.setMaxLifespan(3000, 180_000, policy.lifespanRevision());
        vm.startPrank(ALICE);
        station.claimTool(7006);
        home.buy(3000, 2);
        home.plant(0, 0);
        vm.stopPrank();
        uint256 end = start + 180_000;
        assert(home.cropExpiresAt(ALICE, 0) == end && home.cropExpiresAt(BOB, 0) == 0);
        policy.setMaxLifespan(3000, 200_000, policy.lifespanRevision());
        vm.roll(vm.getBlockNumber() + 1_000_000);
        assert(home.gameTick() == start && home.cropExpiresAt(ALICE, 0) == end);

        vm.startPrank(ALICE);
        clock.warp(t + 68_000); // 34,000 game ticks. Keep each dry interval below 39,600.
        station.drawWater(7002);
        home.water(0);
        clock.warp(t + 2 * (180_000 - 1));
        (Homestead.Bed memory bed, bool ripe) = home.inspect(ALICE, 0);
        assert(ripe && !bed.dead && bed.matureAt < end && home.gameTick() == end - 1);
        clock.warp(t + 2 * 180_000);
        (bed, ripe) = home.inspect(ALICE, 0);
        assert(!ripe && bed.dead && home.gameTick() == end);
        (bool resolved,, uint256 amount, bool dead) = home.cropOutcome(ALICE, 0);
        assert(resolved && dead && amount == 0);
        vm.expectRevert(Homestead.CropDead.selector);
        home.water(0);
        vm.expectRevert(Homestead.CropDead.selector);
        home.fertilize(0);
        home.harvest(0);
        assert(home.cropExpiresAt(ALICE, 0) == 0 && home.planted(ALICE) == 0);
        assert(items.balanceOf(ALICE, 4000) == 0 && home.harvests(ALICE, 0) == 0);
        assert(station.wear(ALICE, 7006) == 1);
        home.plant(0, 0);
        assert(home.cropExpiresAt(ALICE, 0) == end + 200_000);
        vm.stopPrank();
    }

    function testLongerGrowthRuleCannotConsumeSeedWithoutHarvestWindow() public {
        (RoundPolicy policy,) = _configureRound(1);
        _open();
        policy.setMaxLifespan(3000, 180_000, policy.lifespanRevision());
        GenesisPlan.Crop memory wheat = home.plan().crop(0);
        wheat.baseBlocks = 180_000;
        wheat.plains = 10;
        home.balanceRules().setCropRule(0, wheat, 1, 0);
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        vm.expectRevert(Homestead.InvalidCrop.selector);
        home.plant(0, 0);
        assert(items.balanceOf(ALICE, 3000) == 1 && home.cropExpiresAt(ALICE, 0) == 0);
        vm.stopPrank();
    }
}

contract LegacyCropLifespanTest is FarmScenario {
    using Strings for uint256;

    function _expectMetadata(uint256 id, string memory kind, uint256 lifetime) private view {
        Traits.Data memory t = home.farmGoods().traits(id);
        bytes memory header = abi.encodePacked(
            '{"name":"BlockShire ', kind, ' #', id.toString(),
            '","description":"BlockShire ', kind, ' from generation 1.",',
            '"image":"https://kkaqua.github.io/Blockshire/ver-004/nft/images/Farm/', id.toString(), '.png","attributes":[',
            '{"trait_type":"Generation","value":"Genesis"},{"trait_type":"Generation ID","value":1},',
            '{"trait_type":"Design ID","value":"', id.toString(), '"},',
            '{"trait_type":"Category","value":"', kind, '"},',
            '{"trait_type":"Variant","value":"', (id % 1000).toString(), '"}'
        );
        // Seed-only cycle terms are independent numeric attributes. A repeated
        // harvest never replaces the maximum lifetime or resets that timer.
        bytes memory cycles;
        if (id >= 3000 && id <= 3015) {
            bool multiple = id == 3006 || id == 3012 || id == 3013;
            cycles = abi.encodePacked(
                ',{"trait_type":"Harvest limit","value":', multiple ? "2" : "1", '}',
                ',{"trait_type":"Regrowth duration (bps)","value":', multiple ? "12500" : "10000", '}'
            );
        }
        bytes memory payload = lifetime == 0 ? header : abi.encodePacked(
            header, ',{"trait_type":"Maximum Lifespan (ticks)","value":', lifetime.toString(), '}', cycles,
            ',{"trait_type":"Water capacity","value":', uint256(t.waterCapacity).toString(), '}',
            ',{"trait_type":"Water per block","value":', uint256(t.waterPerBlock).toString(), '}'
        );
        string memory expected = string.concat("data:application/json;base64,", Base64.encode(abi.encodePacked(payload, ']}')));
        assert(keccak256(bytes(home.farmGoods().uri(id))) == keccak256(bytes(expected)));
    }

    function testMaximumLifespanIsNumericOnSeedAndLivestockOnly() public view {
        _expectMetadata(3000, "Seed", 864_000);
        _expectMetadata(3006, "Seed", 864_000);
        _expectMetadata(3015, "Seed", 864_000);
        _expectMetadata(5000, "Livestock", 6_048_000);
        _expectMetadata(5010, "Livestock", 6_048_000);
        _expectMetadata(4000, "Crop", 0);
        _expectMetadata(6000, "Product", 0);
    }

    function testDefaultLifetimeAlsoAppliesWithoutBoundPolicy() public {
        uint256 start = home.gameTick();
        _sow(ALICE, 0, 0);
        assert(home.cropExpiresAt(ALICE, 0) == start + 864_000);
        vm.roll(start + 864_000);
        (bool resolved,, uint256 units, bool dead) = home.cropOutcome(ALICE, 0);
        assert(dead && resolved && units == 0);
    }
}

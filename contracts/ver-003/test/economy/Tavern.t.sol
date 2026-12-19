// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {EconomyFixture} from "./Economy.t.sol";
import {Traits} from "../../src/Traits.sol";
import {Workshop} from "../../src/Workshop.sol";
import {Tavern} from "../../src/Tavern.sol";
import {Inventory, Seed} from "../../src/GenesisAssets.sol";
import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {WorldClock} from "../../src/WorldClock.sol";
import {Marketplace} from "../../src/Marketplace.sol";

contract TavernTest is EconomyFixture {
    function _economyHome() internal pure override returns (string memory) {
        return "Fixtures.sol:DryHomestead";
    }

    // Isolate supply bands. The final two tests use the actual gameplay paths.
    function _give(address who, uint256 id, uint256 units) private {
        Inventory inventory = id >= 7000 ? home.items() : items;
        _grantStock(inventory, who, id, units);
    }

    function _mask(address who) private view returns (uint8 mask) {
        (,, mask,) = seed.tavernBoard(who);
    }

    function _requests() private view returns (Tavern.Request[3] memory r) {
        (,,, r) = seed.tavernBoard(ALICE);
    }

    function testVacantSlotsFillInFirstMintOrder() public {
        Tavern.Request[3] memory r = _requests();
        for (uint8 i; i < 3; ++i) {
            assert(r[i].asset == address(0) && r[i].reward == 0);
        }
        vm.startPrank(ALICE);
        vm.expectRevert(Tavern.InvalidRequest.selector);
        seed.deliver(0, 0);
        vm.stopPrank();
        _give(ALICE, 7001, 1);
        Tavern.Request memory first = _requests()[0];
        assert(
            first.item == 7001 && first.asset == address(home.items()) && first.units == 1
                && first.reward / 1 ether == 24
        );
        _give(ALICE, 7001, 100);
        _give(ALICE, 4000, 3);
        r = _requests();
        assert(keccak256(abi.encode(first)) == keccak256(abi.encode(r[0])));
        assert(
            r[1].item == 4000 && r[1].asset == address(items) && r[1].reward / 1 ether == 9 && r[2].asset == address(0)
        );
        _give(ALICE, 6000, 4);
        r = _requests();
        assert(r[2].item == 6000);
        _give(ALICE, 3005, 1);
        assert(keccak256(abi.encode(r)) == keccak256(abi.encode(_requests())));
        assert(seed.candidateCount() == 4 && seed.candidateIndex(address(home.items()), 7001) == 1);
        assert(seed.candidateIndex(address(items), 7001) == 0);
    }

    function testFuzzDailyBoard(uint64 priorDays, uint16 offset) public {
        uint256[6] memory ids = [uint256(3000), 4001, 5001, 6003, 7001, 7002];
        uint256[6] memory bases = [uint256(1), 6, 12, 14, 6, 15];
        for (uint256 i; i < ids.length; ++i) {
            _give(ALICE, ids[i], 10);
        }
        uint256 start = home.epochBlock() + (uint256(priorDays) + 1) * 900;
        vm.roll(start);
        (uint256 day, uint256 next, uint8 mask, Tavern.Request[3] memory r) = seed.tavernBoard(ALICE);
        assert(day == uint256(priorDays) + 1 && next == start + 900 && mask == 0);
        vm.roll(start + offset % 900);
        (,,, Tavern.Request[3] memory later) = seed.tavernBoard(BOB);
        assert(keccak256(abi.encode(r)) == keccak256(abi.encode(later)));
        // Independent reference implementation: remove each pick while preserving order.
        for (uint8 i; i < 3; ++i) {
            uint256 roll = uint256(keccak256(abi.encode(block.chainid, address(seed), start, i)));
            uint256 index = roll % (ids.length - i);
            assert(r[i].item == ids[index]);
            assert(r[i].asset == (ids[index] >= 7000 ? address(home.items()) : address(items)));
            uint256 score = bases[index] * 2;
            assert(r[i].units == 1 + (roll >> 64) % (score >= 20 ? 2 : 3));
            assert(r[i].reward == score * 1 ether + ((roll >> 128) % 100) * 0.01 ether);
            for (uint256 j = index; j + 1 < ids.length - i; ++j) {
                ids[j] = ids[j + 1];
                bases[j] = bases[j + 1];
            }
        }
    }

    function testRarityBoundariesAtDawn() public {
        uint256 epoch = home.epochBlock();
        _give(ALICE, 4005, 1);
        vm.roll(epoch + 900);
        assert(_requests()[0].reward / 1 ether == 480);
        _give(ALICE, 4005, 1);
        assert(_requests()[0].reward / 1 ether == 480);
        vm.roll(epoch + 1800);
        assert(_requests()[0].reward / 1 ether == 360);
        _give(ALICE, 4005, 8);
        vm.roll(epoch + 2700);
        assert(_requests()[0].reward / 1 ether == 240);
        _give(ALICE, 4005, 90);
        vm.roll(epoch + 3600);
        assert(_requests()[0].reward / 1 ether == 120);
        vm.startPrank(ALICE);
        items.burnHeld(4005, 100);
        vm.stopPrank();
        vm.roll(epoch + 4500);
        assert(seed.candidateCount() == 1 && _requests()[0].reward / 1 ether == 120);
    }

    function testFirstIssueOnlyAndAllGenesisRoutes() public {
        for (uint256 i; i < 16; ++i) {
            _give(ALICE, 3000 + i, 1);
            _give(ALICE, 4000 + i, 1);
            (, uint256 cost,,,,,) = home.crops(SafeCast.toUint8(i));
            (,, uint16 base,,,,,) = seed.candidates(seed.candidateIndex(address(items), 3000 + i) - 1);
            assert(base == cost / 5);
        }
        for (uint256 i; i < 11; ++i) {
            _give(ALICE, 5000 + i, 1);
            _give(ALICE, 6000 + i, 1);
            (uint256 cost,,,,,,,) = wild.breeds(SafeCast.toUint8(i));
            (,, uint16 base,,,,,) = seed.candidates(seed.candidateIndex(address(items), 5000 + i) - 1);
            assert(base == cost / 5);
        }
        for (uint256 i; i < 7; ++i) {
            _give(ALICE, 7000 + i, 1);
        }
        assert(seed.candidateCount() == 61);
        _give(ALICE, 6000, 1);
        vm.startPrank(ALICE);
        items.safeTransferFrom(ALICE, BOB, 6000, 1, "");
        vm.stopPrank();
        assert(seed.candidateCount() == 61);
        vm.startPrank(address(home));
        vm.expectRevert(); // rejected ERC-1155 receipt also rolls threshold changes back
        items.issue(address(this), 6005, 100, Inventory.Route.Collect);
        vm.stopPrank();
        assert(items.issued(6005) == 1);
    }

    function testFutureItemsEnterOnlyAfterMint() public {
        reg.setGeneration(ITEM, 2);
        reg.setDesignCapacity(ITEM, 2);
        uint256 unused = reg.registerItem(2);
        uint256 id = reg.registerItem(2);
        assert(seed.candidateCount() == 0);
        _noCost(ITEM, 2, id, 3, 2, true);
        vm.startPrank(ALICE);
        ctrl.mint(ITEM, 2, id, 1);
        assert(seed.candidateCount() == 1 && seed.candidateIndex(address(home.items()), unused) == 0);
        Tavern.Request memory r = _requests()[0];
        assert(r.asset == address(home.items()) && r.item == id && r.reward / 1 ether == 140 && r.units == 1);
        seed.deliver(0, 0);
        vm.stopPrank();
        assert(home.items().balanceOf(ALICE, id) == 0 && seed.balanceOf(ALICE) == 1000 ether + r.reward);
        assert(seed.candidateCount() == 1);
    }

    function testDailyBoundariesAndReplay() public {
        _give(ALICE, 4000, 10);
        _give(ALICE, 7001, 10);
        _give(ALICE, 6001, 10);
        _give(BOB, 4000, 5);
        (uint256 day, uint256 next,, Tavern.Request[3] memory r) = seed.tavernBoard(ALICE);
        vm.roll(next - 1);
        uint256 supply = seed.totalSupply();
        uint256 paid;
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            seed.deliver(day, i);
            paid += r[i].reward;
            vm.expectRevert(Tavern.AlreadyDelivered.selector);
            seed.deliver(day, i);
        }
        vm.stopPrank();
        assert(seed.totalSupply() == supply + paid && seed.balanceOf(ALICE) == 1000 ether + paid);
        assert(_mask(ALICE) == 7 && _mask(BOB) == 0);
        vm.startPrank(BOB);
        seed.deliver(day, 0);
        vm.stopPrank();
        assert(_mask(BOB) == 1);
        vm.roll(next);
        assert(_mask(ALICE) == 0 && _mask(BOB) == 0);
        vm.startPrank(ALICE);
        vm.expectRevert(Tavern.InvalidRequest.selector);
        seed.deliver(day, 0);
        vm.expectRevert(Tavern.InvalidRequest.selector);
        seed.deliver(day + 1, 3);
        seed.deliver(day + 1, 0);
        vm.stopPrank();
        assert(_mask(ALICE) == 1);
    }

    function testSettlementRollbackAndAuthority() public {
        _give(BOB, 6000, 1);
        vm.expectRevert(Tavern.Inactive.selector);
        seed.deliver(0, 0);
        uint256 supply = seed.totalSupply();
        vm.startPrank(ALICE);
        vm.expectRevert();
        seed.deliver(0, 0); // no balance
        vm.stopPrank();
        assert(_mask(ALICE) == 0 && seed.totalSupply() == supply);
        assert(items.outflow(ALICE, 6000) == 0 && items.balanceOf(BOB, 6000) == 1);
        vm.startPrank(address(shop));
        vm.expectRevert(Tavern.NotInventory.selector);
        seed.recordIssue(7004, 1);
        vm.expectRevert(Inventory.NotIssuer.selector);
        items.burnForTavern(BOB, 6000, 1);
        vm.expectRevert(Seed.NotIssuer.selector);
        seed.grant(BOB);
        vm.stopPrank();
        assert(seed.candidateCount() == 1 && seed.totalSupply() == supply);
        _give(ALICE, 6000, 1);
        vm.startPrank(ALICE);
        seed.deliver(0, 0);
        vm.stopPrank();
        assert(_mask(ALICE) == 1 && items.balanceOf(ALICE, 6000) == 0);
    }

    function testClaimedToolBurnDoesNotResetEntitlement() public {
        Workshop station = wild.workshop();
        vm.startPrank(ALICE);
        station.claimTool(7002);
        assert(!home.items().isApprovedForAll(ALICE, address(seed)));
        seed.deliver(0, 0);
        vm.expectRevert();
        station.claimTool(7002);
        vm.stopPrank();
        assert(home.items().balanceOf(ALICE, 7002) == 0 && home.items().issued(7002) == 1);
    }

    function testHarvestAndDeliver() public {
        Marketplace market = Marketplace(vm.deployCode("Marketplace.sol:Marketplace", abi.encode(game)));
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.Farm, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        vm.startPrank(ALICE);
        for (uint8 i; i < 3; ++i) {
            home.equip(AssetRegistry.Kind(i), 0);
        }
        seed.approve(address(home), 5 ether);
        home.buy(3000, 1);
        uint256 duration = (uint256(home.duration(0, AssetRegistry.Climate.Plains)) * 90 + 104) / 105;
        uint256 clearDay = 100;
        while (home.weatherForDay(AssetRegistry.Climate.Plains, clearDay) != WorldClock.Weather.Clear) {
            ++clearDay;
        }
        uint256 mature = home.epochBlock() + clearDay * 900;
        vm.roll(mature - duration);
        home.plant(0, 0);
        vm.roll(mature - duration / 2);
        wild.workshop().claimTool(7002);
        wild.workshop().drawWater(7002);
        home.water(0);
        vm.roll(mature);
        wild.workshop().claimTool(7006);
        home.harvest(0);
        vm.stopPrank();
        assert(items.balanceOf(ALICE, 4000) == 3 && items.issued(4000) == 3);
        (uint256 day, uint256 end,, Tavern.Request[3] memory r) = seed.tavernBoard(ALICE);
        // Seed, watering can, sickle and wheat all count. Find a wheat request
        // when the board next samples from all four issued designs.
        assert(seed.candidateCount() == 4 && home.items().toolWear(ALICE, 7006, 0) == 1);
        uint8 slot;
        for (uint8 i; i < 32; ++i) {
            for (slot = 0; slot < 3 && r[slot].item != 4000; ++slot) {}
            if (slot < 3) break;
            vm.roll(end);
            (day, end,, r) = seed.tavernBoard(ALICE);
        }
        assert(slot < 3 && r[slot].item == 4000);
        uint256 supply = seed.totalSupply();
        uint256 reserved = seed.balanceOf(reserve);
        assert(reserved == 5 ether);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(market), true);
        market.list(address(items), 4000, 3, 1 ether, SafeCast.toUint64(end));
        assert(!items.isApprovedForAll(ALICE, address(seed)));
        seed.deliver(day, slot);
        vm.stopPrank();
        assert(market.status(1) == Marketplace.Status.Moved);
        assert(items.balanceOf(ALICE, 4000) == 3 - r[slot].units && items.issued(4000) == 3);
        assert(seed.balanceOf(reserve) == reserved && seed.totalSupply() == supply + r[slot].reward);
        assert(seed.balanceOf(ALICE) == 995 ether + r[slot].reward);
    }
}

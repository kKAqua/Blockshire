// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {InteractionChecks} from "./InteractionMetadata.t.sol";
import {TimeFixture} from "../world/GameTime.t.sol";
import {AnimalNFT} from "../../src/AnimalLife.sol";
import {Bestiary} from "../../src/Bestiary.sol";
import {RoundPolicy} from "../../src/RoundPolicy.sol";

contract RanchInteractionMetadataTest is TimeFixture, InteractionChecks {
    function testTamedPetEquipFarmZeroUnequipAndTransfer() public {
        _configureRound(100);
        _open();
        _stock(4000, 5);
        // Reduce only the harvest threshold. Use the real scout, meal and claim flow.
        Bestiary.Spawn memory rule = wild.habitat().spawnRule(1);
        rule.harvests = 0;
        wild.habitat().setSpawnRule(1, rule, wild.habitat().petRevision());
        vm.startPrank(ALICE);
        home.buy(3000, 1);
        home.plant(0, 0);
        seed.approve(address(wild.habitat()), 100 ether);
        logsVm.recordLogs();
        wild.habitat().repair(1, 100);
        uint256 farm = home.farmKey(ALICE);
        _updated(address(home.farms()), farm);
        _label(_decode(home.farms().tokenURI(farm)), "Route", "Repaired");
        source.answer(address(wild), wild.scout(), 0);
        source.answer(address(wild), wild.feed(), 0);
        uint256 pet = wild.claimPet();
        string memory initial = _decode(wild.tokenURI(pet));
        _label(initial, "Equipped", "No");
        _label(initial, "Species", "Sprout Slime");
        require(home.farmKey(ALICE) == 0 && wild.ownerOf(pet) == ALICE);

        logsVm.recordLogs();
        wild.habitat().setEquipped(pet, true);
        _updated(address(wild), pet);
        string memory equipped = _decode(wild.tokenURI(pet));
        _label(equipped, "Equipped", "Yes");
        _number(equipped, "Assigned Farm", 0);
        require(_equal(_image(initial), _image(equipped)), "equip changed pet cover");

        logsVm.recordLogs();
        wild.habitat().setEquipped(pet, false);
        _updated(address(wild), pet);
        require(_equal(initial, _decode(wild.tokenURI(pet))), "stale farm after unequip");

        wild.habitat().setEquipped(pet, true);
        logsVm.recordLogs();
        wild.transferFrom(ALICE, BOB, pet);
        _updated(address(wild), pet);
        vm.stopPrank();
        require(wild.ownerOf(pet) == BOB && wild.habitat().equipped(ALICE).length == 0);
        require(_equal(initial, _decode(wild.tokenURI(pet))), "stale assignment after transfer");
    }

    function _animal(AnimalNFT nft, uint256 id, uint256 pen, uint256 position, uint256 ready, uint256 fed)
        private view
    {
        string memory json = _decode(nft.tokenURI(id));
        _number(json, "Pen", pen);
        _number(json, "Position", position);
        _number(json, "Production ready (tick)", ready);
        _number(json, "Last meal (tick)", fed);
        _number(json, "Care stage", 0);
        require(_equal(_image(json), _image(_decode(items.uri(5000)))), "wrong breed cover");
    }

    function testFarmExpansionAndFeederFollowTheFarmToken() public {
        _configureRound(10);
        _open();
        uint256 farm = home.farmKey(ALICE);
        string memory initial = _decode(home.farms().tokenURI(farm));
        _number(initial, "Unlocked Plots", 1);
        _number(initial, "Unlocked Pens", 0);

        logsVm.recordLogs();
        _expandFarm(2, 1);
        _updated(address(home.farms()), farm);
        string memory expanded = _decode(home.farms().tokenURI(farm));
        _number(expanded, "Unlocked Plots", 2);
        _number(expanded, "Unlocked Pens", 1);
        _number(expanded, "Automatic Feeders", 0);

        vm.startPrank(ALICE);
        uint32 price = home.balanceRules().feederPrice();
        seed.approve(address(home.balanceRules()), uint256(price) * 1 ether);
        logsVm.recordLogs();
        home.balanceRules().unlockFeeder(0, price);
        _updated(address(home.farms()), farm);
        vm.stopPrank();
        string memory fed = _decode(home.farms().tokenURI(farm));
        _number(fed, "Automatic Feeders", 1);
        require(_equal(_image(initial), _image(fed)));

        _stock(4000, 2);
        vm.startPrank(ALICE);
        station.drawWater(7003);
        logsVm.recordLogs();
        station.fillTrough(0);
        _updated(address(home.farms()), farm);
        (uint256 level,) = station.trough(ALICE, 0);
        string memory filled = _decode(home.farms().tokenURI(farm));
        require(level > 0);
        _number(filled, "Pen 1 Recorded water", level);
        _number(filled, "Pen 1 Water record (tick)", home.gameTick());
        _number(filled, "Pen 1 Settled meals", 0);

        wild.buyAnimal(0);
        items.safeTransferFrom(ALICE, address(game.policy()), 5000, 1,
            abi.encode(uint8(0), uint8(0), game.maxLifespan(5000)));
        (, uint256 quote,) = home.balanceRules().feedStock(ALICE, 0);
        logsVm.recordLogs();
        items.safeTransferFrom(ALICE, address(home.balanceRules()), 4000, 2,
            abi.encode(uint8(0), quote, uint16(0), uint8(1)));
        _updated(address(home.farms()), farm);
        _number(_decode(home.farms().tokenURI(farm)), "Pen 1 Settled meals", 2);

        logsVm.recordLogs();
        home.balanceRules().withdrawFeed(0);
        _updated(address(home.farms()), farm);
        _number(_decode(home.farms().tokenURI(farm)), "Pen 1 Settled meals", 0);
        require(items.balanceOf(ALICE, 4000) == 2);
        vm.stopPrank();
    }

    function testLiveAnimalMealCollectWithdrawAndRestable() public {
        (RoundPolicy policy,) = _configureRound(10);
        _open();
        _expandFarm(1, 1);
        _stock(4000, 1);
        AnimalNFT nft = policy.animalNFT();
        uint256 start = clock.getBlockTimestamp();
        uint256 born = home.gameTick();
        vm.startPrank(ALICE);
        station.drawWater(7003);
        station.fillTrough(0);
        wild.buyAnimal(0);
        items.safeTransferFrom(ALICE, address(policy), 5000, 1,
            abi.encode(uint8(0), uint8(0), game.maxLifespan(5000)));
        uint256 id = policy.serialAt(ALICE, 0, 0);
        require(id != 0 && nft.ownerOf(id) == ALICE);
        _animal(nft, id, 1, 1, 0, born);

        // The care clock must move independently of the adoption tick.
        clock.warp(start + 2);
        uint256 fed = home.gameTick();
        require(fed > born);
        logsVm.recordLogs();
        wild.feedAnimalAt(0, 0);
        _updated(address(nft), id);
        (,, uint256 ready) = wild.animalAt(ALICE, 0, 0);
        require(ready == fed + 240 && items.balanceOf(ALICE, 4000) == 0);
        _animal(nft, id, 1, 1, ready, fed);

        clock.warp(start + 50);
        logsVm.recordLogs();
        wild.collectAt(0, 0);
        _updated(address(nft), id);
        _animal(nft, id, 1, 1, 0, fed);
        require(items.balanceOf(ALICE, 6000) > 0, "production not credited");

        logsVm.recordLogs();
        policy.withdrawAnimal(id);
        _updated(address(nft), id);
        _animal(nft, id, 0, 0, 0, fed);
        require(policy.serialAt(ALICE, 0, 0) == 0);

        logsVm.recordLogs();
        policy.restable(id, 0, 1);
        _updated(address(nft), id);
        _animal(nft, id, 1, 2, 0, fed);
        vm.stopPrank();
        require(policy.serialAt(ALICE, 0, 1) == id && nft.ownerOf(id) == ALICE);
    }
}

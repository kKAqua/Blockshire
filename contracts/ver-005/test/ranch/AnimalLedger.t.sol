// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721Metadata} from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Metadata.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {AnimalNFT} from "../../src/AnimalLife.sol";
import {AnimalLifecycleFixture, IAnimalPolicy} from "./AnimalLifecycle.t.sol";

contract AnimalMetadataTest is AnimalLifecycleFixture {
    using Strings for uint256;

    // Independent expectations from PlanFixture's plains chicken and the test clock.
    // The wallet must receive JSON numbers, including the original lifetime after edits.
    function _checkChicken(uint256 born, uint256 fed, uint256 stage, uint256 ready, uint256 place) private view {
        string memory json = string.concat(
            '{"name":"BlockShire Livestock #1","token_id":"1","description":"An individual animal in BlockShire.","image":"https://kkaqua.github.io/Blockshire/ver-005/nft/Farm/images/5000.png","attributes":[{"trait_type":"Token ID","value":"1"},',
            '{"trait_type":"Breed","value":0},',
            '{"trait_type":"Adopted at (tick)","value":', born.toString(), '},',
            '{"trait_type":"Maximum Lifespan (ticks)","value":6048000},',
            '{"trait_type":"Expires at (tick)","value":', (born + LIFE).toString(), '},',
            '{"trait_type":"Last meal (tick)","value":', fed.toString(), '},',
            '{"trait_type":"Care stage","value":', stage.toString(), '},'
        );
        json = string.concat(
            json,
            '{"trait_type":"Hunger (ticks)","value":9000},',
            '{"trait_type":"Production stop (ticks)","value":18000},',
            '{"trait_type":"Critical (ticks)","value":540000},',
            '{"trait_type":"Starvation (ticks)","value":1296000},',
            '{"trait_type":"Water per tick","value":3},',
            '{"trait_type":"Feed item ID","value":4000},',
            '{"trait_type":"Feed units","value":1},',
            '{"trait_type":"Production period (ticks)","value":240},'
        );
        json = string.concat(
            json,
            '{"trait_type":"Production ready (tick)","value":', ready.toString(), '},',
            '{"trait_type":"Pen","value":', place.toString(), '},',
            '{"trait_type":"Position","value":', place.toString(), '}]}'
        );
        string memory expected = string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
        string memory actual = IERC721Metadata(address(livestock)).tokenURI(1);
        assert(keccak256(bytes(actual)) == keccak256(bytes(expected)));
        assert(keccak256(bytes(actual)) == keccak256(bytes(AnimalNFT(address(livestock)).metadataJSON(1))));
        assert(!game.metadataDirectory(address(livestock)));
    }

    function testMetadataTracksMealsAndAgeAcrossApprovedTransferUntilRetirement() public {
        _prepareFarm(1);
        game.setImageURI(address(items), 5000, "https://kkaqua.github.io/Blockshire/ver-005/nft/Farm/images/5000.png");
        _ticks(11);
        uint256 born = home.gameTick();
        _adopt(0, LIFE);
        vm.expectRevert();
        game.setMetadataBaseURI(address(livestock), "https://kkaqua.github.io/Blockshire/ver-005/nft/Livestock/metadata/");
        _checkChicken(born, born, 0, 0, 1);

        policy.setMaxLifespan(5000, 1200, 0);
        _stock(4000, 1);
        _fill();
        _ticks(37);
        uint256 fed = home.gameTick();
        vm.startPrank(ALICE);
        wild.feedAnimalAt(0, 0);
        livestock.approve(BOB, 1);
        vm.stopPrank();
        _checkChicken(born, fed, 0, fed + 240, 1);
        vm.startPrank(BOB);
        vm.expectRevert();
        livestock.transferFrom(ALICE, BOB, 1);
        vm.stopPrank();
        assert(livestock.getApproved(1) == BOB && livestock.ownerOf(1) == ALICE);

        _ticks(240);
        vm.startPrank(ALICE);
        wild.collectAt(0, 0);
        policy.withdrawAnimal(1);
        vm.stopPrank();
        vm.startPrank(BOB);
        livestock.safeTransferFrom(ALICE, BOB, 1);
        vm.stopPrank();
        assert(livestock.getApproved(1) == address(0) && livestock.ownerOf(1) == BOB);
        _ticks(9000 - 240);
        _checkChicken(born, fed, 1, 0, 0);
        _ticks(STARVE - 9000);
        _checkChicken(born, fed, 4, 0, 0);
        assert(items.balanceOf(address(policy), 5000) == 1);

        vm.startPrank(BOB);
        seed.approve(address(policy), 2 ether);
        policy.disposeAnimal(1, 2 ether);
        vm.stopPrank();
        _assertRetired();
        vm.expectRevert();
        IERC721Metadata(address(livestock)).tokenURI(1);
        vm.expectRevert();
        AnimalNFT(address(livestock)).metadataJSON(1);
        vm.expectRevert();
        livestock.getApproved(1);
    }
}

contract AnimalLedgerTest is AnimalLifecycleFixture {
    // Only Alice and Bob hold assets in this scenario. Retired IDs leave holes in
    // liveCount. Uncollected dead animals still require their escrowed vouchers.
    function _ledger(uint256 retiredChickens, uint256 retiredCows) private view {
        uint256[2] memory outstanding;
        uint256 last = policy.liveCount();
        for (uint256 id = 1; id <= last; ++id) {
            IAnimalPolicy.View memory a = policy.animalView(id);
            if (a.owner == address(0)) continue;
            assert(livestock.ownerOf(id) == a.owner);
            if (a.slot != 3) assert(policy.serialAt(a.owner, a.slot, a.position) == id);
            ++outstanding[a.breed];
        }
        assert(last == retiredChickens + retiredCows + outstanding[0] + outstanding[1]);
        assert(livestock.balanceOf(ALICE) + livestock.balanceOf(BOB) == outstanding[0] + outstanding[1]);
        for (uint256 breed; breed < 2; ++breed) {
            uint256 token = 5000 + breed;
            uint256 retired = breed == 0 ? retiredChickens : retiredCows;
            uint256 held = items.balanceOf(ALICE, token) + items.balanceOf(BOB, token);
            assert(items.balanceOf(address(policy), token) == outstanding[breed]);
            assert(items.issued(token) == held + outstanding[breed] + retired);
        }
    }

    function testPerBreedEscrowSurvivesMarketSaleBuybackDeathAndNewAdoption() public {
        _prepareFarm(3);
        _ledger(0, 0);
        _adopt(0, LIFE);
        _adopt(1, LIFE);
        _ledger(0, 0);
        vm.startPrank(ALICE);
        policy.withdrawAnimal(1);
        shop.sellAnimalAt(1, 2, 10 ether, 0);
        vm.stopPrank();
        assert(policy.animalView(2).owner == address(0));
        _ledger(1, 0);

        policy.setMaxLifespan(5001, 1200, 0);
        vm.startPrank(ALICE);
        seed.approve(address(wild), 60 ether);
        wild.buyAnimalAtPrice(1, 60 ether);
        items.safeTransferFrom(ALICE, address(policy), 5001, 1, abi.encode(uint8(0), uint8(0), uint32(1200)));
        vm.stopPrank();
        assert(policy.serialAt(ALICE, 0, 0) == 3);
        _ledger(1, 0);
        uint256 nonce = _list();
        vm.startPrank(BOB);
        seed.approve(address(policy), 10 ether);
        policy.buyAnimal(1, nonce, 0, 10 ether, 1);
        vm.stopPrank();
        assert(livestock.ownerOf(1) == BOB);
        _ledger(1, 0);

        _ticks(1200);
        assert(policy.animalView(3).stage == 4 && policy.animalView(1).stage == 0);
        _ledger(1, 0);
        uint256 fee = wild.disposalFee(1);
        vm.startPrank(ALICE);
        seed.approve(address(policy), fee);
        policy.disposeAnimal(3, fee);
        vm.stopPrank();
        _ledger(1, 1);

        _adopt(0, LIFE);
        assert(policy.serialAt(ALICE, 0, 0) == 4 && items.issued(5000) == 3);
        _ledger(1, 1);
    }
}

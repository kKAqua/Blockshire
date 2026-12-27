// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721Metadata} from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Metadata.sol";
import {IERC4906} from "@openzeppelin/contracts/interfaces/IERC4906.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {EconomyFixture} from "../economy/Economy.t.sol";
import {InteractionChecks, InteractionVm} from "./InteractionMetadata.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Traits} from "../../src/Traits.sol";

contract TokenIdentityTest is EconomyFixture, InteractionChecks {
    function _checkId(address collection, uint256 id, string memory base) private view returns (string memory doc) {
        string memory number = Strings.toString(id);
        string memory uri = IERC721Metadata(collection).tokenURI(id);
        require(_equal(uri, game.metadataURI(collection, id)), "registry mismatch");
        doc = _decode(uri);
        require(_equal(logsVm.parseJsonString(doc, ".token_id"), number), "truncated token_id");
        _label(doc, "Token ID", number);
        if (bytes(base).length != 0) {
            require(_equal(logsVm.parseJsonString(doc, ".external_url"), string.concat(base, number, ".json")));
        }
    }

    function _twoUpdates(address a, uint256 first, address b, uint256 second) private {
        InteractionVm.Log[] memory events = logsVm.getRecordedLogs();
        bool seenA;
        bool seenB;
        for (uint256 i; i < events.length; ++i) {
            InteractionVm.Log memory row = events[i];
            if (row.emitter != a && row.emitter != b) continue;
            require(row.topics[0] != IERC4906.BatchMetadataUpdate.selector, "individual update used batch");
            if (row.topics[0] != IERC4906.MetadataUpdate.selector) continue;
            uint256 id = abi.decode(row.data, (uint256));
            if (row.emitter == a && id == first) seenA = true;
            else if (row.emitter == b && id == second) seenB = true;
            else revert("unrelated token notified");
        }
        require(seenA && seenB, "missing paired update");
    }

    function testIdenticalCharactersStayDistinctWithoutBaseAndAcrossSwitches() public {
        reg.setGeneration(CHARACTER, 2);
        reg.setDesignCapacity(CHARACTER, 1);
        Traits.Bonuses memory empty;
        reg.registerCharacter(2, 55, 1, empty);
        _noCost(CHARACTER, 2, 55, 2, 2, false);
        address nft = address(home.characters());
        vm.startPrank(ALICE);
        uint256 a = ctrl.mint(CHARACTER, 2, 55, 1);
        uint256 b = ctrl.mint(CHARACTER, 2, 55, 1);
        require(a == 13 && b == 14);
        string memory beforeB = home.characters().tokenURI(b);
        home.equip(AssetRegistry.Kind.Character, a);
        game.paidDraw().renameCharacter(a, "River9");
        require(_equal(beforeB, home.characters().tokenURI(b)));
        logsVm.recordLogs();
        home.equip(AssetRegistry.Kind.Character, b);
        _twoUpdates(nft, a, nft, b);
        game.paidDraw().renameCharacter(b, "River9");
        _label(_checkId(nft, b, ""), "Equipped", "Yes");
        logsVm.recordLogs();
        home.unequip(AssetRegistry.Kind.Character);
        _updated(nft, b);
        vm.stopPrank();

        string memory one = _checkId(nft, a, "");
        string memory two = _checkId(nft, b, "");
        _label(one, "Equipped", "No");
        _label(two, "Equipped", "No");
        _label(one, "Character Name", "River9");
        _label(two, "Character Name", "River9");
        require(!_equal(one, two), "same name merged identities");
        game.setBaseURI(nft, "ipfs://actors/");
        _checkId(nft, a, "ipfs://actors/");
        _checkId(nft, b, "ipfs://actors/");
        vm.startPrank(ALICE);
        logsVm.recordLogs();
        home.equip(AssetRegistry.Kind.Character, a);
        _updated(nft, a);
        logsVm.recordLogs();
        home.characters().transferFrom(ALICE, BOB, a);
        _updated(nft, a);
        vm.stopPrank();
        _label(_checkId(nft, a, "ipfs://actors/"), "Equipped", "No");
    }

    function testTwoHousesAndFarmsOfDesignZeroUpdateOnlyTheLinkedSerials() public {
        _openFarmFor(ALICE);
        _openFarmFor(BOB);
        address houses = address(home.houses());
        address farms = address(home.farms());
        uint256 second = 1 << 32;
        require(home.farmKey(ALICE) == 0 && home.farmKey(BOB) == second);
        game.setBaseURI(houses, "ipfs://houses/");
        game.setBaseURI(farms, "ipfs://farms/");
        string memory homeA = _checkId(houses, 0, "ipfs://houses/");
        string memory farmA = _checkId(farms, 0, "ipfs://farms/");
        _number(homeA, "Assigned Farm", 0);
        _number(farmA, "Assigned House", 0);
        string memory homeB = _checkId(houses, second, "ipfs://houses/");
        string memory farmB = _checkId(farms, second, "ipfs://farms/");
        _number(homeB, "Assigned Farm", second);
        _number(farmB, "Assigned House", second);
        require(_equal(_image(homeA), _image(homeB)) && _equal(_image(farmA), _image(farmB)));
        vm.startPrank(BOB);
        logsVm.recordLogs();
        home.farmRoster().clearHouse(second);
        _twoUpdates(houses, second, farms, second);
        _label(_checkId(houses, second, "ipfs://houses/"), "Equipped", "No");
        _label(_checkId(farms, second, "ipfs://farms/"), "Equipped", "Yes");
        logsVm.recordLogs();
        home.farmRoster().changeHouse(second, second);
        _twoUpdates(houses, second, farms, second);
        require(_equal(homeB, _decode(home.houses().tokenURI(second))));
        require(_equal(farmB, _decode(home.farms().tokenURI(second))));
        logsVm.recordLogs();
        home.farms().transferFrom(BOB, ALICE, second);
        _twoUpdates(houses, second, farms, second);
        vm.stopPrank();
        _label(_checkId(farms, second, "ipfs://farms/"), "Equipped", "No");
        _label(_checkId(houses, second, "ipfs://houses/"), "Equipped", "No");
        require(_equal(homeA, _decode(home.houses().tokenURI(0))));
        require(_equal(farmA, _decode(home.farms().tokenURI(0))));
    }

    function testSameWalletSameDesignSowOnSecondFarmThenChangeFocus() public {
        _openFarmFor(ALICE);
        _openFarmFor(BOB);
        uint256 second = 1 << 32;
        home.farmRoster().setLimits(3, 2);
        vm.startPrank(BOB);
        home.farms().transferFrom(BOB, ALICE, second);
        home.houses().transferFrom(BOB, ALICE, second);
        vm.stopPrank();
        address farms = address(home.farms());
        game.setBaseURI(farms, "https://example.org/farms/");
        vm.startPrank(ALICE);
        home.farmRoster().addWithHouse(second, second);
        string memory first = home.farms().tokenURI(0);
        home.farmRoster().select(second);
        seed.approve(address(home), type(uint256).max);
        home.buy(3000, 1);
        logsVm.recordLogs();
        home.plant(0, 0);
        _updated(farms, second);
        string memory planted = home.farms().tokenURI(second);
        home.farmRoster().select(0);
        vm.stopPrank();
        require(_equal(first, home.farms().tokenURI(0)), "first farm mutated");
        require(_equal(planted, home.farms().tokenURI(second)), "focus changed JSON");
        string memory json = _checkId(farms, second, "https://example.org/farms/");
        _number(json, "Plot 1 Crop ID", 4000);
        _number(json, "Occupied Plots", 1);
        _number(json, "Assigned House", second);
        _number(_decode(first), "Occupied Plots", 0);
        _number(_decode(first), "Assigned House", 0);
    }

    function testSamePetSpeciesSeparateIdentityAndAssignment() public {
        _openFarmFor(ALICE);
        reg.setGeneration(PET, 2);
        reg.setDesignCapacity(PET, 2);
        uint64 design = reg.registerPet(2, 1, 820);
        _noCost(PET, 2, design, 10, 0, false);
        game.setBaseURI(address(wild), "ipfs://pets/");
        vm.startPrank(ALICE);
        uint256 a = ctrl.mint(PET, 2, design, 1);
        uint256 b = ctrl.mint(PET, 2, design, 1);
        require(a != b && wild.traits(a).typeId == wild.traits(b).typeId);
        string memory other = _checkId(address(wild), b, "ipfs://pets/");
        logsVm.recordLogs();
        wild.habitat().setEquipped(a, true);
        _updated(address(wild), a);
        vm.stopPrank();
        string memory equipped = _checkId(address(wild), a, "ipfs://pets/");
        _label(equipped, "Equipped", "Yes");
        _number(equipped, "Assigned Farm", 0);
        _label(other, "Equipped", "No");
        require(_equal(other, _decode(wild.tokenURI(b))));
        game.setBaseURI(address(wild), "");
        _label(_checkId(address(wild), a, ""), "Equipped", "Yes");
    }
}

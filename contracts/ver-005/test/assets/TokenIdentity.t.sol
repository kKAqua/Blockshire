// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721Metadata} from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Metadata.sol";
import {IERC4906} from "@openzeppelin/contracts/interfaces/IERC4906.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {EconomyFixture} from "../economy/Economy.t.sol";
import {InteractionChecks, InteractionVm} from "./InteractionMetadata.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Traits} from "../../src/Traits.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Metadata} from "../../src/Metadata.sol";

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

contract StableMetadataTest is EconomyFixture, InteractionChecks {
    string private constant base = "https://metadata.example.org/farms/";

    function testSameDesignStablePathsAndLiveJSONAcrossInteractions() public {
        _openFarmFor(ALICE);
        _openFarmFor(BOB);
        address farms = address(home.farms());
        uint256 second = 1 << 32;
        game.setMetadataBaseURI(farms, base);
        require(game.metadataDirectory(farms) && _equal(game.baseURI(farms), base));
        require(_equal(home.farms().tokenURI(0), string.concat(base, "0.json")));
        string memory path = string.concat(base, "4294967296.json");
        require(_equal(home.farms().tokenURI(second), path));
        string memory first = game.metadataURI(farms, 0);
        _number(_decode(game.metadataURI(farms, second)), "Occupied Plots", 0);
        vm.startPrank(BOB);
        seed.approve(address(home), type(uint256).max);
        home.buy(3000, 1);
        logsVm.recordLogs();
        home.plant(0, 0);
        _updated(farms, second);
        vm.stopPrank();
        require(_equal(home.farms().tokenURI(second), path));
        require(_equal(game.metadataURI(farms, 0), first));
        string memory latest = _decode(game.metadataURI(farms, second));
        _number(latest, "Occupied Plots", 1);
        _label(latest, "Token ID", "4294967296");
        require(_equal(logsVm.parseJsonString(latest, ".token_id"), "4294967296"));
        game.setImageURI(farms, second, "ipfs://updated");
        require(_equal(_image(_decode(game.metadataURI(farms, second))), "ipfs://updated"));
        require(_equal(home.farms().tokenURI(second), path));
        vm.expectRevert();
        IERC721Metadata(farms).tokenURI(type(uint256).max);

        game.setBaseURI(farms, base);
        require(!game.metadataDirectory(farms));
        require(_equal(home.farms().tokenURI(second), game.metadataURI(farms, second)));
        require(_equal(logsVm.parseJsonString(_decode(home.farms().tokenURI(second)), ".external_url"), path));
        game.setMetadataBaseURI(farms, base);
        game.setMetadataBaseURI(farms, "");
        require(!game.metadataDirectory(farms) && bytes(game.baseURI(farms)).length == 0);
        require(_equal(home.farms().tokenURI(second), game.metadataURI(farms, second)));
    }

    function testCollectionIsolationCharactersHousesAndPets() public {
        _openFarmFor(ALICE);
        Genesis.Category kind = Genesis.Category.Character;
        (,,,,, uint256 character) = game.draws(game.requestOf(ALICE, kind));
        game.setMetadataBaseURI(address(home.characters()), "https://example.org/actors/");
        require(_equal(home.characters().tokenURI(character),
            string.concat("https://example.org/actors/", Strings.toString(character), ".json")));
        game.setMetadataBaseURI(address(home.houses()), "https://example.org/houses/");
        require(_equal(home.houses().tokenURI(0), "https://example.org/houses/0.json"));
        require(_equal(home.farms().tokenURI(0), game.metadataURI(address(home.farms()), 0)));
        reg.setGeneration(PET, 2);
        reg.setDesignCapacity(PET, 2);
        uint64 design = reg.registerPet(2, 1, 820);
        _noCost(PET, 2, design, 10, 0, false);
        game.setMetadataBaseURI(address(wild), "https://example.org/pets/");
        vm.startPrank(ALICE);
        uint256 pet = ctrl.mint(PET, 2, design, 1);
        string memory path = string.concat("https://example.org/pets/", Strings.toString(pet), ".json");
        require(_equal(wild.tokenURI(pet), path));
        logsVm.recordLogs();
        wild.habitat().setEquipped(pet, true);
        _updated(address(wild), pet);
        vm.stopPrank();
        require(_equal(wild.tokenURI(pet), path));
        _label(_decode(game.metadataURI(address(wild), pet)), "Equipped", "Yes");
    }

    function testStableInventoryPathsAndURIEvent() public {
        game.setMetadataBaseURI(address(home.farmGoods()), "https://example.org/goods/");
        require(_equal(home.farmGoods().uri(3000),
            "https://example.org/goods/0000000000000000000000000000000000000000000000000000000000000bb8.json"));
        address tools = address(home.items());
        game.setMetadataBaseURI(tools, "https://example.org/tools/");
        string memory path = "https://example.org/tools/0000000000000000000000000000000000000000000000000000000000001b5a.json";
        require(_equal(home.items().uri(7002), path));
        logsVm.recordLogs();
        game.setImageURI(tools, 7002, "ipfs://new-can");
        InteractionVm.Log[] memory events = logsVm.getRecordedLogs();
        bool found;
        for (uint256 i; i < events.length; ++i) {
            InteractionVm.Log memory row = events[i];
            if (row.emitter == tools && row.topics[0] == keccak256("URI(string,uint256)") &&
                row.topics[1] == bytes32(uint256(7002))) found = _equal(abi.decode(row.data, (string)), path);
        }
        require(found && _equal(home.items().uri(7002), path));
        require(_equal(_image(_decode(game.metadataURI(tools, 7002))), "ipfs://new-can"));
    }

    function testOnlyOwnerCanEnableValidCollectionDirectories() public {
        address nft = address(home.farms());
        vm.startPrank(ALICE);
        vm.expectRevert();
        game.setMetadataBaseURI(nft, base);
        vm.stopPrank();
        vm.expectRevert(Metadata.UnknownCollection.selector);
        game.setMetadataBaseURI(address(this), base);
        string[7] memory bad = ["http://bad/", "https://", "ipfs://", "ipfs://bad", "ipfs://a b/", 'https://a"/', "https://a\\/"];
        for (uint256 i; i < bad.length; ++i) {
            vm.expectRevert(Metadata.InvalidImage.selector);
            game.setMetadataBaseURI(nft, bad[i]);
        }
        bytes memory uri = new bytes(512);
        for (uint256 i; i < uri.length; ++i) uri[i] = "a";
        bytes memory start = bytes("https://example.org/");
        for (uint256 i; i < start.length; ++i) uri[i] = start[i];
        uri[511] = "/";
        game.setMetadataBaseURI(nft, string(uri));
        vm.expectRevert(Metadata.InvalidImage.selector);
        game.setMetadataBaseURI(nft, string.concat(string(uri), "/"));
    }
}

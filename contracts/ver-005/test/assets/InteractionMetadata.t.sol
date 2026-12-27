// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmScenario} from "../FarmScenario.sol";
import {EconomyFixture} from "../economy/Economy.t.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Genesis} from "../../src/Genesis.sol";
import {AnimalAppraisal} from "../../src/AnimalAppraisal.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Furniture} from "../../src/Furniture.sol";
import {Apparel} from "../../src/Apparel.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface PortraitPool { function wardrobe() external view returns (Apparel); }

interface InteractionVm {
    function readFileBinary(string calldata path) external view returns (bytes memory);
    struct Log { bytes32[] topics; bytes data; address emitter; }
    function recordLogs() external;
    function mockCall(address callee, bytes calldata data, bytes calldata result) external;
    function getRecordedLogs() external returns (Log[] memory);
    function parseJsonString(string calldata json, string calldata key) external pure returns (string memory);
    function parseJsonUint(string calldata json, string calldata key) external pure returns (uint256);
}

abstract contract InteractionChecks {
    InteractionVm internal constant logsVm = InteractionVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function _equal(string memory x, string memory y) internal pure returns (bool) {
        return keccak256(bytes(x)) == keccak256(bytes(y));
    }

    function _updated(address nft, uint256 id) internal {
        InteractionVm.Log[] memory logs = logsVm.getRecordedLogs();
        for (uint256 i; i < logs.length; ++i) {
            InteractionVm.Log memory entry = logs[i];
            if (entry.emitter == nft && entry.topics.length == 1 &&
                entry.topics[0] == keccak256("MetadataUpdate(uint256)") &&
                abi.decode(entry.data, (uint256)) == id) return;
        }
        revert("wrong or missing token update");
    }

    // Decode the public entry point, so malformed JSON or a missing field fails the test.
    function _decode(string memory uri) internal pure returns (string memory) {
        bytes memory src = bytes(uri);
        bytes memory prefix = bytes("data:application/json;base64,");
        for (uint256 i; i < prefix.length; ++i) require(src[i] == prefix[i]);
        uint256 n = src.length - prefix.length;
        require(n > 0 && n % 4 == 0);
        uint256 size = n / 4 * 3;
        if (src[src.length-1] == "=") --size;
        if (src[src.length-2] == "=") --size;
        bytes memory out = new bytes(size);
        uint256 acc;
        uint256 bits;
        uint256 pos;
        for (uint256 i = prefix.length; i < src.length && src[i] != "="; ++i) {
            uint256 c = uint8(src[i]);
            if (c >= 65 && c <= 90) c -= 65;
            else if (c >= 97 && c <= 122) c -= 71;
            else if (c >= 48 && c <= 57) c += 4;
            else if (c == 43) c = 62;
            else if (c == 47) c = 63;
            else revert("bad base64");
            acc = (acc << 6) | c;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out[pos++] = bytes1(uint8(acc >> bits));
            }
        }
        require(pos == size);
        return string(out);
    }

    function _fieldPath(string memory json, string memory field) private pure returns (string memory) {
        for (uint256 i; i < 80; ++i) {
            string memory base = string.concat(".attributes[", Strings.toString(i), "].");
            if (_equal(logsVm.parseJsonString(json, string.concat(base, "trait_type")), field)) {
                return string.concat(base, "value");
            }
        }
        revert("missing attribute");
    }

    function _number(string memory json, string memory name, uint256 value) internal pure {
        require(logsVm.parseJsonUint(json, _fieldPath(json, name)) == value, name);
    }

    function _label(string memory json, string memory name, string memory value) internal pure {
        require(_equal(logsVm.parseJsonString(json, _fieldPath(json, name)), value), name);
    }

    function _image(string memory json) internal pure returns (string memory) {
        return logsVm.parseJsonString(json, ".image");
    }
}

contract FarmInteractionMetadataTest is FarmScenario, InteractionChecks {
    function _fieldSnapshot(uint256 id, uint256 revision, uint256 planted, uint256 harvests, string memory image)
        private view
    {
        string memory json = _decode(home.farms().tokenURI(id));
        _number(json, "Farm Revision", revision);
        _number(json, "Occupied Plots", planted);
        _number(json, "Harvests", harvests);
        if (planted != 0) {
            (Homestead.Bed memory row,) = home.inspect(ALICE, 0);
            _number(json, "Plot 1 Crop ID", 4000 + uint256(row.crop));
            _number(json, "Plot 1 Planted (tick)", row.plantedAt);
            _number(json, "Plot 1 Hydrated (tick)", row.hydratedAt);
            _number(json, "Plot 1 Watered", revision >= 2 ? 1 : 0);
            require(row.watered == (revision >= 2));
            _number(json, "Plot 1 Fertilized", revision >= 3 ? 1 : 0);
            _number(json, "Plot 1 Harvests Left", row.harvestsLeft);
        }
        require(_equal(_image(json), image), "season or crop changed cover");
        require(home.farmRevision(id) == revision && home.plantedOn(id) == planted);
        require(home.harvests(ALICE, id) == harvests);
    }

    function _adminLog(address token, string memory signature) private returns (InteractionVm.Log memory) {
        InteractionVm.Log[] memory logs = logsVm.getRecordedLogs();
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter == token && logs[i].topics[0] == keccak256(bytes(signature))) return logs[i];
        }
        revert("missing URI event");
    }

    function testEveryItemEffectUpdatesTraitsUriAndEventInOneCall() public {
        string[3] memory effects = ["Fertilizer credit", "Feed credit", "First watering"];
        for (uint256 id = 7000; id <= 7002; ++id) {
            string memory before = home.items().uri(id);
            uint16 next = home.talentLogic().effectBps(id) == 0 ? 750 : 0;
            logsVm.recordLogs();
            home.talentLogic().setEffectBps(id, next, home.talentLogic().itemRevision());
            InteractionVm.Log memory update = _adminLog(address(home.items()), "URI(string,uint256)");
            require(update.topics[1] == bytes32(id));
            string memory afterUpdate = home.items().uri(id);
            require(!_equal(before, afterUpdate));
            require(_equal(abi.decode(update.data, (string)), afterUpdate));
            require(home.items().traits(id).bonusBps == next);
            string memory json = _decode(afterUpdate);
            _number(json, "Bonus (bps)", next);
            _label(json, "Effect", effects[id - 7000]);
            require(_equal(_image(json), _image(_decode(before))));
        }
    }

    function testAdminEditsRefreshOnlyTheAffectedERC1155Type() public {
        string memory seed = home.farmGoods().uri(3000);
        string memory untouched = home.farmGoods().uri(3001);
        logsVm.recordLogs();
        home.farmRoster().setRegrowth(0, 3, 9000);
        InteractionVm.Log memory update = _adminLog(address(home.farmGoods()), "URI(string,uint256)");
        require(update.topics[1] == bytes32(uint256(3000)));
        require(_equal(abi.decode(update.data, (string)), home.farmGoods().uri(3000)));
        require(keccak256(bytes(seed)) != keccak256(bytes(home.farmGoods().uri(3000))));
        require(_equal(untouched, home.farmGoods().uri(3001)));

        string memory tool = home.items().uri(7006);
        logsVm.recordLogs();
        home.talentLogic().setDurability(7006, 500, home.talentLogic().itemRevision());
        update = _adminLog(address(home.items()), "URI(string,uint256)");
        require(update.topics[1] == bytes32(uint256(7006)));
        require(_equal(abi.decode(update.data, (string)), home.items().uri(7006)));
        require(keccak256(bytes(tool)) != keccak256(bytes(home.items().uri(7006))));

        AnimalAppraisal notifier = home.animalAppraisal();
        address target = address(home.items());
        vm.startPrank(ALICE);
        vm.expectRevert();
        notifier.refresh(2, 0);
        vm.expectRevert();
        game.publishMetadata(target, 7006);
        vm.stopPrank();
    }

    function testWateringUpdatesThePublicJsonWithoutChangingTheCover() public {
        vm.roll(home.epochBlock() + 2 * home.BLOCKS_PER_DAY());
        uint256 id = home.farmKey(ALICE);
        address farm = address(home.farms());
        string memory base = "https://meta.example.org/ver-005/nft/Farms/metadata/";
        vm.expectRevert();
        game.setMetadataBaseURI(farm, base);
        _sow(ALICE, 0, 0);
        require(_equal(home.farms().tokenURI(id), game.metadataURI(farm,id)));
        string memory beforeCare = _decode(home.farms().tokenURI(id));
        _number(beforeCare, "Plot 1 Watered", 0);
        vm.startPrank(ALICE);
        logsVm.recordLogs();
        home.water(0);
        _updated(farm, id);
        vm.stopPrank();
        (Homestead.Bed memory bed,) = home.inspect(ALICE,0);
        string memory afterCare = _decode(home.farms().tokenURI(id));
        _number(afterCare, "Plot 1 Watered", 1);
        _number(afterCare, "Plot 1 Hydrated (tick)", bed.hydratedAt);
        require(_equal(home.farms().tokenURI(id), game.metadataURI(farm,id)));
        require(_equal(_image(beforeCare),_image(afterCare)));
    }

    function testSowWaterFertilizeAndHarvestRefreshJustThisFarm() public {
        // The baseline alternates clear and rainy days. Start on a clear day.
        vm.roll(home.epochBlock() + 2 * home.BLOCKS_PER_DAY());
        uint256 id = home.farmKey(ALICE);
        string memory cover = _image(_decode(home.farms().tokenURI(id)));
        uint256 other = home.farmKey(BOB);
        string memory untouched = home.farms().tokenURI(other);
        vm.startPrank(address(home));
        home.items().issue(ALICE, 7000, 1, Inventory.Route.Craft);
        vm.stopPrank();
        _fieldSnapshot(id, 0, 0, 0, cover);

        logsVm.recordLogs();
        _sow(ALICE, 0, 0);
        _updated(address(home.farms()), id);
        _fieldSnapshot(id, 1, 1, 0, cover);

        vm.startPrank(ALICE);
        logsVm.recordLogs();
        home.water(0);
        _updated(address(home.farms()), id);
        _fieldSnapshot(id, 2, 1, 0, cover);
        (Homestead.Bed memory bed,) = home.inspect(ALICE, 0);
        require(bed.watered && !bed.fertilized);
        string memory beforeRevert = home.farms().tokenURI(id);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        require(_equal(beforeRevert, home.farms().tokenURI(id)), "rejected care changed token");

        logsVm.recordLogs();
        home.fertilize(0);
        _updated(address(home.farms()), id);
        _fieldSnapshot(id, 3, 1, 0, cover);
        (bed,) = home.inspect(ALICE, 0);
        require(bed.fertilized && home.items().balanceOf(ALICE, 7000) == 0);
        require(_equal(untouched, home.farms().tokenURI(other)), "different token affected");

        vm.roll(vm.getBlockNumber() + bed.clock.duration);
        logsVm.recordLogs();
        home.harvest(0);
        _updated(address(home.farms()), id);
        _fieldSnapshot(id, 4, 0, 1, cover);
        require(home.farmGoods().balanceOf(ALICE, 4000) > 0);
        vm.stopPrank();
    }
}

contract HomeInteractionMetadataTest is EconomyFixture, InteractionChecks {
    Furniture private room;
    Apparel private closet;
    uint256 private setupGas;
    event log_named_uint(string key, uint256 value);

    function _beforeOpen() internal override {
        _configureRound(1);
        room = Furniture(vm.deployCode("Furniture.sol:Furniture", abi.encode(address(game.houses()), address(game))));
        address pool = vm.deployCode("WishingPool.sol:WishingPool", abi.encode(game, room));
        closet = PortraitPool(pool).wardrobe();
        bytes memory packed = logsVm.readFileBinary("test/portrait-data/atlas.bin");
        vm.startPrank(ALICE);
        vm.expectRevert();
        closet.installPortraits(packed);
        vm.stopPrank();
        vm.expectRevert();
        closet.installPortraits(hex"00");
        uint256 gasBefore = gasleft();
        closet.installPortraits(packed);
        setupGas = gasBefore - gasleft();
        require(closet.portraits().ready());
        game.bindWishingPool(pool);
        require(game.characters().wardrobe() == address(closet));
    }

    function testFirstEquipAndRenameKeepThePortraitWhileEyeColorChangesIt() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        address nft = address(game.characters());
        string memory initial = _decode(game.characters().tokenURI(0));
        _label(initial, "Ever Equipped", "No");
        vm.startPrank(ALICE);
        logsVm.recordLogs();
        home.equip(AssetRegistry.Kind.Character, 0);
        _updated(nft, 0);
        _label(_decode(game.characters().tokenURI(0)), "Ever Equipped", "Yes");

        logsVm.recordLogs();
        game.paidDraw().renameCharacter(0, "Aqua42");
        _updated(nft, 0);
        string memory named = _decode(game.characters().tokenURI(0));
        require(_equal(logsVm.parseJsonString(named, ".name"), "Aqua42"));
        _label(named, "Character Name", "Aqua42");
        require(_equal(_image(initial), _image(named)));
        _number(named, "Renames Remaining", 0);

        Apparel.Look memory look = closet.look(0);
        look.iris = look.iris == 3 ? 2 : 3;
        logsVm.recordLogs();
        closet.save(0, look, closet.revision(0));
        _updated(nft, 0);
        string memory changed = _decode(game.characters().tokenURI(0));
        _label(changed, "Eye Color", look.iris == 3 ? "Sapphire" : "Olive");
        require(!_equal(_image(initial), _image(changed)), "iris did not change portrait");
        vm.stopPrank();
    }

    // Execution only, excluding transaction base cost, calldata and rollup data fees.
    // The inventory reads here may be warm. This is a regression sample, not a wallet quote.
    function testPortraitReadAndSaveCosts() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        closet.mint(ALICE, 2, 1);
        vm.startPrank(ALICE);
        Apparel.Look memory look = closet.look(0);
        look.outfit = 2;
        uint256 version = closet.revision(0);
        uint256 beforeSave = gasleft();
        closet.save(0, look, version);
        uint256 saved = beforeSave - gasleft();
        uint256 beforeRead = gasleft();
        string memory data = game.characters().tokenURI(0);
        uint256 read = beforeRead - gasleft();
        vm.stopPrank();
        require(bytes(data).length > 0 && closet.look(0).outfit == 2);
        emit log_named_uint("Studio atlas installation (execution gas)", setupGas);
        emit log_named_uint("Farmer to Overalls (execution gas)", saved);
        emit log_named_uint("Character tokenURI (read gas)", read);
        emit log_named_uint("Character tokenURI (bytes)", bytes(data).length);
    }

    function testStudioFramesMatchInstalledRenderer() public {
        bytes memory packed = logsVm.readFileBinary("test/portrait-data/atlas.bin");
        vm.expectRevert();
        closet.installPortraits(packed);
        bytes memory rows = logsVm.readFileBinary("test/portrait-data/frames.bin");
        require(rows.length == 27 * 40);
        for (uint256 i; i < rows.length; i += 40) {
            bytes32 expected;
            assembly ("memory-safe") { expected := mload(add(add(rows,40),i)) }
            uint24 dye = uint24(uint8(rows[i+4])) << 16 | uint24(uint8(rows[i+5])) << 8 | uint8(rows[i+6]);
            string memory uri = closet.portraits().image(uint8(rows[i]),uint8(rows[i+1]),uint8(rows[i+2]),
                uint8(rows[i+3]),dye,uint8(rows[i+7]));
            require(sha256(bytes(uri)) == expected, Strings.toString(i/40));
        }
    }

    function testPublicPortraitFollowsVisibleSlotsOnly() public {
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        address nft = address(home.characters());
        vm.expectRevert();
        game.setMetadataBaseURI(nft, "https://example.org/metadata/");
        vm.expectRevert();
        game.setImageURI(nft, 0, "https://kkaqua.github.io/Blockshire/static.png");
        require(_equal(home.characters().tokenURI(0), game.metadataURI(nft,0)));
        string memory first = _image(_decode(home.characters().tokenURI(0)));
        require(sha256(bytes(first)) == 0x55546ebee4a371922692cb910da604352b90446fa102708f96d3d4e870d3ab68);
        uint256 starterCopies = closet.balanceOf(ALICE, 3);
        closet.mint(ALICE, 2, 1);
        vm.startPrank(ALICE);
        Apparel.Look memory look = closet.look(0);
        look.outfit = 2;
        logsVm.recordLogs();
        closet.save(0, look, closet.revision(0));
        _updated(nft, 0);
        string memory changed = _decode(home.characters().tokenURI(0));
        _label(changed,"Outfit","Overalls");
        string memory overalls = _image(changed);
        require(sha256(bytes(overalls)) == 0x912d36efaa5c30dc109562b0def3745349709bffb4a34077a4e91bf46f6918be);
        look.bindOutfit = false;
        closet.save(0, look, closet.revision(0));
        string memory unbound = _decode(home.characters().tokenURI(0));
        _label(unbound, "Outfit Bound", "No");
        require(_equal(_image(unbound), overalls));
        look.dye = 0x43ed12;
        closet.save(0, look, closet.revision(0));
        string memory dyed = _decode(home.characters().tokenURI(0));
        _label(dyed,"Hair Color","#43ed12");
        require(!_equal(_image(dyed),overalls));
        look.outfit = 3;
        look.dye = 0x8d4d36;
        closet.save(0, look, closet.revision(0));
        string memory same = _decode(home.characters().tokenURI(0));
        _label(same, "Outfit", "Farmer");
        _label(same, "Outfit Bound", "No");
        require(_equal(_image(same), first));
        require(closet.balanceOf(ALICE, 3) == starterCopies && closet.worn(ALICE, 3) == 1);
        vm.stopPrank();
    }

    function testBothShopsExposeOnlyInlineTypes() public {
        string memory clothes = closet.uri(2);
        string memory decor = room.uri(1002);
        vm.expectRevert();
        game.setMetadataBaseURI(address(closet), "https://example.org/Apparel/");
        vm.expectRevert();
        game.setMetadataBaseURI(address(room), "https://example.org/Furniture/");
        require(_equal(closet.metadataJSON(2),clothes) && _equal(room.metadataJSON(1002),decor));
        _label(_decode(clothes),"Design ID","2");
        _label(_decode(decor),"Design ID","1002");
        vm.expectRevert();
        closet.uri(12);
        vm.expectRevert();
        game.setBaseURI(address(room), "ipfs://unrelated/");
        vm.expectRevert();
        game.setMetadataBaseURI(address(this), "https://example.org/unrelated/");
        vm.expectRevert();
        game.setImageURI(address(closet), 2, "ipfs://disallowed");
        game.setMetadataBaseURI(address(closet), "");
        game.setMetadataBaseURI(address(room), "");
        require(_equal(closet.uri(2),clothes) && _equal(room.uri(1002),decor));
    }

    function testHouseFurnitureBindingAndTransferUpdateTheHouseOnly() public {
        // A policy-bound world requires the founder reservation before its house.
        _draw(ALICE, Genesis.Category.Character, 0);
        _draw(ALICE, Genesis.Category.House, 0);
        uint256 id = home.houses().tokensOf(ALICE)[0];
        address nft = address(home.houses());
        string memory initial = _decode(home.houses().tokenURI(id));
        _number(initial, "Interior Revision", 1);
        _number(initial, "Furniture Count", 2);
        _number(initial, "Bound Furniture", 2);
        _label(initial, "Bed", "Yes");
        string memory typeUri = room.uri(1002);

        (uint256 version, uint32[] memory props) = room.layout(id);
        props[1] &= 0x7fffffff;
        vm.startPrank(ALICE);
        logsVm.recordLogs();
        room.arrange(id, props, version);
        _updated(nft, id);
        string memory changed = _decode(home.houses().tokenURI(id));
        _number(changed, "Interior Revision", 2);
        _number(changed, "Furniture Count", 2);
        _number(changed, "Bound Furniture", 1);

        logsVm.recordLogs();
        home.houses().transferFrom(ALICE, BOB, id);
        _updated(nft, id);
        vm.stopPrank();
        string memory sold = _decode(home.houses().tokenURI(id));
        _number(sold, "Interior Revision", 3);
        _number(sold, "Furniture Count", 1);
        _number(sold, "Bound Furniture", 1);
        require(_equal(_image(initial), _image(sold)), "interior changed cover");
        require(room.balanceOf(ALICE, 1002) == 1 && room.balanceOf(BOB, 1002) == 0);
        require(_equal(room.uri(1002), typeUri), "personal state leaked into shared SKU");
    }
}

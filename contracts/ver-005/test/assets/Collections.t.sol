// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Examples} from "../PlanFixture.sol";

import {AttributeRegistry} from "../../src/AttributeRegistry.sol";

import {FarmScenario} from "../FarmScenario.sol";
import {Genesis} from "../../src/Genesis.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Metadata} from "../../src/Metadata.sol";
import {Traits} from "../../src/Traits.sol";

import {InteractionChecks} from "../assets/InteractionMetadata.t.sol";

contract CollectionsTest is FarmScenario, InteractionChecks {
    AssetRegistry.Kind private constant HOUSE = AssetRegistry.Kind.House;
    AssetRegistry.Kind private constant FARM = AssetRegistry.Kind.Farm;

    function _eq(string memory a, string memory b) private pure returns (bool) {
        return keccak256(bytes(a)) == keccak256(bytes(b));
    }

    function testZeroIsValidInBothCollectionsAndApprovalsAreIndependent() public {
        assert(address(home.houses()) != address(home.farms()));
        vm.startPrank(ALICE);
        uint256 request = game.requestDraw(Genesis.Category.House);
        source.deliver(game, request, 0);
        game.claim(Genesis.Category.House);
        home.equip(HOUSE, 0);
        home.houses().setApprovalForAll(BOB, true);
        assert(!home.farms().isApprovedForAll(ALICE, BOB));
        home.houses().safeTransferFrom(ALICE, BOB, 0);
        (,,, uint256 farm, bool hasHouse, bool hasFarm) = home.equipped(ALICE);
        assert(!hasHouse && hasFarm && farm == 0);
        home.unequip(FARM);
        home.buy(3000, 1);
        vm.expectRevert(Homestead.NoFarm.selector);
        home.plant(0, 0);
        home.equip(FARM, 0);
        home.plant(0, 0);
        vm.stopPrank();
    }

    function testTwoHundredNewDesignsDoNotSpendSupplyOrOverlapFarmRegistry() public {
        _houses();
        home.openSeries(HOUSE, address(this), 200);
        for (uint256 i; i < 200; ++i) {
            assert(home.registerProperty(HOUSE, 2, AssetRegistry.Climate.None) == i + 3);
        }
        assert(home.nextPropertyId(FARM) == 3 && home.nextPropertyId(HOUSE) == 203);
        uint256 first = home.issueProperty(ALICE, HOUSE, 202);
        assert(first == 3 && home.houses().designOf(first) == 202);
        home.issueProperty(BOB, HOUSE, 202);
        vm.expectRevert(AttributeRegistry.IncompleteGeneration.selector);
        home.openSeries(HOUSE, address(this), 1);
        for (uint256 i = 3; i < 202; ++i) {
            home.issueProperty(BOB, HOUSE, i);
        }
        AttributeRegistry.Edition memory e = game.attributes().edition(Traits.Category.House, 2);
        assert(e.registered == 200 && e.completed == 200 && e.totalMints == 201);
        home.openSeries(FARM, address(this), 10);
        assert(home.registerProperty(FARM, 2, AssetRegistry.Climate.Highlands) == 3);
        home.openSeries(HOUSE, address(this), 1);
        assert(home.registerProperty(HOUSE, 3, AssetRegistry.Climate.None) == 203);
        uint256 next = home.issueProperty(ALICE, HOUSE, 203);
        assert(next == 204 && home.houses().designOf(next) == 203);
        home.issueProperty(BOB, FARM, 3);
        assert(_eq(home.houses().traits(0).generationLabel, "Genesis"));
        assert(_eq(home.houses().traits(first).generationLabel, "2"));
        assert(_eq(home.houses().traits(next).generationLabel, "3"));
        assert(_eq(game.generationLabel(11), "11") && _eq(game.generationLabel(22), "22"));
        assert(home.farms().traits(3).climate == 3 && home.houses().traits(3).climate == 0);
    }

    function testOnlyAdminCanSwitchDisplayAndRestoreFallback() public {
        address farms = address(home.farms());
        string memory beforeURI = home.farms().tokenURI(0);
        vm.startPrank(BOB);
        vm.expectRevert();
        game.setBaseURI(farms, "https://example.invalid/");
        vm.stopPrank();
        vm.expectRevert(Metadata.UnknownCollection.selector);
        game.setBaseURI(BOB, "ipfs://bad/");
        vm.expectRevert(Metadata.InvalidImage.selector);
        game.setBaseURI(farms, "https://example.invalid/no-slash");
        game.setBaseURI(farms, "ipfs://root/");
        assert(
            _eq(
                logsVm.parseJsonString(_decode(home.farms().tokenURI(0)), ".external_url"), "ipfs://root/0.json"
            )
        );
        assert(_eq(game.baseURI(address(home.houses())), ""));
        string memory beforeItem = home.items().uri(7000);
        game.setBaseURI(address(home.items()), "ipfs://items/");
        assert(
            _eq(
                logsVm.parseJsonString(_decode(home.items().uri(7000)), ".external_url"),
                "ipfs://items/0000000000000000000000000000000000000000000000000000000000001b58.json"
            )
        );
        assert(home.items().traits(7000).bonusBps == 2000);
        assert(home.farms().traits(0).climate == 1);
        game.setBaseURI(farms, "");
        assert(_eq(home.farms().tokenURI(0), beforeURI));
        game.setBaseURI(address(home.items()), "");
        assert(_eq(home.items().uri(7000), beforeItem));
    }

    function testUnknownTokenNeverGetsDisplayOrStats() public {
        address items = address(home.items());
        game.setBaseURI(items, "https://example.invalid/");
        vm.expectRevert(Metadata.UnknownType.selector);
        game.metadataURI(items, 3016);
        address farms = address(home.farms());
        vm.expectRevert();
        game.assetTraits(farms, 3);
        address character = address(home.characters());
        vm.expectRevert();
        game.assetTraits(character, 0);
    }

    function testLaterCharacterUsesItsRegisteredDesign() public {
        _founders();
        home.openSeries(AssetRegistry.Kind.Character, address(this), 2);
        game.attributes().registerCharacter(2, 7, 7, Examples.genesis(7));
        uint256 id = home.issueCharacter(ALICE, 2, 7);
        Traits.Data memory data = home.characters().traits(id);
        assert(id == 13 && data.variant == 7 && data.effect == Traits.Effect.CoastGrowth && data.bonusBps == 1200);
        vm.startPrank(ALICE);
        home.equip(AssetRegistry.Kind.Character, id);
        (uint256 plains,,,,) = home.activeEffects(ALICE);
        assert(plains == 10000);
        home.characters().transferFrom(ALICE, CAROL, id);
        vm.stopPrank();
        vm.startPrank(CAROL);
        home.equip(AssetRegistry.Kind.Character, id);
        (uint256 coast,,,,) = home.activeEffects(CAROL);
        assert(coast == 11200 && _eq(home.characters().traits(id).generationLabel, "2"));
        vm.stopPrank();
    }
}

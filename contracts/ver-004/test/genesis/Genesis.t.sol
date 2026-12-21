// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Examples} from "../PlanFixture.sol";

import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Admission, Treasury} from "../../src/Admission.sol";
import {GenesisIssued, GenesisCharacters, PropertyCollection, Seed} from "../../src/GenesisAssets.sol";
import {MockDollar, MockSource} from "../Fixtures.sol";

interface Vm {
    function etch(address target, bytes calldata code) external;
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
    function startPrank(address) external;
    function stopPrank() external;
    function expectRevert(bytes4) external;
    function expectRevert(bytes calldata) external;
}

contract ShortPayment is MockDollar {
    constructor() MockDollar("SHORT") {}

    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        return super.transferFrom(from, to, amount - 1);
    }
}

contract Receiver is IERC721Receiver {
    bool public accepting;

    function accept() external {
        accepting = true;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external view returns (bytes4) {
        require(accepting, "Delivery refused");
        return IERC721Receiver.onERC721Received.selector;
    }
}

contract GenesisTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Genesis private game;
    MockSource private source;
    MockDollar private dollar;
    Treasury private treasury;
    Seed private seed;
    GenesisCharacters private characters;
    PropertyCollection private houses;
    PropertyCollection private farms;
    address private constant ALICE = address(0xA11CE);
    Genesis.Category private constant CHARACTER = Genesis.Category.Character;
    Genesis.Category private constant HOUSE = Genesis.Category.House;
    Genesis.Category private constant FARM = Genesis.Category.Farm;

    function setUp() public {
        source = MockSource(vm.deployCode("Fixtures.sol:MockSource", ""));
        game = Genesis(vm.deployCode("Fixtures.sol:FixtureGenesis", abi.encode(address(this), source)));
        Examples.load(game);
        Homestead home = Homestead(
            vm.deployCode("Homestead.sol:Homestead", abi.encode(address(this), game.seed(), game.treasury(), game))
        );
        game.linkHomestead(home);
        dollar = new MockDollar("MockUSDC");
        game.setPrice(dollar, 1e6);
        treasury = game.treasury();
        seed = game.seed();
        characters = game.characters();
        houses = game.houses();
        farms = game.farms();
    }

    function _approve(address player, MockDollar token) private {
        token.faucet(player, 2e6);
        vm.startPrank(player);
        token.approve(address(game), 2e6);
        vm.stopPrank();
    }

    function _join(address player) private {
        _approve(player, dollar);
        vm.startPrank(player);
        game.activate(dollar, 1e6, 1);
        vm.stopPrank();
    }

    function testActivationOnlyLocksAStarterQuote() public {
        assert(game.status(ALICE, CHARACTER) == Genesis.State.Locked);
        _join(ALICE);
        assert(game.active(ALICE) && game.seatsLeft() == 13);
        for (uint8 i; i < 3; ++i) {
            assert(game.status(ALICE, Genesis.Category(i)) == Genesis.State.Available);
        }
        vm.startPrank(ALICE);
        vm.expectRevert(Admission.AlreadyActive.selector);
        game.activate(dollar, 1e6, 1);
        vm.stopPrank();
        assert(dollar.balanceOf(address(treasury)) == 1e6);
        assert(seed.balanceOf(ALICE) == 0 && game.paidDraw().grantAmount(ALICE) == 1_000 ether);
        assert(seed.totalSupply() == 160_000 ether && seed.availableReserve() == 160_000 ether);
    }

    function testApprovalDoesNotReserveLastSeat() public {
        for (uint160 i = 100; i < 112; ++i) {
            _join(address(i));
        }
        _approve(ALICE, dollar);
        assert(game.seatsLeft() == 13);
        _join(address(112));
        vm.startPrank(ALICE);

        game.activate(dollar, 1e6, 1);
        vm.stopPrank();
        assert(game.active(ALICE) && seed.balanceOf(ALICE) == 0);
        assert(game.status(ALICE, CHARACTER) == Genesis.State.Available);
        assert(dollar.balanceOf(ALICE) == 1e6);
        assert(game.assigned() == 0 && game.seatsLeft() == 13);
        assert(seed.totalSupply() == 160_000 ether && seed.availableReserve() == 160_000 ether);
    }

    function testStaleQuoteAndDisabledToken() public {
        _approve(ALICE, dollar);
        game.setPrice(dollar, 0);
        vm.startPrank(ALICE);
        vm.expectRevert(Admission.UnsupportedToken.selector);
        game.activate(dollar, 1e6, 1);
        vm.stopPrank();
        game.setPrice(dollar, 1e6);
        vm.startPrank(ALICE);
        vm.expectRevert(Admission.StaleQuote.selector);
        game.activate(dollar, 1e6, 1);
        vm.expectRevert(Admission.StaleQuote.selector);
        game.activate(dollar, 2e6, 3);
        game.activate(dollar, 1e6, 3);
        vm.stopPrank();
        assert(game.admitted() == 1);
    }

    function testMissingApprovalRollsBackReservation() public {
        dollar.faucet(ALICE, 1e6);
        vm.startPrank(ALICE);
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, address(game), 0, 1e6));
        game.activate(dollar, 1e6, 1);
        vm.stopPrank();
        assert(!game.active(ALICE) && game.admitted() == 0 && seed.totalSupply() == 160_000 ether && seed.availableReserve() == 160_000 ether);
    }

    function testInsufficientReceiptRollsBackEverything() public {
        // Emulate an upgrade of the already registered external token, keeping its address.
        ShortPayment replacement = new ShortPayment();
        vm.etch(address(dollar), address(replacement).code);
        ShortPayment token = ShortPayment(address(dollar));
        _approve(ALICE, token);
        vm.startPrank(ALICE);
        vm.expectRevert(Admission.IncorrectReceipt.selector);
        game.activate(token, 1e6, 1);
        vm.stopPrank();
        assert(token.balanceOf(address(treasury)) == 0 && token.balanceOf(ALICE) == 2e6);
        assert(game.seatsLeft() == 13 && !game.active(ALICE));
        assert(seed.totalSupply() == 160_000 ether && seed.availableReserve() == 160_000 ether && game.status(ALICE, HOUSE) == Genesis.State.Locked);
    }

    function testPrivileges() public {
        _join(ALICE);
        bytes memory denied = abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, ALICE);
        vm.startPrank(ALICE);
        vm.expectRevert(denied);
        game.setPrice(dollar, 1);
        vm.expectRevert(denied);
        treasury.withdraw(dollar, ALICE, 1e6);
        vm.expectRevert(GenesisIssued.NotIssuer.selector);
        seed.grant(ALICE);
        vm.expectRevert(GenesisIssued.NotIssuer.selector);
        characters.mint(ALICE, 0);
        vm.expectRevert(GenesisIssued.NotIssuer.selector);
        houses.mint(ALICE, 0);
        vm.stopPrank();
        treasury.withdraw(dollar, ALICE, 1e6);
        assert(dollar.balanceOf(ALICE) == 2e6);
    }

    function testRejectedAndDuplicateRequests() public {
        vm.startPrank(ALICE);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestDraw(HOUSE);
        vm.stopPrank();
        _join(ALICE);
        vm.startPrank(ALICE);
        uint256 id = game.requestDraw(HOUSE);
        vm.expectRevert(Genesis.Unavailable.selector);
        game.requestDraw(HOUSE);
        vm.expectRevert(Genesis.NotReady.selector);
        game.claim(HOUSE);
        vm.expectRevert(Genesis.UnauthorizedSource.selector);
        game.fulfill(id, 0);
        source.deliver(game, id, 95);
        vm.expectRevert(Genesis.InvalidCallback.selector);
        source.deliver(game, id, 0);
        game.claim(HOUSE);
        vm.expectRevert(Genesis.NotReady.selector);
        game.claim(HOUSE);
        vm.stopPrank();
        assert(houses.ownerOf(2) == ALICE);
    }

    function testReceiverRetryKeepsFounderZero() public {
        Receiver recipient = new Receiver();
        _join(address(recipient));
        vm.startPrank(address(recipient));
        uint256 id = game.requestDraw(CHARACTER);
        source.deliver(game, id, 0);
        game.settleCharacters();
        vm.expectRevert(abi.encodeWithSignature("Error(string)", "Delivery refused"));
        game.claim(CHARACTER);
        assert(game.status(address(recipient), CHARACTER) == Genesis.State.Fulfilled);
        recipient.accept();
        game.claim(CHARACTER);
        vm.stopPrank();
        assert(characters.ownerOf(0) == address(recipient));
        assert(game.assigned() == 1);
    }

    function testFuzzReverseCallbacksAssignThirteenUniqueFounders(uint256 entropy) public {
        for (uint160 i = 1; i <= 13; ++i) {
            address player = address(100 + i);
            _join(player);
            vm.startPrank(player);
            assert(game.requestDraw(CHARACTER) == i);
            vm.stopPrank();
        }
        for (uint256 id = 13; id > 1; --id) {
            source.deliver(game, id, uint256(keccak256(abi.encode(entropy, id))));
        }
        game.settleCharacters();
        assert(game.assigned() == 0);
        source.deliver(game, 1, entropy);
        game.settleCharacters();
        assert(game.assigned() == 13);
        for (uint160 i = 1; i <= 13; ++i) {
            address player = address(100 + i);
            vm.startPrank(player);
            game.claim(CHARACTER);
            vm.stopPrank();
            assert(characters.balanceOf(player) == 1);
        }
        assert(characters.ownerOf(entropy % 13) == address(101));
        for (uint256 id; id < 13; ++id) {
            (uint256 generation, uint256 race) = characters.identity(id);
            assert(generation == 1 && race == id);
        }
    }

    function testPropertyBoundaries() public {
        uint256[10] memory rolls = [uint256(0), 33, 34, 66, 67, 69, 70, 94, 95, 99];
        for (uint160 i; i < 10; ++i) {
            address player = address(100 + i);
            _join(player);
            vm.startPrank(player);
            source.deliver(game, game.requestDraw(HOUSE), rolls[i]);
            source.deliver(game, game.requestDraw(FARM), rolls[i]);
            game.claim(HOUSE);
            game.claim(FARM);
            vm.stopPrank();
            assert(houses.designOf(houses.tokenOfOwnerByIndex(player, 0)) == (i < 6 ? 0 : (i < 8 ? 1 : 2)));
            assert(farms.designOf(farms.tokenOfOwnerByIndex(player, 0)) == (i < 2 ? 0 : (i < 4 ? 1 : 2)));
        }
    }
}

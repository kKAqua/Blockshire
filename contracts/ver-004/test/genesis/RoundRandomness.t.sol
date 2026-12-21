// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {RoundRandomness} from "../../src/testnet/RoundRandomness.sol";
import {TestDollar} from "../../src/testnet/TestDollar.sol";
import {LocalWrapper} from "../LocalWrapper.sol";

interface RoundVM {
    function deal(address target, uint256 value) external;
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
    function warp(uint256 timestamp) external;
    function expectEmit(bool, bool, bool, bool, address) external;
    function expectRevert() external;
    function expectRevert(bytes4 reason) external;
    function prank(address sender) external;
    function chainId(uint256 chain) external;
}

contract RoundClient {
    RoundRandomness public immutable source;
    uint256 public calls;
    uint256 public word;
    uint256 public lastId;
    bool public reject;

    constructor(RoundRandomness relay) {
        source = relay;
    }

    function setReject(bool value) external {
        reject = value;
    }

    function request(uint256 id) external {
        source.request(id);
    }

    function fulfill(uint256 id, uint256 value) external {
        require(msg.sender == address(source) && !reject);
        ++calls;
        lastId = id;
        word = value;
    }
}

contract RoundRandomnessTest {
    RoundVM constant vm = RoundVM(address(uint160(uint256(keccak256("hevm cheat code")))));
    LocalWrapper wrapper;
    RoundRandomness relay;
    address factory;
    RoundClient game;
    RoundClient pets;
    bytes32 constant ROUND = keccak256("design-001");
    address constant player = address(1234);

    receive() external payable {}

    function setUp() public {
        wrapper = new LocalWrapper();
        factory = vm.deployCode("RoundFactory.sol:RoundFactory", abi.encode(vm.deployCode("FarmBalance.sol:BalanceFactory", abi.encode(vm.deployCode("FarmSupport.sol:FarmSupport", abi.encode(vm.deployCode("EstateFactory.sol:EstateFactory", "")))))));
        relay = new RoundRandomness(address(wrapper), ROUND, 1 gwei, factory);
        require(relay.roundFactory() == factory);
        game = new RoundClient(relay);
        pets = new RoundClient(relay);
        relay.bind(address(game), address(pets));
        vm.deal(address(relay), 10 gwei);
    }

    function testSameLocalIdOutOfOrderAndZeroWord() public {
        game.request(1);
        pets.request(1);
        require(relay.outstanding() == 2);
        require(relay.vrfId(address(game), 1) == 1 && relay.vrfId(address(pets), 1) == 2);
        wrapper.answer(2, 777);
        require(relay.outstanding() == 1);
        require(game.calls() == 0 && pets.word() == 777 && pets.lastId() == 1);
        wrapper.answer(1, 0);
        require(relay.outstanding() == 0);
        require(game.calls() == 1 && game.word() == 0 && game.lastId() == 1);
        require(address(relay).balance == 8 gwei);
    }

    function testStaleAlertDoesNotReplaceResultOrResetDeadline() public {
        vm.warp(10_000);
        game.request(7);
        uint256 deadline = 10_000 + relay.STALE_AFTER();
        vm.warp(deadline - 1);
        game.request(7);
        require(!relay.stale(1) && relay.outstanding() == 1 && relay.requestedAt(1) == 10_000);
        vm.expectRevert(RoundRandomness.NotReady.selector);
        relay.alertStale(1);
        vm.warp(deadline);
        require(relay.stale(1) && !relay.stale(2));
        vm.prank(player);
        vm.expectEmit(true, true, true, true, address(relay));
        emit RoundRandomness.Stale(1, RoundRandomness.State.Pending);
        relay.alertStale(1);
        vm.expectRevert(RoundRandomness.NotReady.selector);
        relay.alertStale(1);
        game.setReject(true);
        wrapper.answer(1, 0);
        require(relay.stale(1) && relay.outstanding() == 1 && !relay.deliver(1));
        game.setReject(false);
        vm.prank(player);
        require(relay.deliver(1));
        require(game.calls() == 1 && game.word() == 0 && !relay.stale(1));
        require(relay.outstanding() == 0 && wrapper.count() == 1 && address(relay).balance == 9 gwei);
    }

    function testReserveStatusAndLowBalanceDoNotBlockPaidRequests() public {
        (uint256 balance, uint256 atCap) = relay.reserveStatus();
        require(balance == 10 gwei && atCap == 10);
        relay.refund(9 gwei);
        vm.expectEmit(true, true, true, true, address(relay));
        emit RoundRandomness.LowReserve(0);
        pets.request(1);
        (balance, atCap) = relay.reserveStatus();
        require(balance == 0 && atCap == 0);
        vm.expectRevert(RoundRandomness.OverBudget.selector);
        game.request(1);
        require(relay.outstanding() == 1 && relay.requestedAt(2) == 0);
        wrapper.answer(1, 12);
        require(relay.outstanding() == 0 && pets.word() == 12);
    }

    function testRetryDeliversStoredWordOnceWithoutAnotherFee() public {
        game.setReject(true);
        game.request(7);
        game.request(7);
        wrapper.answer(1, 42);
        (address who, RoundRandomness.State state, uint256 id, uint256 word) = relay.requests(1);
        require(who == address(game) && state == RoundRandomness.State.Ready && word == 42 && id == 7);
        require(!relay.deliver(1));
        game.setReject(false);
        vm.prank(player);
        require(relay.deliver(1));
        game.request(7);
        require(game.calls() == 1 && game.word() == 42 && game.lastId() == 7);
        require(wrapper.count() == 1 && address(relay).balance == 9 gwei);
        vm.expectRevert(RoundRandomness.NotReady.selector);
        relay.deliver(1);
    }

    function testOnlyAuthenticatedWrapperCanAnswerAndReplayIgnored() public {
        pets.request(8);
        uint256[] memory words = new uint256[](1);
        words[0] = 10;
        vm.expectRevert();
        relay.rawFulfillRandomWords(1, words);
        vm.expectRevert(RoundRandomness.NotReady.selector);
        relay.deliver(1);
        wrapper.answer(1, 9);
        vm.prank(address(wrapper));
        relay.rawFulfillRandomWords(1, words);
        require(pets.calls() == 1 && pets.word() == 9);
    }

    function testFundingAndBindingPermissions() public {
        vm.expectRevert(RoundRandomness.UnknownConsumer.selector);
        relay.request(1);
        vm.expectRevert(RoundRandomness.InvalidSetup.selector);
        relay.bind(address(pets), address(game));
        vm.expectRevert();
        vm.prank(player);
        relay.refund(1);
        pets.request(1);
        relay.refund(9 gwei);
        require(address(relay).balance == 0);
        wrapper.answer(1, 33);
        require(pets.word() == 33);
        vm.expectRevert(RoundRandomness.OverBudget.selector);
        game.request(1);
        require(relay.vrfId(address(game), 1) == 0);
    }

    function testFeeCapAndCrossRoundBinding() public {
        RoundRandomness other = new RoundRandomness(address(wrapper), keccak256("design-002"), 1, factory);
        RoundClient a = new RoundClient(other);
        RoundClient b = new RoundClient(other);
        vm.expectRevert(RoundRandomness.InvalidSetup.selector);
        other.bind(address(a), address(pets));
        vm.expectRevert();
        vm.prank(player);
        other.bind(address(a), address(b));
        other.bind(address(a), address(b));
        vm.deal(address(other), 1 ether);
        vm.expectRevert(RoundRandomness.OverBudget.selector);
        a.request(1);
        require(wrapper.count() == 0 && other.vrfId(address(a), 1) == 0);
    }

    function testTwoRoundsDoNotShareResults() public {
        RoundRandomness other = new RoundRandomness(address(wrapper), keccak256("design-002"), 1 gwei, factory);
        RoundClient a = new RoundClient(other);
        RoundClient b = new RoundClient(other);
        other.bind(address(a), address(b));
        vm.deal(address(other), 2 gwei);
        game.request(4);
        a.request(4);
        wrapper.answer(2, 10);
        wrapper.answer(1, 20);
        require(game.word() == 20 && a.word() == 10 && relay.roundId() != other.roundId());
    }

    function testNetworkGuards() public {
        vm.chainId(84532);
        vm.expectRevert(TestDollar.TestNetworksOnly.selector);
        new TestDollar();
        vm.expectRevert(RoundRandomness.InvalidNetwork.selector);
        new RoundRandomness(address(wrapper), ROUND, 1 gwei, factory);
        vm.expectRevert();
        new LocalWrapper();
        vm.chainId(1);
        vm.expectRevert(TestDollar.TestNetworksOnly.selector);
        new TestDollar();
        vm.expectRevert(RoundRandomness.InvalidNetwork.selector);
        new RoundRandomness(address(wrapper), ROUND, 1 gwei, factory);
    }

    function testFaucetPerWalletTokenAndRound() public {
        TestDollar a = new TestDollar();
        TestDollar b = new TestDollar();
        TestDollar c = new TestDollar();
        a.faucet();
        vm.expectRevert(TestDollar.AlreadyClaimed.selector);
        a.faucet();
        vm.prank(player);
        a.faucet();
        b.faucet();
        c.faucet();
        require(a.decimals() == 6 && a.totalSupply() == 2_000e6 && a.balanceOf(player) == 1_000e6);
        require(b.balanceOf(address(this)) == 1_000e6 && c.balanceOf(address(this)) == 1_000e6);
    }
}


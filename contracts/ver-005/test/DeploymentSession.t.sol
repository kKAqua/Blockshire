// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {DeploymentSession} from "../src/DeploymentSession.sol";

interface SessionVm {
    function chainId(uint256 chain) external;
    function deal(address who, uint256 amount) external;
    function warp(uint256 timestamp) external;
    function prank(address sender) external;
    function expectRevert(bytes4 reason) external;
    function expectEmit(bool, bool, bool, bool, address) external;
    function getNonce(address who) external view returns (uint64);
    function computeCreateAddress(address who, uint256 nonce) external pure returns (address);
}

contract SessionGasAccount {
    bool public blocked;
    bool public reject;

    receive() external payable { require(!reject); }

    function rejectPayment() external { reject = true; }

    function reenter(DeploymentSession session) external {
        try session.execute(session.cursor(), address(0), "") { revert(); }
        catch (bytes memory reason) { blocked = bytes4(reason) == DeploymentSession.Forbidden.selector; }
    }
}

contract SetupMock {
    address public owner;
    address public pendingOwner;
    address public immutable seed;
    address public immutable treasury;
    address public immutable attributes;
    address public immutable store;
    bytes4 public lastCall;
    uint8 public fault;
    SessionGasAccount public callback;

    constructor(address a, address b, address c, address d) {
        owner = msg.sender;
        seed = a;
        treasury = b;
        attributes = c;
        store = d;
    }

    function plan() external view returns (address) { return seed; }
    function setFault(uint8 f) external { fault = f; }
    function setCallback(SessionGasAccount p) external { callback = p; }
    receive() external payable { require(fault == 0); }
    fallback() external {
        require(fault != 3);
        lastCall = msg.sig;
        if (address(callback) != address(0)) callback.reenter(DeploymentSession(msg.sender));
    }
    function finishSetup() external {
        if (fault != 1) owner = DeploymentSession(msg.sender).admin();
        if (fault == 2) pendingOwner = address(1);
    }
}

contract PolicyMock {
    address public immutable seed;
    address public immutable store;
    bool public initialized;
    constructor(address s, address m) { seed = s; store = m; }
    function initialize() external { initialized = true; }
}

contract DeploymentSessionTest {
    SessionVm constant vm = SessionVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 constant FUND = 0.0039 ether;
    uint256 constant GAS = 0.005 ether;
    SessionGasAccount payer;
    DeploymentSession session;
    SetupMock plan;
    SetupMock token;
    SetupMock vault;
    SetupMock registry;
    address constant STORE = address(0xCC);
    address[25] targets;
    bytes[25] payloads;
    address[25] actual;
    bytes32[] hashes;
    event Step(uint8 indexed index, address indexed target);

    receive() external payable {}

    function setUp() public {
        vm.deal(address(this), 5 ether);
        payer = new SessionGasAccount();
        vm.deal(address(payer), 1 ether); // A prior test transfer must not break creation.
        plan = new SetupMock(address(0), address(0), address(0), address(0));
        token = new SetupMock(address(plan), address(0), address(0), address(0));
        vault = new SetupMock(address(0), address(0), address(0), address(0));
        registry = new SetupMock(address(0), address(0), address(0), address(0));
        address expected = _self();
        uint8[13] memory creates = [uint8(0),1,2,3,4,5,8,9,13,14,17,22,23];
        for (uint8 k; k < creates.length; ++k) {
            uint8 i = creates[k];
            actual[i] = vm.computeCreateAddress(expected, k + 1);
            payloads[i] = bytes.concat(type(SetupMock).creationCode,
                abi.encode(address(token), address(vault), address(registry), STORE));
        }
        payloads[8] = type(SetupMock).creationCode;
        payloads[17] = type(PolicyMock).creationCode;
        address g = actual[5];
        _call(6, g, abi.encodeWithSelector(0x134ed8e1, bytes32(uint256(123))));
        actual[6] = address(plan);
        _call(7, g, abi.encodeWithSignature("finalizeGenesis(bytes32)", bytes32(uint256(123))));
        _call(10, g, abi.encodeWithSignature("linkHomestead(address)", actual[8]));
        _call(11, actual[8], abi.encodeWithSignature("linkWildlife(address)", actual[9]));
        _call(12, actual[4], abi.encodeWithSignature("bind(address,address)", g, actual[9]));
        _call(15, address(registry), abi.encodeWithSignature("bindEconomy(address)", actual[14]));
        _call(16, g, abi.encodeWithSignature("configureRound(address,address)", address(1), address(2)));
        _call(18, g, abi.encodeWithSignature("bindMonetary(address)", actual[17]));
        actual[18] = address(token);
        _call(19, actual[17], abi.encodeWithSignature("initialize()"));
        _call(20, actual[4], "");
        _call(21, g, abi.encodeWithSignature("setPrice(address,uint256)", address(12), 1e6));
        _call(24, g, abi.encodeWithSignature("bindWishingPool(address)", actual[23]));
        for (uint8 i; i < 25; ++i) hashes.push(_hash(i));
    }

    function _call(uint8 i, address target, bytes memory data) private {
        targets[i] = target;
        actual[i] = target;
        payloads[i] = data;
    }

    function _hash(uint8 i) private view returns (bytes32) {
        return keccak256(abi.encode(i, targets[i], keccak256(payloads[i])));
    }

    function _self() private view returns (address) {
        return vm.computeCreateAddress(address(this), vm.getNonce(address(this)));
    }

    function _open() private {
        session = new DeploymentSession{value:FUND + GAS}(_self(), address(payer), hashes, FUND);
    }

    function _run(uint8 i) private {
        vm.prank(address(payer));
        assert(session.execute(i, targets[i], payloads[i]) == actual[i]);
    }

    function _until(uint8 end) private {
        for (uint8 i = session.cursor(); i < end; ++i) _run(i);
    }

    function _reject(uint8 i, bytes4 reason) private {
        vm.prank(address(payer));
        vm.expectRevert(reason);
        session.execute(i, targets[i], payloads[i]);
    }

    function testSessionPlanTransfersBudgetOnceAndHandsOffAllRoles() public {
        vm.chainId(84532);
        _open();
        assert(session.admin() == address(this) && session.gasPayer() == address(payer));
        assert(session.funding() == FUND && session.expiresAt() == block.timestamp + 7 days);
        assert(address(session).balance == FUND && address(payer).balance == 1 ether + GAS);
        for (uint8 i; i < 25; ++i) {
            assert(session.commitments(i) == _hash(i));
            vm.expectEmit(true, true, false, true, address(session));
            emit Step(i, actual[i]);
            _run(i);
            assert(session.cursor() == i + 1);
            assert(actual[4].balance == (i < 20 ? 0 : FUND));
            assert(address(session).balance == (i < 20 ? FUND : 0));
        }
        assert(plan.lastCall() == 0x134ed8e1 && token.lastCall() == bytes4(keccak256("bindMonetary(address)")));
        SetupMock home = SetupMock(payable(actual[8]));
        assert(home.seed() == address(session) && home.treasury() == address(token));
        assert(home.attributes() == address(vault) && home.store() == actual[5]);
        PolicyMock policy = PolicyMock(actual[17]);
        assert(policy.seed() == address(token) && policy.store() == STORE && policy.initialized());
        assert(home.owner() == address(this) && vault.owner() == address(this));
        assert(SetupMock(payable(actual[5])).owner() == address(this));
        assert(SetupMock(payable(actual[4])).owner() == address(this));
        _reject(24, DeploymentSession.InvalidStep.selector);
        vm.expectRevert(DeploymentSession.InvalidStep.selector);
        vm.prank(address(payer));
        session.execute(25, address(0), "");
    }

    function testRejectsNetworkNonceAndInvalidPlans() public {
        vm.chainId(1);
        vm.expectRevert(DeploymentSession.InvalidSession.selector);
        _open();
        vm.chainId(31337);
        vm.expectRevert(DeploymentSession.InvalidSession.selector);
        new DeploymentSession{value:FUND + GAS}(address(1), address(payer), hashes, FUND);
        hashes[9] = 0;
        vm.expectRevert(DeploymentSession.InvalidPlan.selector);
        _open();
        hashes.pop();
        vm.expectRevert(DeploymentSession.InvalidPlan.selector);
        _open();
    }

    function testRejectsWrongPayerOrFunding() public {
        address[3] memory bad = [address(0),address(this),_self()];
        for (uint256 i; i < 3; ++i) {
            vm.expectRevert(DeploymentSession.InvalidSession.selector);
            new DeploymentSession{value:FUND + GAS}(_self(), i == 2 ? _self() : bad[i], hashes, FUND);
        }
        uint256[4] memory reserved = [uint256(0),0.05 ether + 1,FUND,FUND];
        uint256[4] memory sent = [uint256(GAS),0.05 ether + 1 + GAS,FUND,FUND + 0.05 ether + 1];
        for (uint256 i; i < 4; ++i) {
            vm.expectRevert(DeploymentSession.InvalidSession.selector);
            new DeploymentSession{value:sent[i]}(_self(), address(payer), hashes, reserved[i]);
        }
        payer.rejectPayment();
        vm.expectRevert(DeploymentSession.ExecutionFailed.selector);
        _open();
    }

    function testNoSkippedReplayedOrUncommittedSteps() public {
        _open();
        vm.expectRevert(DeploymentSession.Forbidden.selector);
        session.execute(0, targets[0], payloads[0]);
        _reject(1, DeploymentSession.InvalidStep.selector);
        vm.prank(address(payer));
        vm.expectRevert(DeploymentSession.InvalidPlan.selector);
        session.execute(0, address(123), payloads[0]);
        vm.prank(address(payer));
        vm.expectRevert(DeploymentSession.InvalidPlan.selector);
        session.execute(0, address(0), bytes.concat(payloads[0], hex"00"));
        _run(0);
        _reject(0, DeploymentSession.InvalidStep.selector);
        assert(session.cursor() == 1);
    }

    function testEvenCommittedCallsCannotRedirectFunding() public {
        targets[20] = address(payer);
        hashes[20] = _hash(20);
        _open();
        _until(20);
        _reject(20, DeploymentSession.InvalidTarget.selector);
        assert(address(session).balance == FUND && session.cursor() == 20);
    }

    function testCannotUseWrongMethodOrUnrelatedPlanContract() public {
        payloads[6] = abi.encodeWithSignature("transferOwnership(address)", address(payer));
        hashes[6] = _hash(6);
        _open();
        _until(6);
        _reject(6, DeploymentSession.InvalidTarget.selector);
    }

    function testReentryByGasPayerDuringCallIsBlocked() public {
        _open();
        plan.setCallback(payer);
        _until(7);
        assert(payer.blocked() && session.cursor() == 7);
    }

    function testRefundOnlyBeforeFundingAndAfterDeadline() public {
        _open();
        _until(20);
        vm.warp(session.expiresAt() - 1);
        vm.expectRevert(DeploymentSession.RefundUnavailable.selector);
        session.refundUnusedFunding();
        vm.warp(session.expiresAt());
        _reject(20, DeploymentSession.InvalidStep.selector);
        vm.prank(address(payer));
        vm.expectRevert(DeploymentSession.Forbidden.selector);
        session.refundUnusedFunding();
        uint256 before = address(this).balance;
        session.refundUnusedFunding();
        assert(session.refunded() && address(this).balance == before + FUND && address(session).balance == 0);
        vm.expectRevert(DeploymentSession.RefundUnavailable.selector);
        session.refundUnusedFunding();
    }

    function testRejectedFundingDoesNotAdvanceOrPayTwice() public {
        _open();
        _until(20);
        SetupMock relay = SetupMock(payable(actual[4]));
        relay.setFault(1);
        _reject(20, DeploymentSession.ExecutionFailed.selector);
        assert(address(session).balance == FUND && actual[4].balance == 0 && session.cursor() == 20);
        relay.setFault(0);
        _run(20);
        vm.warp(session.expiresAt());
        vm.expectRevert(DeploymentSession.RefundUnavailable.selector);
        session.refundUnusedFunding();
        _until(25);
        assert(session.cursor() == 25 && actual[4].balance == FUND);
    }

    function testBadHandoffRollsBackBindingAndCanResume() public {
        _open();
        _until(24);
        SetupMock game = SetupMock(payable(actual[5]));
        bytes4 prior = game.lastCall();
        vault.setFault(2);
        _reject(24, DeploymentSession.OwnershipMismatch.selector);
        assert(game.owner() == address(session) && game.lastCall() == prior && session.cursor() == 24);
        game.setFault(1);
        vault.setFault(0);
        _reject(24, DeploymentSession.OwnershipMismatch.selector);
        game.setFault(3);
        _reject(24, DeploymentSession.ExecutionFailed.selector);
        game.setFault(0);
        _run(24);
        assert(game.owner() == address(this) && session.cursor() == 25);
    }
}

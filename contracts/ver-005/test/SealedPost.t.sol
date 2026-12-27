// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC7627, SealedPost} from "../src/SealedPost.sol";

interface SealedVm {
    function warp(uint256 timestamp) external;
    function prank(address sender) external;
    function deal(address who, uint256 amount) external;
    function expectRevert(bytes4 selector) external;
    function expectRevert() external;
    function expectEmit(bool, bool, bool, bool, address) external;
}

/// @dev Local fixture for Foundry and the isolated Anvil client test only.
contract SealedMockGenesis {
    address public owner;
    mapping(address => bool) public active;
    constructor(address admin, address alice, address bob) {
        owner = admin;
        active[alice] = true;
        active[bob] = true;
    }
    function setOwner(address admin) external { owner = admin; }
    function setActive(address player, bool status) external { active[player] = status; }
}

abstract contract SealedFixture {
    SealedVm internal constant vm = SealedVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint64 internal constant T = 1_800_000_000;
    uint64 internal constant NEVER = type(uint64).max;
    address internal constant ADMIN = address(0xad11);
    address internal constant ALICE = address(0xa11ce);
    address internal constant BOB = address(0xb0b);
    address internal constant GUEST = address(0xbad);
    bytes32 internal constant ONE = bytes32(uint256(1));
    bytes32 internal constant TWO = bytes32(uint256(2));
    SealedMockGenesis internal game;
    SealedPost internal post;
    bytes32 internal aliceIndex;
    bytes32 internal bobIndex;
    bytes32 internal adminIndex;

    event KeyRevoked(address indexed user, bytes32 indexed keyIndex);

    function _key(uint256 seed, uint64 until) internal pure returns (IERC7627.PublicKey memory) {
        return IERC7627.PublicKey(abi.encode(seed), until, IERC7627.PublicKeyAlgorithm.X25519);
    }

    function _register(address who, uint256 seed, uint64 until) internal returns (bytes32 index) {
        IERC7627.PublicKey memory key = _key(seed, until);
        index = sha256(key.public_key);
        vm.prank(who);
        post.updatePublicKey(index, key);
    }

    // Synthetic framing here. The separate client integration test encrypts
    // real messages and decrypts bytes returned from both mailbox views.
    function _frame(bytes32 index, uint256 length) internal pure returns (bytes memory) {
        return abi.encodePacked(hex"42534c01", index, new bytes(length - 36));
    }

    function _send(address from, address to, bytes32 index, bytes32 session, bytes memory payload) internal {
        vm.prank(from);
        post.sendMessage(to, index, session, payload);
    }

    function setUp() public {
        vm.warp(T);
        game = new SealedMockGenesis(ADMIN, ALICE, BOB);
        post = new SealedPost(address(game));
        aliceIndex = _register(ALICE, 11, NEVER);
        bobIndex = _register(BOB, 12, NEVER);
        adminIndex = _register(ADMIN, 13, NEVER);
    }

}

contract SealedPostTest is SealedFixture {
    function testDeploymentAndERC7627Events() public {
        vm.expectRevert(SealedPost.InvalidGenesis.selector);
        new SealedPost(address(0));
        require(post.genesis() == address(game) && post.COOLDOWN() == 30);
        require(address(post).code.length <= 24576);
        require(type(SealedPost).creationCode.length + 32 <= 49152);
        require(post.currentKeyIndex(GUEST) == 0);
        game.setActive(GUEST, true);
        IERC7627.PublicKey memory key = _key(14, NEVER);
        bytes32 index = sha256(key.public_key);
        vm.expectEmit(true, true, false, true, address(post));
        emit IERC7627.PublicKeyUpdated(GUEST, index, key);
        vm.prank(GUEST);
        IERC7627(address(post)).updatePublicKey(index, key);
        IERC7627.PublicKey memory registered = post.getUserPublicKey(GUEST, index);
        require(registered.valid_before == NEVER && uint8(registered.algorithm) == 2);
        require(sha256(registered.public_key) == index && post.currentKeyIndex(GUEST) == index);
        bytes memory payload = _frame(index, 256);
        vm.expectEmit(true, true, true, true, address(post));
        emit IERC7627.MessageSent(GUEST, BOB, bobIndex, ONE, payload);
        _send(GUEST, BOB, bobIndex, ONE, payload);
        require(post.lastSent(GUEST) == T);
        require(post.inboxCount(BOB) == 1 && post.sentCount(GUEST) == 1);
        require(post.sentCount(BOB) == 0 && post.inboxCount(GUEST) == 0);
        (address from, address to, bytes32 keyId, bytes32 session, uint64 stamp, bool official, bytes memory data, bool feedback) =
            post.inboxAt(BOB, 0);
        require(from == GUEST && to == BOB && keyId == bobIndex && session == ONE);
        require(!official && !feedback && stamp == T && keccak256(data) == keccak256(payload));
        (from, to, keyId, session, stamp, official, data, feedback) = post.sentAt(GUEST, 0);
        require(from == GUEST && to == BOB && keyId == bobIndex && session == ONE);
        require(!official && !feedback && stamp == T && keccak256(data) == keccak256(payload));
        vm.expectRevert();
        post.inboxAt(BOB, 1);
        vm.expectRevert();
        post.sentAt(ALICE, 0);
    }

    function testRegistrationChecksAndWalletIsolation() public {
        IERC7627.PublicKey memory key = _key(14, NEVER);
        bytes32 index = sha256(key.public_key);
        vm.expectRevert(SealedPost.NotAuthorized.selector);
        vm.prank(GUEST);
        post.updatePublicKey(index, key);
        vm.expectRevert(SealedPost.InvalidPublicKey.selector);
        vm.prank(ALICE);
        post.updatePublicKey(bobIndex, key);
        vm.expectRevert(SealedPost.InvalidPublicKey.selector);
        vm.prank(ALICE);
        post.updatePublicKey(index, _key(14, T));
        vm.expectRevert(SealedPost.InvalidPublicKey.selector);
        vm.prank(ALICE);
        post.updatePublicKey(index, _key(14, T - 1));
        key.algorithm = IERC7627.PublicKeyAlgorithm.ED25519;
        vm.expectRevert(SealedPost.InvalidPublicKey.selector);
        vm.prank(ALICE);
        post.updatePublicKey(index, key);
        key.algorithm = IERC7627.PublicKeyAlgorithm.X25519;
        key.public_key = new bytes(31);
        index = sha256(key.public_key);
        vm.expectRevert(SealedPost.InvalidPublicKey.selector);
        vm.prank(ALICE);
        post.updatePublicKey(index, key);
        key.public_key = new bytes(32);
        index = sha256(key.public_key);
        vm.expectRevert(SealedPost.InvalidPublicKey.selector);
        vm.prank(ALICE);
        post.updatePublicKey(index, key);
        vm.expectRevert(SealedPost.KeyAlreadyUsed.selector);
        vm.prank(ALICE);
        post.updatePublicKey(aliceIndex, _key(11, NEVER));
        vm.expectRevert(SealedPost.InactiveKey.selector);
        vm.prank(ADMIN);
        post.revokeKey(aliceIndex);
        require(post.currentKeyIndex(ALICE) == aliceIndex && post.currentKeyIndex(ADMIN) == adminIndex);
    }

    function testRotationOfEitherPartyRejectsStaleSendAndKeepsHistory() public {
        bytes memory oldFrame = _frame(aliceIndex, 320);
        _send(ALICE, BOB, bobIndex, ONE, oldFrame);
        vm.warp(T + 30);
        IERC7627.PublicKey memory replacement = _key(21, NEVER);
        bytes32 newBob = sha256(replacement.public_key);
        vm.expectEmit(true, true, false, true, address(post));
        emit IERC7627.PublicKeyUpdated(BOB, bobIndex, _key(12, T + 30));
        vm.expectEmit(true, true, false, true, address(post));
        emit KeyRevoked(BOB, bobIndex);
        vm.expectEmit(true, true, false, true, address(post));
        emit IERC7627.PublicKeyUpdated(BOB, newBob, replacement);
        vm.prank(BOB);
        post.updatePublicKey(newBob, replacement);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _send(ALICE, BOB, bobIndex, TWO, oldFrame);
        bytes32 newAlice = _register(ALICE, 22, NEVER);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _send(ALICE, BOB, newBob, TWO, oldFrame);
        require(post.lastSent(ALICE) == T && post.inboxCount(BOB) == 1);
        _send(ALICE, BOB, newBob, TWO, _frame(newAlice, 832));
        (,, bytes32 oldIndex,,,, bytes memory oldData,) = post.inboxAt(BOB, 0);
        require(oldIndex == bobIndex && keccak256(oldData) == keccak256(oldFrame));
        (,, bytes32 newIndex,,,, bytes memory newData,) = post.sentAt(ALICE, 1);
        require(newIndex == newBob && newData.length == 832);
        IERC7627.PublicKey memory past = post.getUserPublicKey(BOB, oldIndex);
        require(sha256(past.public_key) == bobIndex && past.valid_before == T + 30);
        vm.expectRevert(SealedPost.KeyAlreadyUsed.selector);
        vm.prank(BOB);
        post.updatePublicKey(bobIndex, _key(12, NEVER));
        require(post.currentKeyIndex(BOB) == newBob);
    }

    function testRevocationAndExpiryAreImmediateAndPermanent() public {
        bytes32 temporary = _register(BOB, 24, T + 5);
        vm.warp(T + 4);
        require(post.currentKeyIndex(BOB) == temporary);
        vm.warp(T + 5);
        require(post.currentKeyIndex(BOB) == 0);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _send(ALICE, BOB, temporary, ONE, _frame(aliceIndex, 256));
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _send(BOB, ALICE, aliceIndex, ONE, _frame(temporary, 256));
        vm.expectRevert(SealedPost.KeyAlreadyUsed.selector);
        vm.prank(BOB);
        post.updatePublicKey(temporary, _key(24, NEVER));
        bytes32 fresh = _register(BOB, 25, NEVER);
        game.setActive(BOB, false);
        vm.prank(BOB);
        post.revokeKey(fresh);
        require(post.currentKeyIndex(BOB) == 0);
        require(post.getUserPublicKey(BOB, fresh).valid_before == T + 5);
        game.setActive(BOB, true);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        vm.prank(BOB);
        post.revokeKey(fresh);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _send(ALICE, BOB, fresh, ONE, _frame(aliceIndex, 256));
        vm.expectRevert(SealedPost.KeyAlreadyUsed.selector);
        vm.prank(BOB);
        post.updatePublicKey(fresh, _key(25, NEVER));
        require(post.inboxCount(BOB) == 0 && post.sentCount(BOB) == 0);
    }

    function testEligibilityAndBadgeReflectTheMinedBlock() public {
        bytes memory adminFrame = _frame(adminIndex, 256);
        bytes memory aliceFrame = _frame(aliceIndex, 256);
        _send(ADMIN, BOB, bobIndex, ONE, adminFrame);
        _send(ADMIN, BOB, bobIndex, TWO, adminFrame);
        _send(ALICE, BOB, bobIndex, ONE, aliceFrame);
        game.setOwner(ALICE);
        _send(ALICE, BOB, bobIndex, TWO, aliceFrame);
        (,,,,,bool first,,) = post.inboxAt(BOB, 0);
        (,,,,,bool player,,) = post.inboxAt(BOB, 2);
        (,,,,,bool promoted,,) = post.inboxAt(BOB, 3);
        require(first && !player && promoted);
        vm.expectRevert(SealedPost.NotAuthorized.selector);
        _send(ADMIN, BOB, bobIndex, bytes32(uint256(3)), adminFrame);
        game.setActive(BOB, false);
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _send(ALICE, BOB, bobIndex, bytes32(uint256(3)), aliceFrame);
        require(post.inboxCount(BOB) == 4 && post.sentCount(ADMIN) == 2);
    }

    function testSenderCooldownAppliesAcrossRecipientsAndSessions() public {
        bytes memory payload = _frame(aliceIndex, 256);
        _send(ALICE, BOB, bobIndex, ONE, payload);
        vm.warp(T + 29);
        vm.expectRevert(SealedPost.MailCooldown.selector);
        _send(ALICE, ADMIN, adminIndex, TWO, payload);
        _send(BOB, ALICE, aliceIndex, ONE, _frame(bobIndex, 256));
        vm.warp(T + 30);
        _send(ALICE, ADMIN, adminIndex, TWO, payload);
        vm.warp(T + 60);
        vm.expectRevert(SealedPost.InvalidSession.selector);
        _send(ALICE, ADMIN, adminIndex, ONE, payload);
        vm.expectRevert(SealedPost.InvalidSession.selector);
        _send(ALICE, BOB, bobIndex, 0, payload);
        require(post.lastSent(ALICE) == T + 30 && post.inboxCount(ADMIN) == 1);
        require(post.sentCount(ALICE) == 2 && post.inboxCount(BOB) == 1);
    }

    function testRejectBadEnvelopesAndNativePaymentsWithoutDelivery() public {
        bytes memory valid = _frame(aliceIndex, 256);
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _send(ALICE, address(0), bobIndex, ONE, valid);
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _send(ALICE, ALICE, aliceIndex, ONE, valid);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _send(ALICE, BOB, 0, ONE, valid);
        vm.expectRevert(SealedPost.InvalidEnvelope.selector);
        _send(ALICE, BOB, bobIndex, ONE, hex"1234");
        vm.expectRevert(SealedPost.InvalidEnvelope.selector);
        _send(ALICE, BOB, bobIndex, ONE, new bytes(256));
        vm.expectRevert(SealedPost.InvalidEnvelope.selector);
        _send(ALICE, BOB, bobIndex, ONE, _frame(aliceIndex, 192));
        vm.expectRevert(SealedPost.InvalidEnvelope.selector);
        _send(ALICE, BOB, bobIndex, ONE, _frame(aliceIndex, 257));
        vm.expectRevert(SealedPost.InvalidEnvelope.selector);
        _send(ALICE, BOB, bobIndex, ONE, _frame(aliceIndex, 896));
        vm.deal(ALICE, 1);
        vm.prank(ALICE);
        (bool accepted,) = address(post).call{value: 1}(
            abi.encodeCall(IERC7627.sendMessage, (BOB, bobIndex, ONE, valid))
        );
        require(!accepted && address(post).balance == 0);
        require(post.inboxCount(BOB) == 0 && post.sentCount(ALICE) == 0 && post.lastSent(ALICE) == 0);
    }
}

contract SealedFeedbackTest is SealedFixture {
    function _feedback(address from, address expected, bytes32 index, bytes32 session, bytes memory payload) internal {
        vm.prank(from);
        post.sendFeedback(expected, index, session, payload);
    }

    function testFeedbackIsIndexedOnceAndOrdinaryLettersCannotClaimItsFlag() public {
        bytes memory payload = _frame(aliceIndex, 256);
        _send(ALICE, ADMIN, adminIndex, ONE, payload);
        require(post.feedbackCount(ADMIN) == 0);
        (,,,,,,, bool tagged) = post.inboxAt(ADMIN, 0);
        require(!tagged);
        vm.warp(T + 30);
        vm.expectEmit(true, true, true, true, address(post));
        emit IERC7627.MessageSent(ALICE, ADMIN, adminIndex, TWO, payload);
        _feedback(ALICE, ADMIN, adminIndex, TWO, payload);
        require(post.inboxCount(ADMIN) == 2 && post.sentCount(ALICE) == 2);
        require(post.feedbackCount(ADMIN) == 1 && post.feedbackCount(ALICE) == 0);
        (address from, address to, bytes32 keyId, bytes32 session, uint64 timestamp,
            bool official, bytes memory ciphertext, bool feedback) = post.feedbackAt(ADMIN, 0);
        require(from == ALICE && to == ADMIN && keyId == adminIndex && session == TWO);
        require(timestamp == T + 30 && !official && feedback && keccak256(ciphertext) == keccak256(payload));
        (,,, bytes32 inboxId,,, bytes memory inboxData, bool inFeedback) = post.inboxAt(ADMIN, 1);
        (,,, bytes32 sentId,,, bytes memory sentData, bool outFeedback) = post.sentAt(ALICE, 1);
        require(inFeedback && outFeedback && inboxId == session && sentId == session);
        require(keccak256(inboxData) == keccak256(sentData) && keccak256(sentData) == keccak256(payload));
        vm.expectRevert();
        post.feedbackAt(ADMIN, 1);
    }

    function testAdminChangeRejectsStaleTargetEvenWhenOldWalletRemainsActive() public {
        bytes memory payload = _frame(aliceIndex, 256);
        address expected = post.feedbackTarget();
        require(expected == ADMIN);
        _feedback(ALICE, expected, adminIndex, ONE, payload);
        vm.warp(T + 30);
        game.setActive(ADMIN, true);
        game.setOwner(BOB);
        require(post.feedbackTarget() == BOB);
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _feedback(ALICE, expected, adminIndex, TWO, payload);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _feedback(ALICE, BOB, adminIndex, TWO, payload);
        require(post.feedbackCount(ADMIN) == 1 && post.feedbackCount(BOB) == 0 && post.sentCount(ALICE) == 1);
        _feedback(ALICE, BOB, bobIndex, TWO, payload);
        require(post.feedbackCount(ADMIN) == 1 && post.feedbackCount(BOB) == 1);
        (,address oldTo,,bytes32 oldSession,,,,) = post.feedbackAt(ADMIN, 0);
        (,address newTo,,bytes32 newSession,,,,) = post.feedbackAt(BOB, 0);
        require(oldTo == ADMIN && oldSession == ONE && newTo == BOB && newSession == TWO);
        game.setOwner(address(0));
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _feedback(ALICE, address(0), bobIndex, TWO, payload);
    }

    function testFeedbackRequiresAnEligibleSenderAndRegisteredCurrentKeys() public {
        bytes memory payload = _frame(aliceIndex, 256);
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _feedback(ADMIN, ADMIN, adminIndex, ONE, _frame(adminIndex, 256));
        vm.expectRevert(SealedPost.InvalidRecipient.selector);
        _feedback(ALICE, BOB, bobIndex, ONE, payload);
        vm.expectRevert(SealedPost.NotAuthorized.selector);
        _feedback(GUEST, ADMIN, adminIndex, ONE, payload);
        vm.expectRevert(SealedPost.InvalidEnvelope.selector);
        _feedback(ALICE, ADMIN, adminIndex, ONE, hex"dead");
        bytes32 nextAdminKey = _register(ADMIN, 45, NEVER);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _feedback(ALICE, ADMIN, adminIndex, ONE, payload);
        vm.prank(ALICE);
        post.revokeKey(aliceIndex);
        vm.expectRevert(SealedPost.InactiveKey.selector);
        _feedback(ALICE, ADMIN, nextAdminKey, ONE, payload);
        require(post.feedbackCount(ADMIN) == 0 && post.inboxCount(ADMIN) == 0 && post.lastSent(ALICE) == 0);
    }

    function testOrdinaryAndFeedbackShareCooldownAndSessionIdsInBothDirections() public {
        bytes memory payload = _frame(aliceIndex, 256);
        _feedback(ALICE, ADMIN, adminIndex, ONE, payload);
        vm.warp(T + 29);
        vm.expectRevert(SealedPost.MailCooldown.selector);
        _send(ALICE, BOB, bobIndex, TWO, payload);
        vm.warp(T + 30);
        vm.expectRevert(SealedPost.InvalidSession.selector);
        _send(ALICE, BOB, bobIndex, ONE, payload);
        _send(ALICE, BOB, bobIndex, TWO, payload);
        vm.expectRevert(SealedPost.MailCooldown.selector);
        _feedback(ALICE, ADMIN, adminIndex, bytes32(uint256(3)), payload);
        vm.warp(T + 60);
        vm.expectRevert(SealedPost.InvalidSession.selector);
        _feedback(ALICE, ADMIN, adminIndex, TWO, payload);
        _feedback(ALICE, ADMIN, adminIndex, bytes32(uint256(3)), payload);
        require(post.feedbackCount(ADMIN) == 2 && post.sentCount(ALICE) == 3);
    }
}

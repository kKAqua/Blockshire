// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Interface specified by ERC-7627. https://eips.ethereum.org/EIPS/eip-7627
interface IERC7627 {
    enum PublicKeyAlgorithm { ECDSA, ED25519, X25519 }

    struct PublicKey {
        bytes public_key;
        uint64 valid_before;
        PublicKeyAlgorithm algorithm;
    }

    event PublicKeyUpdated(address indexed user, bytes32 indexed keyIndex, PublicKey newPublicKey);
    event MessageSent(
        address indexed from, address indexed to, bytes32 indexed keyIndex,
        bytes32 sessionId, bytes encryptedMessage
    );

    function updatePublicKey(bytes32 keyIndex, PublicKey memory publicKey) external;
    function getUserPublicKey(address user, bytes32 keyIndex) external view returns (PublicKey memory);
    function sendMessage(address to, bytes32 keyIndex, bytes32 sessionId, bytes calldata encryptedMessage) external;
}

interface ISealedGenesis {
    function owner() external view returns (address);
    function active(address player) external view returns (bool);
}

/// @notice Optional encrypted letters. The entire envelope, addresses and time
/// are public. Clients encrypt, authenticate and decrypt the message locally.
/// The contract checks the envelope framing and key versions only.
contract SealedPost is IERC7627 {
    error InvalidGenesis();
    error NotAuthorized();
    error InvalidRecipient();
    error InvalidPublicKey();
    error KeyAlreadyUsed();
    error InactiveKey();
    error InvalidEnvelope();
    error InvalidSession();
    error MailCooldown();

    event KeyRevoked(address indexed user, bytes32 indexed keyIndex);

    // No setter, proxy or owner privileges. The same deployed runtime is
    // verifiable across rounds. Callers must also verify the Genesis address.
    address public genesis;
    uint64 public constant COOLDOWN = 30;
    mapping(address => mapping(bytes32 => PublicKey)) private keys;
    mapping(address => bytes32) private current;
    mapping(address => mapping(bytes32 => bool)) private delivered;
    mapping(address => uint64) public lastSent;

    struct Letter {
        address from;
        uint64 timestamp;
        bool official;
        bool feedback;
        address to;
        bytes32 keyIndex;
        bytes32 sessionId;
        bytes envelope;
    }
    Letter[] private letters;
    mapping(address => uint256[]) private inbox;
    mapping(address => uint256[]) private sent;
    mapping(address => uint256[]) private feedbackInbox;

    constructor(address genesis_) {
        if (genesis_.code.length == 0) revert InvalidGenesis();
        genesis = genesis_;
    }

    function getUserPublicKey(address user, bytes32 keyIndex) external view override returns (PublicKey memory) {
        return keys[user][keyIndex];
    }

    function currentKeyIndex(address user) public view returns (bytes32) {
        bytes32 index = current[user];
        return keys[user][index].valid_before > block.timestamp ? index : bytes32(0);
    }

    /// @notice Each new key permanently retires the previous version.
    /// The key index is the SHA-256 digest of the raw X25519 public key.
    function updatePublicKey(bytes32 keyIndex, PublicKey calldata publicKey) external override {
        ISealedGenesis game = ISealedGenesis(genesis);
        if (msg.sender != game.owner() && !game.active(msg.sender)) revert NotAuthorized();
        if (publicKey.algorithm != PublicKeyAlgorithm.X25519 || publicKey.public_key.length != 32 ||
            bytes32(publicKey.public_key) == 0 || publicKey.valid_before <= block.timestamp ||
            keyIndex == 0 || keyIndex != sha256(publicKey.public_key)) revert InvalidPublicKey();
        if (keys[msg.sender][keyIndex].public_key.length != 0) revert KeyAlreadyUsed();

        bytes32 prior = currentKeyIndex(msg.sender);
        if (prior != 0) _retire(prior);
        keys[msg.sender][keyIndex] = publicKey;
        current[msg.sender] = keyIndex;
        emit PublicKeyUpdated(msg.sender, keyIndex, publicKey);
    }

    /// @notice Revocation remains available even after a player loses eligibility.
    function revokeKey(bytes32 keyIndex) external {
        if (keyIndex == 0 || keyIndex != currentKeyIndex(msg.sender)) revert InactiveKey();
        _retire(keyIndex);
        delete current[msg.sender];
    }

    function _retire(bytes32 keyIndex) private {
        PublicKey storage key = keys[msg.sender][keyIndex];
        key.valid_before = uint64(block.timestamp);
        emit PublicKeyUpdated(msg.sender, keyIndex, key);
        emit KeyRevoked(msg.sender, keyIndex);
    }

    /// @notice Resolve the current destination before encrypting a feedback letter.
    function feedbackTarget() public view returns (address) {
        return ISealedGenesis(genesis).owner();
    }

    /// @notice An ownership change between encryption and inclusion must fail
    /// instead of forwarding ciphertext to a wallet it was never sealed for.
    function sendFeedback(address expectedAdmin, bytes32 keyIndex, bytes32 sessionId, bytes calldata encryptedMessage)
        external
    {
        _deliver(expectedAdmin, keyIndex, sessionId, encryptedMessage, true);
    }

    /// @notice The recipient index is explicit. The envelope pins the sender's
    /// index, so rotating either key before inclusion rejects a stale letter.
    function sendMessage(address to, bytes32 keyIndex, bytes32 sessionId, bytes calldata encryptedMessage)
        external override
    {
        _deliver(to, keyIndex, sessionId, encryptedMessage, false);
    }

    function _deliver(address to, bytes32 keyIndex, bytes32 sessionId, bytes calldata encryptedMessage, bool feedback)
        private
    {
        if (to == address(0) || to == msg.sender) revert InvalidRecipient();
        ISealedGenesis game = ISealedGenesis(genesis);
        address admin = feedbackTarget();
        if (feedback && to != admin) revert InvalidRecipient();
        bool official = msg.sender == admin;
        if (!official && !game.active(msg.sender)) revert NotAuthorized();
        if (to != admin && !game.active(to)) revert InvalidRecipient();
        if (sessionId == 0 || delivered[msg.sender][sessionId]) revert InvalidSession();
        if (!official && sent[msg.sender].length != 0 &&
            block.timestamp < uint256(lastSent[msg.sender]) + COOLDOWN) revert MailCooldown();
        if (encryptedMessage.length < 256 || encryptedMessage.length > 832 ||
            encryptedMessage.length % 64 != 0 || bytes4(encryptedMessage[:4]) != 0x42534c01) {
            revert InvalidEnvelope();
        }
        bytes32 senderIndex = currentKeyIndex(msg.sender);
        if (keyIndex == 0 || keyIndex != currentKeyIndex(to) ||
            senderIndex == 0 || senderIndex != bytes32(encryptedMessage[4:36])) revert InactiveKey();

        delivered[msg.sender][sessionId] = true;
        uint64 stamp = uint64(block.timestamp);
        lastSent[msg.sender] = stamp;
        uint256 id = letters.length;
        letters.push(Letter(msg.sender, stamp, official, feedback, to, keyIndex, sessionId, encryptedMessage));
        if (feedback) feedbackInbox[to].push(id);
        inbox[to].push(id);
        sent[msg.sender].push(id);
        emit MessageSent(msg.sender, to, keyIndex, sessionId, encryptedMessage);
    }

    function inboxCount(address player) external view returns (uint256) { return inbox[player].length; }
    function sentCount(address player) external view returns (uint256) { return sent[player].length; }

    /// @notice Feedback is indexed by the actual recipient at delivery.
    /// A new administrator never inherits the former wallet's mailbox.
    function feedbackCount(address player) external view returns (uint256) { return feedbackInbox[player].length; }

    function feedbackAt(address player, uint256 index) external view returns (
        address from, address to, bytes32 keyIndex, bytes32 sessionId,
        uint64 sentAt, bool official, bytes memory encryptedMessage, bool feedback
    ) {
        return _read(feedbackInbox[player][index]);
    }

    function inboxAt(address player, uint256 index) external view returns (
        address from, address to, bytes32 keyIndex, bytes32 sessionId,
        uint64 sentAt, bool official, bytes memory encryptedMessage, bool feedback
    ) {
        return _read(inbox[player][index]);
    }

    function sentAt(address player, uint256 index) external view returns (
        address from, address to, bytes32 keyIndex, bytes32 sessionId,
        uint64 sentAt, bool official, bytes memory encryptedMessage, bool feedback
    ) {
        return _read(sent[player][index]);
    }

    function _read(uint256 id) private view returns (address,address,bytes32,bytes32,uint64,bool,bytes memory,bool) {
        Letter storage entry = letters[id];
        return (entry.from, entry.to, entry.keyIndex, entry.sessionId, entry.timestamp, entry.official,
            entry.envelope, entry.feedback);
    }
}

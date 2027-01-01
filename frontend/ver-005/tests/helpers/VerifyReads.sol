// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Simulate this constructor via eth_call with no destination or value.
/// Only use getters independent of msg.sender. Never deploy this contract.
contract VerifyReads {
    struct Read {
        address target;
        bytes payload;
    }

    constructor(Read[] memory reads) {
        require(reads.length != 0);
        bytes[] memory replies = new bytes[](reads.length);
        for (uint256 i; i < reads.length; ++i) {
            (bool ok, bytes memory reply) = reads[i].target.staticcall(reads[i].payload);
            require(ok && reply.length != 0 && reply.length % 32 == 0);
            replies[i] = reply;
        }
        bytes memory result = abi.encode(replies);
        assembly ("memory-safe") {
            return(add(result, 32), mload(result))
        }
    }
}

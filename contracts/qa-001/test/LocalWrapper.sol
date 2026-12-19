// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {VRFV2PlusClient} from "chainlink/vrf/libraries/VRFV2PlusClient.sol";

interface ICallback {
    function rawFulfillRandomWords(uint256 id, uint256[] calldata words) external;
}

/// @notice Local-only simulator. Never deploy this in a public network profile.
contract LocalWrapper {
    struct Job {
        address relay;
        uint32 gasLimit;
    }
    address public immutable operator = msg.sender;
    uint256 public count;
    uint256 public constant PRICE = 1 gwei;
    mapping(uint256 => Job) public jobs;

    constructor() {
        require(block.chainid == 31337, "Anvil only");
    }

    function link() external pure returns (address) {
        return address(0);
    }

    function calculateRequestPriceNative(uint32, uint32) external pure returns (uint256) {
        return PRICE;
    }

    function requestRandomWordsInNative(uint32 gasLimit, uint16 confirmations, uint32 n, bytes calldata extraArgs)
        external
        payable
        returns (uint256 key)
    {
        require(msg.value == PRICE && confirmations == 3 && n == 1, "Invalid request");
        require(
            keccak256(extraArgs)
                == keccak256(VRFV2PlusClient._argsToBytes(VRFV2PlusClient.ExtraArgsV1({nativePayment: true}))),
            "Wrong payment"
        );
        key = ++count;
        jobs[key] = Job(msg.sender, gasLimit);
    }

    function answer(uint256 key, uint256 word) external {
        Job memory job = jobs[key];
        require(msg.sender == operator && job.relay != address(0), "Unknown job");
        delete jobs[key];
        uint256[] memory words = new uint256[](1);
        words[0] = word;
        ICallback(job.relay).rawFulfillRandomWords{gas: job.gasLimit}(key, words);
    }
}

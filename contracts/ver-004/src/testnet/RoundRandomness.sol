// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {VRFV2PlusWrapperConsumerBase} from "chainlink/vrf/VRFV2PlusWrapperConsumerBase.sol";
import {VRFV2PlusClient} from "chainlink/vrf/libraries/VRFV2PlusClient.sol";
import {EngineFactory} from "../GameEngine.sol";
import {IRandomSource} from "../Genesis.sol";

interface IRoundConsumer {
    function source() external view returns (IRandomSource);
    function fulfill(uint256 id, uint256 word) external;
}

/// @notice One native-funded VRF v2.5 relay per test round. No operator can supply a result.
/// @dev A local ID is unique within its consumer only. A retry never buys another word.
contract RoundRandomness is EngineFactory, VRFV2PlusWrapperConsumerBase, IRandomSource, Ownable2Step, ReentrancyGuard {
    enum State {
        Unknown,
        Pending,
        Ready,
        Delivered
    }

    struct Request {
        address consumer;
        State state;
        uint256 localId;
        uint256 word;
    }

    address public constant BASE_SEPOLIA_WRAPPER = 0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed;
    uint32 public constant CALLBACK_GAS = 700_000;
    uint32 public constant FOUNDER_GAS = 2_250_000;
    uint32 public constant ENCOUNTER_GAS = 350_000;
    uint16 public constant CONFIRMATIONS = 3;
    uint256 public constant STALE_AFTER = 20 minutes;

    bytes32 public immutable roundId;
    uint256 public immutable maxFee;
    address public genesis;
    address public wildlife;
    mapping(address consumer => mapping(uint256 localId => uint256)) public vrfId;
    mapping(uint256 => Request) public requests;
    mapping(uint256 => uint256) public requestedAt;
    // Preserve the oracle arrival block independently of delayed delivery.
    mapping(uint256 => uint256) public receivedBlock;
    mapping(uint256 => bool) public alerted;
    uint256 public outstanding; // Pending plus Ready, including zero words.

    error InvalidNetwork();
    error InvalidSetup();
    error UnknownConsumer();
    error OverBudget();
    error NotReady();
    error WithdrawalFailed();

    event Bound(bytes32 indexed roundId, address genesis, address wildlife);
    event Requested(uint256 indexed key, address indexed consumer, uint256 indexed localId, uint256 cost);
    event ExistingRequest(uint256 indexed key, State state);
    event Stored(uint256 indexed key);
    event Delivery(uint256 indexed key, bool success);
    event Funded(address indexed sender, uint256 amount);
    event Refunded(address indexed recipient, uint256 amount);
    event Stale(uint256 indexed key, State state);
    event LowReserve(uint256 balance);

    constructor(address wrapper, bytes32 round, uint256 feeLimit, address factory_)
        EngineFactory(factory_)
        VRFV2PlusWrapperConsumerBase(wrapper)
        Ownable(msg.sender)
    {
        if (block.chainid != 31337 && (block.chainid != 84532 || wrapper != BASE_SEPOLIA_WRAPPER)) revert InvalidNetwork();
        if (round == bytes32(0) || feeLimit == 0) revert InvalidSetup();
        roundId = round;
        maxFee = feeLimit;
    }

    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }

    /// @notice Conservative request count at the fee ceiling, excluding changes in wrapper pricing.
    function reserveStatus() external view returns (uint256 balance, uint256 atCap) {
        balance = address(this).balance;
        atCap = balance / maxFee;
    }

    function _checkReserve() private {
        if (address(this).balance < maxFee) emit LowReserve(address(this).balance);
    }

    /// @notice Real elapsed time. A late word is still accepted, even after an alert.
    function stale(uint256 key) public view returns (bool) {
        State state = requests[key].state;
        return (state == State.Pending || state == State.Ready) && block.timestamp >= requestedAt[key] + STALE_AFTER;
    }

    /// @notice Anyone may signal a stalled request once. This never changes its word, state or fee.
    function alertStale(uint256 key) external {
        if (!stale(key) || alerted[key]) revert NotReady();
        alerted[key] = true;
        emit Stale(key, requests[key].state);
    }

    /// @notice Bind once, before admission opens. Callers cannot spend another round's funds.
    function bind(address game, address pets) external onlyOwner {
        if (
            genesis != address(0) || game == pets || game.code.length == 0 || pets.code.length == 0
                || address(IRoundConsumer(game).source()) != address(this)
                || address(IRoundConsumer(pets).source()) != address(this)
        ) revert InvalidSetup();
        genesis = game;
        wildlife = pets;
        emit Bound(roundId, game, pets);
    }

    /// @notice Move unused test ETH back to the owner. Already paid requests remain deliverable.
    function refund(uint256 amount) external onlyOwner nonReentrant {
        (bool ok,) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert WithdrawalFailed();
        emit Refunded(msg.sender, amount);
        _checkReserve();
    }

    function requestFounder(uint256 id) external nonReentrant {
        if (msg.sender != genesis) revert UnknownConsumer();
        _request(id, FOUNDER_GAS);
    }

    function request(uint256 id) external nonReentrant {
        _request(id, msg.sender == wildlife ? ENCOUNTER_GAS : CALLBACK_GAS);
    }

    function _request(uint256 id, uint32 callbackLimit) private {
        if (msg.sender != genesis && msg.sender != wildlife) revert UnknownConsumer();
        uint256 prior = vrfId[msg.sender][id];
        if (prior != 0) {
            emit ExistingRequest(prior, requests[prior].state);
            return;
        }
        uint256 price = i_vrfV2PlusWrapper.calculateRequestPriceNative(callbackLimit, 1);
        if (price > maxFee || price > address(this).balance) revert OverBudget();
        bytes memory args = VRFV2PlusClient._argsToBytes(VRFV2PlusClient.ExtraArgsV1({nativePayment: true}));
        (uint256 key, uint256 paid) = requestRandomnessPayInNative(callbackLimit, CONFIRMATIONS, 1, args);
        if (paid != price || key == 0 || requests[key].state != State.Unknown) revert InvalidSetup();
        vrfId[msg.sender][id] = key;
        requests[key] = Request(msg.sender, State.Pending, id, 0);
        requestedAt[key] = block.timestamp;
        ++outstanding;
        emit Requested(key, msg.sender, id, paid);
        _checkReserve();
    }

    /// @dev Only the inherited wrapper-authenticated callback can write a result. The callback
    /// remains successful if delivery to the game fails. A zero random word is valid.
    function fulfillRandomWords(uint256 key, uint256[] memory words) internal override {
        Request storage r = requests[key];
        if (r.state != State.Pending || words.length != 1) return;
        receivedBlock[key] = block.number;
        r.word = words[0];
        r.state = State.Ready;
        emit Stored(key);
        if (gasleft() > 125_000) _deliver(key, r);
    }

    /// @notice Anyone can deliver a cached word. No fee or oracle request is made here.
    function deliver(uint256 key) external nonReentrant returns (bool) {
        Request storage r = requests[key];
        if (r.state != State.Ready) revert NotReady();
        return _deliver(key, r);
    }

    function _deliver(uint256 key, Request storage r) private returns (bool) {
        r.state = State.Delivered;
        uint256 stipend = gasleft() > 60_000 ? gasleft() - 55_000 : 0;
        if (stipend > FOUNDER_GAS) stipend = FOUNDER_GAS;
        try IRoundConsumer(r.consumer).fulfill{gas: stipend}(r.localId, r.word) {
            --outstanding;
            emit Delivery(key, true);
            return true;
        } catch {
            r.state = State.Ready;
            emit Delivery(key, false);
            return false;
        }
    }
}

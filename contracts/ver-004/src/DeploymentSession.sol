// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface ISetupTarget {
    function finishSetup() external;
    function owner() external view returns (address);
    function pendingOwner() external view returns (address);
}

interface ISetupGenesis {
    function seed() external view returns (address);
    function treasury() external view returns (address);
    function attributes() external view returns (address);
}

interface ISetupSeed {
    function plan() external view returns (address);
}

interface ISetupController {
    function store() external view returns (address);
}

/// @notice One signed deployment plan. The temporary gas payer can only execute its next committed step.
/// @dev The wallet calculates expectedSelf from its own CREATE nonce. No signature, key or general-purpose
/// execution authority is delegated to the session. All step indices are zero-based.
contract DeploymentSession {
    address public immutable admin;
    address public immutable gasPayer;
    uint256 public immutable funding;
    uint256 public immutable expiresAt;
    uint8 public cursor;
    bool public refunded;
    bytes32[25] public commitments;
    mapping(uint8 => address) private created;
    bool transient private entered;

    error InvalidSession();
    error InvalidPlan();
    error Forbidden();
    error InvalidStep();
    error InvalidTarget();
    error ExecutionFailed();
    error OwnershipMismatch();
    error RefundUnavailable();

    event Step(uint8 indexed index, address indexed target);
    event FundingRefunded(address indexed admin, uint256 amount);

    modifier locked() {
        if (entered) revert Forbidden();
        entered = true;
        _;
        entered = false;
    }

    constructor(address expectedSelf, address payer, bytes32[] memory plan, uint256 reserved) payable {
        if (
            (block.chainid != 84532 && block.chainid != 31337) || address(this) != expectedSelf
                || payer == address(0) || payer == msg.sender || payer == address(this)
                || reserved == 0 || reserved > 0.05 ether || msg.value <= reserved || msg.value - reserved > 0.05 ether
        ) revert InvalidSession();
        if (plan.length != 25) revert InvalidPlan();
        for (uint256 i; i < 25; ++i) {
            if (plan[i] == bytes32(0)) revert InvalidPlan();
            commitments[i] = plan[i];
        }
        admin = msg.sender;
        gasPayer = payer;
        funding = reserved;
        expiresAt = block.timestamp + 7 days;
        (bool paid,) = payer.call{value: msg.value - reserved}("");
        if (!paid) revert ExecutionFailed();
    }

    /// @dev Commit to the original data. Steps 8 and 17 receive bare initcode; the only permitted suffixes
    /// use this round's actual contracts. Steps 6 and 18 commit to Genesis as a stable lookup anchor.
    function execute(uint8 index, address target, bytes calldata data) external locked returns (address actual) {
        if (msg.sender != gasPayer) revert Forbidden();
        // Once the budget has been sent, the payer must still be able to finish the ownership handoff.
        if (index >= 25 || index != cursor || (index <= 20 && block.timestamp >= expiresAt)) revert InvalidStep();
        if (keccak256(abi.encode(index, target, keccak256(data))) != commitments[index]) revert InvalidPlan();

        if (index <= 5 || index == 8 || index == 9 || index == 13 || index == 14 || index == 17
            || index == 22 || index == 23)
        {
            if (target != address(0) || data.length == 0) revert InvalidTarget();
            actual = _create(index, data);
        } else {
            actual = _resolve(index, target, data);
            if (actual.code.length == 0) revert InvalidTarget();
            (bool ok,) = actual.call{value: index == 20 ? funding : 0}(data);
            if (!ok) revert ExecutionFailed();
            if (index == 24) _handoff();
        }
        cursor = index + 1;
        emit Step(index, actual);
    }

    function _create(uint8 index, bytes calldata data) private returns (address deployed) {
        bytes memory init;
        if (index == 8) {
            ISetupGenesis game = ISetupGenesis(created[5]);
            init = bytes.concat(data, abi.encode(address(this), game.seed(), game.treasury(), address(game)));
        } else if (index == 17) {
            init = bytes.concat(data, abi.encode(ISetupGenesis(created[5]).seed(), ISetupController(created[14]).store()));
        } else {
            init = data;
        }
        assembly ("memory-safe") {
            deployed := create(0, add(init, 32), mload(init))
        }
        if (deployed.code.length == 0) revert ExecutionFailed();
        created[index] = deployed;
    }

    /// @dev The commitment binds every argument. Also constrain which contract and method a given
    /// step can use. In particular, no call can redirect the reserved native currency.
    function _resolve(uint8 i, address target, bytes calldata data) private view returns (address) {
        if (i == 20) {
            if (target != created[4] || data.length != 0) revert InvalidTarget();
            return target;
        }
        if (data.length < 4) revert InvalidTarget();
        ISetupGenesis game = ISetupGenesis(created[5]);
        address expected = address(game);
        bytes4 method;
        if (i == 6) {
            method = 0x134ed8e1; // GenesisPlan.prepare(Plan)
        } else if (i == 7) {
            method = bytes4(keccak256("finalizeGenesis(bytes32)"));
        } else if (i == 10) {
            method = bytes4(keccak256("linkHomestead(address)"));
        } else if (i == 11) {
            expected = created[8];
            method = bytes4(keccak256("linkWildlife(address)"));
        } else if (i == 12) {
            expected = created[4];
            method = bytes4(keccak256("bind(address,address)"));
        } else if (i == 15) {
            expected = game.attributes();
            method = bytes4(keccak256("bindEconomy(address)"));
        } else if (i == 16) {
            method = bytes4(keccak256("configureRound(address,address)"));
        } else if (i == 18) {
            method = bytes4(keccak256("bindMonetary(address)"));
        } else if (i == 19) {
            expected = created[17];
            method = bytes4(keccak256("initialize()"));
        } else if (i == 21) {
            method = bytes4(keccak256("setPrice(address,uint256)"));
        } else if (i == 24) {
            method = bytes4(keccak256("bindWishingPool(address)"));
            if (data.length != 36 || abi.decode(data[4:], (address)) != created[23]) revert InvalidTarget();
        } else {
            revert InvalidStep();
        }
        if (target != expected || bytes4(data[:4]) != method) revert InvalidTarget();
        if (i == 6) return ISetupSeed(game.seed()).plan();
        if (i == 18) return game.seed();
        return target;
    }

    function _handoff() private {
        address[4] memory owners = [created[5], created[8], created[4], ISetupGenesis(created[5]).treasury()];
        for (uint256 i; i < owners.length; ++i) ISetupTarget(owners[i]).finishSetup();
        for (uint256 i; i < owners.length; ++i) {
            ISetupTarget item = ISetupTarget(owners[i]);
            if (item.owner() != admin || item.pendingOwner() != address(0)) revert OwnershipMismatch();
        }
    }

    /// @notice Recover precisely the unpaid random-number budget after seven days. The gas allowance
    /// has already been sent to the gas payer and is never part of this refund.
    function refundUnusedFunding() external locked {
        if (msg.sender != admin) revert Forbidden();
        if (block.timestamp < expiresAt || cursor > 20 || refunded) revert RefundUnavailable();
        refunded = true;
        (bool ok,) = payable(admin).call{value: funding}("");
        if (!ok) revert ExecutionFailed();
        emit FundingRefunded(admin, funding);
    }
}

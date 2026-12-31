// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";

import {ISessionHome} from "./SessionContext.sol";

interface ISessionBoard {
    struct Task {
        uint256 npcId;
        uint256 day;
        uint256 expiresDay;
        uint8 kind;
        address asset;
        uint256 item;
        uint256 units;
        uint256 reward;
        uint256 progress;
        uint256 lastWaterDay;
    }
    function activeTasks(address player) external view returns (Task[] memory);
}
interface ISessionRules {
    function penRules(address player, uint8 pen) external view returns (uint32,uint16,uint8,uint8,uint8,uint8);
    function beerRules() external view returns (uint16,uint16,uint16,uint32,uint64);
    function assigned(address player, uint256 pet) external view returns (bool,uint256);
}

/// @notice One immutable set of game modules per round. No relay privileges.
/// The owner may lower limits or pause. A policy change also retires every old grant.
contract GameSessions is EIP712, ReentrancyGuard {
    struct Grant {
        address player;
        address key;
        uint256 farm;
        uint256 permissions;
        uint256 seedLimit;
        uint256 itemLimit;
        uint256 actionLimit;
        uint256 validAfter;
        uint256 validUntil;
        uint256 epoch;
        uint256 revision;
    }
    struct Call { address target; bytes data; }
    struct Usage { uint256 nonce; uint256 seedSpent; uint256 itemsUsed; uint256 actionsUsed; }
    struct Policy {
        uint256 maxDuration;
        uint256 maxSeed;
        uint256 maxItems;
        uint256 maxActions;
        uint256 permissions;
        uint256 revision;
    }
    bytes32 private constant GRANT = keccak256("Grant(address player,address key,uint256 farm,uint256 permissions,uint256 seedLimit,uint256 itemLimit,uint256 actionLimit,uint256 validAfter,uint256 validUntil,uint256 epoch,uint256 revision)");
    bytes32 private constant BATCH = keccak256("Batch(bytes32 grantId,uint256 nonce,uint256 deadline,bytes32 callsHash)");
    uint256 private constant FARM = 1;
    uint256 private constant CARE = 2;
    uint256 private constant DAILY = 4;
    uint256 private constant TASK = 8;
    uint256 private constant SPEND = 16;
    uint256 private constant WISH = 32;
    uint256 private constant GOODS = 64;
    address private immutable installer;
    // Homestead, Workshop, Wildlife, Habitat, Village, NpcBoard, Monetary, WishingPool, OfficialStore
    address[9] public modules;
    Policy public policy = Policy(1 days, 100 ether, 500, 500, 127, 1);
    mapping(address => uint256) public epoch;
    mapping(bytes32 => Usage) public usage;

    event Bound(address[9] modules);
    event PolicyChanged(uint256 indexed revision,uint256 maxDuration,uint256 maxSeed,uint256 maxItems,uint256 maxActions,uint256 permissions);
    event Revoked(address indexed player, uint256 epoch);
    event Executed(bytes32 indexed grantId,address indexed player,uint256 nonce,uint256 count);
    error Unauthorized();
    error InvalidGrant();
    error InvalidPolicy();
    error InvalidBatch();
    error LimitExceeded();
    error Denied();

    constructor(address administrator) EIP712("BlockShire Game Sessions", "5") {
        if (administrator == address(0)) revert Unauthorized();
        installer = administrator;
    }

    function owner() public view returns (address) {
        return modules[0] == address(0) ? installer : ISessionHome(modules[0]).owner();
    }

    function bind(address[9] calldata targets) external nonReentrant {
        if (msg.sender != installer || modules[0] != address(0) || ISessionHome(targets[0]).owner() != installer)
            revert Unauthorized();
        for (uint256 i; i < targets.length; ++i) {
            if (targets[i].code.length == 0 || targets[i] == address(this)) revert Denied();
            for (uint256 j; j < i; ++j) if (targets[j] == targets[i]) revert Denied();
        }
        modules = targets;
        emit Bound(targets);
    }

    function setPolicy(uint256 duration,uint256 seed,uint256 items,uint256 actions,uint256 mask,uint256 expectedRevision)
        external nonReentrant
    {
        if (msg.sender != owner()) revert Unauthorized();
        if (policy.revision != expectedRevision || duration < 30 minutes || duration > 1 days ||
            seed > 1000 ether || items == 0 || items > 10000 || actions == 0 || actions > 2000 ||
            mask > 127 || (mask & WISH != 0 && mask & SPEND == 0)) revert InvalidPolicy();
        policy = Policy(duration,seed,items,actions,mask,expectedRevision+1);
        emit PolicyChanged(expectedRevision+1,duration,seed,items,actions,mask);
    }

    function revokeAll() external nonReentrant {
        emit Revoked(msg.sender, ++epoch[msg.sender]);
    }

    function grantId(Grant calldata g) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(GRANT, g)));
    }

    function batchDigest(bytes32 id,uint256 nonce,uint256 deadline,Call[] calldata calls) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(BATCH,id,nonce,deadline,keccak256(abi.encode(calls)))));
    }

    function execute(Grant calldata g,bytes calldata approval,uint256 nonce,uint256 deadline,Call[] calldata calls,bytes calldata signature)
        external nonReentrant
    {
        Policy memory p = policy;
        if (modules[0] == address(0) || g.player == address(0) || g.key == address(0) || g.key == g.player ||
            g.validAfter > block.timestamp || block.timestamp >= g.validUntil || g.validUntil - g.validAfter > p.maxDuration ||
            g.epoch != epoch[g.player] || g.revision != p.revision || g.permissions == 0 || (g.permissions & ~p.permissions) != 0 ||
            g.seedLimit > p.maxSeed || g.itemLimit > p.maxItems || g.actionLimit > p.maxActions ||
            (g.seedLimit != 0 && g.permissions & SPEND == 0) ||
            (g.permissions & WISH != 0 && g.permissions & SPEND == 0)) revert InvalidGrant();
        bytes32 id = grantId(g);
        Usage storage used = usage[id];
        if (calls.length == 0 || calls.length > 9 || nonce != used.nonce || deadline < block.timestamp ||
            deadline > block.timestamp + 90 || deadline > g.validUntil) revert InvalidBatch();
        if (!SignatureChecker.isValidSignatureNow(g.player,id,approval) ||
            ECDSA.recover(batchDigest(id,nonce,deadline,calls),signature) != g.key) revert Unauthorized();
        ISessionHome(modules[0]).farmRoster().requireKey(g.player,g.farm);
        ++used.nonce;
        used.actionsUsed += calls.length;
        if (used.actionsUsed > g.actionLimit) revert LimitExceeded();
        for (uint256 i; i < calls.length; ++i) _execute(g,calls[i],used);
        emit Executed(id,g.player,nonce,calls.length);
    }

    function _task(Grant calldata g,uint256 npc,uint256 day) private view returns (uint256,uint256) {
        ISessionBoard.Task[] memory active = ISessionBoard(modules[5]).activeTasks(g.player);
        for (uint256 i; i < active.length; ++i) {
            ISessionBoard.Task memory t = active[i];
            if (t.npcId != npc || t.day != day) continue;
            if (t.kind == 1) return (TASK,0);
            ISessionHome home = ISessionHome(modules[0]);
            bool goods = t.asset == home.farmGoods() && ((t.item >= 3000 && t.item <= 3015) ||
                (t.item >= 4000 && t.item <= 4015) || (t.item >= 6000 && t.item <= 6010));
            bool supply = t.asset == home.items() && (t.item == 7000 || t.item == 7001);
            if (t.kind == 0 && (goods || supply)) return (GOODS,t.units);
            revert Denied();
        }
        revert Denied();
    }

    // Exact selector, target and argument count. The target's ABI decoder validates
    // narrow fields. No supplied address can become a recipient or operator.
    function _execute(Grant calldata g,Call calldata c,Usage storage used) private {
        address target = c.target;
        bytes calldata data = c.data;
        if (data.length < 4) revert Denied();
        bytes4 op = bytes4(data[:4]);
        bytes calldata args = data[4:];
        uint256 required;
        uint256 cost;
        uint256 items;
        bool scoped;
        bool feeding;
        bool accelerated;
        if (target == modules[0]) {
            scoped = true;
            if (op == bytes4(keccak256("plant(uint8,uint8)")) && args.length == 64) {
                required = FARM;
                items = 1; // count starter plantings too
            } else if (args.length == 32 && (op == bytes4(keccak256("water(uint8)")) ||
                op == bytes4(keccak256("harvest(uint8)")) || op == bytes4(keccak256("fertilize(uint8)")))) {
                required = FARM;
                if (op == bytes4(keccak256("fertilize(uint8)"))) items = 1;
            } else if (op == bytes4(keccak256("buyAtPrice(uint256,uint256,uint256)")) && args.length == 96) {
                (uint256 item,uint256 units,uint256 price) = abi.decode(args,(uint256,uint256,uint256));
                if (item < 3000 || item > 3015 || units != 1) revert Denied();
                required = SPEND;
                cost = price;
            }
        } else if (target == modules[1]) {
            scoped = true;
            if (op == bytes4(keccak256("drawWater(uint256)")) && args.length == 32) {
                uint256 tool = abi.decode(args,(uint256));
                if (tool != 7002 && tool != 7003) revert Denied();
                required = FARM;
            } else if (op == bytes4(keccak256("fillTrough(uint8)")) && args.length == 32) required = CARE;
            else if (op == bytes4(keccak256("craftAtCost(uint256,uint256,uint256)")) && args.length == 96) {
                required = GOODS;
                (,,items) = abi.decode(args,(uint256,uint256,uint256));
            } else if (op == bytes4(keccak256("buyToolAt(uint256,uint256,uint256,uint64)")) && args.length == 128) {
                required = SPEND;
                (,,cost,) = abi.decode(args,(uint256,uint256,uint256,uint64));
            }
        } else if (target == modules[2]) {
            scoped = true;
            accelerated = op == bytes4(keccak256("feedAcceleratedAt(uint8,uint8)"));
            feeding = accelerated || op == bytes4(keccak256("feedAnimalAt(uint8,uint8)"));
            if (args.length == 64 && (feeding || op == bytes4(keccak256("collectAt(uint8,uint8)")))) required = CARE;
            if (op == bytes4(keccak256("scout()")) && args.length == 0) required = SPEND;
        } else if (target == modules[3]) {
            scoped = true;
            if (op == bytes4(keccak256("setEquipped(uint256,bool)")) && args.length == 64) {
                (uint256 pet,bool equip) = abi.decode(args,(uint256,bool));
                if (!equip) {
                    (bool assigned,uint256 key) = ISessionRules(target).assigned(g.player,pet);
                    if (!assigned || key != g.farm) revert Denied();
                }
                required = CARE;
            }
        } else if (target == modules[4]) {
            required = DAILY;
            if (op == bytes4(keccak256("eat(uint256,uint256,uint64)")) && args.length == 96)
                (,items,) = abi.decode(args,(uint256,uint256,uint64));
            else if (op == bytes4(keccak256("drinkBeer(uint64)")) && args.length == 32) items = 1;
            else if (op == bytes4(keccak256("brew(uint256,uint64)")) && args.length == 64) {
                (uint16 wheat,,,,) = ISessionRules(target).beerRules();
                items = wheat * abi.decode(args,(uint256));
            } else if (op == bytes4(keccak256("sleep(uint256,uint64)")) && args.length == 64) {
                if (ISessionHome(modules[0]).farmRoster().houseOf(g.player,g.farm) != abi.decode(args,(uint256))) revert Denied();
            } else if (op != bytes4(keccak256("wake()")) || args.length != 0) revert Denied();
        } else if (target == modules[5]) {
            scoped = true;
            if ((op == bytes4(keccak256("acceptAtTerms(uint256,uint256,uint256,uint256)")) && args.length == 128) ||
                (op == bytes4(keccak256("recordRain()")) && args.length == 0)) required = TASK;
            if (op == bytes4(keccak256("deliver(uint256,uint256)")) && args.length == 64) {
                (uint256 npc,uint256 day) = abi.decode(args,(uint256,uint256));
                (required,items) = _task(g,npc,day);
            }
        } else if (target == modules[6] && op == bytes4(keccak256("buyMeal(uint8,uint64,uint256,uint256)")) && args.length == 128) {
            (,,cost,) = abi.decode(args,(uint8,uint64,uint256,uint256));
            required = SPEND;
        } else if (target == modules[7] && op == bytes4(keccak256("wish(uint8)")) && args.length == 32) {
            // Reserve the full amount even if the inventory snapshot settles later.
            cost = uint256(abi.decode(args,(uint8))) * 1 ether;
            required = WISH | SPEND;
        } else if (target == modules[8] && op == bytes4(keccak256("buyAt(uint256,address,uint256,uint256,uint256,uint64)")) && args.length == 192) {
            (,address asset,uint256 item,,uint256 price,) = abi.decode(args,(uint256,address,uint256,uint256,uint256,uint64));
            ISessionHome home = ISessionHome(modules[0]);
            if (!((asset == home.items() && (item == 7000 || item == 7001)) ||
                (asset == home.farmGoods() && item >= 3000 && item <= 3015))) revert Denied();
            required = SPEND;
            cost = price;
        }
        if (required == 0 || (g.permissions & required) != required) revert Denied();
        used.seedSpent += cost;
        used.itemsUsed += items;
        if (used.seedSpent > g.seedLimit || used.itemsUsed > g.itemLimit) revert LimitExceeded();

        // Only this contract constructs atFarm. Both frames receive the verified
        // identity, even across FarmScope's internal delegatecall. No raw wrapper
        // or user-supplied suffix passes the length and selector checks above.
        bytes memory payload = abi.encodePacked(data,g.player);
        if (scoped) payload = abi.encodePacked(abi.encodeWithSignature("atFarm(uint256,bytes)",g.farm,payload),g.player);
        (bool ok,bytes memory answer) = target.call(payload);
        if (!ok) assembly ("memory-safe") { revert(add(answer,32),mload(answer)) }
        if (feeding) {
            // The chosen farm is now in focus. The pen recipe is locked while occupied.
            (,,,uint8 amount,,) = ISessionRules(modules[1]).penRules(g.player,abi.decode(args,(uint8)));
            used.itemsUsed += uint256(amount) + (accelerated ? 1 : 0);
            if (used.itemsUsed > g.itemLimit) revert LimitExceeded();
        }
    }
}

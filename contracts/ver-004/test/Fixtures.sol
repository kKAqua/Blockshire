// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {EngineFactory} from "../src/GameEngine.sol";
import {Homestead} from "../src/Homestead.sol";
import {Seed} from "../src/GenesisAssets.sol";

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Genesis, IRandomSource} from "../src/Genesis.sol";

interface IRandomConsumer {
    function fulfill(uint256 id, uint256 word) external;
}

interface FactoryVM {
    function deployCode(string calldata artifact, bytes calldata args) external returns (address);
}

contract MockDollar is ERC20 {
    constructor(string memory ticker) ERC20("Blockshire mock dollar", ticker) {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function faucet(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }
}

/// @dev Local fixture only. Tests choose exact values for boundary coverage.
contract MockSource is EngineFactory, IRandomSource {
    FactoryVM private constant vm = FactoryVM(address(uint160(uint256(keccak256("hevm cheat code")))));

    constructor() EngineFactory(vm.deployCode("RoundFactory.sol:RoundFactory", abi.encode(vm.deployCode("FarmBalance.sol:BalanceFactory", abi.encode(vm.deployCode("FarmSupport.sol:FarmSupport", abi.encode(vm.deployCode("EstateFactory.sol:EstateFactory", "")))))))) {}

    mapping(address => mapping(uint256 => bool)) public requested;

    mapping(address => mapping(uint256 => uint256)) public deliveriesRequested;

    function requestFounder(uint256 id) external {
        ++deliveriesRequested[msg.sender][id];
        requested[msg.sender][id] = true;
    }

    function request(uint256 id) external {
        ++deliveriesRequested[msg.sender][id];
        requested[msg.sender][id] = true;
    }

    function answer(address consumer, uint256 id, uint256 word) external {
        require(requested[consumer][id], "Unknown request");
        IRandomConsumer(consumer).fulfill(id, word);
    }

    function deliver(Genesis game, uint256 id, uint256 word) external {
        require(requested[address(game)][id], "Unknown request");
        game.fulfill(id, word);
    }
}

/// @dev Only for legacy isolation tests: alternating clear/rain prevents drought;
/// fixed produce isolates inventory/accounting from the separately tested weather system.
contract BaselineHomestead is Homestead {
    constructor(address admin, Seed token, address treasury, address game) Homestead(admin, token, treasury, game) {}

    function weatherForDay(Climate, uint256 day) public pure override returns (Weather) {
        return day % 2 == 0 ? Weather.Clear : Weather.Rain;
    }

    function productionResult(Climate, uint8, uint256, bytes32, uint256 baseUnits, bool)
        public
        pure
        override
        returns (Weather, uint256, bool)
    {
        return (Weather.Clear, baseUnits, false);
    }
}

/// @dev Drought-specific test fixture: no rain at all; all other production logic is real.
contract DryHomestead is Homestead {
    constructor(address admin, Seed token, address treasury, address game) Homestead(admin, token, treasury, game) {}

    function weatherForDay(Climate, uint256) public pure override returns (Weather) {
        return Weather.Clear;
    }
}

/// @dev Isolate the previous distributor and local reserve tests without the policy layer.
/// Production Genesis requires binding the economy before the first quote can open.
contract FixtureGenesis is Genesis {
    constructor(address admin, IRandomSource randomSource) Genesis(admin, randomSource) {}
    function _requireSetup() internal pure override {}
}

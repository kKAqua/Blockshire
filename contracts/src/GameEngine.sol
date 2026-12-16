// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits, IGameEngine} from "./Traits.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";

/// @notice Extension interface for separate gameplay features. No callback into core settlement.
interface IGameplayModule {
    function evaluate(address game, address player, bytes calldata context) external view returns (uint256);
}

/// @notice Immutable settlement rules over the player's actual equipment and held pets.
contract GameEngine is IGameEngine {
    AttributeRegistry public immutable attributes;

    struct Totals {
        uint256 growth;
        uint256 water;
        uint256 fertilizer;
        uint256 coast;
        uint256 taming;
        uint256 amplifier;
    }

    struct Module {
        address implementation;
        bytes32 codeHash;
    }
    mapping(bytes32 => Module) public modules;
    event ModuleAdded(bytes32 indexed key, address indexed implementation, bytes32 codeHash);
    error InvalidModule();
    error Unauthorized();

    constructor(AttributeRegistry registry) {
        attributes = registry;
    }

    function _home() private view returns (Homestead) {
        return Homestead(address(attributes.game().homestead()));
    }

    function _add(Totals memory total, Traits.Category category, uint32 generation, uint256 typeId) private view {
        Traits.Bonuses memory b = attributes.profile(category, generation, typeId).bonuses;
        total.growth += b.growth;
        total.water += b.firstWater;
        total.fertilizer += b.fertilize;
        total.coast += b.coastGrowth;
        total.taming += b.taming;
        total.amplifier += b.petAmplifier;
    }

    function activeEffects(address player)
        public
        view
        returns (
            uint256 growthBps,
            uint256 petBps,
            uint256 firstWaterBps,
            uint256 fertilizerBps,
            uint256 tamingMultiplierBps
        )
    {
        Homestead home = _home();
        (bool hasCharacter, uint256 character, uint256 house, uint256 farm, bool hasHouse, bool hasFarm) =
            home.equipped(player);
        Totals memory total;
        if (hasCharacter) {
            (uint32 generation, uint256 typeId) = home.characters().designOf(character);
            _add(total, Traits.Category.Character, generation, typeId);
        }
        if (hasHouse) {
            (, uint32 generation,) = home.propertyInfo(AssetRegistry.Kind.House, house);
            _add(total, Traits.Category.House, generation, house);
        }
        if (hasFarm) {
            (, uint32 generation, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
            _add(total, Traits.Category.Farm, generation, farm);
            if (climate == AssetRegistry.Climate.Coast) total.growth += total.coast;
        }
        if (address(home.wildlife()) != address(0)) {
            petBps = home.wildlife().boost(player) * (Traits.BASE + total.amplifier) / Traits.BASE;
        }
        growthBps = Traits.BASE + total.growth + petBps;
        firstWaterBps = Traits.WATER * (Traits.BASE + total.water) / Traits.BASE;
        fertilizerBps = Traits.FERTILIZER * (Traits.BASE + total.fertilizer) / Traits.BASE;
        if (firstWaterBps > Traits.BASE) firstWaterBps = Traits.BASE;
        if (fertilizerBps > Traits.BASE) fertilizerBps = Traits.BASE;
        tamingMultiplierBps = Traits.BASE + total.taming;
    }

    /// @notice Apply the relative bonus once and cap the probability at 100%.
    function tamingChance(address player, uint16 chance) external view returns (uint16) {
        (,,,, uint256 multiplier) = activeEffects(player);
        uint256 adjusted = uint256(chance) * multiplier / Traits.BASE;
        return uint16(adjusted > Traits.BASE ? Traits.BASE : adjusted);
    }

    /// @notice Optional read-only mechanics have distinct permanent keys. They have no write privileges.
    function registerModule(bytes32 key, address implementation) external {
        if (msg.sender != _home().owner()) revert Unauthorized();
        if (key == bytes32(0) || implementation.code.length == 0 || modules[key].implementation != address(0)) {
            revert InvalidModule();
        }
        modules[key] = Module(implementation, implementation.codehash);
        emit ModuleAdded(key, implementation, implementation.codehash);
    }

    function moduleValue(bytes32 key, address player, bytes calldata context) external view returns (uint256) {
        Module memory m = modules[key];
        if (m.implementation == address(0) || m.implementation.codehash != m.codeHash) revert InvalidModule();
        return IGameplayModule(m.implementation).evaluate(address(attributes.game()), player, context);
    }
}

/// @dev The round bootstrap deploys the fixed engine bytecode in a separate creation frame.
/// It receives no permissions on the new engine or its registry.
abstract contract EngineFactory {
    function createEngine(AttributeRegistry attributes) external returns (GameEngine) {
        require(address(attributes.game()) == msg.sender);
        return new GameEngine(attributes);
    }
}

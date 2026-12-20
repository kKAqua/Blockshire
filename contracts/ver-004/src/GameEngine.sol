// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Inventory, Seed, SeedFactory} from "./GenesisAssets.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {FarmRules} from "./FarmRules.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits, IGameEngine} from "./Traits.sol";
import {Homestead, IInventoryFactory} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";

/// @notice Extension interface for separate gameplay features. No callback into core settlement.
interface IPetBoost {
    function boostAt(address player, uint64 version) external view returns (uint256);
}

interface IGameplayModule {
    function evaluate(address game, address player, bytes calldata context) external view returns (uint256);
}

/// @notice Immutable settlement rules over the player's actual equipment and held pets.
contract GameEngine is IGameEngine {
    using Strings for uint256;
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

    address public immutable factory = msg.sender;
    error UnknownType();

    Inventory private immutable goods;
    Inventory private immutable toolsInventory;

    constructor(AttributeRegistry registry) {
        attributes = registry;
        (goods, toolsInventory) = IInventoryFactory(msg.sender).createInventories(address(registry.game()));
    }

    function inventories() external view returns (Inventory, Inventory) {
        return (goods, toolsInventory);
    }

    function inventoryTraits(bool tools, uint256 id) external view returns (Traits.Data memory t) {
        t.typeId = id;
        t.generation = 1;
        if (!tools) {
            if (id >= 3000 && id <= 3015) {
                t.category = Traits.Category.Seed;
                t.variant = id - 3000;
                // Unplanted seeds show the neutral-climate reference. Each planted
                // bed uses its own climate-adjusted target for all care thresholds.
                (GenesisPlan.Crop memory crop,) = _home().balanceRules().cropRule(uint8(t.variant));
                uint256 base = crop.baseBlocks;
                (uint16 interval,,,) = _home().balanceRules().cropCare(uint8(t.variant));
                t.waterCapacity = uint32((base * interval + 9999) / 10000);
                t.waterPerBlock = 1;
            } else if (id >= 4000 && id <= 4015) {
                t.category = Traits.Category.Crop;
                t.variant = id - 4000;
            } else if (id >= 5000 && id <= 5010) {
                t.category = Traits.Category.Livestock;
                t.variant = id - 5000;
                (t.waterCapacity,) = _home().balanceRules().troughRule();
                (,t.waterPerBlock,) = _home().balanceRules().breedRule(uint8(t.variant));
            } else if (id >= 6000 && id <= 6010) {
                t.category = Traits.Category.Product;
                t.variant = id - 6000;
            } else {
                revert UnknownType();
            }
        } else if (id == 7000) {
            t.category = Traits.Category.Fertilizer;
            t.effect = Traits.Effect.FertilizerCredit;
            t.bonusBps = _home().talentLogic().effectBps(7000);
        } else if (id == 7001) {
            t.category = Traits.Category.Feed;
            t.effect = Traits.Effect.FeedCredit;
            t.bonusBps = _home().talentLogic().effectBps(7001);
        } else if (id == 7002 || id == 7003) {
            t.category = id == 7002 ? Traits.Category.WateringCan : Traits.Category.Bucket;
            (t.wellCostBps, t.usesPerFill) = _home().talentLogic().fill(id);
        } else if (id >= 7004 && id <= 7006) {
            t.category = Traits.Category(uint8(Traits.Category.Hoe) + uint8(id - 7004));
        } else {
            t.generation = attributes.itemGeneration(id);
            if (t.generation == 0) revert UnknownType();
            t.category = Traits.Category.Item;
            t.variant = id;
        }
    }

    function _attribute(string memory key, string memory value) private pure returns (string memory) {
        return string.concat('{"trait_type":"', key, '","value":"', value, '"}');
    }

    /// @dev Serialize only the immutable input supplied by the linked metadata reader.
    function renderURI(Traits.Data calldata t, uint256 id, string calldata base, string calldata art)
        external
        view
        returns (string memory)
    {
        if (bytes(base).length != 0) {
            if (t.category == Traits.Category.Character) return string.concat(base, id.toString(), ".json");
            if (t.category == Traits.Category.Pet) {
                // A pet ID is assigned at tame time. Every instance of a design in a generation
                // shares its static description, never its ownership or equipment state.
                return string.concat(base, uint256(t.generation).toString(), "/", t.typeId.toString(), ".json");
            }
            // Resolve the ERC-1155 {id} convention here, including the leading zeros.
            bytes memory hexId = bytes(id.toHexString(32));
            bytes memory filename = new bytes(64);
            for (uint256 i; i < 64; ++i) {
                filename[i] = hexId[i + 2];
            }
            return string.concat(base, string(filename), ".json");
        }
        (string memory category, string memory resources) =
            displayAttributes(t.category, t.waterCapacity, t.waterPerBlock, t.wellCostBps, t.usesPerFill);
        string memory attrs = string.concat(
            _attribute("Generation", t.generationLabel),
            ',{"trait_type":"Generation ID","value":',
            uint256(t.generation).toString(),
            "}",
            ",",
            _attribute("Design ID", t.typeId.toString()),
            ",",
            _attribute("Category", category),
            ",",
            _attribute("Variant", t.variant.toString())
        );
        if (t.category == Traits.Category.Character) {
            attrs = string.concat(attrs, ",", _attribute("Race", _home().raceName(uint8(t.variant))));
        }
        if (t.climate != 0) {
            string[4] memory climates = ["None", "Plains", "Coast", "Highlands"];
            attrs = string.concat(attrs, ",", _attribute("Climate", climates[t.climate]));
        }
        attrs = string.concat(attrs, EngineFactory(factory).seedFactory().effectAttributes(t), resources);
        string memory image = bytes(art).length == 0 ? "" : string.concat(',"image":"', art, '"');
        bytes memory json = abi.encodePacked(
            '{"name":"BlockShire ', category, " #", id.toString(), '"', image, ',"attributes":[', attrs, "]}"
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    /// @dev Static design metadata describes capacity, never a holder's live wear.
    function displayAttributes(Traits.Category category, uint32 cap, uint16 rate, uint16 cost, uint8 uses)
        public
        view
        returns (string memory name, string memory resources)
    {
        string[16] memory names = [
            "Character",
            "House",
            "Farm",
            "Pet",
            "Seed",
            "Crop",
            "Livestock",
            "Product",
            "Fertilizer",
            "Item",
            "Feed",
            "Watering can",
            "Bucket",
            "Hoe",
            "Hammer",
            "Sickle"
        ];
        name = names[uint8(category)];
        resources = _resourceAttributes(cap, rate, cost, uses);
        if (category >= Traits.Category.WateringCan) {
            uint256 id = 7002 + uint256(uint8(category)) - uint8(Traits.Category.WateringCan);
            uint256 durability = _home().talentLogic().durability(id);
            resources = string.concat(resources, ',{"trait_type":"Durability","value":', Strings.toString(durability), "}");
        }
    }

    function _resourceAttributes(uint32 cap, uint16 rate, uint16 cost, uint8 uses)
        private
        pure
        returns (string memory)
    {
        if (cap != 0) {
            return string.concat(
                ',{"trait_type":"Water capacity","value":',
                Strings.toString(cap),
                '},{"trait_type":"Water per block","value":',
                Strings.toString(rate),
                "}"
            );
        }
        if (cost != 0) {
            return string.concat(
                ',{"trait_type":"Well cost (bps)","value":',
                Strings.toString(cost),
                '},{"trait_type":"Uses per fill","value":',
                Strings.toString(uses),
                "}"
            );
        }
        return "";
    }

    function _home() private view returns (Homestead) {
        return Homestead(address(attributes.game().homestead()));
    }

    function _add(Totals memory total, Traits.Category category, uint32 generation, uint256 typeId, uint64 version)
        private
        view
    {
        Traits.Bonuses memory b = attributes.profileAt(category, generation, typeId, version).bonuses;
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
        return _effects(player, type(uint64).max);
    }

    function growthAt(address player, uint64 version) external view returns (uint256 rate) {
        (rate,,,,) = _effects(player, version);
    }

    function _effects(address player, uint64 version)
        private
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
            _add(total, Traits.Category.Character, generation, typeId, version);
        }
        if (hasHouse) {
            (, uint32 generation,) = home.propertyInfo(AssetRegistry.Kind.House, house);
            _add(total, Traits.Category.House, generation, house, version);
        }
        if (hasFarm) {
            (, uint32 generation, AssetRegistry.Climate climate) = home.propertyInfo(AssetRegistry.Kind.Farm, farm);
            _add(total, Traits.Category.Farm, generation, farm, version);
            if (climate == AssetRegistry.Climate.Coast) total.growth += total.coast;
        }
        if (address(home.wildlife()) != address(0)) {
            uint256 pets = address(attributes.talents()) == address(0)
                ? home.wildlife().boost(player)
                : IPetBoost(home.wildlife().habitat()).boostAt(player, version);
            petBps = pets * (Traits.BASE + total.amplifier) / Traits.BASE;
        }
        growthBps = Traits.BASE + total.growth + petBps;
        firstWaterBps = home.talentLogic().effectBps(7002) * (Traits.BASE + total.water) / Traits.BASE;
        fertilizerBps = home.talentLogic().effectBps(7000) * (Traits.BASE + total.fertilizer) / Traits.BASE;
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
    SeedFactory public immutable seedFactory = new SeedFactory();
    address public immutable roundFactory;

    constructor(address factory_) {
        require(factory_.code.length != 0);
        roundFactory = factory_;
    }

    function createSeed() external returns (Seed) {
        return seedFactory.create(msg.sender);
    }

    /// @dev Only the immutable pair returned to the linked Homestead is recognized.
    /// The factory cannot register another pair or issue any assets.
    function createInventories(address game) external returns (Inventory goods, Inventory tools) {
        return IInventoryFactory(roundFactory).createInventories(game);
    }

    function createEngine(AttributeRegistry attributes) external returns (GameEngine) {
        require(address(attributes.game()) == msg.sender);
        return new GameEngine(attributes);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {VaultFactory} from "./VaultFactory.sol";
import {TalentLogic} from "./TalentLogic.sol";
import {FarmSupport} from "./FarmSupport.sol";
import {Inventory, Seed, SeedFactory} from "./GenesisAssets.sol";
import {Bestiary} from "./Bestiary.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {FarmRules} from "./FarmRules.sol";
import {StudioArt} from "./StudioArt.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits, IGameEngine} from "./Traits.sol";
import {Homestead, IWildlife, IInventoryFactory, ITalentLogicFactory} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {IRoundAccess} from "./IRoundAccess.sol";

/// @notice Extension interface for separate gameplay features. No callback into core settlement.
interface IPetBoost {
    function tokenAttributes(uint256 id) external view returns (string memory);
    function partyStats(address player, uint64 version, uint8 climate) external view returns (uint256);
}

interface IDirectoryPolicy {
    function animalNFT() external view returns (address);
}

interface IStudioPortrait {
    function portrait(address collection, uint256 id, uint256 design) external view returns (string memory);
}

interface IGameplayModule {
    function evaluate(address game, address player, bytes calldata context) external view returns (uint256);
}

/// @notice Immutable settlement rules over the player's actual equipment and equipped pets.
contract GameEngine is IGameEngine {
    using Strings for uint256;
    AttributeRegistry public attributes;

    function defaultSpawn(uint8 species) external pure returns (Bestiary.Spawn memory) {
        return Bestiary.defaults(species);
    }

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

    address public factory = msg.sender;
    error UnknownType();

    Inventory private goods;
    Inventory private toolsInventory;

    constructor(AttributeRegistry registry) {
        attributes = registry;
        (goods, toolsInventory) = IInventoryFactory(msg.sender).createInventories(address(registry.game()));
    }

    error UnknownCollection();

    // Keep shop and livestock directories separate from the six collections
    // admitted for gameplay traits, image overrides and treasury valuation.
    function directoryNFT(address token, bool stable) external view returns (bool) {
        Homestead h = _home();
        if (token == address(0) || address(h) == address(0)) revert UnknownCollection();
        if (token == address(h.characters()) || token == address(h.houses()) ||
            token == address(h.farms()) || token == address(h.wildlife())) return true;
        if (token == address(h.farmGoods()) || token == address(h.items())) return false;
        if (stable) {
            if (token == h.characters().wardrobe() || token == h.houses().furniture()) return false;
            address policy = IRoundAccess(address(attributes.game())).policy();
            if (policy != address(0) && token == IDirectoryPolicy(policy).animalNFT()) return true;
        }
        revert UnknownCollection();
    }

    function inventories() external view returns (Inventory, Inventory) {
        return (goods, toolsInventory);
    }

    function inventoryTraits(bool tools, uint256 id) external view returns (Traits.Data memory t) {
        return VaultFactory(_support().estates().vaultFactory()).inventoryTraits(attributes, tools, id);
    }

    function _attribute(string memory key, string memory value) private pure returns (string memory) {
        return string.concat('{"trait_type":"', key, '","value":"', value, '"}');
    }

    function _number(string memory key, uint256 value) private pure returns (string memory) {
        return string.concat(',{"trait_type":"', key, '","value":', value.toString(), "}");
    }

    function _effectLabel(uint256 id) private pure returns (string memory) {
        return StudioArt.label(
            "None|Growth|First watering|Fertilizing|Coastal growth|Taming|Pet amplifier|Fertilizer credit|Feed credit|Tropical growth|Lucky harvest|Encounter|Night growth|Flower growth|Wear reduction|Cold growth|Plains growth|Highlands growth|",
            hex"00050c1b27363d4b5d697987919eacbbc7d5e6", id);
    }

    function _effectAttributes(Traits.Data calldata t) private pure returns (string memory attrs) {
        if (t.effect != Traits.Effect.None) {
            attrs = string.concat(",", _attribute("Effect", _effectLabel(uint8(t.effect))), _number("Bonus (bps)", t.bonusBps));
        }
        // The two fixed arrays are consecutive groups in the Effect enum,
        // separated by the two inventory credits. Avoid copying the full trait record.
        Traits.Bonuses calldata b = t.bonuses;
        uint16[6] memory base = [b.growth, b.firstWater, b.fertilize, b.coastGrowth, b.taming, b.petAmplifier];
        unchecked {
            for (uint256 i; i < 13; ++i) {
                uint256 value = i < 6 ? base[i] : t.special[i - 6];
                if (value != 0) {
                    string memory label = _effectLabel(i < 6 ? i + 1 : i + 3);
                    attrs = string.concat(attrs, _number(string.concat(label, " (bps)"), value));
                }
            }
        }
    }

    /// @dev Render the inline JSON from the verified traits supplied by the linked metadata reader.
    function renderURI(Traits.Data calldata t, uint256 id, string calldata art, address collection, bool directory)
        external
        view
        returns (string memory)
    {
        (string memory category, string memory resources) =
            displayAttributes(t.category, t.waterCapacity, t.waterPerBlock, t.wellCostBps, t.usesPerFill);
        string memory attrs = string.concat(
            _attribute("Generation", t.generationLabel),
            _number("Generation ID", t.generation),
            ",",
            _attribute("Design ID", t.typeId.toString()),
            ",",
            _attribute("Category", category),
            ",",
            _attribute("Variant", t.variant.toString())
        );
        if (t.category == Traits.Category.Seed || t.category == Traits.Category.Livestock) {
            // The registry's immutable game is the linked Homestead's admission.
            // This is the current design limit, never a planted bed's deadline.
            uint32 life = IRoundAccess(address(attributes.game())).maxLifespan(id);
            attrs = string.concat(attrs, _number("Maximum Lifespan (ticks)", life));
        }
        Homestead home = _home();
        if (t.category == Traits.Category.Character) {
            attrs = string.concat(attrs, ",", _attribute("Race", home.raceName(uint8(t.variant))));
        }
        if (t.category == Traits.Category.Pet) {
            attrs = string.concat(attrs, IPetBoost(home.wildlife().habitat()).tokenAttributes(id));
        }
        if (t.climate != 0) {
            string memory climate = StudioArt.label("None|Plains|Coast|Highlands|", hex"00050c121c", t.climate);
            attrs = string.concat(attrs, ",", _attribute("Climate", climate));
        }
        FarmSupport support = _support();
        if (t.category == Traits.Category.Farm || t.category == Traits.Category.House || t.category == Traits.Category.Seed) {
            attrs = string.concat(attrs, support.estates().extraAttributes(home, id, t.category));
        }
        if (t.category == Traits.Category.Farm) {
            attrs = string.concat(attrs, support.paidFactory().plotAttributes(address(home.cropland()),
                address(home.animalAppraisal()), id));
        }
        attrs = string.concat(attrs, _effectAttributes(t), resources);
        string memory image = art;
        if (!directory && (t.category == Traits.Category.Character || t.category == Traits.Category.Pet)
            && t.generation == 1 && bytes(art).length == 0) {
            address room = home.characters().wardrobe();
            if (room != address(0)) image = IStudioPortrait(room).portrait(collection, id, t.typeId);
        }
        return support.estates().inlineJSON(home, id, category, image, attrs,
            t.category, t.generation, t.typeId, collection, directory);
    }

    /// @dev Static design metadata describes capacity, never a holder's live wear.
    function displayAttributes(Traits.Category category, uint32 cap, uint16 rate, uint16 cost, uint8 uses)
        public
        view
        returns (string memory name, string memory resources)
    {
        return _support().estates().displayAttributes(_home(), category, cap, rate, cost, uses);
    }

    function _support() private view returns (FarmSupport) {
        return ITalentLogicFactory(EngineFactory(factory).roundFactory()).balanceFactory().support();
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
        uint8 region;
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
            region = uint8(climate);
            if (climate == AssetRegistry.Climate.Coast) total.growth += total.coast;
        }
        IWildlife wildlife = home.wildlife();
        if (address(wildlife) != address(0)) {
            uint256 stats = IPetBoost(wildlife.habitat()).partyStats(player, version, region);
            uint256 pets = uint32(stats);
            total.water += uint32(stats >> 32);
            total.fertilizer += uint32(stats >> 64);
            total.taming += uint32(stats >> 96);
            total.amplifier += uint32(stats >> 128);
            petBps = pets * (Traits.BASE + total.amplifier) / Traits.BASE;
        }
        growthBps = Traits.BASE + total.growth + petBps;
        TalentLogic talent = home.talentLogic();
        firstWaterBps = talent.effectBps(7002) * (Traits.BASE + total.water) / Traits.BASE;
        fertilizerBps = talent.effectBps(7000) * (Traits.BASE + total.fertilizer) / Traits.BASE;
        if (firstWaterBps > Traits.BASE) firstWaterBps = Traits.BASE;
        if (fertilizerBps > Traits.BASE) fertilizerBps = Traits.BASE;
        tamingMultiplierBps = Traits.BASE + total.taming;
        if (version == type(uint64).max) {
            Seed token = Seed(address(home.currency()));
            firstWaterBps = token.mealAdjusted(player, firstWaterBps, 2);
            tamingMultiplierBps = token.mealAdjusted(player, tamingMultiplierBps, 3);
        }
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
    SeedFactory public seedFactory = new SeedFactory();
    address public roundFactory;

    constructor(address factory_) {
        require(factory_.code.length != 0);
        roundFactory = factory_;
    }

    function createSeed() external virtual returns (Seed) {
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

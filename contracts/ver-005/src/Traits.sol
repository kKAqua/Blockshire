// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC4906} from "@openzeppelin/contracts/interfaces/IERC4906.sol";

/// @notice A category and a local variant identify the gameplay rules. Bps are relative
/// bonuses, except for fertilizer's base progress credit. 10,000 bps = 100%.
library Traits {
    enum Category {
        Character,
        House,
        Farm,
        Pet,
        Seed,
        Crop,
        Livestock,
        Product,
        Fertilizer,
        Item,
        Feed,
        WateringCan,
        Bucket,
        Hoe,
        Hammer,
        Sickle
    }
    enum Effect {
        None,
        Growth,
        FirstWater,
        Fertilize,
        CoastGrowth,
        Taming,
        PetAmplifier,
        FertilizerCredit,
        FeedCredit,
        TropicalGrowth,
        LuckyHarvest,
        Encounter,
        NightGrowth,
        FlowerGrowth,
        WearReduction,
        ColdGrowth,
        PlainsGrowth,
        HighlandGrowth
    }

    /// @notice Independent modifiers in bps. Each field is optional and can be combined.
    struct Bonuses {
        uint16 growth;
        uint16 firstWater;
        uint16 fertilize;
        uint16 coastGrowth;
        uint16 taming;
        uint16 petAmplifier;
    }

    struct Data {
        Category category;
        uint32 generation;
        string generationLabel;
        uint256 variant;
        uint8 climate;
        Effect effect;
        uint16 bonusBps;
        uint256 typeId;
        Bonuses bonuses;
        uint32 waterCapacity;
        uint16 waterPerBlock;
        uint16 wellCostBps;
        uint8 usesPerFill;
        uint16[7] special;
    }

    function scaled(uint256 base, uint256 talentValue) internal pure returns (uint16) {
        uint256 value = base * (1000 + talentValue) / 1000;
        return value > 65535 ? 65535 : uint16(value);
    }

    uint256 internal constant BASE = 10_000;

    /// @dev Preserve the single-effect preview. All calculations use the full vector.
    function primary(Bonuses memory b) internal pure returns (Effect, uint16) {
        if (b.growth != 0) return (Effect.Growth, b.growth);
        if (b.firstWater != 0) return (Effect.FirstWater, b.firstWater);
        if (b.fertilize != 0) return (Effect.Fertilize, b.fertilize);
        if (b.coastGrowth != 0) return (Effect.CoastGrowth, b.coastGrowth);
        if (b.taming != 0) return (Effect.Taming, b.taming);
        if (b.petAmplifier != 0) return (Effect.PetAmplifier, b.petAmplifier);
        return (Effect.None, 0);
    }
}

interface IGameEngine {
    function growthAt(address player, uint64 version) external view returns (uint256);
    function factory() external view returns (address);
    function tamingChance(address player, uint16 chance) external view returns (uint16);
    function activeEffects(address player) external view returns (uint256, uint256, uint256, uint256, uint256);
}

interface ITraitReader {
    function assetTraits(address collection, uint256 id) external view returns (Traits.Data memory);
    function metadataURI(address collection, uint256 id) external view returns (string memory);
}

abstract contract ReadableAsset {
    // Assigned in the constructor only. A storage slot prevents repeated address
    // literals in Homestead's embedded character and property initcodes.
    ITraitReader public reader;

    constructor(address game) {
        reader = ITraitReader(game);
    }

    function traits(uint256 id) external view returns (Traits.Data memory) {
        return reader.assetTraits(address(this), id);
    }

    function _metadata(uint256 id) internal view returns (string memory) {
        return reader.metadataURI(address(this), id);
    }
}

/// @dev Emit EIP-4906 from the collection that owns the token. This path
/// cannot change equipment, inventory, sale nonces, traits or ownership.
abstract contract ReadableNFT is IERC4906, ReadableAsset {
    // ERC-4906 is event-only, so the standard specifies this ID explicitly.
    bytes4 internal constant ERC4906_INTERFACE_ID = 0x49064906;

    function _equippedTrait(bool active) internal pure returns (string memory) {
        return string.concat(',{"trait_type":"Equipped","value":"', active ? "Yes" : "No", '"}');
    }

    function metadataChanged(uint256 id) external {
        require(msg.sender == address(reader));
        if (id == type(uint256).max) emit BatchMetadataUpdate(0, id);
        else emit MetadataUpdate(id);
    }
}

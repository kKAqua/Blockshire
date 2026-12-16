// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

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
        Fertilizer
    }
    enum Effect {
        None,
        Growth,
        FirstWater,
        Fertilize,
        CoastGrowth,
        Taming,
        PetAmplifier,
        FertilizerCredit
    }

    struct Data {
        Category category;
        uint32 generation;
        string generationLabel;
        uint256 variant;
        uint8 climate;
        Effect effect;
        uint16 bonusBps;
    }

    uint256 internal constant BASE = 10_000;
    uint16 internal constant WATER = 1000;
    uint16 internal constant FERTILIZER = 2000;

    /// @dev Shared by settlement and metadata. The seven proposed talents grant no bonus.
    function talent(uint256 race) internal pure returns (Effect, uint16) {
        if (race == 0) return (Effect.Growth, 500);
        if (race == 1) return (Effect.FirstWater, 2000);
        if (race == 6) return (Effect.Fertilize, 2000);
        if (race == 7) return (Effect.CoastGrowth, 1200);
        if (race == 8) return (Effect.Taming, 1500);
        if (race == 12) return (Effect.PetAmplifier, 1000);
        return (Effect.None, 0);
    }

    function multiplier(uint256 race, Effect target) internal pure returns (uint256) {
        (Effect effect, uint16 bps) = talent(race);
        return BASE + (effect == target ? bps : 0);
    }
}

interface ITraitReader {
    function assetTraits(address collection, uint256 id) external view returns (Traits.Data memory);
    function metadataURI(address collection, uint256 id) external view returns (string memory);
}

abstract contract ReadableAsset {
    ITraitReader public immutable reader;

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

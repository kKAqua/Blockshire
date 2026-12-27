// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// IDs use native collection numbers. Character and pet design keys include the generation.
library CatalogRules {
    error InvalidDesign();
    // Art must precede native issuance. Never decorate an existing generation
    // retroactively, even if an admin used the original registration API.
    function check(address round,uint8 kind, uint256 id, uint16 base) internal view {
        IDesignGame game = IDesignGame(round);
        if (kind == 6 || kind == 9) {
            if (game.attributes().hasDesign(kind-6,uint32(id>>32),uint32(id))) revert InvalidDesign();
        } else if (kind == 7 || kind == 8) {
            (,uint32 generation,) = game.homestead().propertyInfo(kind-6,id);
            if (generation != 0) revert InvalidDesign();
        } else if (kind == 11 && game.attributes().itemGeneration(id) != 0) revert InvalidDesign();
        bool valid;
        if (kind == 5) valid = id >= 65 && id <= 255 && base >= 1 && base <= 64;
        else if (kind == 6 || kind == 9) {
            valid = id >> 32 >= 2 && id <= type(uint64).max &&
                (kind == 6 ? base <= 255 : uint32(id) != 0 && base >= 1 && base <= 15);
        } else if (kind == 7 || kind == 8) valid = id >= 3 && id <= type(uint32).max && base < 3;
        else if (kind == 10) valid = id >= 8000 && id <= 65535 && (
            (base >= 3000 && base <= 3015) || (base >= 4000 && base <= 4015) || (base >= 6000 && base <= 6010));
        else if (kind == 11) valid = id >= 7007 && id <= 65535 && base >= 7000 && base <= 7006;
        else if (kind == 12) valid = id >= 8000 && id <= 65535 && base >= 5000 && base <= 5010;
        else if (kind == 13) valid = id >= 13 && id <= 255 && base < 13;
        if (!valid) revert InvalidDesign();
    }
}

interface IStylePolicy {
    function designBase(uint256 id) external view returns (uint256);
}
interface ICatalogRead {
    function exists(uint8 kind,uint256 id) external view returns(bool);
    function baseOf(uint8 kind,uint256 id) external view returns(uint16);
    function nameOf(uint8 kind,uint256 id) external view returns(string memory);
}
interface IDesignRoom { function catalog() external view returns(ICatalogRead); }
interface IDesignHouses { function furniture() external view returns(IDesignRoom); }
interface IDesignGame {
    function houses() external view returns(IDesignHouses);
    function attributes() external view returns(IDesignRegistry);
    function homestead() external view returns(IDesignHome);
}
interface IDesignRegistry {
    function hasDesign(uint8 category,uint32 generation,uint256 id) external view returns(bool);
    function itemGeneration(uint256 id) external view returns(uint32);
}
interface IDesignHome {
    function propertyInfo(uint8 kind,uint256 id) external view returns(uint8,uint32,uint8);
}

library CatalogLink {
    function ofGame(address round) internal view returns (ICatalogRead) {
        IDesignRoom room = IDesignGame(round).houses().furniture();
        return address(room) == address(0) ? ICatalogRead(address(0)) : room.catalog();
    }
}

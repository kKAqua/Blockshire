// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";

/// @dev The deploying Genesis contract is the sole issuer of its assets.
abstract contract GenesisIssued {
    address public immutable issuer = msg.sender;
    error NotIssuer();

    modifier onlyIssuer() {
        if (msg.sender != issuer) revert NotIssuer();
        _;
    }
}

contract Seed is ERC20, GenesisIssued {
    uint256 public constant STARTER_GRANT = 1_000 ether;

    constructor() ERC20("Blockshire Seed", "SEED") {}

    function grant(address player) external onlyIssuer {
        _mint(player, STARTER_GRANT);
    }
}

contract GenesisCharacters is ERC721, GenesisIssued {
    constructor() ERC721("Blockshire Genesis", "BSG") {}

    function mint(address player, uint256 tokenId) external onlyIssuer {
        require(tokenId < 13, "Invalid Genesis ID");
        _safeMint(player, tokenId);
    }

    /// @notice Genesis race IDs correspond to founder token IDs.
    function identity(uint256 tokenId) external view returns (uint256 generation, uint256 raceId) {
        _requireOwned(tokenId);
        return (1, tokenId);
    }
}

contract GenesisProperties is ERC1155, GenesisIssued {
    // Metadata is intentionally empty until the artwork manifest is finalized.
    constructor() ERC1155("") {}

    function mint(address player, uint256 id) external onlyIssuer {
        require((id >= 1000 && id <= 1002) || (id >= 2000 && id <= 2002), "Invalid property");
        _mint(player, id, 1, "");
    }
}

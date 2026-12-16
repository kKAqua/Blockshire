// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";

import {Outflow, Tracked1155} from "./Outflow.sol";

interface IDisplayRegistry {
    function displayURI(uint8 collection) external view returns (string memory);
}

interface IEquipmentHooks {
    function characterDeparted(address from, uint256 tokenId) external;
    function propertiesDeparted(address from) external;
}

/// @dev The deploying game module is the sole issuer of each asset contract.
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

contract GenesisCharacters is ERC721, GenesisIssued, Outflow {
    struct Identity {
        uint32 generation;
        uint8 race;
    }

    mapping(uint256 => Identity) private identities;
    uint256 public nextCharacter = 13;
    error InvalidIdentity();

    constructor() ERC721("Blockshire Characters", "BSG") {}

    function _baseURI() internal view override returns (string memory) {
        return IDisplayRegistry(issuer).displayURI(0);
    }

    function mint(address player, uint256 tokenId) external onlyIssuer {
        if (tokenId >= 13) revert InvalidIdentity();
        identities[tokenId] = Identity(1, SafeCast.toUint8(tokenId));
        _safeMint(player, tokenId);
    }

    function mintLater(address player, uint32 generation, uint8 race) external onlyIssuer returns (uint256 id) {
        if (generation < 2 || race >= 13) revert InvalidIdentity();
        id = nextCharacter++;
        identities[id] = Identity(generation, race);
        _safeMint(player, id);
    }

    function identity(uint256 tokenId) external view returns (uint256 generation, uint256 raceId) {
        _requireOwned(tokenId);
        Identity memory info = identities[tokenId];
        return (info.generation, info.race);
    }

    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = super._update(to, id, auth);
        if (from != address(0) && from != to) {
            ++outflow[from][id];
            IEquipmentHooks(issuer).characterDeparted(from, id);
        }
    }
}

contract GenesisProperties is Tracked1155, GenesisIssued {
    constructor() ERC1155("") {}

    function uri(uint256) public view override returns (string memory) {
        return IDisplayRegistry(issuer).displayURI(1);
    }

    function mint(address player, uint256 id) external onlyIssuer {
        _mint(player, id, 1, "");
    }

    // Inspect the final balance once, including when a batch contains repeated IDs.
    function _update(address from, address to, uint256[] memory ids, uint256[] memory amounts) internal override {
        super._update(from, to, ids, amounts);
        if (from != address(0) && from != to) IEquipmentHooks(issuer).propertiesDeparted(from);
    }
}

contract FarmItems is Tracked1155, GenesisIssued {
    constructor() ERC1155("") {}

    function uri(uint256) public view override returns (string memory) {
        return IDisplayRegistry(issuer).displayURI(2);
    }

    function issue(address player, uint256 id, uint256 amount) external onlyIssuer {
        _mint(player, id, amount, "");
    }

    function consume(address player, uint256 id, uint256 amount) external onlyIssuer {
        _burn(player, id, amount);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";

import {Outflow, Tracked1155} from "./Outflow.sol";

import {ReadableAsset} from "./Traits.sol";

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

contract GenesisCharacters is ERC721, GenesisIssued, Outflow, ReadableAsset {
    struct Identity {
        uint32 generation;
        uint8 race;
        uint256 typeId;
    }

    mapping(uint256 => Identity) private identities;
    uint256 public nextCharacter = 13;
    error InvalidIdentity();

    constructor(address game) ERC721("BlockShire Characters", "BSG") ReadableAsset(game) {}

    function tokenURI(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    function mint(address player, uint256 tokenId) external onlyIssuer {
        if (tokenId >= 13) revert InvalidIdentity();
        // Founder identity is fully determined by its permanent ID. Avoid two writes in the VRF callback.
        _safeMint(player, tokenId);
    }

    function mintLater(address player, uint32 generation, uint8 race, uint256 typeId)
        external
        onlyIssuer
        returns (uint256 id)
    {
        if (generation < 2 || race >= 13) revert InvalidIdentity();
        id = nextCharacter++;
        identities[id] = Identity(generation, race, typeId);
        _safeMint(player, id);
    }

    function designOf(uint256 tokenId) external view returns (uint32 generation, uint256 typeId) {
        _requireOwned(tokenId);
        if (tokenId < 13) return (1, tokenId);
        Identity storage info = identities[tokenId];
        return (info.generation, info.typeId);
    }

    function identity(uint256 tokenId) external view returns (uint256 generation, uint256 raceId) {
        _requireOwned(tokenId);
        if (tokenId < 13) return (1, tokenId);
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

/// @notice Two deployments, each with its own balances, approvals, metadata and outflow versions.
contract PropertyCollection is Tracked1155, GenesisIssued, ReadableAsset {
    bool public immutable isFarm;

    constructor(address game, bool farm) ERC1155("") ReadableAsset(game) {
        isFarm = farm;
    }

    function name() external view returns (string memory) {
        return isFarm ? "BlockShire Farms" : "BlockShire Houses";
    }

    function symbol() external view returns (string memory) {
        return isFarm ? "BSF" : "BSH";
    }

    function uri(uint256 id) public view override returns (string memory) {
        return _metadata(id);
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

contract FarmItems is Tracked1155, GenesisIssued, ReadableAsset {
    string public constant name = "BlockShire Items";
    string public constant symbol = "BSI";
    constructor(address game) ERC1155("") ReadableAsset(game) {}

    function uri(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    function issue(address player, uint256 id, uint256 amount) external onlyIssuer {
        _mint(player, id, amount, "");
    }

    function burnHeld(uint256 id, uint256 amount) external {
        _burn(msg.sender, id, amount);
    }

    function consume(address player, uint256 id, uint256 amount) external onlyIssuer {
        _burn(player, id, amount);
    }
}

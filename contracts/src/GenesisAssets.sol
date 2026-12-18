// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Traits} from "./Traits.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";

import {Outflow, Tracked1155} from "./Outflow.sol";

import {Tavern} from "./Tavern.sol";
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

contract Seed is ERC20, Tavern {
    GenesisPlan public immutable plan;
    error NotIssuer();
    uint256 public constant STARTER_GRANT = 1_000 ether;

    constructor(address game) ERC20("Blockshire Seed", "SEED") Tavern(game) {
        plan = new GenesisPlan(game);
    }

    function grant(address player) external {
        if (msg.sender != issuer) revert NotIssuer();
        _mint(player, STARTER_GRANT);
    }

    function _reward(address player, uint256 amount) internal override {
        _mint(player, amount);
    }
}

/// @dev An independent creation frame keeps Genesis below the EVM initcode limit.
contract SeedFactory {
    // Pure rendering is shared across rounds. Avoid redeploying the formatter with every Genesis plan.
    using Strings for uint256;

    function effectAttributes(Traits.Data calldata t) external pure returns (string memory attrs) {
        string[16] memory effects = [
            "None",
            "Growth",
            "First watering",
            "Fertilizing",
            "Coastal growth",
            "Taming",
            "Pet amplifier",
            "Fertilizer credit",
            "Feed credit",
            "Tropical growth",
            "Lucky harvest",
            "Encounter",
            "Night growth",
            "Flower growth",
            "Wear reduction",
            "Cold growth"
        ];
        if (t.effect != Traits.Effect.None) {
            attrs = string.concat(
                attrs,
                ",",
                '{"trait_type":"Effect","value":"',
                effects[uint8(t.effect)],
                '"}',
                ',{"trait_type":"Bonus (bps)","value":',
                uint256(t.bonusBps).toString(),
                "}"
            );
        }
        Traits.Bonuses memory b = t.bonuses;
        uint16[13] memory modifiers = [
            b.growth,
            b.firstWater,
            b.fertilize,
            b.coastGrowth,
            b.taming,
            b.petAmplifier,
            t.special[0],
            t.special[1],
            t.special[2],
            t.special[3],
            t.special[4],
            t.special[5],
            t.special[6]
        ];
        for (uint256 i; i < modifiers.length; ++i) {
            if (modifiers[i] != 0) {
                attrs = string.concat(
                    attrs,
                    ',{"trait_type":"',
                    effects[i < 6 ? i + 1 : i + 3],
                    ' (bps)","value":',
                    uint256(modifiers[i]).toString(),
                    "}"
                );
            }
        }
    }

    function create(address game) external returns (Seed) {
        return new Seed(game);
    }
}

interface IPlannedGame {
    function seed() external view returns (Seed);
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
        if (tokenId < 13) return (1, IPlannedGame(address(reader)).seed().plan().race(uint8(tokenId)));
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

interface IInventoryGame {
    function seed() external view returns (Seed);
    function homestead() external view returns (address);
}

/// @notice Separate ERC-1155 deployments for Farm production and Items supplies.
/// Both recognize only the round's permanently linked Homestead as their issuer.
contract Inventory is Tracked1155, ReadableAsset {
    bool public immutable tools;
    error NotIssuer();
    error InvalidInventory();

    constructor(address game, bool isTools) ERC1155("") ReadableAsset(game) {
        tools = isTools;
    }

    function name() external view returns (string memory) {
        return tools ? "BlockShire Items" : "BlockShire Farm";
    }

    function symbol() external view returns (string memory) {
        return tools ? "BSI" : "BSFG";
    }

    function issuer() public view returns (address) {
        return IInventoryGame(address(reader)).homestead();
    }
    modifier onlyIssuer() {
        if (msg.sender != issuer()) revert NotIssuer();
        _;
    }

    function uri(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    enum Route {
        SeedShop,
        Harvest,
        AnimalShopOrReturn,
        Collect,
        Craft,
        ToolClaim,
        LaterItem
    }
    event IssuedBy(address indexed player, uint256 indexed id, Route indexed route, uint256 units);
    mapping(uint256 => uint256) public issued;
    uint256 public genesisMints;
    uint256 public genesisDesignsMinted;

    /// @notice This same ID-to-route mapping guards minting and powers the client.
    function mintRoute(uint256 id) public view returns (Route) {
        if (!tools) {
            if (id >= 3000 && id <= 3015) return Route.SeedShop;
            if (id >= 4000 && id <= 4015) return Route.Harvest;
            if (id >= 5000 && id <= 5010) return Route.AnimalShopOrReturn;
            if (id >= 6000 && id <= 6010) return Route.Collect;
        } else {
            if (id == 7000 || id == 7001) return Route.Craft;
            if (id == 7002 || id == 7003) return Route.ToolClaim;
            if (id > 7003 && reader.assetTraits(address(this), id).generation > 1) return Route.LaterItem;
        }
        revert InvalidInventory();
    }

    function issue(address player, uint256 id, uint256 amount, Route source) external onlyIssuer {
        if (amount == 0 || mintRoute(id) != source) revert InvalidInventory();
        if (source != Route.LaterItem) {
            if (issued[id] == 0) ++genesisDesignsMinted;
            genesisMints += amount;
        }
        uint256 before = issued[id];
        uint256 total = before + amount;
        issued[id] = total;
        if (before == 0 || (before < 2 && total >= 2) || (before < 10 && total >= 10) || (before < 100 && total >= 100))
        {
            IInventoryGame(address(reader)).seed().recordIssue(id, total);
        }
        emit IssuedBy(player, id, source, amount);
        _mint(player, id, amount, "");
    }

    /// @dev Only the linked SEED's fixed deliver(day,slot) path can burn a request.
    function burnForTavern(address player, uint256 id, uint256 units) external {
        if (msg.sender != address(IInventoryGame(address(reader)).seed())) revert NotIssuer();
        _burn(player, id, units);
    }

    function burnHeld(uint256 id, uint256 amount) external {
        _burn(msg.sender, id, amount);
    }

    function consume(address player, uint256 id, uint256 amount) external onlyIssuer {
        _burn(player, id, amount);
    }
}

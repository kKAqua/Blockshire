// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IRoundAccess} from "./IRoundAccess.sol";

import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Traits} from "./Traits.sol";
import {GenesisPlan} from "./GenesisPlan.sol";

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC165} from "@openzeppelin/contracts/interfaces/IERC165.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";

import {Outflow, Tracked1155} from "./Outflow.sol";

import {Tavern} from "./Tavern.sol";
import {ReadableAsset, ReadableNFT} from "./Traits.sol";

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

interface IFiscalGame {
    function owner() external view returns(address);
    function treasury() external view returns(address);
}
interface IFiscalPolicy {
    function seed() external view returns(address);
    function availableCash(address reader) external view returns(uint256);
    function adjust(address player,uint256 value,uint8 effect) external view returns(uint256);
    function spend(address player,uint256 amount,bool quest) external;
}
interface IRewardReserve {
    function pay(address player, uint256 amount) external;
}

interface IRewardBoard {
    function reservedRewards() external view returns (uint256);
}

interface IRewardWorld {
    function paidDraw() external view returns (address);
}

/// @dev GenesisPlan has no minting authority. Its existing owner and one-way
/// finalization checks apply to the same per-round state as the SEED token.
contract Seed is ERC20, Tavern, GenesisPlan {
    error NotIssuer();

    uint256 public constant MAX_SUPPLY = 240_000 ether;
    address public reservePool;
    address public monetary;
    event MonetaryBound(address indexed policy);

    constructor(address round) ERC20("Blockshire Seed", "SEED") Tavern(round) GenesisPlan(round) {}

    function bindMonetary(address policy) external {
        require(msg.sender == IFiscalGame(issuer).owner() && monetary == address(0)
            && reservePool != address(0) && totalSupply() == 0 && IFiscalPolicy(policy).seed() == address(this));
        monetary = policy;
        emit MonetaryBound(policy);
    }

    function settleSupply(uint256 issue, uint256 burn) external {
        require(msg.sender == monetary && totalSupply() + issue <= MAX_SUPPLY);
        if (issue != 0) _mint(msg.sender, issue);
        if (burn != 0) _burn(msg.sender, burn);
    }

    // The shop clearing account and admission treasury only contain final
    // receipts. Escrow, recipe vaults and pending wishes are never swept.
    function collect() external {
        require(msg.sender == monetary);
        address vault = IFiscalGame(issuer).treasury();
        _transfer(vault, msg.sender, balanceOf(vault));
        _transfer(reservePool, msg.sender, balanceOf(reservePool));
    }

    function plan() external view returns (GenesisPlan) {
        return this;
    }

    /// Only the once-only Genesis.configureRound path can capitalize the pool.
    function fundBuybacks(address pool) public virtual {
        if (msg.sender != issuer || reservePool != address(0) || pool.code.length == 0) revert NotIssuer();
        reservePool = pool;

    }

    /// Live NPC commitments remain backed even across budget changes and UTC midnight.
    function availableReserve() public view returns (uint256) {
        if (reservePool == address(0)) return balanceOf(address(this));
        if (msg.sender == reservePool && monetary != address(0)) return 0;
        if (monetary != address(0)) return IFiscalPolicy(monetary).availableCash(msg.sender);
        uint256 locked = IRewardBoard(IRoundAccess(issuer).npcBoard()).reservedRewards();
        uint256 cash = balanceOf(reservePool);
        return cash > locked ? cash - locked : 0;
    }

    function mealAdjusted(address player,uint256 value,uint8 effect) external view returns(uint256) {
        return monetary == address(0) ? value : IFiscalPolicy(monetary).adjust(player,value,effect);
    }

    function rewardQuest(address player, uint256 amount) external {
        if (msg.sender != IRoundAccess(issuer).npcBoard()) revert NotIssuer();
        _reward(player,amount);
    }

    function _reward(address player, uint256 amount) internal virtual override {
        IFiscalPolicy(monetary).spend(player,amount,true);
    }
}

/// @dev An independent creation frame keeps Genesis below the EVM initcode limit.
contract SeedFactory {
    function create(address game) external returns (Seed) {
        return new Seed(game);
    }
}

interface IPlannedGame {
    function seed() external view returns (Seed);
}

interface IOutfits {
    function transition(address from, address to, uint256 id) external;
}

interface IEquippedWorld {
    function equipped(address player) external view returns (bool, uint256, uint256, uint256, bool, bool);
    function farmRoster() external view returns (IPropertyRoster);
}

interface IPropertyRoster {
    function list(address player) external view returns (uint256[] memory);
    function houseOf(address player, uint256 key) external view returns (uint256);
}

contract GenesisCharacters is ReadableNFT, ERC721, GenesisIssued, Outflow {
    struct Identity {
        uint32 generation;
        uint8 race;
        uint256 typeId;
    }

    mapping(uint256 => Identity) private identities;
    uint256 public nextCharacter = 13;
    error InvalidIdentity();

    // These short labels never change. Constant getters avoid duplicating the
    // dynamic-string copy/storage paths in the embedded collection initcode.
    constructor(address game) ERC721("", "") ReadableAsset(game) {}
    function name() public pure override returns (string memory) { return "BlockShire Characters"; }
    function symbol() public pure override returns (string memory) { return "BSG"; }

    address public wardrobe;

    function bindWardrobe(address room) external {
        if (msg.sender != address(reader) || wardrobe != address(0) || room.code.length == 0) revert InvalidIdentity();
        wardrobe = room;
        emit BatchMetadataUpdate(0, type(uint256).max);
    }

    function extraTraits(uint256 id) external view returns (string memory) {
        (bool active, uint256 selected,,,,) = IEquippedWorld(issuer).equipped(ownerOf(id));
        return _equippedTrait(active && selected == id);
    }

    // Changing the active character alone does not consume the first-equip right.
    function equipmentChanged(uint256 id) external onlyIssuer {
        emit MetadataUpdate(id);
    }

    function supportsInterface(bytes4 key) public view override(ERC721, IERC165) returns (bool) {
        return key == ERC4906_INTERFACE_ID || super.supportsInterface(key);
    }

    function appearanceChanged(uint256 id) external {
        if (msg.sender != wardrobe) revert InvalidIdentity();
        ++outflow[ownerOf(id)][id];
        emit MetadataUpdate(id);
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    /// First equip and naming both change the rights sold with a character. Cancel the
    /// old market quote even if that character never left the seller.
    function invalidateNameListing(address player, uint256 id) external {
        if (msg.sender != IRewardWorld(address(reader)).paidDraw()) revert InvalidIdentity();
        ++outflow[player][id];
        emit MetadataUpdate(id);
    }

    function invalidateListing(address player, uint256 id) external onlyIssuer {
        ++outflow[player][id];
        emit MetadataUpdate(id);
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
        if (from != to && wardrobe != address(0)) {
            IOutfits(wardrobe).transition(from, to, id);
            if (from != address(0)) emit MetadataUpdate(id);
        }
    }
}

/// @notice One permanent ID per property. The low word selects the immutable
/// design. The high word is the zero-based serial within that design.
/// Collection enumeration is append-only, so a paged wish never skips a
/// property when an owner sends another property to the treasury.
contract PropertyCollection is ReadableNFT, ERC721Enumerable, GenesisIssued, Outflow {
    // Constructor-only flag shares a slot with the one-shot furnishing link.
    bool public isFarm;
    address public furniture;

    function bindFurniture(address collection) external {
        if (msg.sender != address(reader) || isFarm || furniture != address(0)
            || collection.code.length == 0) revert InvalidIdentity();
        furniture = collection;
        emit BatchMetadataUpdate(0, type(uint256).max);
    }

    function assignmentChanged(uint256 id) external {
        if (msg.sender != address(IEquippedWorld(issuer).farmRoster())) revert InvalidIdentity();
        emit MetadataUpdate(id);
    }

    /// Use the full roster (at most eight farms), never the temporarily focused
    /// design in equipped(). Both farm 0 and house 0 are real tokens.
    function extraTraits(uint256 id) external view returns (string memory) {
        address owner = ownerOf(id);
        IPropertyRoster roster = IEquippedWorld(issuer).farmRoster();
        uint256[] memory keys = roster.list(owner);
        for (uint256 i; i < keys.length; ++i) {
            if (isFarm && keys[i] != id) continue;
            uint256 house = roster.houseOf(owner, keys[i]);
            if (!isFarm && house != id) continue;
            if (house == type(uint256).max) return _equippedTrait(true);
            return string.concat(_equippedTrait(true), ',{"trait_type":"',
                isFarm ? "Assigned House" : "Assigned Farm", '","value":',
                Strings.toString(isFarm ? house : keys[i]), '}');
        }
        return _equippedTrait(false);
    }

    function supportsInterface(bytes4 key) public view override(ERC721Enumerable, IERC165) returns (bool) {
        return key == ERC4906_INTERFACE_ID || super.supportsInterface(key);
    }

    // Marketplace pins this same monotonic counter at listing time.
    function interiorChanged(uint256 id) external {
        if (msg.sender != furniture) revert InvalidIdentity();
        ++outflow[ownerOf(id)][id];
        emit MetadataUpdate(id);
    }
    mapping(uint256 design => uint256 count) public issued;
    error InvalidIdentity();

    constructor(address game, bool farm)
        ERC721("", "") ReadableAsset(game)
    {
        isFarm = farm;
    }

    function name() public view override returns (string memory) {
        return isFarm ? "BlockShire Farms" : "BlockShire Houses";
    }

    function symbol() public view override returns (string memory) {
        return isFarm ? "BSF" : "BSH";
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        return _metadata(id);
    }

    function designOf(uint256 id) external view returns (uint32) {
        _requireOwned(id);
        return uint32(id);
    }

    function ownedBy(address player, uint256 id) external view returns (bool) {
        return player != address(0) && _ownerOf(id) == player;
    }

    function tokensOf(address player) external view returns (uint256[] memory ids) {
        ids = new uint256[](balanceOf(player));
        for (uint256 i; i < ids.length; ++i) ids[i] = tokenOfOwnerByIndex(player, i);
    }

    function mint(address player, uint256 design) external onlyIssuer returns (uint256 id) {
        uint256 serial = issued[design]++;
        // A 21-bit serial and 32-bit design keep every ID lossless in the
        // Editor and wallet views, including the final serial of a design.
        if (design > type(uint32).max || serial >= (1 << 21)) revert InvalidIdentity();
        id = (serial << 32) | design;
        _safeMint(player, id);
    }

    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = super._update(to, id, auth);
        if (from != address(0) && from != to) {
            ++outflow[from][id];
            IEquipmentHooks(issuer).propertiesDeparted(from);
        }
        if (from != to && furniture != address(0)) {
            IOutfits(furniture).transition(from, to, id);
            emit MetadataUpdate(id);
        }
    }
}

interface IInventoryRegistry {
    function inventory() external view returns (address);
}

interface IToolTerms {
    function durability(uint256 id) external view returns (uint32);
}

interface IHarvestCurrency {
    function monetary() external view returns (address);
}

interface IHarvestEconomy {
    function village() external view returns (address);
    function recordProduction(uint256 farmId, address player, uint256 itemId, uint256 quantity) external;
}

interface IToolHome {
    function farmKey(address player) external view returns (uint256);
    function talentLogic() external view returns (IToolTerms);
    function wildlife() external view returns (IToolRanch);
}

interface IHarvestWorkshop {
    function spendSickle(address player) external;
}

interface IToolRanch {
    function workshop() external view returns (address);
}

// Water tools use basis points so talent reductions retain their precision.
// Land expansion always spends whole points, independently of water talents.
uint256 constant TOOL_DURABILITY = 1_000_000;
uint256 constant HOE_DURABILITY = 100;
uint256 constant HAMMER_DURABILITY = 1;
uint256 constant SICKLE_DURABILITY = 100;

interface IAnimalRefresh { function refreshAnimalArt() external; }

interface IInventoryGame {
    function policy() external view returns (address);
    function seed() external view returns (Seed);
    function homestead() external view returns (address);
    function attributes() external view returns (IInventoryRegistry);
}

/// @notice Separate ERC-1155 deployments for Farm production and Items supplies.
/// Homestead issues ordinary inventory. Only this round's VillageEconomy can issue beer.
contract Inventory is Tracked1155, ReadableAsset {
    bool public tools; // Set once in the constructor.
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

    function _token() private view returns (Seed) { return IInventoryGame(address(reader)).seed(); }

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

    /// @dev The emitted URI is the actual JSON data URI, never the image alone.
    function metadataChanged(uint256 id) external {
        if (msg.sender != address(reader)) revert NotIssuer();
        emit URI(_metadata(id), id);
        if (!tools && id >= 5000 && id <= 5010) {
            address policy = IInventoryGame(address(reader)).policy();
            if (policy != address(0)) IAnimalRefresh(policy).refreshAnimalArt();
        }
    }

    enum Route {
        SeedShop,
        Harvest,
        AnimalShopOrReturn,
        Collect,
        Craft,
        ToolClaim,
        LaterItem,
        OfficialStock,
        Brew
    }
    event IssuedBy(address indexed player, uint256 indexed id, Route indexed route, uint256 units);
    mapping(uint256 => uint256) public issued;
    uint256 public genesisMints;
    uint256 public genesisDesignsMinted;

    /// @notice Player issuance route. Homestead can also issue Genesis stock to the bound store.
    function mintRoute(uint256 id) public view returns (Route) {
        if (!tools) {
            if (id >= 3000 && id <= 3015) return Route.SeedShop;
            if (id >= 4000 && id <= 4015) return Route.Harvest;
            if (id >= 5000 && id <= 5010) return Route.AnimalShopOrReturn;
            if (id >= 6000 && id <= 6010) return Route.Collect;
            if (id == 6100) return Route.Brew;
        } else {
            if (id == 7000 || id == 7001) return Route.Craft;
            if (id >= 7002 && id <= 7006) return Route.ToolClaim;
            if (id > 7006 && reader.assetTraits(address(this), id).generation > 1) return Route.LaterItem;
        }
        revert InvalidInventory();
    }

    function issue(address player, uint256 id, uint256 amount, Route source) external onlyIssuer {
        Route route = mintRoute(id);
        if (route == Route.Brew || (amount == 0 && source != Route.Harvest)) revert InvalidInventory();
        if (source == Route.OfficialStock) {
            if (route == Route.LaterItem || player != IInventoryGame(address(reader)).attributes().inventory()) {
                revert InvalidInventory();
            }
        } else if (source != route) revert InvalidInventory();
        // Live harvest and zero-yield cleanup each spend one point. Stock minted to the store never spends a sickle.
        // Pre-economy fixtures have no Workshop. Public games bind the store before admission.
        if (source == Route.Harvest) {
            if (IInventoryGame(address(reader)).attributes().inventory() != address(0)) {
                IHarvestWorkshop(IToolHome(msg.sender).wildlife().workshop()).spendSickle(player);
            }
            if (amount == 0) return;
        }
        if (route != Route.LaterItem) {
            if (issued[id] == 0) ++genesisDesignsMinted;
            genesisMints += amount;
        }
        uint256 before = issued[id];
        uint256 total = before + amount;
        issued[id] = total;
        if (before == 0 || (before < 2 && total >= 2) || (before < 10 && total >= 10) || (before < 100 && total >= 100))
        {
            _token().recordIssue(id, total);
        }
        // Resolve the actual producing farm before the ERC-1155 receiver can change focus.
        // Neither cleanup, returns nor stock issuance counts as economic activity.
        if (amount > 0 && (source == Route.Harvest || source == Route.Collect || source == Route.Craft)) {
            address ledger = _token().monetary();
            if (ledger != address(0)) {
                IHarvestEconomy(ledger).recordProduction(IToolHome(msg.sender).farmKey(player), player, id, amount);
            }
        }
        emit IssuedBy(player, id, source, amount);
        _mint(player, id, amount, "");
    }

    /// Processed Farm goods never use the crop, livestock, or official-stock mint routes.
    /// The round's village debits the brewer's wheat before invoking this entry.
    function issueBeer(address player, uint256 units) external {
        address policy = _token().monetary();
        require(!tools && msg.sender == IHarvestEconomy(policy).village());
        if (issued[6100] == 0) ++genesisDesignsMinted;
        genesisMints += units;
        issued[6100] += units;
        emit IssuedBy(player, 6100, Route.Brew, units);
        _mint(player, 6100, units, "");
    }

    /// @dev Only SEED deliveries and the bound ledger's personal food path.
    function burnForTavern(address player, uint256 id, uint256 units) external {
        Seed token = _token();
        if (msg.sender != address(token) && msg.sender != token.monetary()) revert NotIssuer();
        _burn(player, id, units);
    }

    function burnForQuest(address player, uint256 id, uint256 units) external {
        if (msg.sender != IRoundAccess(address(reader)).npcBoard()) revert NotIssuer();
        _burn(player, id, units);
    }

    /// Public opening inventory is issued exactly once to the bound pool,
    /// independent of player harvests, sales, wishes and achievement counters.
    bool private opened;
    function openLiquidity(uint256[] calldata ids,uint256[] calldata units) external {
        require(!tools && !opened && msg.sender == _token().monetary() && ids.length == 27);
        opened = true;
        for (uint256 i; i < 27; ++i) {
            require(ids[i] == (i < 16 ? 4000+i : 5984+i) && units[i] > 0);
            if (issued[ids[i]] == 0) ++genesisDesignsMinted;
            issued[ids[i]] += units[i];
            genesisMints += units[i];
            emit IssuedBy(msg.sender,ids[i],Route.OfficialStock,units[i]);
        }
        _mintBatch(msg.sender,ids,units,"");
    }

    function burnHeld(uint256 id, uint256 amount) external {
        _burn(msg.sender, id, amount);
    }

    function consume(address player, uint256 id, uint256 amount) external onlyIssuer {
        _burn(player, id, amount);
    }

    // The first unit is used, transferred and consumed first. New mints and
    // incoming transfers append behind existing units, including unused ones.
    // Only worn units need storage. Pristine stacks move in constant time.
    struct ToolQueue {
        uint256 first;
        uint256 worn;
        mapping(uint256 => uint256) spent;
    }
    mapping(address => mapping(uint256 => ToolQueue)) private queues;

    /// @notice Wear of the zero-based unit in transfer order. Missing units return zero.
    function toolWear(address player, uint256 id, uint256 index) external view returns (uint256) {
        ToolQueue storage q = queues[player][id];
        return q.spent[q.first + index];
    }

    /// @dev Only the linked Workshop may debit tools. A final fractional water use
    /// is allowed. Expansion requires the full cost across consecutive units or reverts.
    function wearTool(address player, uint256 id, uint256 cost) external returns (uint256 spent) {
        if (msg.sender != IToolHome(issuer()).wildlife().workshop()) revert NotIssuer();
        if (!tools || id < 7002 || id > 7006 || balanceOf(player, id) == 0) revert InvalidInventory();
        ToolQueue storage q = queues[player][id];
        uint256 limit = IToolHome(issuer()).talentLogic().durability(id);
        if (id < 7004) limit *= 10000;
        if (id >= 7004 && (cost == 0 || cost > limit)) revert InvalidInventory();
        uint256 previous = q.spent[q.first];
        // An admin may reduce a cap below the recorded wear. Keep the
        // history for transfers but allow one final standard point of use.
        if (previous >= limit) previous = limit - (id < 7004 ? 10000 : 1);
        while (cost >= limit - previous) {
            uint256 used = limit - previous;
            _burn(player, id, 1);
            if (id < 7004 || cost == used) return limit;
            if (balanceOf(player, id) == 0) revert InvalidInventory();
            cost -= used;
            previous = q.spent[q.first];
            if (previous >= limit) previous = limit - 1;
        }
        spent = previous + cost;
        if (cost != 0) {
            if (q.spent[q.first] == 0) ++q.worn;
            q.spent[q.first] = spent;
            // A seller cannot use a listed tool and deliver a worse one on the old order.
            ++outflow[player][id];
        }
    }

    function _update(address from, address to, uint256[] memory ids, uint256[] memory amounts) internal override {
        super._update(from, to, ids, amounts);
        if (!tools || from == address(0) || from == to) return;
        // Aggregate repeated batch IDs before deriving offsets from the final balances.
        uint256[5] memory moved;
        for (uint256 i; i < ids.length; ++i) {
            uint256 id = ids[i];
            if (id >= 7002 && id <= 7006) moved[id - 7002] += amounts[i];
        }
        for (uint256 i; i < moved.length; ++i) {
            if (moved[i] != 0) _moveTools(from, to, 7002 + i, moved[i]);
        }
    }

    function _moveTools(address from, address to, uint256 id, uint256 units) private {
        ToolQueue storage src = queues[from][id];
        if (src.worn == 0) return;
        ToolQueue storage dest = queues[to][id];
        uint256 start = src.first;
        // burnHeld destroys the newest units so a store buyback burns exactly
        // the purchased stock, leaving any earlier inventory intact.
        if (to == address(0) && msg.sender == from) start += balanceOf(from, id);
        else src.first += units;
        uint256 append = to == address(0) ? 0 : dest.first + balanceOf(to, id) - units;
        for (uint256 i; i < units && src.worn != 0; ++i) {
            uint256 spent = src.spent[start + i];
            if (spent == 0) continue;
            delete src.spent[start + i];
            --src.worn;
            if (to != address(0)) {
                dest.spent[append + i] = spent;
                ++dest.worn;
            }
        }
    }
}

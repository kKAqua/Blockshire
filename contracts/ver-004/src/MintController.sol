// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {TalentBook} from "./TalentBook.sol";

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Genesis} from "./Genesis.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits} from "./Traits.sol";
import {TriggerRegistry} from "./TriggerRegistry.sol";
import {OfficialStore, TreasuryWithdrawals} from "./OfficialStore.sol";
import {IRoundAccess} from "./IRoundAccess.sol";

interface IRecipeFactory {
    function createRecipes(OfficialStore store) external returns (RecipeVault);
}

/// @notice A single recipe treasury per round. Forwarding between treasury
/// locations is separate from owner withdrawals, which honor every wish lock.
contract RecipeVault is ERC1155Holder, ERC721Holder, TreasuryWithdrawals {
    using SafeERC20 for IERC20;
    OfficialStore public store;

    constructor(OfficialStore market) {
        store = market;
    }

    function _market() internal view override returns (OfficialStore) {
        return store;
    }

    function forward(address asset, uint256 id, uint256 units) external {
        require(msg.sender == store.home().owner() || msg.sender == store.game().wishingPool());
        if (asset == address(store.seed())) {
            require(id == 0 && units > 0 && units % 1 ether == 0);
            IERC20(asset).safeTransfer(address(store.pool()), units);
        } else {
            if (store.uniqueToken(asset, id)) {
                require(units == 1);
                IERC721(asset).safeTransferFrom(address(this), address(store), id);
            } else {
                IERC1155(asset).safeTransferFrom(address(this), address(store), id, units, "");
            }
        }
    }
}

contract MintController is TriggerRegistry, ReentrancyGuard {
    using SafeERC20 for IERC20;
    AttributeRegistry public registry;
    OfficialStore public store;
    TalentBook public talents;
    RecipeVault private recipeVault;
    mapping(address => bool) private custodians;

    /// Existing clients can still resolve the rules through the controller.
    function triggers() external view returns (TriggerRegistry) {
        return this;
    }

    function _managed(Traits.Category c) private pure returns (bool) {
        return c <= Traits.Category.Pet || c == Traits.Category.Item;
    }

    /// Category selects an issuance policy, not a separate balance.
    function vault(Traits.Category c) external view returns (RecipeVault) {
        return _managed(c) ? recipeVault : RecipeVault(address(0));
    }

    function custody(address wallet) external view returns (bool) {
        return custodians[wallet] || (wallet != address(0) && wallet == game.wishingPool());
    }

    struct Terms {
        uint128 maxSupply; // zero = unlimited
        uint128 perWallet; // zero = unlimited
        bool enabled;
        bool frozen;
        bool sendSeedToPool;
    }

    struct Ingredient {
        address asset;
        uint256 id;
        uint256 amount;
    }
    mapping(bytes32 => Terms) public terms;
    mapping(bytes32 => uint256) public minted;
    mapping(bytes32 => uint256) public version;
    mapping(bytes32 => mapping(address => uint256)) public walletMints;
    mapping(bytes32 => mapping(address => uint256)) public lastMint;
    mapping(bytes32 => Ingredient[]) private recipes;
    event Configured(bytes32 indexed key, uint256 version, Terms terms, Ingredient[] recipe);
    event Issued(bytes32 indexed key, address indexed receiver, uint256 id, uint256 version, bool administrative);
    error Unauthorized();
    error Unavailable();
    error InvalidTerms();
    error AtLimit();
    error ConditionsNotMet();

    constructor(Genesis g) TriggerRegistry(g) {
        registry = g.attributes();
        require(address(pets) != address(0));
        talents = pets.habitat().createTalentBook();
        address factory = home.farmRoster().vaultFactory();
        store = new OfficialStore(g, factory);
        recipeVault = IRecipeFactory(factory).createRecipes(store);
        custodians[address(recipeVault)] = true;
        custodians[address(store)] = true;
        custodians[address(store.pool())] = true;
        custodians[address(game.treasury())] = true;
    }
    /// Called once by bindEconomy, moving initial quote writes out of deployment.
    function bindStore() external returns (address) {
        if (msg.sender != address(registry)) revert Unauthorized();
        store.openPrices();
        return address(store);
    }

    modifier admin() {
        if (msg.sender != home.owner() || registry.controller() != address(this)) revert Unauthorized();
        _;
    }

    function recipe(bytes32 key) external view returns (Ingredient[] memory) {
        return recipes[key];
    }

    error StaleConfiguration();

    /// Read the exact fields that configure replaces. For later managed editions,
    /// issued includes official stock. Genesis has independent issuance routes.
    function issuance(Traits.Category c, uint32 g, uint256 id)
        external
        view
        returns (
            uint256 configVersion,
            uint256 issued,
            Terms memory limits,
            TriggerRegistry.Rules memory rules,
            Ingredient[] memory payment
        )
    {
        if (g < 2 || !_managed(c)) revert InvalidTerms();
        bytes32 key = store.keyOf(c, g, id);
        return (version[key], minted[key], terms[key], get(key), recipes[key]);
    }

    /// Make a reviewed change only while the displayed version is still current.
    function configureChecked(
        Traits.Category c,
        uint32 g,
        uint256 id,
        Terms calldata next,
        TriggerRegistry.Rules calldata rules,
        Ingredient[] calldata payment,
        uint256 expected
    ) external admin {
        if (version[store.keyOf(c, g, id)] != expected) revert StaleConfiguration();
        _configure(c, g, id, next, rules, payment);
    }

    function configure(
        Traits.Category c,
        uint32 g,
        uint256 id,
        Terms calldata next,
        TriggerRegistry.Rules calldata rules,
        Ingredient[] calldata payment
    ) external admin {
        _configure(c, g, id, next, rules, payment);
    }

    function _configure(
        Traits.Category c,
        uint32 g,
        uint256 id,
        Terms calldata next,
        TriggerRegistry.Rules calldata rules,
        Ingredient[] calldata payment
    ) private nonReentrant {
        if (!_managed(c) || g < 2 || payment.length > 16 || rules.minSeed % 1 ether != 0) revert InvalidTerms();
        if ((c == Traits.Category.House || c == Traits.Category.Farm)
            && (next.maxSupply > 1 << 21 || next.perWallet > 1 << 21)) revert InvalidTerms();
        bytes32 key = store.keyOf(c, g, id);
        Terms memory prior = terms[key];
        if (
            (prior.frozen && (!next.frozen || prior.maxSupply != next.maxSupply))
                || (next.maxSupply != 0 && minted[key] > next.maxSupply)
        ) revert InvalidTerms();
        terms[key] = next;
        _setRules(key, rules);
        delete recipes[key];
        for (uint256 i; i < payment.length; ++i) {
            Ingredient calldata part = payment[i];
            if (part.amount == 0) revert InvalidTerms();
            for (uint256 j; j < i; ++j) {
                if (part.asset == payment[j].asset && part.id == payment[j].id) revert InvalidTerms();
            }
            if (part.asset == address(game.seed())) {
                if (part.id != 0 || part.amount % 1 ether != 0) revert InvalidTerms();
            } else if (store.uniqueToken(part.asset, part.id) && part.amount != 1) {
                revert InvalidTerms();
            }
            recipes[key].push(part);
        }
        emit Configured(key, ++version[key], next, payment);
    }

    function _pay(bytes32 key, bool toPool) private {
        address receiver = address(recipeVault);
        for (uint256 i; i < recipes[key].length; ++i) {
            Ingredient memory part = recipes[key][i];
            if (part.asset == address(game.seed())) {
                IERC20(part.asset).safeTransferFrom(msg.sender, toPool ? address(store.pool()) : receiver, part.amount);
            } else if (store.uniqueToken(part.asset, part.id)) {
                IERC721(part.asset).safeTransferFrom(msg.sender, receiver, part.id);
            } else {
                IERC1155(part.asset).safeTransferFrom(msg.sender, receiver, part.id, part.amount, "");
            }
        }
    }

    function mint(Traits.Category c, uint32 g, uint256 design, uint256 expectedVersion)
        external
        nonReentrant
        returns (uint256)
    {
        if (!game.active(msg.sender) || registry.controller() != address(this)) revert Unauthorized();
        if (g < 2 || !_managed(c)) revert Unavailable();
        bytes32 key = store.keyOf(c, g, design);
        Terms memory p = terms[key];
        if (!p.enabled || version[key] != expectedVersion) revert Unavailable();
        if (p.perWallet != 0 && walletMints[key][msg.sender] >= p.perWallet) revert AtLimit();
        if (!passes(key, msg.sender, lastMint[key][msg.sender])) revert ConditionsNotMet();
        ++walletMints[key][msg.sender];
        lastMint[key][msg.sender] = block.number;
        _pay(key, p.sendSeedToPool);
        return _issue(c, g, design, key, false);
    }

    function mintStock(Traits.Category c, uint32 g, uint256 design) external admin nonReentrant returns (uint256) {
        return _issue(c, g, design, store.keyOf(c, g, design), true);
    }

    function _issue(Traits.Category c, uint32 g, uint256 design, bytes32 key, bool stock) private returns (uint256 id) {
        IRoundAccess(address(game)).checkOpen(2);
        uint256 limit = terms[key].maxSupply;
        if (limit != 0 && minted[key] >= limit) revert AtLimit();
        ++minted[key];
        address receiver = stock ? address(store) : msg.sender;
        id = design;
        if (c == Traits.Category.Character) {
            if (g == 1) game.issueStockFounder(design);
            else id = home.issueCharacter(receiver, g, design);
        } else if (c == Traits.Category.Pet) {
            AttributeRegistry.Profile memory p = registry.profile(c, g, design);
            id = pets.issueCompanion(receiver, g, uint64(design), p.variant);
        } else if (c == Traits.Category.House || c == Traits.Category.Farm) {
            id = home.issueProperty(receiver, AssetRegistry.Kind(uint8(c)), design);
        } else {
            if (g > 1) registry.recordItem(g, design);
            home.controllerItem(receiver, design);
        }
        emit Issued(key, receiver, id, version[key], stock);
    }
}

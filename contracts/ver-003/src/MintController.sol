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
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {AttributeRegistry} from "./AttributeRegistry.sol";
import {Traits} from "./Traits.sol";
import {Wildlife} from "./Wildlife.sol";
import {TriggerRegistry} from "./TriggerRegistry.sol";
import {OfficialStore} from "./OfficialStore.sol";
import {IRoundAccess} from "./IRoundAccess.sol";

/// @notice One recipe treasury per issuing collection. Assets can only be forwarded to
/// the round's stock contract (NFTs) or its SEED reserve, never an arbitrary recipient.
contract RecipeVault is ERC1155Holder, ERC721Holder {
    using SafeERC20 for IERC20;
    OfficialStore public immutable store;

    constructor(OfficialStore market) {
        store = market;
    }

    function forward(address asset, uint256 id, uint256 units) external {
        require(msg.sender == store.home().owner());
        if (asset == address(store.seed())) {
            IERC20(asset).safeTransfer(address(store.pool()), units);
        } else {
            Traits.Data memory t = store.game().assetTraits(asset, id);
            if (t.category == Traits.Category.Pet || t.category == Traits.Category.Character) {
                require(units == 1);
                IERC721(asset).safeTransferFrom(address(this), address(store), id);
            } else {
                IERC1155(asset).safeTransferFrom(address(this), address(store), id, units, "");
            }
        }
    }
}

contract MintController is ReentrancyGuard {
    using SafeERC20 for IERC20;
    Genesis public immutable game;
    Homestead public immutable home;
    AttributeRegistry public immutable registry;
    OfficialStore public immutable store;
    TriggerRegistry public immutable triggers;
    TalentBook public immutable talents;
    mapping(Traits.Category => RecipeVault) public vault;
    mapping(address => bool) public custody;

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

    constructor(Genesis g) {
        game = g;
        home = g.homestead();
        registry = g.attributes();
        require(address(home.wildlife()) != address(0));
        talents = Wildlife(address(home.wildlife())).habitat().createTalentBook();
        store = new OfficialStore(g);
        triggers = new TriggerRegistry(g);
        vault[Traits.Category.Item] = new RecipeVault(store);
        custody[address(vault[Traits.Category.Item])] = true;
        custody[address(store)] = true;
        for (uint8 i; i < 4; ++i) {
            vault[Traits.Category(i)] = new RecipeVault(store);
            custody[address(vault[Traits.Category(i)])] = true;
        }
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
        if (g < 2 || (c > Traits.Category.Pet && c != Traits.Category.Item)) {
            revert InvalidTerms();
        }
        bytes32 key = store.keyOf(c, g, id);
        return (version[key], minted[key], terms[key], triggers.get(key), recipes[key]);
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
        if ((c > Traits.Category.Pet && c != Traits.Category.Item) || g < 2 || payment.length > 16) revert InvalidTerms();
        bytes32 key = store.keyOf(c, g, id);
        Terms memory prior = terms[key];
        if (
            (prior.frozen && (!next.frozen || prior.maxSupply != next.maxSupply))
                || (next.maxSupply != 0 && minted[key] > next.maxSupply)
        ) revert InvalidTerms();
        terms[key] = next;
        triggers.set(key, rules);
        delete recipes[key];
        for (uint256 i; i < payment.length; ++i) {
            Ingredient calldata part = payment[i];
            if (part.amount == 0) revert InvalidTerms();
            for (uint256 j; j < i; ++j) {
                if (part.asset == payment[j].asset && part.id == payment[j].id) revert InvalidTerms();
            }
            if (part.asset == address(game.seed())) {
                if (part.id != 0) revert InvalidTerms();
            } else {
                Traits.Data memory t = game.assetTraits(part.asset, part.id);
                if ((t.category == Traits.Category.Pet || t.category == Traits.Category.Character) && part.amount != 1)
                {
                    revert InvalidTerms();
                }
            }
            recipes[key].push(part);
        }
        emit Configured(key, ++version[key], next, payment);
    }

    function _pay(Traits.Category c, bytes32 key, bool toPool) private {
        address receiver = address(vault[c]);
        for (uint256 i; i < recipes[key].length; ++i) {
            Ingredient memory part = recipes[key][i];
            if (part.asset == address(game.seed())) {
                IERC20(part.asset).safeTransferFrom(msg.sender, toPool ? address(store.pool()) : receiver, part.amount);
            } else if (part.asset == address(home.characters()) || part.asset == address(home.wildlife())) {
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
        if (g < 2 || (c > Traits.Category.Pet && c != Traits.Category.Item)) revert Unavailable();
        bytes32 key = store.keyOf(c, g, design);
        Terms memory p = terms[key];
        if (!p.enabled || version[key] != expectedVersion) revert Unavailable();
        if (p.perWallet != 0 && walletMints[key][msg.sender] >= p.perWallet) revert AtLimit();
        if (!triggers.passes(key, msg.sender, lastMint[key][msg.sender])) revert ConditionsNotMet();
        ++walletMints[key][msg.sender];
        lastMint[key][msg.sender] = block.number;
        _pay(c, key, p.sendSeedToPool);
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
            id = Wildlife(address(home.wildlife())).issueCompanion(receiver, g, uint64(design), p.variant);
        } else if (c == Traits.Category.House || c == Traits.Category.Farm) {
            home.issueProperty(receiver, AssetRegistry.Kind(uint8(c)), design);
        } else {
            if (g > 1) registry.recordItem(g, design);
            home.controllerItem(receiver, design);
        }
        emit Issued(key, receiver, id, version[key], stock);
    }
}

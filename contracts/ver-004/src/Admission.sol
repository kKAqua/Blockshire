// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {ERC721Holder} from "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {BASE_SEPOLIA_USDC} from "./testnet/TestDollar.sol";
import {Seed} from "./GenesisAssets.sol";

interface ISeedFactory {
    function roundFactory() external view returns (address);
    function createSeed() external returns (Seed);
}

interface ITreasuryFactory {
    function createTreasury(address admin) external returns (Treasury);
}

interface IBoundWishes {
    function seed() external view returns (Seed);
    function wishingPool() external view returns (address);
}

interface IReservedAssets {
    function checkOutflow(address token, uint256 id, uint256 amount) external view;
}

contract Treasury is Ownable2Step, ERC721Holder {
    using SafeERC20 for IERC20;

    event Withdrawn(IERC20 indexed token, address indexed recipient, uint256 amount);

    event AssetWithdrawn(address indexed token, address indexed recipient, uint256 indexed id,
        uint256 amount, bool unique);

    IBoundWishes private immutable game;

    constructor(address admin, address admission) Ownable(admin) {
        game = IBoundWishes(admission);
    }

    function releaseWish(address asset, uint256 id) external {
        require(msg.sender == game.wishingPool());
        IERC721(asset).transferFrom(address(this), msg.sender, id);
    }

    function withdraw(IERC20 token, address recipient, uint256 amount) external onlyOwner {
        require(recipient != address(0) && amount != 0);
        if (address(token) == address(game.seed())) require(amount % 1 ether == 0);
        token.safeTransfer(recipient, amount);
        emit Withdrawn(token, recipient, amount);
    }

    function _available(address token, address recipient, uint256 id, uint256 amount) private view {
        require(recipient != address(0) && amount != 0);
        address pool = game.wishingPool();
        if (pool != address(0)) IReservedAssets(pool).checkOutflow(token, id, amount);
    }

    function withdraw721(address token, address recipient, uint256 id) external onlyOwner {
        _available(token, recipient, id, 1);
        IERC721(token).safeTransferFrom(address(this), recipient, id);
        emit AssetWithdrawn(token, recipient, id, 1, true);
    }

    /// Standard game items are held by the official store and its reserve.
    /// This recovery path also covers foreign tokens credited without a callback.
    function withdraw1155(address token, address recipient, uint256 id, uint256 amount) external onlyOwner {
        _available(token, recipient, id, amount);
        IERC1155(token).safeTransferFrom(address(this), recipient, id, amount, "");
        emit AssetWithdrawn(token, recipient, id, amount, false);
    }
}

abstract contract Admission is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint8 public constant CAPACITY = 13;
    Seed public seed;
    Treasury public treasury;
    uint256 public admitted;

    mapping(address => uint256) public activationBlock;
    // Keep the original read ABI for older clients. Index one always stays empty.
    IERC20[2] public paymentTokens;

    mapping(address => bool) public active;

    struct Quote {
        uint256 price;
        uint256 version;
    }

    mapping(IERC20 => Quote) public quotes;

    error InvalidToken();
    error UnsupportedToken();
    error StaleQuote();
    error AlreadyActive();
    error SoldOut();
    error IncorrectReceipt();

    event QuoteChanged(IERC20 indexed token, uint256 price, uint256 version);
    event Activated(address indexed player, IERC20 indexed token, uint256 price, uint256 version);

    constructor(address admin, address factory) Ownable(admin) {
        seed = ISeedFactory(factory).createSeed();
        require(seed.issuer() == address(this));
        treasury = ITreasuryFactory(ISeedFactory(factory).roundFactory()).createTreasury(admin);
        require(treasury.owner() == admin);
    }

    /// @dev Prices use token base units. Zero disables the token, invalidating prior quotes.
    function setPrice(IERC20 token, uint256 price) external onlyOwner {
        _requireSetup();
        // Even a valid six-decimal imitation must never become a public admission option.
        if (block.chainid == 84532 && address(token) != BASE_SEPOLIA_USDC) revert InvalidToken();
        if (address(token).code.length == 0 || price > 1_000e6) revert InvalidToken();
        if (price != 0 && quotes[token].version == 0) {
            if (IERC20Metadata(address(token)).decimals() != 6) revert InvalidToken();
            if (address(paymentTokens[0]) != address(0)) revert InvalidToken();
            paymentTokens[0] = token;
        }
        if (price == 0 && quotes[token].version == 0) revert InvalidToken();
        Quote storage quote = quotes[token];
        quote.price = price;
        quote.version++;
        emit QuoteChanged(token, price, quote.version);
    }

    function checkOpen(uint8 module) public view virtual;
    function _requireSetup() internal view virtual;
    function _quoteGrant(address player) internal virtual returns (uint256);

    /// @notice Activation is permanent. Genesis supply is separate from activation.
    function activate(IERC20 token, uint256 expectedPrice, uint256 expectedVersion) external {
        _activate(token, expectedPrice, expectedVersion);
    }

    /// @notice Verify both sides of the offer. Any change rolls back payment, grant and activation.
    function activateAtGrant(IERC20 token, uint256 expectedPrice, uint256 expectedVersion, uint256 expectedGrant)
        external
    {
        if (_activate(token, expectedPrice, expectedVersion) != expectedGrant) revert StaleQuote();
    }

    function _activate(IERC20 token, uint256 expectedPrice, uint256 expectedVersion)
        private nonReentrant returns (uint256 amount)
    {
        checkOpen(1);
        if (active[msg.sender]) revert AlreadyActive();

        Quote memory quote = quotes[token];
        if (quote.price == 0) revert UnsupportedToken();
        if (quote.price != expectedPrice || quote.version != expectedVersion) revert StaleQuote();

        admitted++;
        uint256 beforePayment = token.balanceOf(address(treasury));
        token.safeTransferFrom(msg.sender, address(treasury), quote.price);
        if (token.balanceOf(address(treasury)) != beforePayment + quote.price) revert IncorrectReceipt();
        active[msg.sender] = true;
        activationBlock[msg.sender] = block.number;

        // Activation fixes the offer. Only a first eligible character equip can earn it.
        amount = _quoteGrant(msg.sender);
        emit Activated(msg.sender, token, quote.price, quote.version);
    }
}

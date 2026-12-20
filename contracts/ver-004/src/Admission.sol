// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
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

contract Treasury is Ownable2Step {
    using SafeERC20 for IERC20;

    event Withdrawn(IERC20 indexed token, address indexed recipient, uint256 amount);

    IBoundWishes private immutable game;

    constructor(address admin, address admission) Ownable(admin) {
        game = IBoundWishes(admission);
    }

    function releaseWish(address asset, uint256 id) external {
        require(msg.sender == game.wishingPool());
        IERC721(asset).transferFrom(address(this), msg.sender, id);
    }

    function withdraw(IERC20 token, address recipient, uint256 amount) external onlyOwner {
        require(recipient != address(0));
        Seed currency = game.seed();
        if (address(token) == address(currency)) {
            require(recipient == currency.reservePool() && amount > 0 && amount % 1 ether == 0);
        }
        token.safeTransfer(recipient, amount);
        emit Withdrawn(token, recipient, amount);
    }
}

abstract contract Admission is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint8 public constant CAPACITY = 13;
    Seed public immutable seed;
    Treasury public immutable treasury;
    uint256 public admitted;

    mapping(address => uint256) public activationBlock;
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
            if (address(paymentTokens[0]) == address(0)) paymentTokens[0] = token;
            else if (address(paymentTokens[1]) == address(0)) paymentTokens[1] = token;
            else revert InvalidToken();
        }
        if (price == 0 && quotes[token].version == 0) revert InvalidToken();
        Quote storage quote = quotes[token];
        quote.price = price;
        quote.version++;
        emit QuoteChanged(token, price, quote.version);
    }

    function checkOpen(uint8 module) public view virtual;
    function _requireSetup() internal view virtual;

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

        amount = seed.grant(msg.sender);
        emit Activated(msg.sender, token, quote.price, quote.version);
    }
}

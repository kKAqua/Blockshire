// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Seed} from "./GenesisAssets.sol";

contract Treasury is Ownable2Step {
    using SafeERC20 for IERC20;

    event Withdrawn(IERC20 indexed token, address indexed recipient, uint256 amount);

    constructor(address admin) Ownable(admin) {}

    function withdraw(IERC20 token, address recipient, uint256 amount) external onlyOwner {
        require(recipient != address(0), "Zero recipient");
        token.safeTransfer(recipient, amount);
        emit Withdrawn(token, recipient, amount);
    }
}

abstract contract Admission is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint8 public constant CAPACITY = 13;
    Seed public immutable seed;
    Treasury public immutable treasury;
    uint8 public admitted;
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

    constructor(address admin) Ownable(admin) {
        seed = new Seed();
        treasury = new Treasury(admin);
    }

    /// @dev Prices use token base units. Zero disables the token, invalidating prior quotes.
    function setPrice(IERC20 token, uint256 price) external onlyOwner {
        if (address(token).code.length == 0) revert InvalidToken();
        Quote storage quote = quotes[token];
        quote.price = price;
        quote.version++;
        emit QuoteChanged(token, price, quote.version);
    }

    function seatsLeft() external view returns (uint256) {
        return CAPACITY - admitted;
    }

    /// @notice Each activated wallet receives one permanent seat and one draw per category.
    function activate(IERC20 token, uint256 expectedPrice, uint256 expectedVersion) external nonReentrant {
        if (active[msg.sender]) revert AlreadyActive();
        if (admitted >= CAPACITY) revert SoldOut();
        Quote memory quote = quotes[token];
        if (quote.price == 0) revert UnsupportedToken();
        if (quote.price != expectedPrice || quote.version != expectedVersion) revert StaleQuote();

        admitted++;
        uint256 beforePayment = token.balanceOf(address(treasury));
        token.safeTransferFrom(msg.sender, address(treasury), quote.price);
        if (token.balanceOf(address(treasury)) != beforePayment + quote.price) revert IncorrectReceipt();
        active[msg.sender] = true;
        seed.grant(msg.sender);
        emit Activated(msg.sender, token, quote.price, quote.version);
    }
}

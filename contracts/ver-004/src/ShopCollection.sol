// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";

interface IShopGame {
    function seed() external view returns (IERC20);
    function treasury() external view returns (address);
    function active(address player) external view returns (bool);
    function checkOpen(uint8 module) external view;
    function owner() external view returns (address);
}

/// Separate ERC-1155 contracts share code only. No shared balances,
/// operator approvals, sales caps, or ability to release the other inventory.
abstract contract ShopCollection is ERC1155, ReentrancyGuard {
    IShopGame public game;
    error Unauthorized();
    error InvalidLook();
    error Unavailable();
    error Stale();

    constructor(address round) ERC1155("") {
        game = IShopGame(round);
    }

    function _linked() internal view virtual returns (bool);
    function _valid(uint256 item) internal pure virtual returns (bool);

    // Reserved units cannot be transferred independently of the owning NFT.
    mapping(address => mapping(uint256 => uint256)) public worn;

    function mint(address to, uint256 item, uint256 amount) external nonReentrant {
        if (msg.sender != game.owner() || !_linked()) revert Unauthorized();
        if (!_valid(item) || amount == 0) revert InvalidLook();
        _mint(to, item, amount, "");
    }

    // Only paid purchases count against the shop limit.
    struct Listing {
        uint64 price; // whole SEED
        uint64 cap;
        uint64 sold;
        bool active;
    }
    mapping(uint256 => Listing) public listings;
    event Listed(uint256 indexed item, uint64 price, uint64 cap, bool active);
    event Purchased(address indexed buyer, uint256 indexed item, uint64 price);
    error InvalidTerms();

    function configure(uint256 item, uint64 price, uint64 cap, bool active) external nonReentrant {
        if (msg.sender != game.owner() || !_linked()) revert Unauthorized();
        Listing storage row = listings[item];
        if (!_valid(item) || price == 0 || price > 240_000 || cap == 0 || cap > type(uint32).max
            || cap < row.sold) revert InvalidTerms();
        row.price = price;
        row.cap = cap;
        row.active = active;
        emit Listed(item, price, cap, active);
    }

    function buy(uint256 item, uint64 expectedPrice) external nonReentrant {
        if (!_linked() || !game.active(msg.sender)) revert Unauthorized();
        game.checkOpen(4);
        Listing storage row = listings[item];
        if (!row.active || row.sold >= row.cap) revert Unavailable();
        if (row.price != expectedPrice) revert Stale();
        ++row.sold;
        // Existing admission treasury. The normal monetary close sweeps
        // receipts, with no second tax, new supply or shop-owned SEED.
        SafeERC20.safeTransferFrom(game.seed(), msg.sender, game.treasury(), uint256(expectedPrice) * 1 ether);
        _mint(msg.sender, item, 1, "");
        emit Purchased(msg.sender, item, expectedPrice);
    }

    function _update(address from, address to, uint256[] memory ids, uint256[] memory values)
        internal override
    {
        super._update(from, to, ids, values);
        // Test final balances, including when a batch repeats one token ID.
        if (from != address(0)) {
            for (uint256 i; i < ids.length; ++i) {
                if (balanceOf(from, ids[i]) < worn[from][ids[i]]) revert Unavailable();
            }
        }
    }

}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Resolved through the round's immutable Genesis address, never a user-supplied board.
interface IRoundAccess {
    function policy() external view returns (address);
    function maxLifespan(uint256 tokenId) external view returns (uint32);
    function checkOpen(uint8 module) external view;
    function npcBoard() external view returns (address);
    function requireService(uint256 npcId, uint8 category, uint8 action) external view;
}

interface IBoard {
    function game() external view returns (address);
    function requireService(uint256 npcId, uint8 category, uint8 action) external view;
    function recordWater(address player) external;
}

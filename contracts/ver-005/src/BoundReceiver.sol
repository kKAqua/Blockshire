// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC1155Receiver} from "@openzeppelin/contracts/token/ERC1155/IERC1155Receiver.sol";

interface IBoundCharacters {
    function wardrobe() external view returns (address);
}

interface IBoundHouses {
    function furniture() external view returns (address);
}

/// Currency vaults can hold an ERC721 and forward it to a wish winner.
/// Accept only equipment transferred by that same collection, never loose items.
abstract contract BoundReceiver is IERC1155Receiver {
    function _houses() internal view virtual returns (address);
    function _actors() internal view virtual returns (address);

    function supportsInterface(bytes4 key) external pure returns (bool) {
        return key == type(IERC1155Receiver).interfaceId || key == 0x01ffc9a7;
    }

    function _checkBound(address operator) private view {
        if (operator == _actors()) require(msg.sender == IBoundCharacters(operator).wardrobe());
        else require(operator == _houses() && msg.sender == IBoundHouses(operator).furniture());
    }

    function onERC1155Received(address operator, address, uint256, uint256, bytes calldata)
        external view returns (bytes4)
    {
        _checkBound(operator);
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(address operator, address, uint256[] calldata, uint256[] calldata, bytes calldata)
        external view returns (bytes4)
    {
        _checkBound(operator);
        return this.onERC1155BatchReceived.selector;
    }
}

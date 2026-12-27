// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ShopCollection} from "./ShopCollection.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// Owner opt-in commitment, separate from both editing and marketplace approval.
/// A transfer consumes it, including a gift. No early cancellation or renewal.
abstract contract SaleBundle is ShopCollection {
    struct Lock { bytes32 digest; uint256 until; }
    mapping(uint256 => Lock) private locks;
    event SaleLocked(uint256 indexed id, address indexed owner, bytes32 digest, uint256 until);
    error DeliveryChanged();
    error SaleLockedUntil(uint256 until);

    function _collection() internal view virtual returns (address);
    function _notify(uint256 id) internal virtual;
    function saleDigest(uint256 id) public view virtual returns (bytes32);

    function saleLock(uint256 id) public view returns (bytes32 digest, uint256 until) {
        Lock storage entry = locks[id];
        if (entry.until > block.timestamp) return (entry.digest, entry.until);
        return (0, 0);
    }

    function lockSale(uint256 id, bytes32 expectedDigest, uint256 until) external nonReentrant {
        if (!_linked() || IERC721(_collection()).ownerOf(id) != msg.sender) revert Unauthorized();
        if (until <= block.timestamp || until > block.timestamp + 30 days) revert InvalidTerms();
        if (locks[id].until > block.timestamp) revert SaleLockedUntil(locks[id].until);
        if (expectedDigest == 0 || saleDigest(id) != expectedDigest) revert DeliveryChanged();
        locks[id] = Lock(expectedDigest, until);
        _notify(id);
        emit SaleLocked(id, msg.sender, expectedDigest, until);
    }

    function _checkDelivery(uint256 id) internal view {
        (bytes32 digest, uint256 until) = saleLock(id);
        if (until != 0 && saleDigest(id) != digest) revert DeliveryChanged();
    }

    function _consumeLock(uint256 id) internal {
        _checkDelivery(id);
        delete locks[id];
    }

    function _lockTraits(uint256 id) internal view returns (string memory) {
        (, uint256 until) = saleLock(id);
        if (until == 0) return ',{"trait_type":"Sale Locked","value":"No"}';
        return string.concat(',{"trait_type":"Sale Locked","value":"Yes"},',
            '{"display_type":"date","trait_type":"Locked Until","value":', Strings.toString(until), '}');
    }

    function saleLinks(uint256 id, bool house, bool includeExternal) external view returns (string memory) {
        string memory url = string.concat(
            "https://kkaqua.github.io/Blockshire/ver-005/sale/?chain=", Strings.toString(block.chainid),
            "&collection=", Strings.toHexString(_collection()), "&id=", Strings.toString(id),
            house ? "&kind=house" : "&kind=character", "&source=", Strings.toHexString(address(this))
        );
        return string.concat(',"animation_url":"', url, '"',
            includeExternal ? string.concat(',"external_url":"', url, '"') : "");
    }
}

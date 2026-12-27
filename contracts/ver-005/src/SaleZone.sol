// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

interface IBundleGame {
    function characters() external view returns (address);
    function houses() external view returns (address);
}
interface IBundleParent {
    function wardrobe() external view returns (address);
    function furniture() external view returns (address);
}
interface IBundleLedger {
    function saleLock(uint256 id) external view returns (bytes32 digest, uint256 until);
    function saleDigest(uint256 id) external view returns (bytes32);
}

/// Minimal ABI of the v1.6 zone callbacks for one ERC-721 sell order.
/// https://github.com/ProjectOpenSea/seaport-types/blob/main/src/interfaces/ZoneInterface.sol
/// No custody, operator permissions or callbacks to initiate fulfillment.
contract SaleZone {
    struct Spent { uint8 itemType; address token; uint256 identifier; uint256 amount; }
    struct Received { uint8 itemType; address token; uint256 identifier; uint256 amount; address payable recipient; }
    struct Parameters {
        bytes32 orderHash;
        address fulfiller;
        address offerer;
        Spent[] offer;
        Received[] consideration;
        bytes extraData;
        bytes32[] orderHashes;
        uint256 startTime;
        uint256 endTime;
        bytes32 zoneHash;
    }
    struct Schema { uint256 id; bytes metadata; }

    IBundleGame public immutable game;
    error InvalidDelivery();

    constructor(address round) { game = IBundleGame(round); }

    function _verify(Parameters calldata p) private view returns (IBundleLedger source, uint256 id, address holder) {
        if (p.offer.length != 1 || p.zoneHash == 0) revert InvalidDelivery();
        Spent calldata nft = p.offer[0];
        if (nft.itemType != 2 || nft.amount != 1) revert InvalidDelivery();
        address parent = nft.token;
        if (parent == game.houses()) source = IBundleLedger(IBundleParent(parent).furniture());
        else if (parent == game.characters()) source = IBundleLedger(IBundleParent(parent).wardrobe());
        else revert InvalidDelivery();
        id = nft.identifier;
        holder = IERC721(parent).ownerOf(id);
        if (source.saleDigest(id) != p.zoneHash) revert InvalidDelivery();
    }

    // The signed zoneHash covers chain, linked ledger, full token ID and the
    // exact delivery. The order must end no later than the seller's lock.
    function authorizeOrder(Parameters calldata p) external view returns (bytes4) {
        (IBundleLedger source, uint256 id, address holder) = _verify(p);
        (bytes32 digest, uint256 until) = source.saleLock(id);
        if (holder != p.offerer || digest != p.zoneHash || until <= block.timestamp || p.endTime > until) {
            revert InvalidDelivery();
        }
        return this.authorizeOrder.selector;
    }

    // The NFT hook consumes the lock. Recompute what actually arrived instead
    // of depending on a possibly stale preview, URI or lock flag.
    function validateOrder(Parameters calldata p) external view returns (bytes4) {
        (,,address holder) = _verify(p);
        if (holder == p.offerer) revert InvalidDelivery();
        return this.validateOrder.selector;
    }

    function getSeaportMetadata() external pure returns (string memory, Schema[] memory) {
        return ("BlockShire bound items", new Schema[](0));
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 ||
            id == (this.authorizeOrder.selector ^ this.validateOrder.selector ^ this.getSeaportMetadata.selector);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {PropertyCollection} from "../../src/GenesisAssets.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

interface PropertyVm {
    function expectRevert() external;
    function expectRevert(bytes4 selector) external;
    function prank(address player) external;
}

// Exercise the actual ERC-721 contracts independently of Genesis draw order.
contract PropertyIdsTest is IERC721Receiver {
    PropertyVm private constant vm = PropertyVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant ALICE = address(0xA11CE);
    address private constant BOB = address(0xB0B);
    PropertyCollection private houses;
    PropertyCollection private farms;
    bool private reject;
    bool private received;
    error Rejected();

    function setUp() public {
        houses = new PropertyCollection(address(this), false);
        farms = new PropertyCollection(address(this), true);
    }

    function propertiesDeparted(address) external view {
        require(msg.sender == address(houses) || msg.sender == address(farms));
    }

    function _check(PropertyCollection collection, uint256 id, uint256 design, uint256 serial, address owner)
        private view
    {
        require(collection.tokenByIndex(id) == id);
        require(collection.ownerOf(id) == owner);
        require(collection.designOf(id) == design);
        require(collection.serialOf(id) == serial);
    }

    function testCountersSpanDesignsAndOwnersButNeverCollections() public {
        require(houses.mint(ALICE, 2) == 0);
        require(houses.mint(BOB, 0) == 1);
        require(farms.mint(BOB, 1) == 0);
        require(houses.mint(ALICE, 2) == 2);
        vm.prank(ALICE);
        houses.transferFrom(ALICE, BOB, 0);
        require(farms.mint(ALICE, 1) == 1);
        require(houses.mint(ALICE, 1) == 3);
        require(houses.mint(ALICE, 2) == 4);
        require(farms.mint(ALICE, 0) == 2);
        require(houses.totalSupply() == 5 && farms.totalSupply() == 3);
        require(houses.issued(2) == 3 && houses.issued(1) == 1 && farms.issued(1) == 2);
        _check(houses, 0, 2, 0, BOB);
        _check(houses, 1, 0, 0, BOB);
        _check(houses, 2, 2, 1, ALICE);
        _check(houses, 3, 1, 0, ALICE);
        _check(houses, 4, 2, 2, ALICE);
        _check(farms, 0, 1, 0, BOB);
        _check(farms, 1, 1, 1, ALICE);
        _check(farms, 2, 0, 0, ALICE);
        uint256[] memory owned = houses.tokensOf(ALICE);
        require(owned.length == 3 && owned[0] == 2 && owned[1] == 3 && owned[2] == 4);
    }

    function onERC721Received(address, address, uint256 id, bytes calldata) external returns (bytes4) {
        require(msg.sender == address(farms) && id == 1);
        _check(farms, id, type(uint32).max, 1, address(this));
        if (reject) revert Rejected();
        received = true;
        return IERC721Receiver.onERC721Received.selector;
    }

    function testDesignKnownAtReceiptAndFailedMintsLeaveNoGaps() public {
        uint256 design = type(uint32).max;
        vm.expectRevert();
        farms.designOf(0);
        vm.expectRevert();
        farms.serialOf(0);
        vm.expectRevert(PropertyCollection.InvalidIdentity.selector);
        farms.mint(ALICE, design + 1);
        require(farms.mint(ALICE, design) == 0);
        reject = true;
        vm.expectRevert(Rejected.selector);
        farms.mint(address(this), design);
        require(farms.totalSupply() == 1 && farms.issued(design) == 1);
        vm.expectRevert();
        farms.designOf(1);
        reject = false;
        require(farms.mint(address(this), design) == 1 && received);
        _check(farms, 0, design, 0, ALICE);
        _check(farms, 1, design, 1, address(this));
    }
}

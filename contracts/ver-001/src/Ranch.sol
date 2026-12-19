// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Homestead} from "./Homestead.sol";
import {AssetRegistry} from "./AssetRegistry.sol";

/// @notice Ranch inventory is ERC-1155. An animal in a pen cannot simultaneously circulate.
abstract contract Ranch is ReentrancyGuard {
    using SafeERC20 for IERC20;

    Homestead public immutable home;

    struct Breed {
        uint16 cost;
        uint16 blocks;
        uint8 food;
        uint8 amount;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
    }

    struct Pen {
        uint8 animal;
        bool occupied;
        uint256 ready;
    }
    mapping(uint8 => Breed) public breeds;
    mapping(address => mapping(uint8 => Pen)) public pens;
    mapping(address => uint8) public occupiedPens;
    error NotAdmitted();
    error NoActiveFarm();
    error InvalidAnimal();
    error WrongHabitat();
    error PenUnavailable();
    error CyclePending();
    error NotReady();

    event AnimalBought(address indexed player, uint8 indexed animal, uint256 paid);
    event PenChanged(address indexed player, uint8 indexed slot, uint8 animal, bool occupied);
    event AnimalFed(address indexed player, uint8 indexed slot, uint256 ready);
    event Collected(address indexed player, uint8 indexed slot, uint256 item);

    constructor(Homestead farm) {
        home = farm;
        // Price, cycle, crop, amount and habitat duration multipliers in tenths. Zero excludes a region.
        breeds[0] = Breed(20, 300, 0, 1, 8, 8, 10); // Chicken
        breeds[1] = Breed(60, 900, 4, 2, 8, 10, 10); // Cow
        breeds[2] = Breed(45, 750, 0, 2, 10, 15, 8); // Sheep
        breeds[3] = Breed(40, 600, 2, 2, 8, 10, 15); // Pig
        breeds[4] = Breed(25, 300, 0, 1, 10, 8, 15); // Duck
        breeds[5] = Breed(35, 600, 6, 1, 8, 10, 0); // Bee
        breeds[6] = Breed(50, 900, 4, 2, 15, 8, 0); // Peacock
        breeds[7] = Breed(70, 1200, 7, 2, 10, 8, 0); // Buffalo
        breeds[8] = Breed(55, 900, 1, 2, 10, 0, 8); // Alpaca
        breeds[9] = Breed(80, 1200, 2, 2, 0, 0, 8); // Yak
        breeds[10] = Breed(90, 1500, 12, 2, 0, 0, 8); // Reindeer
    }

    modifier admitted() {
        if (!home.admission().active(msg.sender)) revert NotAdmitted();
        _;
    }

    function _farm(address player) internal view returns (uint256 id, uint8 region) {
        (,,, id) = home.equipped(player);
        if (id == 0) revert NoActiveFarm();
        (,, AssetRegistry.Climate climate) = home.propertyInfo(id);
        region = uint8(climate);
    }

    function buyAnimal(uint8 animal) external admitted nonReentrant {
        uint256 cost = uint256(breeds[animal].cost) * 1 ether;
        if (cost == 0) revert InvalidAnimal();
        home.currency().safeTransferFrom(msg.sender, home.shop(), cost);
        home.giveItem(msg.sender, 5000 + uint256(animal));
        emit AnimalBought(msg.sender, animal, cost);
    }

    function cycle(uint8 animal, uint8 region) public view returns (uint256) {
        Breed memory spec = breeds[animal];
        if (spec.cost == 0) revert InvalidAnimal();
        if (region < 1 || region > 3) revert WrongHabitat();
        uint256 factor = region == 1 ? spec.plains : (region == 2 ? spec.coast : spec.highlands);
        if (factor == 0) revert WrongHabitat();
        return (uint256(spec.blocks) * factor + 9) / 10;
    }

    function stableAnimal(uint8 slot, uint8 animal) external admitted nonReentrant {
        if (slot >= 3 || pens[msg.sender][slot].occupied) revert PenUnavailable();
        (, uint8 region) = _farm(msg.sender);
        cycle(animal, region);
        home.takeItem(msg.sender, 5000 + uint256(animal), 1);
        pens[msg.sender][slot] = Pen(animal, true, 0);
        ++occupiedPens[msg.sender];
        emit PenChanged(msg.sender, slot, animal, true);
    }

    function removeAnimal(uint8 slot) external admitted nonReentrant {
        Pen memory pen = pens[msg.sender][slot];
        if (!pen.occupied) revert PenUnavailable();
        if (pen.ready != 0) revert CyclePending();
        delete pens[msg.sender][slot];
        --occupiedPens[msg.sender];
        home.giveItem(msg.sender, 5000 + uint256(pen.animal));
        emit PenChanged(msg.sender, slot, pen.animal, false);
    }

    function feedAnimal(uint8 slot) external admitted nonReentrant {
        Pen storage pen = pens[msg.sender][slot];
        if (!pen.occupied) revert PenUnavailable();
        if (pen.ready != 0) revert CyclePending();
        (, uint8 region) = _farm(msg.sender);
        Breed memory spec = breeds[pen.animal];
        home.takeItem(msg.sender, 4000 + uint256(spec.food), spec.amount);
        pen.ready = block.number + cycle(pen.animal, region);
        emit AnimalFed(msg.sender, slot, pen.ready);
    }

    function collect(uint8 slot) external admitted nonReentrant {
        Pen storage pen = pens[msg.sender][slot];
        if (pen.ready == 0 || block.number < pen.ready) revert NotReady();
        pen.ready = 0;
        uint256 item = 6000 + uint256(pen.animal);
        home.giveItem(msg.sender, item);
        emit Collected(msg.sender, slot, item);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {Seed, FarmItems} from "./GenesisAssets.sol";
import {Growth} from "./Growth.sol";
import {AssetRegistry} from "./AssetRegistry.sol";
import {Equipment} from "./Equipment.sol";

contract Homestead is Equipment {
    using SafeERC20 for IERC20;
    using SafeCast for uint256;

    uint8 public constant PLOTS = 9;
    uint256 public constant FERTILIZER = 7000;
    uint256 public constant FERTILIZER_PRICE = 1 ether;
    IERC20 public immutable currency;
    address public immutable shop;
    FarmItems public immutable items;

    struct Crop {
        uint16 baseBlocks;
        uint16 seedCost;
        uint16 buyback;
        uint8 units;
        uint8 plains;
        uint8 coast;
        uint8 highlands;
    }

    struct Bed {
        Growth.Plot clock;
        uint8 crop;
        bool watered;
        bool fertilized;
    }

    mapping(uint8 => Crop) public crops;
    mapping(address => mapping(uint8 => Bed)) private beds;

    error InvalidCrop();
    error InvalidQuantity();
    error InvalidPlot();
    error Occupied();
    error NoFarm();
    error NotMature();
    error AlreadyMature();
    error AlreadyTended();
    error BudgetExhausted();

    event Purchased(address indexed player, uint256 indexed item, uint256 units, uint256 cost);
    event Planted(address indexed player, uint8 indexed plot, uint8 crop, uint64 duration);
    event Tended(address indexed player, uint8 indexed plot, bool fertilizer, uint256 credit);
    event Harvested(address indexed player, uint8 indexed plot, uint8 crop, uint256 units);
    event Redeemed(address indexed player, uint8 indexed crop, uint256 units, uint256 proceeds);

    constructor(address admin, Seed token, address shopTreasury) AssetRegistry(admin) {
        currency = token;
        shop = shopTreasury;
        items = new FarmItems();
        // Duration, seed price, redemption per unit, yield, then climate multipliers in tenths.
        crops[0] = Crop(150, 5, 2, 3, 8, 10, 15); // Wheat
        crops[1] = Crop(450, 10, 5, 3, 8, 15, 10); // Carrot
        crops[2] = Crop(900, 20, 8, 4, 10, 15, 8); // Potato
        crops[3] = Crop(1800, 40, 14, 5, 8, 10, 15); // Tomato
        crops[4] = Crop(5400, 100, 35, 5, 8, 10, 15); // Corn
        crops[5] = Crop(10800, 200, 120, 3, 10, 15, 8); // Pumpkin
        crops[6] = Crop(21600, 400, 100, 8, 10, 10, 8); // Strawberry
    }

    function buy(uint256 item, uint256 units) external onlyPlayer nonReentrant {
        if (units == 0) revert InvalidQuantity();
        uint256 price;
        if (item == FERTILIZER) {
            price = FERTILIZER_PRICE;
        } else {
            if (item < 3000 || item > 3006) revert InvalidCrop();
            price = uint256(crops[(item - 3000).toUint8()].seedCost) * 1 ether;
        }
        uint256 cost = price * units;
        currency.safeTransferFrom(msg.sender, shop, cost);
        items.issue(msg.sender, item, units);
        emit Purchased(msg.sender, item, units, cost);
    }

    function duration(uint8 crop, Climate climate) public view returns (uint64) {
        Crop memory spec = crops[crop];
        if (spec.baseBlocks == 0) revert InvalidCrop();
        if (climate == Climate.None) revert NoFarm();
        uint256 factor =
            climate == Climate.Plains ? spec.plains : (climate == Climate.Coast ? spec.coast : spec.highlands);
        return ((uint256(spec.baseBlocks) * factor + 9) / 10).toUint64();
    }

    function plant(uint8 plot, uint8 crop) external onlyPlayer nonReentrant {
        if (plot >= PLOTS) revert InvalidPlot();
        Bed storage bed = beds[msg.sender][plot];
        if (bed.clock.duration != 0) revert Occupied();
        uint64 target = duration(crop, propertyInfo[equipped[msg.sender].farm].climate);
        items.consume(msg.sender, 3000 + uint256(crop), 1);
        bed.clock = Growth.Plot(block.number.toUint64(), target, 0);
        bed.crop = crop;
        planted[msg.sender]++;
        emit Planted(msg.sender, plot, crop, target);
    }

    function _race(address player) private view returns (uint256) {
        Loadout storage current = equipped[player];
        if (!current.hasCharacter) return type(uint256).max;
        (, uint256 race) = characters.identity(current.character);
        return race;
    }

    function _rate(address player) private view returns (uint256) {
        uint256 race = _race(player);
        if (race == 0) return 10_500;
        if (race == 7 && propertyInfo[equipped[player].farm].climate == Climate.Coast) return 11_200;
        return Growth.SCALE;
    }

    // Settle under the prior character before its slot changes. Work is bounded by nine plots.
    function _checkpoint(address player) internal override {
        if (planted[player] == 0) return;
        uint256 rate = _rate(player);
        for (uint8 i; i < PLOTS; ++i) {
            Bed storage bed = beds[player][i];
            if (bed.clock.duration != 0) {
                (bed.clock,) = Growth.atRate(bed.clock, block.number.toUint64(), rate);
            }
        }
    }

    function inspect(address player, uint8 plot) public view returns (Bed memory bed, bool mature) {
        if (plot >= PLOTS) revert InvalidPlot();
        bed = beds[player][plot];
        if (bed.clock.duration != 0) {
            (bed.clock, mature) = Growth.atRate(bed.clock, block.number.toUint64(), _rate(player));
        }
    }

    function water(uint8 plot) external onlyPlayer nonReentrant {
        _tend(plot, false);
    }

    function fertilize(uint8 plot) external onlyPlayer nonReentrant {
        _tend(plot, true);
    }

    function _tend(uint8 plot, bool fertilizer) private {
        (Bed memory bed, bool mature) = inspect(msg.sender, plot);
        if (bed.clock.duration == 0) revert InvalidPlot();
        if (mature) revert AlreadyMature();
        uint256 race = _race(msg.sender);
        uint256 bonus;
        if (fertilizer) {
            if (bed.fertilized) revert AlreadyTended();
            items.consume(msg.sender, FERTILIZER, 1);
            bed.fertilized = true;
            bonus = race == 6 ? 2400 : 2000;
        } else {
            if (bed.watered) revert AlreadyTended();
            bed.watered = true;
            bonus = race == 1 ? 1200 : 1000;
        }
        uint256 target = uint256(bed.clock.duration) * Growth.SCALE;
        uint256 credit = uint256(bed.clock.duration) * bonus;
        if (credit > target - bed.clock.progress) credit = target - bed.clock.progress;
        bed.clock.progress += credit;
        beds[msg.sender][plot] = bed;
        emit Tended(msg.sender, plot, fertilizer, credit);
    }

    function harvest(uint8 plot) external onlyPlayer nonReentrant {
        (Bed memory bed, bool mature) = inspect(msg.sender, plot);
        if (!mature) revert NotMature();
        uint256 units = crops[bed.crop].units;
        delete beds[msg.sender][plot];
        planted[msg.sender]--;
        items.issue(msg.sender, 4000 + uint256(bed.crop), units);
        emit Harvested(msg.sender, plot, bed.crop, units);
    }

    /// @notice Reserve consists solely of SEED explicitly transferred to this module.
    function redeem(uint8 crop, uint256 units) external onlyPlayer nonReentrant {
        uint256 price = crops[crop].buyback;
        if (price == 0) revert InvalidCrop();
        if (units == 0) revert InvalidQuantity();
        uint256 proceeds = price * units * 1 ether;
        if (currency.balanceOf(address(this)) < proceeds) revert BudgetExhausted();
        items.consume(msg.sender, 4000 + uint256(crop), units);
        currency.safeTransfer(msg.sender, proceeds);
        emit Redeemed(msg.sender, crop, units, proceeds);
    }
}

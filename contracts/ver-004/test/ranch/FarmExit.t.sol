// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Homestead} from "../../src/Homestead.sol";
import {FarmRoster} from "../../src/FarmRoster.sol";
import {LaunchMarket} from "../../src/Launch.sol";
import {AnimalNFT} from "../../src/AnimalLife.sol";
import {FeederFixture} from "./Feeder.t.sol";

interface IExitClock {
    function getBlockTimestamp() external view returns (uint256);
    function warp(uint256 value) external;
    function etch(address target, bytes calldata code) external;
}

/// Installed at the seller after setup so callbacks run with the actual
/// wallet's authority over the equipped farm, its crops and its animals.
contract ExitReceiver {
    Homestead private immutable home;
    LaunchMarket private immutable market;
    uint256 public receipts;
    constructor(Homestead h, LaunchMarket m) {
        home = h;
        market = m;
    }
    function onERC1155Received(address, address, uint256 id, uint256 amount, bytes calldata)
        external returns (bytes4)
    {
        assert(msg.sender == address(home.farmGoods()) && amount == 1);
        assert((id == 4000 || id == 6000) && !home.canPlay(address(this)));
        FarmRoster roster = home.farmRoster();
        assert(roster.releasing() && home.farmKey(address(this)) == 0);
        (bool switched,) = address(roster).call(abi.encodeCall(roster.select, (0)));
        (bool dropped,) = address(roster).call(abi.encodeCall(roster.dropFarm, (0)));
        (bool withdrew,) = address(market).call(abi.encodeCall(market.withdrawAnimal, (1)));
        (bool changed,) = address(home).call(abi.encodeCall(home.unequip, (AssetRegistry.Kind.Character)));
        assert(!switched && !dropped && !withdrew && !changed);
        receipts |= id == 4000 ? 1 : 2;
        return this.onERC1155Received.selector;
    }
}

/// These scenarios always bind the live lifecycle. Isolated legacy ranch
/// tests with no bound policy still exercise anonymous inventory accounting.
contract FarmExitTest is FeederFixture {
    IExitClock private constant clock = IExitClock(address(vm));
    LaunchMarket private market;

    function _start() private {
        market = LaunchMarket(vm.deployCode("Launch.sol:LaunchMarket", abi.encode(game, uint8(1))));
        game.configureRound(address(market), address(market.launchBoard()));
        _prepare(1, 10);
        vm.startPrank(ALICE);
        _unlock();
        station.drawWater(7003);
        station.fillTrough(0);
    }

    function _adopt(uint8 pos) private {
        wild.buyAnimal(0);
        items.safeTransferFrom(ALICE, address(market), 5000, 1, abi.encode(0, pos, market.maxLifespan(5000), 0));
    }

    function _wait(uint256 ticks) private {
        clock.warp(clock.getBlockTimestamp() + ticks * 2);
    }

    function _bag(uint256 id, address who, uint256 born, uint256 fed, uint8 expected) private view {
        (address owner,,uint8 slot,,uint256 birth,uint256 last,uint256 end,uint8 stage,uint256 ready,) =
            market.animalView(id);
        assert(owner == who && slot == 3 && ready == 0 && stage == expected);
        assert(birth == born && last == fed && end == birth + market.maxLifespan(5000));
    }

    function testDirectFarmSaleKeepsLivestockAndSettledGoodsWithSeller() public {
        _start();
        uint256 start = home.gameTick();
        _adopt(0);
        _adopt(2);
        wild.feedAnimalAt(0, 0);
        _wait(120);
        wild.feedAnimalAt(0, 2);
        _supply(3);
        bytes memory oldDeposit = _quote(1);
        _wait(120); // first is mature, second is still producing
        vm.stopPrank();
        market.setPaused(3, true);
        market.setPaused(4, true);
        vm.startPrank(BOB);
        vm.expectRevert();
        market.releaseFarmAnimals(ALICE);
        vm.expectRevert();
        rules.withdrawFeed(0); // token ID zero must never alias a wallet without a farm
        vm.stopPrank();
        vm.startPrank(ALICE);
        game.farms().safeTransferFrom(ALICE, BOB, 0);
        assert(home.farmRoster().list(ALICE).length == 0 && game.houses().ownerOf(0) == ALICE);
        assert(items.balanceOf(ALICE, 6000) == 1 && items.balanceOf(BOB, 6000) == 0);
        assert(items.balanceOf(ALICE, 4000) == 8 && items.balanceOf(address(rules), 4000) == 0);
        _bag(1, ALICE, start, start, 0);
        _bag(2, ALICE, start, start + 120, 0);
        _rejectQuote(1, oldDeposit);
        vm.stopPrank();
        vm.startPrank(BOB);
        home.equip(AssetRegistry.Kind.Farm, 0);
        assert(station.unlockedPens(BOB) == 1 && wild.occupiedPens(BOB) == 0);
        assert(rules.feederUnlocked(BOB, 0) && rules.feederOn(0, 0));
        (uint16 meals,,) = rules.feedStock(BOB, 0);
        assert(meals == 0 && market.serialAt(BOB, 0, 0) == 0);
        vm.stopPrank();
    }

    function testHouseAndCharacterExitRetainStockButFarmDropPaysAndEvacuates() public {
        _start();
        _adopt(1);
        _supply(3);
        uint256 born = home.gameTick();
        home.unequip(AssetRegistry.Kind.House);
        assert(!home.canPlay(ALICE) && market.serialAt(ALICE, 0, 1) == 1);
        vm.expectRevert();
        wild.feedAnimalAt(0, 1);
        vm.expectRevert();
        market.withdrawAnimal(1);
        home.unequip(AssetRegistry.Kind.Character);
        assert(wild.occupiedPens(ALICE) == 1);
        _wait(CRITICAL);
        home.farmRoster().dropFarm(0);
        _bag(1, ALICE, born, born + CRITICAL, 0);
        assert(items.balanceOf(ALICE, 4000) == 9); // one meal automatically consumed
        _wait(HUNGRY);
        _bag(1, ALICE, born, born + CRITICAL, 1);
        home.equip(AssetRegistry.Kind.Character, 0);
        home.farmRoster().addWithHouse(0, 0);
        market.restable(1, 0, 2);
        (,uint256 fed,) = rules.feederState(ALICE, 0, 2);
        assert(fed == born + CRITICAL);
        market.withdrawAnimal(1);
        _bag(1, ALICE, born, born + CRITICAL, 1);
        vm.stopPrank();
    }

    function testDeadSaleRequiresExplicitStageAndPreservesSerialUntilPaidDisposal() public {
        _start();
        uint256 born = home.gameTick();
        _adopt(0);
        market.listAnimal(1, 5 ether, uint64(block.number + 100), market.FEE_BPS());
        (,,,uint256 nonce) = market.animalSale(1);
        home.farmRoster().dropFarm(0);
        _wait(DEATH);
        _bag(1, ALICE, born, born, 4);
        vm.stopPrank();
        _fundedEquip(BOB);
        vm.startPrank(BOB);
        uint256 cash = seed.balanceOf(BOB);
        seed.approve(address(market), 5 ether);
        vm.expectRevert();
        market.buyAnimal(1, nonce, 3, 5 ether, 0);
        vm.expectRevert();
        market.buyAnimal(1, nonce, 4, 5 ether, 1);
        market.buyAnimal(1, nonce, 4, 5 ether, 0);
        assert(seed.balanceOf(BOB) == cash - 5 ether);
        _bag(1, BOB, born, born, 4);
        AnimalNFT nft = market.animalNFT();
        nft.transferFrom(BOB, ALICE, 1);
        vm.stopPrank();
        vm.startPrank(ALICE);
        home.farmRoster().addWithHouse(0, 0);
        vm.expectRevert();
        market.restable(1, 0, 0);
        _bag(1, ALICE, born, born, 4);
        uint256 fee = wild.disposalFee(0);
        seed.approve(address(market), fee);
        market.disposeAnimal(1, fee);
        assert(nft.holder(1) == address(0) && items.balanceOf(address(market), 5000) == 0);
        vm.stopPrank();
    }

    function testWeatherDeathCannotBeReversedByWithdrawingFromPen() public {
        _start();
        vm.stopPrank();
        rules.setProductionRates(0, 10_000, 10_000, rules.weatherRevision());
        _wait(900);
        vm.startPrank(ALICE);
        _adopt(0);
        uint256 start = home.gameTick();
        wild.feedAnimalAt(0, 0);
        _wait(240);
        market.withdrawAnimal(1);
        _bag(1, ALICE, start, start, 4);
        vm.expectRevert();
        market.restable(1, 0, 0);
        assert(items.balanceOf(ALICE, 6000) == 0 && wild.occupiedPens(ALICE) == 0);
        vm.stopPrank();
    }

    function testSellerCallbacksCannotManageOrReenterDuringFarmRelease() public {
        _start();
        _adopt(0);
        wild.feedAnimalAt(0, 0);
        _supply(1);
        _wait(240);
        vm.stopPrank();
        ExitReceiver receiver = new ExitReceiver(home, market);
        clock.etch(ALICE, address(receiver).code);
        vm.startPrank(ALICE);
        home.farmRoster().dropFarm(0);
        assert(ExitReceiver(ALICE).receipts() == 3 && !home.farmRoster().releasing());
        assert(items.balanceOf(ALICE, 6000) == 1 && items.balanceOf(ALICE, 4000) == 9);
        home.farmRoster().addWithHouse(0, 0);
        assert(home.canPlay(ALICE) && wild.occupiedPens(ALICE) == 0);
        vm.stopPrank();
    }

    event log_named_uint(string key, uint256 val);

    function testFullFarmExitSettlesNineClocksThreeSharedReservesAndAllProducts() public {
        market = LaunchMarket(vm.deployCode("Launch.sol:LaunchMarket", abi.encode(game, uint8(1))));
        game.configureRound(address(market), address(market.launchBoard()));
        _prepare(3, 153); // nine initial meals and a full 48-meal reserve per pen
        vm.startPrank(ALICE);
        uint256 born = home.gameTick();
        seed.approve(address(rules), 240 ether);
        for (uint8 slot; slot < 3; ++slot) {
            rules.unlockFeeder(slot, 80);
            station.drawWater(7003);
            station.fillTrough(slot);
            for (uint8 position; position < 3; ++position) {
                wild.buyAnimal(0);
                items.safeTransferFrom(ALICE, address(market), 5000, 1,
                    abi.encode(slot, position, market.maxLifespan(5000), 0));
                wild.feedAnimalAt(slot, position);
            }
            (uint16 meals, uint256 revision,) = rules.feedStock(ALICE, slot);
            items.safeTransferFrom(ALICE, address(rules), 4000, 48, abi.encode(slot, revision, meals, 1));
        }
        assert(items.balanceOf(ALICE, 4000) == 0 && items.balanceOf(address(rules), 4000) == 144);
        _wait(4 * HUNGRY);
        uint256 beforeDrop = gasleft();
        home.farmRoster().dropFarm(0);
        emit log_named_uint("Full farm exit, warm test gas before refunds", beforeDrop - gasleft());
        for (uint256 id = 1; id <= 9; ++id) _bag(id, ALICE, born, born + 4 * HUNGRY, 0);
        assert(items.balanceOf(ALICE, 6000) == 9 && items.balanceOf(ALICE, 4000) == 108);
        assert(items.balanceOf(address(rules), 4000) == 0 && items.balanceOf(address(market), 5000) == 9);
        home.farmRoster().addWithHouse(0, 0);
        for (uint8 slot; slot < 3; ++slot) {
            (uint16 meals,,) = rules.feedStock(ALICE, slot);
            assert(meals == 0 && rules.feederUnlocked(ALICE, slot) && wild.penCount(ALICE, slot) == 0);
            for (uint8 position; position < 3; ++position) assert(market.serialAt(ALICE, slot, position) == 0);
        }
        vm.stopPrank();
    }
}

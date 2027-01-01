// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EconomyFixture, ITriggerClock} from "./Economy.t.sol";
import {VillageEconomy} from "../../src/VillageEconomy.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Genesis} from "../../src/Genesis.sol";
import {Homestead} from "../../src/Homestead.sol";
import {Workshop} from "../../src/Workshop.sol";
import {CareWeatherHome} from "../farming/CropCare.t.sol";

/// Combines both 005 candidates in a disposable Foundry world. No RPC.
contract WaterStaminaTest is EconomyFixture {
    MonetaryPolicy private ledger;
    function _beforeGenesis() internal override { source.enableProductionSeed(); }
    function _gameArtifact() internal pure override returns(string memory) { return "Genesis.sol:Genesis"; }
    function _economyHome() internal pure override returns(string memory) { return "CropCare.t.sol:CareWeatherHome"; }
    function _beforeOpen() internal override {
        _configureRound(1);
        ledger=MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy",abi.encode(seed,shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
    }

    function _bars(uint256 energy,uint256 food,bool sleeping) private view {
        (uint256 e,uint256 f,bool asleep,,,)=ledger.village().vitals(ALICE);
        require(e==energy && f==food && asleep==sleeping,"unexpected vitality change");
    }

    function _clock(uint64 meal, uint64 rest, uint64 sleeping) private view {
        (uint64 m, uint64 r, uint64 s) = ledger.village().routineClock(ALICE);
        require(m == meal && r == rest && s == sleeping, "watering changed routine unexpectedly");
    }

    function testOneChargeForSuccessAndNoneForRejectedOrRevertedWatering() public {
        _firstEquip(ALICE);
        for(uint8 i=2;i>0;--i){
            Genesis.Category kind=Genesis.Category(i);
            _draw(ALICE,kind,0);
            (,,,,,uint256 id)=game.draws(game.requestOf(ALICE,kind));
            vm.startPrank(ALICE);
            home.equip(AssetRegistry.Kind(i),id);
            vm.stopPrank();
        }
        Workshop w=wild.workshop();
        VillageEconomy village=ledger.village();
        (bool started,,,,)=village.satietyClock(ALICE);
        require(started,"clock must start at equip");
        vm.startPrank(ALICE);
        if(!w.claimed(ALICE,7002))w.claimTool(7002);
        if(w.usesLeft(ALICE,7002)==0)w.drawWater(7002);
        home.plant(0,0);
        _bars(9850,9910,false);
        ITriggerClock clock = ITriggerClock(address(vm));
        clock.warp(clock.getBlockTimestamp() + 90);
        village.sleep(0,1);
        clock.warp(clock.getBlockTimestamp() + 60);
        _clock(90,0,60);
        uint256 beforeUses=w.usesLeft(ALICE,7002);
        uint8[] memory duplicate=new uint8[](2);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.waterPlots(duplicate);
        _bars(10000,9859,true);
        _clock(90,0,60);
        require(w.usesLeft(ALICE,7002)==beforeUses,"reverted batch took water");
        home.water(0);
        _bars(9940,9823,false);
        _clock(90,0,0);
        uint256 afterUses=w.usesLeft(ALICE,7002);
        require(afterUses<beforeUses,"water not spent");
        village.sleep(0,1);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        _bars(9940,9823,true);
        _clock(90,0,0);
        require(w.usesLeft(ALICE,7002)==afterUses,"rejected watering took water");
        vm.stopPrank();
    }
}

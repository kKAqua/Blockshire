// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Traits} from "../../src/Traits.sol";
import {Inventory} from "../../src/GenesisAssets.sol";
import {Marketplace} from "../../src/Marketplace.sol";
import {NpcBoard} from "../../src/NpcBoard.sol";
import {VillageEconomy} from "../../src/VillageEconomy.sol";
import {AssetRegistry} from "../../src/AssetRegistry.sol";
import {Workshop} from "../../src/Workshop.sol";
import {EconomyFixture} from "./Economy.t.sol";
import {MonetaryPolicy} from "../../src/MonetaryPolicy.sol";
import {Genesis} from "../../src/Genesis.sol";

interface ITestWithdraw {function withdraw(address,address,uint256) external;}
interface IMoneyTime {
    function warp(uint256) external;
    function getBlockTimestamp() external view returns(uint256);
}

contract MonetaryPolicyTest is EconomyFixture {
    MonetaryPolicy ledger;
    IMoneyTime constant clock=IMoneyTime(address(uint160(uint256(keccak256("hevm cheat code")))));
    function _beforeGenesis() internal override {source.enableProductionSeed();}
    function _gameArtifact() internal pure override returns(string memory){return "Genesis.sol:Genesis";}
    function _beforeOpen() internal override {
        _configureRound(1);
        require(seed.totalSupply()==0);
        vm.expectRevert(Genesis.InvalidHomestead.selector);
        game.setPrice(usdc,1e6);
        ledger=MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy",abi.encode(seed,shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
    }
    function _check() private view {
        uint256 sum;
        for(uint256 i;i<27;++i){
            uint256 id=i<16?4000+i:5984+i;
            (uint128 x,uint128 y)=ledger.pools(id);
            assert(x==items.balanceOf(address(ledger),id) && x>0 && y>0);
            sum+=y;
        }
        assert(ledger.liquidity()==sum);
        sum+=ledger.market()+ledger.ops()+ledger.strategy()+ledger.npc()+ledger.unallocated();
        assert(sum*1e16==seed.balanceOf(address(ledger)) && seed.totalSupply()<=seed.MAX_SUPPLY());
    }
    function _sellGood(uint256 id,uint128 n) private {
        _grantStock(items,ALICE,id,n);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(ledger),true);
        (,,uint256 amount)=ledger.quote(id,false,n);
        ledger.trade(id,false,n,amount,clock.getBlockTimestamp()+120);
        vm.stopPrank();
    }
    function _sell(uint128 n) private { _sellGood(4000,n); }
    function _guests(uint256 farms) private {
        vm.startPrank(address(items));
        for(uint256 i;i<farms;++i){
            ledger.recordProduction(i+1,ALICE,4000,1);
            ledger.recordProduction(i+1,ALICE,6000,1);
        }
        vm.stopPrank();
    }
    function _kitchenOnly() private {
        ledger.setConsumption(4000,0,false);
        ledger.setConsumption(6000,0,false);
        ledger.setConsumption(6001,0,false);
    }
    function _pantry() private {
        _sell(12);_sellGood(6000,9);_sellGood(6001,6);
    }
    function _stocks(uint256 x,uint256 eggs,uint256 milk) private view {
        assert(items.balanceOf(address(ledger),4000)==1600+x);
        assert(items.balanceOf(address(ledger),6000)==441+eggs);
        assert(items.balanceOf(address(ledger),6001)==80+milk);
        _check();
    }
    function _bothSides(uint128 sale,uint128 purchase) private {
        _sell(sale);
        vm.startPrank(ALICE);
        (,,uint256 due)=ledger.quote(4000,true,purchase);
        ledger.trade(4000,true,purchase,due,clock.getBlockTimestamp()+120);
        vm.stopPrank();
    }
    function _paused() private view returns(bool value) {
        (,,,,value,,,)=ledger.terms(4000);
    }
    function testDemandChangesRequireOwnerBoundsAndFreshRevision() public {
        VillageEconomy v=ledger.village();
        (uint16 a,uint16 b,uint64 r)=v.demandRules();
        assert(a==100 && b==100 && r==1);
        vm.startPrank(BOB);
        vm.expectRevert();v.setDemandRules(100,100,r);
        vm.stopPrank();
        vm.expectRevert();v.setDemandRules(5001,0,r);
        vm.expectRevert();v.setDemandRules(0,1001,r);
        v.setDemandRules(5000,1000,r);
        vm.expectRevert();v.setDemandRules(0,0,r);
        (a,b,r)=v.demandRules();
        assert(a==5000 && b==1000 && r==2);
    }
    function testOrderBufferAtExactThresholdAndLegacyOffSwitch() public {
        VillageEconomy v=ledger.village();
        v.setDemandRules(100,0,1);
        _sell(15);
        assert(ledger.questValue(4000,5,20 ether)>0);
        _sell(1);
        assert(ledger.questValue(4000,5,20 ether)==0);
        assert(ledger.questValue(7001,2,16 ether)>0);
        assert(ledger.questValue(0,3,6 ether)==6 ether);
        _sellGood(6000,4);
        assert(ledger.questValue(6000,3,30 ether)>0);
        _sellGood(6000,1);
        assert(ledger.questValue(6000,3,30 ether)==0);
        v.setDemandRules(0,0,2);
        assert(ledger.questValue(4000,5,20 ether)>0 && ledger.questValue(6000,3,30 ether)>0);
        _check();
    }
    function testStockFilterAllowsAcceptedOrderButStopsNewRewards() public {
        _diner();
        NpcBoard board=NpcBoard(game.npcBoard());
        NpcBoard.Task memory offer;
        for(uint256 i;i<128;++i){
            uint256 id=board.addNpc("Produce","crop",32,3);
            offer=board.dailyTask(id);
            if(offer.item==4000)break;
        }
        assert(offer.item==4000 && offer.reward>0);
        vm.startPrank(ALICE);
        board.acceptAtTerms(offer.npcId,offer.day,offer.units,offer.reward);
        vm.stopPrank();
        _sell(16);
        // The release stock guard is already active.
        assert(board.dailyTask(offer.npcId).reward==0 && board.reservedRewards()==offer.reward);
        _grantStock(items,ALICE,4000,offer.units);
        vm.startPrank(address(items));
        ledger.recordProduction(1,ALICE,4000,offer.units);
        vm.stopPrank();
        uint256 before=seed.balanceOf(ALICE);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(board),true);
        board.deliver(offer.npcId,offer.day);
        vm.stopPrank();
        assert(board.reservedRewards()==0 && seed.balanceOf(ALICE)==before+offer.reward);
        _check();
    }
    function testBidirectionalMinimumStickyAlertsAndCloseBeforeEdit() public {
        _diner();
        VillageEconomy v=ledger.village();
        v.setDemandRules(0,100,1);
        _bothSides(8,7); _next(); assert(!_paused()); // 15 < 1% of 1,600
        _bothSides(14,6); _next(); assert(!_paused()); // exactly 30%
        _bothSides(8,8);
        clock.warp((ledger.lastDay()+1)*1 days);
        v.setDemandRules(0,1000,2); // settle previous eligible volume of 16
        assert(_paused());
        _next(); assert(_paused());
        ledger.setConsumption(4000,600,false);
        assert(!_paused());
        v.setDemandRules(0,0,3);
        _bothSides(1,1); _next(); assert(_paused());
        _check();
    }
    function testKitchenRequiresWholeMealsAndNeverSpendsBaseInventory() public {
        _kitchenOnly();
        ledger.setKitchen(3,2,1,1);
        _sell(12);_sellGood(6000,9);_guests(5);
        _next();
        assert(ledger.lastMeals()==0);
        _stocks(12,9,0);
        _sellGood(6001,2);
        _guests(5);
        uint256 closing=ledger.lastDay();
        _next();
        assert(ledger.lastMeals()==2 && ledger.lastMealDay()==closing);
        _stocks(8,7,0);
        ledger.settle();
        _stocks(8,7,0);
    }
    function testOptionalMilkUsesOnlyAvailableSidesAndKeepsRequiredRecipe() public {
        _kitchenOnly();
        (uint16 cap,uint16 wheat,uint16 egg,uint16 milk)=ledger.kitchen();
        assert(cap==3 && wheat==2 && egg==1 && milk==0);
        _sell(12);_sellGood(6000,9);_guests(5);
        _next();
        assert(ledger.lastMeals()==3);
        _stocks(6,6,0);
        _sellGood(6001,1);_guests(5);
        _next();
        assert(ledger.lastMeals()==3);
        _stocks(0,3,0);
        ledger.settle();
        _stocks(0,3,0);
        _sellGood(6001,5);_guests(5);
        _next();
        assert(ledger.lastMeals()==0);
        _stocks(0,3,5);
        _sell(6);_guests(4);
        _next();
        assert(ledger.lastMeals()==3);
        _stocks(0,0,2);
        ledger.setKitchen(3,2,1,3);
        _sell(4);_sellGood(6000,2);_guests(4);
        _next();
        assert(ledger.lastMeals()==0);
        _stocks(4,2,2);
    }
    function testKitchenIsBoundedByDayActivityAndAdminRecipe() public {
        _kitchenOnly();
        _pantry();
        _next();
        assert(ledger.lastMeals()==0);
        _guests(1);_next();
        assert(ledger.lastMeals()==1);
        _stocks(10,8,5);
        _guests(9);_next();
        assert(ledger.lastMeals()==3);
        _stocks(4,5,2);
        ledger.setKitchen(1,3,2,1);
        _guests(3);_next();
        assert(ledger.lastMeals()==1);
        _stocks(1,3,1);
        ledger.setKitchen(0,1,1,1);
        _guests(9);_next();
        assert(ledger.lastMeals()==0);
        _stocks(1,3,1);
        vm.expectRevert();ledger.setKitchen(1,0,1,1);
        vm.expectRevert();ledger.setKitchen(1,1,1,101);
        vm.expectRevert();ledger.setKitchen(1001,1,1,1);
        vm.startPrank(BOB);
        vm.expectRevert();ledger.setKitchen(1,1,1,1);
        vm.stopPrank();
    }
    function testKitchenAndVillageOnlyBurnTheRemainingSurplusOnce() public {
        _pantry();_guests(8);
        uint256 closing=ledger.lastDay();
        clock.warp((closing+1)*1 days);
        ledger.setKitchen(0,1,1,1);
        assert(ledger.lastMeals()==3 && ledger.lastMealDay()==closing);
        _stocks(0,0,0);
        _next();
        assert(ledger.lastMeals()==0);
        _stocks(0,0,0);
    }
    function testOpeningLiquidityAndNoWalletDistribution() public {
        _check();
        _firstEquip(ALICE);
        assert(seed.balanceOf(ALICE)==0 && seed.totalSupply()==77000 ether && seed.availableReserve()==2000 ether);
        assert(ledger.liquidity()==7300000 && seed.balanceOf(reserve)==0);
        vm.expectRevert(); ledger.initialize();
        vm.expectRevert(); seed.bindMonetary(address(ledger));
        vm.expectRevert(); seed.settleSupply(1 ether,0);
        vm.expectRevert(); ledger.recordProduction(1,ALICE,4000,1);
        vm.expectRevert(); ledger.withdrawOperations(ALICE,501 ether,"overdraft");
        vm.startPrank(ALICE);
        vm.expectRevert(); ledger.withdrawOperations(ALICE,1 ether,"unauthorized");
        vm.stopPrank();
    }
    function testCurveBothWaysTaxAndStaleOrders() public {
        (uint256 gross,uint256 fee,uint256 amount)=ledger.quote(4000,false,4);
        assert(gross==15.96 ether && fee==0.16 ether && amount==15.80 ether);
        _sell(4);
        assert(seed.balanceOf(ALICE)==amount && ledger.unallocated()==16);
        ledger.withdrawOperations(ALICE,10 ether,"rehearsal");
        (,,uint256 cost)=ledger.quote(4000,true,4);
        assert(cost>amount);
        vm.startPrank(ALICE);
        seed.approve(address(ledger),cost);
        uint256 nowTime=clock.getBlockTimestamp();
        vm.expectRevert(); ledger.trade(4000,true,4,cost-1,nowTime+120);
        vm.expectRevert(); ledger.trade(4000,true,4,cost,nowTime+121);
        vm.expectRevert(); ledger.trade(4000,true,4,cost,0);
        vm.expectRevert(); ledger.quote(4000,true,1604);
        ledger.trade(4000,true,4,cost,nowTime+120);
        assert(items.balanceOf(ALICE,4000)==4);
        vm.expectRevert();shop.sell(address(items),4000,4,1,1);
        vm.stopPrank();
        _check();
    }
    function _next() private {clock.warp((ledger.lastDay()+1)*1 days);ledger.settle();}
    function testFiscalBurnRemainderAndNoBackfill() public {
        ledger.withdrawOperations(ALICE,100 ether,"fixture");
        vm.startPrank(ALICE);
        seed.transfer(reserve,60 ether);
        seed.transfer(address(game.treasury()),40 ether);
        vm.stopPrank();
        (address pool,address treasury)=(address(shop.pool()),address(game.treasury()));
        vm.expectRevert(); ITestWithdraw(pool).withdraw(address(seed),ALICE,1 ether);
        vm.expectRevert(); ITestWithdraw(treasury).withdraw(address(seed),ALICE,1 ether);
        _next();
        assert(seed.totalSupply()==76995 ether && ledger.market()==8500 && ledger.ops()==40500);
        assert(ledger.strategy()==150500 && ledger.npc()==200000 && ledger.issuedToday()==0);
        clock.warp(clock.getBlockTimestamp()+90 days);
        ledger.settle();ledger.settle();
        assert(seed.totalSupply()==76995 ether);
        _check();
    }
    function testWindowDedupDemandAndQuarterlySlices() public {
        _sell(240);
        for(uint256 day;day<7;++day){
            vm.startPrank(address(items));
            for(uint256 farm=1;farm<=13;++farm){
                ledger.recordProduction(farm,ALICE,4000,1);
                ledger.recordProduction(farm,BOB,6000,3);
            }
            vm.stopPrank();
            assert(ledger.activeFarms(ledger.lastDay())==13);
            _next();
            assert(ledger.issuedToday()<=ledger.dailyBudget()/4);
            _check();
        }
        assert(ledger.activityBps()==10000 && ledger.dailyBudget()==1000);
        assert(seed.totalSupply()>77000 ether);
        (uint128 x,)=ledger.pools(4000);
        assert(x==1600);
        uint256 before=seed.totalSupply();
        clock.warp(clock.getBlockTimestamp()+8 days);
        ledger.settle();
        assert(ledger.dailyBudget()==0 && seed.totalSupply()==before);
        _check();
    }
    function testReserveCannotBecomeAnEarlyAdminWithdrawal() public {
        vm.expectRevert();ledger.queueReserve(301 ether,"too large");
        ledger.queueReserve(300 ether,"liquidity");
        vm.expectRevert();ledger.releaseReserve();
        clock.warp(clock.getBlockTimestamp()+72 hours);
        ledger.releaseReserve();
        assert(ledger.market()==30000 && ledger.strategy()==120000 && ledger.ops()==50000);
        ledger.queueReserve(240 ether,"rolling cap");
        clock.warp(clock.getBlockTimestamp()+72 hours);
        vm.expectRevert();ledger.releaseReserve();
        _check();
    }

    function _diner() private {
        _firstEquip(ALICE);
        for(uint8 i=2;i>0;--i){
            Genesis.Category kind=Genesis.Category(i);
            _draw(ALICE,kind,0);
            (,,,,,uint256 id)=game.draws(game.requestOf(ALICE,kind));
            vm.startPrank(ALICE);
            home.equip(AssetRegistry.Kind(i),id);
            vm.stopPrank();
        }
        assert(home.canPlay(ALICE));
        ledger.withdrawOperations(ALICE,200 ether,"fixture");
        vm.startPrank(ALICE);
        seed.approve(address(ledger),type(uint256).max);
        vm.stopPrank();
    }
    function testMealRealPoolBurnAndOneNonStackingSnapshot() public {
        VillageEconomy v=ledger.village();
        uint256 t=clock.getBlockTimestamp();
        vm.startPrank(ALICE);
        vm.expectRevert(); ledger.buyMeal(4,1,100 ether,t+120);
        vm.stopPrank();
        _diner();
        (uint256 cost,uint256 price)=v.quoteMeal(4);
        assert(cost==3310e16 && price==3641e16);
        (,,uint256 water,,uint256 tame)=home.activeEffects(ALICE);
        vm.startPrank(ALICE);
        vm.expectRevert(); ledger.buyMeal(4,1,price-1,t+120);
        vm.expectRevert(); ledger.buyMeal(4,1,price,t+121);
        vm.expectRevert(); ledger.buyMeal(4,2,price,t+120);
        ledger.buyMeal(4,1,price,t+120);
        vm.expectRevert(); ledger.buyMeal(0,1,price,t+120);
        vm.stopPrank();
        assert(ledger.liquidity()*1e16==73000 ether+cost && ledger.unallocated()*1e16==price-cost);
        assert(seed.balanceOf(ALICE)==200 ether-price && v.mealsSold()==1 && v.salesCents()*1e16==price);
        assert(v.costCents()*1e16==cost && items.balanceOf(address(ledger),4000)==1597);
        assert(items.balanceOf(address(ledger),6000)==440 && items.balanceOf(address(ledger),6001)==80);
        assert(items.balanceOf(address(ledger),4006)==299 && items.balanceOf(ALICE,4006)==0);
        (,,uint256 afterWater,,uint256 afterTame)=home.activeEffects(ALICE);
        assert(afterWater==water+800 && afterTame==tame*5/4);
        (uint16[4] memory u,uint16[4] memory b,,,)=v.meal(4);
        b[0]=100;
        v.setMeal(4,u,b,3600,500,1);
        vm.expectRevert(); v.setMeal(4,u,b,3600,500,1);
        (uint16[4] memory fixedBuffs,uint64 until,uint8 id)=v.effects(ALICE);
        assert(id==4 && uint256(until)==t+3 hours && fixedBuffs[0]==2000);
        assert(ledger.adjust(ALICE,10000,0)==8000 && ledger.adjust(ALICE,10000,1)==7000);
        assert(ledger.adjust(ALICE,9999,2)==10000);
        Workshop w=wild.workshop();
        vm.startPrank(ALICE);
        w.claimTool(7002);
        w.drawWater(7002);
        (uint256 f,)=home.talentLogic().fill(7002);
        uint256 draw=w.WELL_CAPACITY()*f/10000;
        assert(w.wellLevel(ALICE)==w.WELL_CAPACITY()-(draw-draw*3/10));
        vm.stopPrank();
        clock.warp(until);
        (,uint64 expiry,)=v.effects(ALICE);
        assert(expiry==0 && ledger.adjust(ALICE,10000,0)==10000);
        _check();
    }
    // Real market inventory, no mocked settlement or rate conversion.
    function _plate(uint8 dish, uint256 food, uint256 energy, uint256 duration, uint256 cents) private {
        _diner();
        VillageEconomy v=ledger.village();
        for(uint256 i;i<112;++i) _activity(0,0);
        _bars(0,0,false);
        (uint16[4] memory u,uint16[4] memory b,uint32 secondsActive,uint16 markup,uint64 rev)=v.meal(dish);
        (uint32[42] memory r,)=v.vitalityRules();
        assert(r[30+2*dish]==food && r[31+2*dish]==energy);
        assert(duration==secondsActive && rev==1 && markup==1000);
        uint16[4] memory rates=[uint16(2000),3000,800,2500];
        uint16[4] memory ids=[uint16(4000),6000,6001,4006];
        uint256[4] memory stock;
        for(uint8 j;j<4;++j){
            assert(b[j]==(dish==j || dish==4 ? rates[j] : 0));
            stock[j]=items.balanceOf(address(ledger),ids[j]);
        }
        (uint256 cost,uint256 price)=v.quoteMeal(dish);
        assert(price==cents*1e16 && cost<price);
        uint256 t=clock.getBlockTimestamp();
        vm.startPrank(ALICE);
        ledger.buyMeal(dish,rev,price,t+120);
        _bars(energy*100,food*100,false);
        assert(v.salesCents()==cents && v.costCents()*1e16==cost && v.mealsSold()==1);
        for(uint8 j;j<4;++j)assert(stock[j]==items.balanceOf(address(ledger),ids[j])+u[j]);
        (,uint64 until,uint8 active)=v.effects(ALICE);
        assert(until==t+duration && active==dish);
        clock.warp(until-1);
        vm.expectRevert();ledger.buyMeal(1,1,100 ether,until);
        clock.warp(until);
        ledger.buyMeal(1,1,100 ether,until+120);
        vm.stopPrank();
        assert(v.mealsSold()==2);
        _check();
    }
    function testBreadQuickShift() public { _plate(0,7,3,1 hours,442); }
    function testEggRecoveryShift() public { _plate(1,16,32,2 hours,1104); }
    function testMilkBreadPlantingShift() public { _plate(2,68,44,6 hours,4563); }
    function testBerryPieTamingShift() public { _plate(3,34,16,3 hours,1656); }
    function testFeastFullShift() public { _plate(4,100,100,3 hours,3641); }

    function testCustomMenuProtectsEarlierMealAndAllowsFieldFood() public {
        _diner();
        VillageEconomy v=ledger.village();
        _grantStock(items,ALICE,4000,3);
        _grantStock(items,ALICE,4001,1);
        for(uint256 i;i<7;++i) _activity(5,0);
        (uint16[4] memory u,uint16[4] memory b,,,)=v.meal(0);
        u[0]=2; b[1]=1234;
        v.setMeal(0,u,b,97,625,1);
        (uint32[42] memory r,)=v.vitalityRules();
        r[30]=8; r[31]=4;
        v.setVitalityRules(r,1);
        (uint256 cost,uint256 price)=v.quoteMeal(0);
        assert(cost==802e16 && price==853e16);
        vm.startPrank(ALICE);
        vm.expectRevert();ledger.buyMeal(0,2,price,clock.getBlockTimestamp()+90);
        ledger.buyMeal(0,3,price,clock.getBlockTimestamp()+90);
        // The seventh expansion begins below 30 stamina and costs 20% extra.
        _bars(1760,5760,false);
        v.eat(4001,1,2);
        v.brew(1,1);
        v.drinkBeer(1);
        _bars(2960,7560,false);
        vm.stopPrank();
        b[1]=0;
        v.setMeal(0,u,b,3600,0,3);
        (uint16[4] memory active,uint64 ends,)=v.effects(ALICE);
        assert(active[1]==1234 && ends==clock.getBlockTimestamp()+97);
        assert(v.foodConsumed(4001)==1 && v.mealsSold()==1 && v.brewed()==1 && v.drunk()==1);
        _check();
    }
    function testIngredientFloorAndRuleBounds() public {
        VillageEconomy v=ledger.village();
        (uint16[4] memory u,uint16[4] memory b,,,)=v.meal(0);
        vm.startPrank(BOB);
        vm.expectRevert(); v.setMeal(0,u,b,60,0,1);
        vm.expectRevert(); v.debit(2,100);
        vm.expectRevert(); v.serve(BOB,0,1);
        vm.stopPrank();
        b[0]=5001;
        vm.expectRevert(); v.setMeal(0,u,b,60,0,1);
        b[0]=100;
        u[0]=0;
        vm.expectRevert(); v.setMeal(0,u,b,60,0,1);
        u[2]=20;
        v.setMeal(0,u,b,60,0,1);
        _sell(1500);
        vm.startPrank(ALICE);
        seed.approve(address(ledger),type(uint256).max);
        ledger.trade(6001,true,21,2000 ether,clock.getBlockTimestamp()+120);
        vm.expectRevert(); v.quoteMeal(0);
        vm.expectRevert(); v.quoteMeal(5);
        vm.stopPrank();
        _check();
    }
    function testSeparatePublicBudgetsCannotBorrowOrOverdraw() public {
        VillageEconomy v=ledger.village();
        assert(ledger.questCash()==1400 ether);
        vm.startPrank(BOB);
        vm.expectRevert(); ledger.fundEvent(ALICE,1 ether,"fair");
        vm.stopPrank();
        vm.expectRevert(); ledger.fundEvent(ALICE,1 ether,"");
        vm.expectRevert(); ledger.fundEvent(ALICE,1,"fair");
        ledger.fundEvent(ALICE,200 ether,"fair");
        vm.expectRevert(); ledger.fundEvent(ALICE,1 ether,"fair");
        for(uint256 i;i<3;++i) {
            vm.startPrank(reserve);
            ledger.spend(BOB,120 ether,false);
            vm.stopPrank();
            _next();
        }
        vm.startPrank(reserve);
        vm.expectRevert(); ledger.spend(BOB,41 ether,false);
        vm.stopPrank();
        assert(ledger.questCash()==1400 ether && ledger.npc()==144000);
        (uint256[3] memory cash,uint16[3] memory w,uint64 revision)=v.budgets();
        assert(cash[0]==140000 && cash[1]==4000 && cash[2]==0 && revision==1);
        w[0]=6001;
        vm.expectRevert(); v.setWeights(w,1);
        w[0]=6000;
        v.setWeights(w,1);
        vm.expectRevert(); v.setWeights(w,1);
        vm.startPrank(ALICE);
        seed.transfer(address(ledger),100 ether);
        vm.stopPrank();
        _next();
        (cash,,)=v.budgets();
        assert(cash[0]==140000 && cash[1]==4300 && cash[2]==100 && ledger.npc()==144400);
        _check();
    }
    function testSeasonalSurplusDecayAndShadowNeverBackfillMissingDays() public {
        VillageEconomy v=ledger.village();
        (,uint16 loss,uint64 rev)=v.seasonRule(6001);
        assert(loss==300 && rev==1);
        vm.expectRevert(); v.setSeasonRule(6001,[uint16(7999),10000,10000,10000],100,1);
        vm.expectRevert(); v.setSeasonRule(6001,[uint16(10000),10000,10000,10000],501,1);
        v.setSeasonRule(6001,[uint16(10000),10000,10000,10000],300,1);
        ledger.setConsumption(6001,0,false);
        _sellGood(6001,100);
        _next();
        assert(v.lastDecay(6001)==3 && items.balanceOf(address(ledger),6001)==177);
        for(uint256 i=1;i<7;++i) _next();
        (uint256 index,uint256 count,uint256 limit)=v.observe();
        assert(count==7 && index>0 && index<10000 && limit<=1000);
        ledger.setConsumption(6001,0,true);
        _next();
        (index,count,limit)=v.observe();
        assert(count==6 && index==0 && limit==0);
        clock.warp(clock.getBlockTimestamp()+5 days);
        ledger.settle();
        (index,count,limit)=v.observe();
        assert(count==0 && index==0 && limit==0);
        _check();
    }

    function _bars(uint256 e,uint256 f,bool asleep) private view {
        (uint256 a,uint256 b,bool s,,,)=ledger.village().vitals(ALICE);
        assert(a==e && b==f && s==asleep);
    }

    function _activity(uint8 action,uint256 wear) private returns(uint256 actual) {
        VillageEconomy v=ledger.village();
        vm.startPrank(action==0 ? address(home.cropland()) : address(wild.workshop()));
        actual=v.work(ALICE,action,wear);
        vm.stopPrank();
    }

    function testVitalityFirstPlantAndNoApprovalFood() public {
        _diner();
        VillageEconomy v=ledger.village();
        _bars(10000,10000,false);
        _grantStock(items,ALICE,4001,2);
        vm.startPrank(ALICE);
        vm.expectRevert();v.eat(4001,1,1);
        home.plant(0,0);
        _bars(9850,9910,false);
        vm.expectRevert();home.plant(0,0);
        vm.expectRevert();v.eat(4001,2,1);
        vm.expectRevert();v.eat(4001,1,2);
        vm.expectRevert();v.eat(4000,1,1);
        vm.expectRevert();v.eat(6001,1,1);
        vm.expectRevert();v.eat(4001,0,1);
        vm.expectRevert();v.eat(4001,101,1);
        vm.expectRevert();ledger.consumeFood(ALICE,4001,1);
        vm.expectRevert();items.burnForTavern(ALICE,4001,1);
        _bars(9850,9910,false);
        assert(!items.isApprovedForAll(ALICE,address(v)));
        v.eat(4001,1,1);
        _bars(9850,10000,false);
        assert(items.balanceOf(ALICE,4001)==1 && v.foodConsumed(4001)==1 && v.foodConsumed(6001)==0);
        vm.stopPrank();
        _check();
    }

    function testRestAtTokenZeroInterruptedByCharacterThenHouse() public {
        _diner();
        VillageEconomy v=ledger.village();
        vm.startPrank(ALICE);
        vm.expectRevert();v.sleep(0,1);
        home.plant(0,0);
        vm.expectRevert();v.sleep(1,1);
        vm.expectRevert();v.sleep(type(uint256).max,1);
        vm.expectRevert();v.sleep(0,2);
        uint256 t=clock.getBlockTimestamp();
        v.sleep(0,1);
        vm.expectRevert();v.sleep(0,1);
        (,,,uint256 until,,)=v.vitals(ALICE);
        assert(until==t+90);
        clock.warp(t+30);
        _bars(9900,9910,true);
        home.unequip(AssetRegistry.Kind.Character);
        _bars(9900,9910,false);
        home.equip(AssetRegistry.Kind.Character,0);
        v.sleep(0,1);
        clock.warp(t+45);
        home.unequip(AssetRegistry.Kind.House);
        _bars(9925,9910,false);
        vm.expectRevert();v.sleep(0,1);
        home.equip(AssetRegistry.Kind.House,0);
        v.sleep(0,1);
        clock.warp(t+90);
        _bars(10000,9909,false);
        clock.warp(t+730 days);
        _bars(10000,2000,false);
        vm.stopPrank();
    }

    function testEarlyWakeAndNoBonusFromSleepingAcrossSale() public {
        _diner();
        VillageEconomy v=ledger.village();
        _activity(5,5);
        vm.startPrank(ALICE);
        uint256 t=clock.getBlockTimestamp();
        v.sleep(0,1);
        clock.warp(t+60);
        v.wake();
        _bars(8900,9280,false);
        vm.expectRevert();v.wake();
        v.sleep(0,1);
        clock.warp(t+120);
        home.houses().transferFrom(ALICE,BOB,0);
        _bars(9000,9279,false);
        clock.warp(t+480);
        _bars(9100,9274,false);
        vm.stopPrank();
        (uint256 e,uint256 f,bool resting,,,)=v.vitals(BOB);
        assert(e==10000 && f==10000 && !resting);
    }

    function testZeroFoodRecoveryAndExhaustionDoNotStrandAnyone() public {
        _diner();
        VillageEconomy v=ledger.village();
        (uint32[42] memory r,)=v.vitalityRules();
        r[15]=10000;r[21]=10000;
        v.setVitalityRules(r,1);
        Workshop w=wild.workshop();
        vm.startPrank(ALICE);
        home.plant(0,0);
        _bars(0,0,false);
        uint256 t=clock.getBlockTimestamp();
        clock.warp(t+4 hours);
        _bars(0,0,false);
        w.claimTool(7005);
        seed.approve(address(w),type(uint256).max);
        (uint256 fee,uint256 wear)=w.expansionCost(true,0);
        vm.expectRevert();w.unlockChecked(true,0,fee,wear);
        _bars(0,0,false);
        assert(w.unlockedPens(ALICE)==0 && w.wear(ALICE,7005)==0);
        v.sleep(0,2);
        clock.warp(t+4 hours+10 minutes);
        _bars(1000,0,true);
        w.unlockChecked(true,0,fee,wear);
        assert(w.unlockedPens(ALICE)==1);
        _bars(0,0,false);
        v.sleep(0,2);
        clock.warp(t+6 hours);
        _bars(10000,0,false);
        vm.stopPrank();
        _check();
    }

    function testAllWorkBranchesRoundingFatigueAndAccess() public {
        _diner();
        VillageEconomy v=ledger.village();
        vm.startPrank(BOB);
        vm.expectRevert();v.work(ALICE,0,1);
        vm.expectRevert();v.work(ALICE,2,100);
        vm.expectRevert();v.interrupt(ALICE,0);
        vm.expectRevert();v.sleep(0,1);
        vm.stopPrank();
        assert(_activity(1,10000)==9500);
        _bars(9940,9964,false);
        assert(_activity(2,1)==1);
        _bars(9800,9880,false);
        _activity(3,0);
        _activity(4,10000);
        _bars(9600,9760,false);
        (uint32[42] memory r,)=v.vitalityRules();
        r[15]=6700; r[16]=61;
        v.setVitalityRules(r,1);
        _activity(0,0);
        _bars(2900,5740,false);
        assert(_activity(1,10000)==10000);
        _bars(2826,5703,false);
        _activity(0,0);
        _bars(0,1683,false);
        clock.warp(clock.getBlockTimestamp()+360);
        _bars(50,1683,false);
    }

    function testNewRulesCannotRepriceExistingRestOrPendingMeal() public {
        _diner();
        VillageEconomy v=ledger.village();
        (uint32[42] memory r,uint64 rev)=v.vitalityRules();
        assert(rev==1 && r[21]==6000);
        vm.startPrank(BOB);
        vm.expectRevert();v.setVitalityRules(r,1);
        vm.stopPrank();
        r[3]=0;vm.expectRevert();v.setVitalityRules(r,1);
        r[3]=30;r[9]=31;vm.expectRevert();v.setVitalityRules(r,1);
        r[9]=10;r[14]=6000;vm.expectRevert();v.setVitalityRules(r,1);
        r[14]=0;r[39]=55;
        _activity(5,10);
        vm.startPrank(ALICE);
        v.sleep(0,1);
        vm.stopPrank();
        clock.warp(clock.getBlockTimestamp()+60);
        v.setVitalityRules(r,1);
        vm.expectRevert();v.setVitalityRules(r,1);
        clock.warp(clock.getBlockTimestamp()+60);
        _bars(9000,9279,true);
        (,,,,uint64 next)=v.meal(4);
        (,,,,uint64 other)=v.meal(3);
        assert(next==2 && other==1);
        vm.startPrank(ALICE);
        vm.expectRevert();ledger.buyMeal(4,1,100 ether,clock.getBlockTimestamp()+120);
        _bars(9000,9279,true);
        ledger.buyMeal(4,2,100 ether,clock.getBlockTimestamp()+120);
        _bars(10000,10000,false);
        vm.stopPrank();
        _check();
    }

    function testClockStartsOnActionAndAWeekAwayHasAFloor() public {
        _diner();
        VillageEconomy v=ledger.village();
        (bool started,uint32 hourly,uint32 floor,,)=v.satietyClock(ALICE);
        assert(!started && hourly==50 && floor==20);
        uint256 t=clock.getBlockTimestamp()+8 hours;
        clock.warp(t);
        _bars(10000,10000,false);
        _activity(0,0);
        (started,,,,)=v.satietyClock(ALICE);
        assert(started);
        clock.warp(t+8 hours);
        _bars(10000,9510,false);
        clock.warp(t+24 hours);
        _bars(10000,8710,false);
        clock.warp(t+72 hours);
        _bars(10000,6310,false);
        clock.warp(t+7 days);
        _bars(10000,2000,false);
        _activity(0,0);
        _bars(9850,1910,false);
        clock.warp(t+60 days);
        _bars(10000,1910,false);
        _check();
    }

    function testDecayKeepsFractionsThroughWorkSleepAndWake() public {
        _diner();
        VillageEconomy v=ledger.village();
        _activity(5,1);
        uint256 t=clock.getBlockTimestamp();
        for(uint256 i=1;i<=6;i++) {
            clock.warp(t+10*i);
            _activity(4,0);
        }
        _bars(8216,8920,false);
        vm.startPrank(ALICE);
        v.sleep(0,1);
        clock.warp(t+71);
        _bars(8234,8920,true);
        clock.warp(t+72);
        _bars(8236,8919,true);
        clock.warp(t+120);
        v.wake();
        _bars(8316,8919,false);
        clock.warp(t+144);
        _bars(8323,8918,false);
        vm.stopPrank();
    }

    function testRecoveryPricesTimeOnBothSidesOfHungerThreshold() public {
        _diner();
        VillageEconomy v=ledger.village();
        (uint32[42] memory r,)=v.vitalityRules();
        r[15]=7000; r[21]=10000; r[40]=100;
        v.setVitalityRules(r,1);
        _activity(0,0);
        uint256 t=clock.getBlockTimestamp();
        _bars(3000,3000,false);
        clock.warp(t+36);
        _bars(3010,2999,false);
        (,,,uint32 speed,uint32 secondsPerPoint)=v.satietyClock(ALICE);
        assert(speed==5000 && secondsPerPoint==360);
        clock.warp(t+3636);
        _bars(3510,2899,false);
        clock.warp(t+10 hours);
        _bars(8005,2000,false);
    }

    function testZeroFloorStopsRecoveryOnlyAfterFoodRunsOut() public {
        _diner();
        VillageEconomy v=ledger.village();
        (uint32[42] memory r,)=v.vitalityRules();
        r[15]=9900; r[21]=10000; r[40]=100; r[41]=0;
        v.setVitalityRules(r,1);
        _activity(0,0);
        uint256 t=clock.getBlockTimestamp();
        clock.warp(t+1 hours);
        _bars(600,0,false);
        clock.warp(t+2 days);
        _bars(600,0,false);
        vm.startPrank(ALICE);
        v.sleep(0,2);
        clock.warp(t+2 days+10 minutes);
        _bars(1600,0,true);
        vm.stopPrank();
    }

    function testAdminClockChangeIsNotRetroactiveAndCanDisable() public {
        _diner();
        VillageEconomy v=ledger.village();
        (uint32[42] memory r,)=v.vitalityRules();
        r[40]=10001;vm.expectRevert();v.setVitalityRules(r,1);
        r[40]=0;r[41]=101;vm.expectRevert();v.setVitalityRules(r,1);
        r[41]=20;
        _activity(0,0);
        uint256 t=clock.getBlockTimestamp();
        clock.warp(t+1 hours);
        v.setVitalityRules(r,1);
        (bool started,uint32 loss,,,)=v.satietyClock(ALICE);
        assert(started && loss==50);
        clock.warp(t+2 hours);
        _bars(10000,9810,false);
        _activity(1,0);
        (,loss,,,)=v.satietyClock(ALICE);
        assert(loss==0);
        clock.warp(t+30 days);
        _bars(10000,9774,false);
        vm.startPrank(ALICE);
        vm.expectRevert();v.eat(4001,1,1);
        vm.stopPrank();
    }

    function testBrewOnlyDebitsOwnWheatAndHasNoOfficialPool() public {
        VillageEconomy v=ledger.village();
        _diner();
        (uint16 wheat,uint16 food,uint16 stamina,uint32 cooldown,uint64 rev)=v.beerRules();
        assert(wheat==3 && food==12 && stamina==12 && cooldown==1800 && rev==1);
        _grantStock(items,ALICE,4000,6);
        uint256 supply=seed.totalSupply();
        uint256 before=seed.balanceOf(ALICE);
        uint256 pool=items.balanceOf(address(ledger),4000);
        uint256 raw=items.balanceOf(ALICE,4000);
        vm.startPrank(ALICE);
        vm.expectRevert();items.issueBeer(ALICE,1);
        vm.expectRevert();v.brew(0,1);
        vm.expectRevert();v.brew(101,1);
        vm.expectRevert();v.brew(1,2);
        vm.expectRevert();v.brew(raw/3+1,1);
        assert(items.balanceOf(ALICE,4000)==raw && v.brewed()==0);
        v.brew(2,1);
        vm.expectRevert();v.drinkBeer(1);
        vm.expectRevert();v.eat(6100,1,1);
        vm.expectRevert();ledger.quote(6100,false,1);
        vm.stopPrank();
        assert(items.balanceOf(ALICE,4000)==raw-6 && items.balanceOf(ALICE,6100)==2);
        assert(items.issued(6100)==2 && items.mintRoute(6100)==Inventory.Route.Brew);
        assert(items.balanceOf(address(ledger),4000)==pool && items.balanceOf(address(ledger),6100)==0);
        assert(v.brewed()==2 && v.drunk()==0 && v.mealsSold()==0 && v.foodConsumed(4000)==0);
        assert(seed.totalSupply()==supply && seed.balanceOf(ALICE)==before);
        (bool started,,,,)=v.satietyClock(ALICE);
        assert(!started && !items.isApprovedForAll(ALICE,address(v)));
        Traits.Data memory t=items.traits(6100);
        assert(t.category==Traits.Category.Product && t.typeId==6100 && t.variant==100 && t.generation==1);
        assert(bytes(items.uri(6100)).length>30);
        vm.startPrank(address(home));
        vm.expectRevert();items.issue(address(shop),6100,1,Inventory.Route.OfficialStock);
        vm.expectRevert();items.issue(ALICE,6100,1,Inventory.Route.Brew);
        vm.stopPrank();
        _check();
    }

    function testBeerUsesExistingMarketAndBurnInvalidatesRemainingListing() public {
        VillageEconomy v=ledger.village();
        _diner();
        _grantStock(items,ALICE,4000,9);
        ledger.withdrawOperations(BOB,20 ether,"beer buyer");
        Marketplace market=Marketplace(vm.deployCode("Marketplace.sol:Marketplace",abi.encode(game)));
        vm.startPrank(ALICE);
        v.brew(3,1);
        items.setApprovalForAll(address(market),true);
        market.list(address(items),6100,3,10 ether,uint64(block.number+500));
        vm.stopPrank();
        uint256 cash=seed.balanceOf(ALICE);
        (uint256 cost,uint256 fee,uint256 proceeds)=market.quote(1,1);
        vm.startPrank(BOB);
        seed.approve(address(market),20 ether);
        market.buy(1,1,10 ether,BOB);
        vm.stopPrank();
        assert(seed.balanceOf(ALICE)==cash+proceeds && proceeds+fee==cost && fee>0);
        assert(items.balanceOf(BOB,6100)==1 && items.balanceOf(ALICE,6100)==2);
        assert(market.status(1)==Marketplace.Status.Open);
        _activity(5,0);_activity(5,0);
        vm.startPrank(ALICE);
        v.drinkBeer(1);
        _bars(8800,9760,false);
        assert(items.balanceOf(ALICE,6100)==1 && market.status(1)==Marketplace.Status.Moved);
        assert(v.nextDrink(BOB)==0 && v.drunk()==1);
        vm.stopPrank();
        vm.startPrank(BOB);
        vm.expectRevert();market.buy(1,1,10 ether,BOB);
        vm.stopPrank();
        _check();
    }

    function testBeerRulesCooldownAndNoWastedDrink() public {
        VillageEconomy v=ledger.village();
        _diner();
        _grantStock(items,ALICE,4000,6);
        vm.startPrank(BOB);
        vm.expectRevert();v.setBeerRules(1,1,1,1,1);
        vm.stopPrank();
        vm.expectRevert();v.setBeerRules(0,1,1,1,1);
        vm.expectRevert();v.setBeerRules(101,1,1,1,1);
        vm.expectRevert();v.setBeerRules(1,0,0,0,1);
        vm.expectRevert();v.setBeerRules(1,1,1,86401,1);
        vm.expectRevert();v.setBeerRules(1,1001,1,1,1);
        vm.expectRevert();v.setBeerRules(1,1,1001,1,1);
        _activity(5,0);
        vm.startPrank(ALICE);
        vm.expectRevert();v.drinkBeer(1);
        _bars(8800,9280,false);
        assert(v.nextDrink(ALICE)==0 && v.drunk()==0);
        v.brew(2,1);
        v.sleep(0,1);
        v.drinkBeer(1);
        _bars(10000,10000,false);
        uint256 until=clock.getBlockTimestamp()+1800;
        assert(v.nextDrink(ALICE)==until);
        vm.stopPrank();
        v.setBeerRules(2,0,5,0,1);
        vm.expectRevert();v.setBeerRules(3,12,12,1800,1);
        vm.startPrank(ALICE);
        vm.expectRevert();v.brew(1,1);
        vm.expectRevert();v.drinkBeer(1);
        vm.stopPrank();
        _activity(5,0);
        vm.startPrank(ALICE);
        clock.warp(until-1);
        vm.expectRevert();v.drinkBeer(2);
        clock.warp(until);
        v.drinkBeer(2);
        _bars(9800,9255,false);
        assert(v.brewed()==2 && v.drunk()==2 && items.balanceOf(ALICE,6100)==0);
        vm.stopPrank();
        _check();
    }

    function testBeerServiceGateAndPaidMealStaySeparate() public {
        VillageEconomy v=ledger.village();
        _grantStock(items,BOB,4000,3);
        vm.startPrank(BOB);
        vm.expectRevert();v.brew(1,1);
        vm.stopPrank();
        _diner();
        _grantStock(items,ALICE,4000,6);
        vm.startPrank(ALICE);
        v.brew(1,1);
        ledger.buyMeal(0,1,10 ether,clock.getBlockTimestamp()+120);
        (,uint64 expiry,)=v.effects(ALICE);
        vm.stopPrank();
        NpcBoard(game.npcBoard()).removeNpc(1);
        _activity(5,0);
        vm.startPrank(ALICE);
        vm.expectRevert();v.brew(1,1);
        v.drinkBeer(1);
        (,uint64 end,)=v.effects(ALICE);
        assert(end==expiry && ledger.adjust(ALICE,10000,0)==8000);
        assert(v.mealsSold()==1 && v.brewed()==1 && v.drunk()==1);
        vm.stopPrank();
        _check();
    }

    function testBeerOnlyPlayerMarketAndPlayableDrinker() public {
        _diner();
        _grantStock(items,ALICE,4000,6);
        VillageEconomy v=ledger.village();
        Workshop w=wild.workshop();
        vm.startPrank(ALICE);
        v.brew(2,1);
        vm.expectRevert();shop.buy(address(items),6100,1,1000 ether,0);
        vm.expectRevert();shop.sell(address(items),6100,1,0,0);
        vm.expectRevert();w.recipe(6100);
        home.plant(0,0);
        home.unequip(AssetRegistry.Kind.Character);
        vm.expectRevert();v.drinkBeer(1);
        assert(items.balanceOf(ALICE,6100)==2 && v.drunk()==0 && v.nextDrink(ALICE)==0);
        _bars(9850,9910,false);
        home.equip(AssetRegistry.Kind.Character,0);
        v.drinkBeer(1);
        _bars(10000,10000,false);
        vm.stopPrank();
        _check();
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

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
    function testKitchenRequiresWholeMealsAndNeverSpendsBaseInventory() public {
        _kitchenOnly();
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
}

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
    function _sell(uint128 n) private {
        _grantStock(items,ALICE,4000,n);
        vm.startPrank(ALICE);
        items.setApprovalForAll(address(ledger),true);
        (,,uint256 amount)=ledger.quote(4000,false,n);
        ledger.trade(4000,false,n,amount,clock.getBlockTimestamp()+120);
        vm.stopPrank();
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

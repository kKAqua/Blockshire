// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Genesis} from "../src/Genesis.sol";
import {AssetRegistry} from "../src/AssetRegistry.sol";
import {EconomyFixture} from "./economy/Economy.t.sol";
import {MonetaryPolicy} from "../src/MonetaryPolicy.sol";
import {Workshop} from "../src/Workshop.sol";
import {NpcBoard} from "../src/NpcBoard.sol";
import {GameSessions} from "../src/GameSessions.sol";
import {SESSION_GATEWAY,SESSION_FIXTURE} from "../src/SessionContext.sol";

interface SessionLife { function maxLifespan(uint256 token) external view returns(uint32); }
interface SessionVm {
    function addr(uint256) external returns (address);
    function sign(uint256,bytes32) external returns (uint8,bytes32,bytes32);
    function etch(address,bytes calldata) external;
    function warp(uint256) external;
}

contract GameSessionsTest is EconomyFixture {
    SessionVm private constant cheat = SessionVm(address(vm));
    uint256 private constant MAIN_KEY = 0x12345;
    uint256 private constant PLAY_KEY = 0x23456;
    GameSessions private gate;
    MonetaryPolicy private ledger;
    Workshop private bench;
    NpcBoard private board;
    address private player;
    GameSessions.Grant private grant;
    function _beforeGenesis() internal override { source.enableProductionSeed(); }
    function _gameArtifact() internal pure override returns (string memory) { return "Genesis.sol:Genesis"; }
    function _beforeOpen() internal override {
        (,board) = _configureRound(1);
        ledger = MonetaryPolicy(vm.deployCode("MonetaryPolicy.sol:MonetaryPolicy",abi.encode(seed,shop)));
        seed.bindMonetary(address(ledger));
        ledger.initialize();
    }
    function _afterOpen() internal override {
        player = cheat.addr(MAIN_KEY);
        _activate(player);
        _firstEquip(player);
        for (uint8 i = 2; i > 0; --i) {
            Genesis.Category category = Genesis.Category(i);
            _draw(player,category,0);
            (,,,,,uint256 id) = game.draws(game.requestOf(player,category));
            vm.startPrank(player);
            home.equip(AssetRegistry.Kind(i),id);
            vm.stopPrank();
        }
        require(home.canPlay(player));
        bench = wild.workshop();
        vm.startPrank(player);
        if (!bench.claimed(player,7002)) bench.claimTool(7002);
        vm.stopPrank();
        // Exercise the actual bytecode and its EIP-712 address in a disposable local world.
        address gateway = SESSION_GATEWAY == address(0) ? SESSION_FIXTURE : SESSION_GATEWAY;
        address template = vm.deployCode("GameSessions.sol:GameSessions",abi.encode(address(this)));
        cheat.etch(gateway,template.code);
        gate = GameSessions(gateway);
        gate.setPolicy(86400,100 ether,500,500,127,0);
        gate.bind([address(home),address(bench),address(wild),address(wild.habitat()),address(ledger.village()),
            address(board),address(ledger),address(game),address(shop)]);
        grant = GameSessions.Grant(player,cheat.addr(PLAY_KEY),home.farmKey(player),15,0,100,100,
            block.timestamp,block.timestamp+7200,0,1);
    }
    function _signature(uint256 key,bytes32 digest) private returns(bytes memory) {
        (uint8 v,bytes32 r,bytes32 s) = cheat.sign(key,digest);
        return abi.encodePacked(r,s,v);
    }
    function _send(GameSessions.Call[] memory calls,uint256 nonce,bytes4 fail) private {
        bytes32 id = gate.grantId(grant);
        uint256 end = block.timestamp+60;
        bytes memory approval = _signature(MAIN_KEY,id);
        bytes memory proof = _signature(PLAY_KEY,gate.batchDigest(id,nonce,end,calls));
        if (fail == bytes4(0xffffffff)) vm.expectRevert();
        else if (fail != 0) vm.expectRevert(fail);
        gate.execute(grant,approval,nonce,end,calls,proof);
    }
    function _one(address target,bytes memory data) private pure returns(GameSessions.Call[] memory list) {
        list = new GameSessions.Call[](1);
        list[0] = GameSessions.Call(target,data);
    }
    function _plant() private view returns(GameSessions.Call memory) {
        return GameSessions.Call(address(home),abi.encodeWithSignature("plant(uint8,uint8)",0,0));
    }
    function _water() private view returns(GameSessions.Call memory) {
        return GameSessions.Call(address(home),abi.encodeWithSignature("water(uint8)",0));
    }
    function _fill() private view returns(GameSessions.Call memory) {
        return GameSessions.Call(address(bench),abi.encodeWithSignature("drawWater(uint256)",7002));
    }
    function testRelayedActionsUseRealPlayerAndOneSignedFarm() public {
        GameSessions.Call[] memory calls = new GameSessions.Call[](3);
        calls[0] = _fill();
        calls[1] = _plant();
        calls[2] = _water();
        _send(calls,0,0);
        (uint256 nonce,,uint256 itemsUsed,uint256 actionsUsed) = gate.usage(gate.grantId(grant));
        require(nonce == 1 && itemsUsed == 1 && actionsUsed == 3);
        require(home.planted(player) == 1 && home.planted(address(gate)) == 0);
        (uint256 energy,uint256 food,,,,) = ledger.village().vitals(player);
        require(energy == 9790 && food == 9874);
        _send(calls,0,GameSessions.InvalidBatch.selector);
        uint256 house = home.farmRoster().houseOf(player,grant.farm);
        _send(_one(address(ledger.village()),abi.encodeWithSignature("sleep(uint256,uint64)",house,1)),1,0);
        (,,bool sleeping,,,) = ledger.village().vitals(player);
        require(sleeping);
        _send(_one(address(ledger.village()),abi.encodeWithSignature("wake()")),2,0);
        (,,sleeping,,,) = ledger.village().vitals(player);
        require(!sleeping);
    }
    function testAtomicFailureRestoresWaterItemsAndNonce() public {
        GameSessions.Call[] memory calls = new GameSessions.Call[](4);
        calls[0] = _fill();
        calls[1] = _plant();
        calls[2] = _water();
        calls[3] = _water();
        uint256 water = bench.wellLevel(player);
        _send(calls,0,0xffffffff);
        (uint256 nonce,,uint256 units,uint256 count) = gate.usage(gate.grantId(grant));
        require(nonce == 0 && units == 0 && count == 0 && home.planted(player) == 0);
        require(bench.wellLevel(player) == water && bench.usesLeft(player,7002) == 0);
        grant.actionLimit = 3;
        _send(calls,0,GameSessions.LimitExceeded.selector);
        grant.itemLimit = 0;
        _send(_one(address(home),_plant().data),0,GameSessions.LimitExceeded.selector);
    }
    function testMainWalletAlwaysRequiredForAssetAndAdminActions() public {
        grant.permissions = 127;
        grant.seedLimit = 100 ether;
        bytes4 denied = GameSessions.Denied.selector;
        _send(_one(address(home),abi.encodeWithSignature("atFarm(uint256,bytes)",grant.farm,_water().data)),0,denied);
        _send(_one(address(home),abi.encodePacked(_water().data,BOB)),0,denied);
        _send(_one(address(home),abi.encodeWithSignature("grantUnlock(address,uint256,uint8,uint8,uint8,uint8)",player,grant.farm,1,0,1,9)),0,denied);
        bytes memory unlock = abi.encodeWithSignature("applyUnlock(uint256,uint256,uint256)",grant.farm,0,1);
        _send(_one(address(bench),unlock),0,denied);
        _send(_one(address(wild.habitat()),unlock),0,denied);
        _send(_one(address(bench),abi.encodeWithSignature("unlockChecked(bool,uint8,uint256,uint256)",false,1,1,1)),0,denied);
        _send(_one(address(wild),abi.encodeWithSignature("removeAnimalAt(uint8,uint8)",0,0)),0,denied);
        _send(_one(address(wild),abi.encodeWithSignature("setApprovalForAll(address,bool)",BOB,true)),0,denied);
        _send(_one(address(seed),abi.encodeWithSignature("transfer(address,uint256)",BOB,1)),0,denied);
        _send(_one(address(board),abi.encodeWithSignature("setBudgets(uint256,uint256)",0,0)),0,denied);
        _send(_one(address(shop),abi.encodeWithSignature("buyAt(uint256,address,uint256,uint256,uint256,uint64)",1,address(items),5000,1,1,1)),0,denied);
        _send(_one(address(gate),abi.encodeWithSignature("revokeAll()")),0,denied);
        vm.startPrank(BOB);
        vm.expectRevert(GameSessions.Unauthorized.selector);
        gate.setPolicy(1800,0,5,5,0,1);
        vm.stopPrank();
    }
    function testAllowanceIsIndependentOfCumulativeBudget() public {
        ledger.withdrawOperations(player,100 ether,keccak256("fixture"));
        (,uint16 price,,,,,) = home.crops(0);
        uint256 cost = uint256(price)*1 ether;
        GameSessions.Call[] memory buy = _one(address(home),abi.encodeWithSignature("buyAtPrice(uint256,uint256,uint256)",3000,1,cost));
        _send(buy,0,GameSessions.Denied.selector);
        grant.permissions |= 16;
        grant.seedLimit = cost;
        _send(buy,0,0xffffffff);
        vm.startPrank(player);
        seed.approve(address(home),cost*2);
        vm.stopPrank();
        uint256 before = seed.balanceOf(player);
        _send(buy,0,0);
        _send(buy,1,GameSessions.LimitExceeded.selector);
        require(seed.balanceOf(player) == before-cost && seed.allowance(player,address(home)) == cost);
        (,uint256 used,,) = gate.usage(gate.grantId(grant));
        require(used == cost);
    }
    function testWrongScopeExpiryEpochAndPolicy() public {
        GameSessions.Call[] memory one = _one(address(bench),_fill().data);
        grant.permissions = 2;
        _send(one,0,GameSessions.Denied.selector);
        grant.permissions = 15;
        uint256 key = grant.farm;
        grant.farm = key+1;
        _send(one,0,0xffffffff);
        grant.farm = key;
        vm.startPrank(player);
        gate.revokeAll();
        vm.stopPrank();
        _send(one,0,GameSessions.InvalidGrant.selector);
        grant.epoch = 1;
        gate.setPolicy(7200,0,100,100,15,1);
        _send(one,0,GameSessions.InvalidGrant.selector);
        grant.revision = 2;
        vm.expectRevert(GameSessions.InvalidPolicy.selector);
        gate.setPolicy(7200,0,100,100,15,1);
        cheat.warp(grant.validUntil);
        _send(one,0,GameSessions.InvalidGrant.selector);
        // A normal wallet still works with an expired grant and a paused gateway.
        gate.setPolicy(7200,0,100,100,0,2);
        vm.startPrank(player);
        bench.drawWater(7002);
        vm.stopPrank();
        require(bench.usesLeft(player,7002)>0);
    }
    function testRanchInputsUseLockedPenCostAndPlayerBalance() public {
        // Isolated working capital for establishing a pen with the main wallet.
        vm.startPrank(address(ledger));
        require(seed.transfer(player,5000 ether));
        vm.stopPrank();
        _grantStock(items,player,4000,3);
        vm.startPrank(player);
        seed.approve(address(bench),type(uint256).max);
        seed.approve(address(wild),20 ether);
        if (!bench.claimed(player,7003)) bench.claimTool(7003);
        if (!bench.claimed(player,7005)) bench.claimTool(7005);
        (uint256 price,) = bench.expansionCost(true,0);
        bench.unlockPen(0,price);
        wild.buyAnimalAtPrice(0,20 ether);
        address policy = address(game.policy());
        items.safeTransferFrom(player,policy,5000,1,abi.encode(0,0,SessionLife(policy).maxLifespan(5000),grant.farm));
        vm.stopPrank();
        GameSessions.Call[] memory calls = new GameSessions.Call[](3);
        calls[0] = GameSessions.Call(address(bench),abi.encodeWithSignature("drawWater(uint256)",7003));
        calls[1] = GameSessions.Call(address(bench),abi.encodeWithSignature("fillTrough(uint8)",0));
        calls[2] = GameSessions.Call(address(wild),abi.encodeWithSignature("feedAnimalAt(uint8,uint8)",0,0));
        (,,,uint8 amount,,) = bench.penRules(player,0);
        uint256 before = items.balanceOf(player,4000);
        grant.itemLimit = 0;
        _send(calls,0,GameSessions.LimitExceeded.selector);
        require(items.balanceOf(player,4000) == before);
        grant.itemLimit = amount;
        _send(calls,0,0);
        (,,uint256 used,) = gate.usage(gate.grantId(grant));
        require(used == amount && items.balanceOf(player,4000) == before-amount);
    }
    function testTaskUsesPlayerAndConsumesOnlyAuthorizedGoods() public {
        NpcBoard.Task memory t;
        for (uint256 i = 1; i <= 512; ++i) {
            if (i > board.npcCount()) board.addNpc("Villager","",0,0);
            t = board.dailyTask(i);
            if (t.item == 4000) break;
        }
        require(t.item == 4000);
        _send(_one(address(board),abi.encodeWithSignature("acceptAtTerms(uint256,uint256,uint256,uint256)",
            t.npcId,t.day,t.units,t.reward)),0,0);
        require(board.activeTasks(player).length == 1 && board.activeTasks(address(gate)).length == 0);
        _grantStock(items,player,t.item,t.units);
        vm.startPrank(address(items));
        ledger.recordProduction(1,player,t.item,t.units);
        vm.stopPrank();
        vm.startPrank(player);
        items.setApprovalForAll(address(board),true);
        vm.stopPrank();
        GameSessions.Call[] memory delivery = _one(address(board),abi.encodeWithSignature("deliver(uint256,uint256)",t.npcId,t.day));
        _send(delivery,1,GameSessions.Denied.selector);
        grant.permissions = 64;
        grant.itemLimit = t.units - 1;
        _send(delivery,0,GameSessions.LimitExceeded.selector);
        grant.itemLimit = t.units;
        uint256 balance = seed.balanceOf(player);
        _send(delivery,0,0);
        require(board.activeTasks(player).length == 0 && seed.balanceOf(player) == balance+t.reward);
    }
    function testRelayCannotReplaceCallOrPlayer() public {
        GameSessions.Call[] memory calls = _one(address(bench),_fill().data);
        bytes32 id = gate.grantId(grant);
        bytes memory approval = _signature(MAIN_KEY,id);
        bytes memory proof = _signature(PLAY_KEY,gate.batchDigest(id,0,block.timestamp+30,calls));
        calls[0] = _plant();
        vm.expectRevert(GameSessions.Unauthorized.selector);
        gate.execute(grant,approval,0,block.timestamp+30,calls,proof);
        grant.player = BOB;
        vm.expectRevert(GameSessions.Unauthorized.selector);
        gate.execute(grant,approval,0,block.timestamp+30,calls,proof);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {sessionPlayer} from "./SessionContext.sol";

import {VillageEconomy} from "./VillageEconomy.sol";
import {NextEconomy as Rules} from "./economy/NextEconomy.sol";
import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

interface IMoney is IERC20 {
    function monetary() external view returns(address);
    function issuer() external view returns(address);
    function reservePool() external view returns(address);
    function MAX_SUPPLY() external view returns(uint256);
    function settleSupply(uint256 issue, uint256 burn) external;
    function collect() external;
}
interface IMoneyGame {
    function owner() external view returns(address);
    function active(address user) external view returns(bool);
    function checkOpen(uint8 module) external view;
    function requireService(uint256 npc,uint8 category,uint8 action) external view;
    function npcBoard() external view returns(address);
    function homestead() external view returns(address);
}
interface IMoneyStore {
    function seed() external view returns(address);
    function pool() external view returns(address);
}
interface IMoneyHome {
    function animalAppraisal() external view returns(address);
    function canPlay(address player) external view returns(bool);
    function cropland() external view returns(address);
    function farmGoods() external view returns(address);
    function items() external view returns(address);
}
interface IMoneyStock is IERC1155 {
    function openLiquidity(uint256[] calldata ids,uint256[] calldata amounts) external;
    function burnForTavern(address player,uint256 id,uint256 units) external;
    function burnHeld(uint256 id,uint256 amount) external;
}
interface IMoneyBoard {
    function snapshotDefaults() external;
    function reservedRewards() external view returns(uint256);
}

/// @notice One immutable settlement address per world. Escrow and unissued
/// supply never enter the cash ledger. All internal money amounts use cents,
/// except the daily mint budget (whole SEED) and explicitly named wei fields.
contract MonetaryPolicy is ERC1155Holder, ReentrancyGuard {
    uint256 private constant CENT = 1e16;
    VillageEconomy public immutable village;
    event EventFunded(address indexed recipient,uint256 amountWei,bytes32 purpose);
    IMoney public seed; // Assigned only during construction.
    address public shop; // Assigned only during construction.
    IMoneyGame public game; // Assigned only during construction.
    IMoneyStock public goods; // Assigned only during construction.
    address private immutable items;
    // Genesis.linkHomestead seals all three destinations in the same transaction.
    IMoneyHome private immutable home;
    address private immutable plotsLedger;
    address private immutable appraiser;
    bool public initialized;
    uint256 public liquidity;
    uint256 public npc;
    uint256 public strategy;
    uint256 public ops;
    uint256 public market;
    uint256 public unallocated;
    uint256 public lastDay;
    uint256 public lastSlot;
    uint256 public dailyBudget;
    uint256 public issuedToday;
    uint256 public activityBps;
    uint16 public taxBps = 100;
    uint16 public rateBps = 75;
    uint16 public target = 13;
    uint128 public dayLimit = 1000;
    uint16[5] public shares = [7500,1000,500,500,500];
    // Meals are served at close and never become a second player currency.
    struct Recipe { uint16 cap; uint16 wheat; uint16 eggs; uint16 milk; }
    Recipe public kitchen = Recipe(3,2,1,0);
    uint256 public lastMealDay;
    uint256 public lastMeals;
    event KitchenChanged(uint16 cap,uint16 wheat,uint16 eggs,uint16 milk);
    event KitchenClosed(uint256 indexed day,uint256 meals,uint256 wheat,uint256 eggs,uint256 milk);
    mapping(uint256 => Rules.Pool) public pools;
    struct Terms {
        // Opening stocks are decoded from 12 bits and never edited.
        uint16 stock;
        uint32 reserve;
        uint16 demand;
        uint16 remainder;
        bool paused;
        uint64 buys;
        uint64 sells;
        uint32 pending;
    }
    mapping(uint256 => Terms) private records;
    mapping(uint256 => uint256) public activeFarms;
    mapping(uint256 => uint256) public activePlots;
    // One UTC activity word per permanent farm. The low 9 bits count distinct
    // plots. A separate bit tracks any goods production, including livestock.
    mapping(uint256 => uint256) private farmActivity;
    mapping(address => mapping(uint256 => uint256)) public produced;
    mapping(address => mapping(uint256 => uint256)) public used;
    // Five adjacent commodity closes share one word for each UTC day. Keep
    // the complete history (including skipped days), not a rolling buffer.
    mapping(uint256 => mapping(uint256 => uint48[5])) private history;
    uint256 public animalDay;
    uint256 public animalSpent;
    uint256 public animals;
    struct Release { uint256 amountWei; uint256 unlockAt; bytes32 purpose; }
    Release public pendingReserve;
    mapping(uint256 => uint256) public released;
    event Initialized(uint256 supplyWei,uint256 liquidityWei);
    event Filled(address indexed trader,uint256 indexed id,bool buy,uint256 units,uint256 grossWei,uint256 taxWei);
    event Closed(uint256 indexed day,uint256 receipts,uint256 burn,uint256 activity,uint256 mintLimit);
    event LiquidityAdded(uint256 indexed id,uint256 cents);
    event Supplied(uint256 indexed slot,uint256 recycled,uint256 created);
    event Consumed(uint256 indexed id,uint256 units);
    event TreasuryAction(uint8 indexed kind,address indexed recipient,uint256 amountWei,bytes32 purpose);
    event PolicyChanged(uint16 tax,uint16 rate,uint128 daily,uint16 referenceFarms,uint16[5] weights);
    event RefillControl(uint256 indexed id,uint16 demand,bool paused);
    error Invalid();
    modifier admin(){ if(msg.sender != owner()) revert Invalid(); _; }
    modifier live(){ if(!initialized) revert Invalid(); _; }

    constructor(address token,address store) {
        seed=IMoney(token);
        game=IMoneyGame(seed.issuer());
        shop=store;
        home=IMoneyHome(game.homestead());
        plotsLedger=home.cropland();
        appraiser=home.animalAppraisal();
        goods=IMoneyStock(home.farmGoods());
        items=home.items();
        village=new VillageEconomy(address(home));
    }
    function owner() public view returns(address){return game.owner();}
    function _id(uint256 i) private pure returns(uint256){return i<16?4000+i:5984+i;}

    function terms(uint256 id) external view returns(
        uint32 stock,uint32 reserve,uint16 demand,uint16 remainder,bool paused,uint64 buys,uint64 sells,uint32 pending
    ) {
        Terms storage t=records[id];
        return (t.stock,t.reserve,t.demand,t.remainder,t.paused,t.buys,t.sells,t.pending);
    }
    function closePrice(uint256 id,uint256 day) public view returns(uint256) {
        return history[day][id/5][id%5];
    }

    function initialize() external admin nonReentrant {
        require(!initialized && seed.monetary()==address(this) && seed.totalSupply()==0);
        require(IMoneyStore(shop).pool()==seed.reservePool() && IMoneyStore(shop).seed()==address(seed));
        initialized=true;
        lastDay=block.timestamp/1 days;
        lastSlot=block.timestamp/6 hours;
        // Each row is [opening stock:12 | SEED price:8 | daily demand:12].
        // 16 crop rows then 11 livestock products. Deployment tests check
        // each decoded field against the independent game configuration.
        bytes memory openings =
            hex"64004258190060fa320071900f0090c81f40812c0501906412c0b0c8338051f4"
            hex"104090c80871206403c2a03205a1a04b12c080fa06e140640412503205022032"
            hex"1b90a1900502504b055150640501a0500a00b06403c1b03c02d2103203721032"
            hex"0321e032032270320322e032";
        uint256[] memory ids=new uint256[](27);
        uint256[] memory amounts=new uint256[](27);
        uint256 initial;
        for(uint256 i;i<27;++i){
            uint256 id=_id(i);
            ids[i]=id;
            uint256 row;
            // Only the low four bytes are used. Every read stays within
            // the padded allocation if aligned to the END of its row.
            assembly ("memory-safe") { row := and(mload(add(openings,mul(add(i,1),4))),0xffffffff) }
            uint32 x=uint32(row>>20);
            uint32 y=x*uint8(row>>12)*100;
            amounts[i]=x;
            pools[id]=Rules.Pool(uint128(x),y);
            Terms storage t=records[id];
            t.stock=uint16(x);
            t.reserve=y;
            t.demand=uint16(row&4095);
            initial+=y;
        }
        require(initial==7_300_000);
        liquidity=initial;
        goods.openLiquidity(ids,amounts);
        for(uint256 i;i<27;++i) require(goods.balanceOf(address(this),ids[i])>=amounts[i]);
        npc=200_000;
        strategy=150_000;
        ops=50_000;
        seed.settleSupply(77_000 ether,0);
        IMoneyBoard(game.npcBoard()).snapshotDefaults();
        emit Initialized(seed.totalSupply(),liquidity*CENT);
    }

    function configure(uint16 tax,uint16 rate,uint128 daily,uint16 referenceFarms,uint16[5] calldata weights) external admin live nonReentrant {
        _settle();
        require(tax<10000 && rate<=10000 && daily<=240000 && referenceFarms!=0);
        Rules.allocate(0,weights);
        taxBps=tax; rateBps=rate; dayLimit=daily; target=referenceFarms; shares=weights;
        emit PolicyChanged(tax,rate,daily,referenceFarms,weights);
    }
    function setKitchen(uint16 cap,uint16 wheat,uint16 eggs,uint16 milk) external admin live nonReentrant {
        require(cap<=1000 && wheat>0 && wheat<=100 && eggs>0 && eggs<=100 && milk<=100);
        _settle(); // close any outstanding day under the existing recipe
        kitchen=Recipe(cap,wheat,eggs,milk);
        emit KitchenChanged(cap,wheat,eggs,milk);
    }
    function setConsumption(uint256 id,uint16 demand,bool paused) external admin live nonReentrant {
        _settle();
        Terms storage t=records[id];
        require(t.stock!=0);
        t.demand=demand;
        t.paused=paused;
        if(paused)t.pending=0;
        emit RefillControl(id,demand,paused);
    }
    function quote(uint256 id,bool buy,uint128 units) external view returns(uint256 gross,uint256 tax,uint256 total){
        Rules.Trade memory q=_quote(id,buy,units);
        return(q.gross*CENT,q.tax*CENT,q.playerAmount*CENT);
    }
    function _quote(uint256 id,bool buy,uint128 units) private view returns(Rules.Trade memory){
        return Rules.quote(pools[id],buy?Rules.Side.PlayerBuys:Rules.Side.PlayerSells,units,taxBps);
    }

    function trade(uint256 id,bool buy,uint128 units,uint256 limitWei,uint256 deadline) external nonReentrant live {
        require(game.active(msg.sender) && limitWei>0 && deadline>=block.timestamp && deadline<=block.timestamp+120);
        game.checkOpen(4);
        game.requireService(0,id<6000?5:7,buy?0:1);
        _settle();
        Rules.Trade memory q=_quote(id,buy,units);
        uint256 amount=q.playerAmount*CENT;
        require(buy?amount<=limitWei:amount>=limitWei);
        require(units<=type(uint64).max);
        pools[id]=q.afterTrade;
        unallocated+=q.tax;
        if(buy){
            records[id].buys+=uint64(units);
            liquidity+=q.gross;
            require(seed.transferFrom(msg.sender,address(this),amount));
            goods.safeTransferFrom(address(this),msg.sender,id,units,"");
        }else{
            records[id].sells+=uint64(units);
            liquidity-=q.gross;
            goods.safeTransferFrom(msg.sender,address(this),id,units,"");
            require(seed.transfer(msg.sender,amount));
        }
        emit Filled(msg.sender,id,buy,units,q.gross*CENT,q.tax*CENT);
    }

    function adjust(address player,uint256 value,uint8 effect) external view returns(uint256){
        return village.adjust(player,value,effect);
    }
    function _foodAccess(address player,bool atTavern) private view {
        require(game.active(player) && home.canPlay(player));
        game.checkOpen(4);
        if(atTavern) game.requireService(1,7,0);
    }
    /// Player-initiated consumption, separate from sales, quest credits and pooled reserves.
    function consumeFood(address player,uint256 id,uint256 units) external live nonReentrant {
        require(msg.sender==address(village));
        // Wheat is only debited by a tavern brew. Drinking a bottle works in the field.
        _foodAccess(player,id==4000);
        goods.burnForTavern(player,id,units);
    }
    function buyMeal(uint8 id,uint64 revision,uint256 limitWei,uint256 deadline) external nonReentrant live {
        address actor005 = sessionPlayer();
        _foodAccess(actor005,true);
        require(deadline>=block.timestamp && deadline<=block.timestamp+120);
        _settle();
        (uint16[4] memory units,uint256 cost,uint256 price)=village.serve(actor005,id,revision);
        require(price*CENT<=limitWei);
        require(seed.transferFrom(actor005,address(this),price*CENT));
        uint16[4] memory ids=[uint16(4000),6000,6001,4006];
        uint256 paid;
        for(uint256 i;i<4;++i){
            if(units[i]==0)continue;
            uint256 good=ids[i];
            Rules.Trade memory q=_quote(good,true,units[i]);
            pools[good]=q.afterTrade;
            paid+=q.gross;
            goods.burnHeld(good,units[i]);
        }
        require(paid==cost);
        liquidity+=paid;
        unallocated+=price-paid;
    }

    function recordProduction(uint256 farm,address player,uint256 item,uint256 units) external {
        require(msg.sender==address(goods) || msg.sender==items);
        produced[player][item]+=units;
        if(msg.sender==address(goods)) _record(farm,512);
    }
    function recordPlot(uint256 farm,uint256 plot) external {
        require(msg.sender==plotsLedger && plot<9);
        _record(farm,1<<plot);
    }
    function _record(uint256 farm,uint256 bit) private {
        uint256 day=block.timestamp/1 days;
        uint256 word=farmActivity[farm];
        if(word>>10!=day) word=day<<10;
        if(word&bit!=0) return;
        farmActivity[farm]=word|bit;
        if(bit==512) ++activeFarms[day];
        else ++activePlots[day];
    }
    function mark(address player,uint256 id) external view returns(uint256){
        return produced[player][id];
    }
    function redeem(address player,uint256 id,uint256 units,uint256 start) external {
        require(msg.sender==game.npcBoard());
        uint256 n = Math.max(used[player][id],start)+units;
        require(n<=produced[player][id]);
        used[player][id]=n;
    }

    function questValue(uint256 id,uint256 units,uint256 ceiling) external view returns(uint256){
        if(id==0)return ceiling;
        if(id==7000||id==7001){
            uint256 a=id==7000?6000:4000;
            uint256 b=id==7000?6001:4004;
            return Math.min(ceiling,Math.min(_value(a,units*2),_value(b,units)));
        }
        // New raw-goods commissions stop when there is enough inventory.
        // Accepted rewards are held by NpcBoard and never repriced here.
        (uint256 buffer,,)=village.demandRules();
        if(buffer!=0 && uint256(pools[id].stock)*10000>=uint256(records[id].stock)*(10000+buffer))return 0;
        return Math.min(ceiling,_value(id,units));
    }
    function _value(uint256 id,uint256 units) private view returns(uint256){
        Terms storage t=records[id];
        Rules.Pool memory p=pools[id];
        if(units>=p.stock)return 0;
        uint256 sum;
        uint256 day=block.timestamp/1 days;
        for(uint256 i=1;i<=7;++i){
            uint256 sample=day>=i?closePrice(id,day-i):0;
            sum+=sample==0?uint256(t.reserve)*1e6/t.stock:sample;
        }
        uint256 v=Math.min(sum*units/7e6,_quote(id,true,uint128(units)).playerAmount);
        return v*CENT;
    }

    /// Close the previous window once. Waiting multiple days never multiplies
    /// release, revenue, consumption or activity. Daily budget uses pre-burn supply.
    function settle() external live nonReentrant { _settle(); }
    function _settle() private {
        uint256 slot=block.timestamp/6 hours;
        if(lastSlot>=slot)return;
        lastSlot=slot;
        uint256 day=slot/4;
        if(day>lastDay)_close(day);
        _refill(slot);
    }
    function _close(uint256 day) private {
        uint256 plots;
        uint256 farms;
        for(uint256 i=1;i<=7 && i<=day;++i){
            farms+=activeFarms[day-i]; plots+=activePlots[day-i];
        }
        activityBps=Math.min(10000,farms*10000/(7*uint256(target)));
        Rules.Policy memory policy=Rules.Policy(uint128(seed.MAX_SUPPLY()/1 ether),dayLimit,rateBps);
        uint128 outstanding=uint128(Math.ceilDiv(seed.totalSupply(),1 ether));
        (lastDay,dailyBudget)=Rules.dailyRelease(policy,outstanding,uint16(activityBps),block.timestamp,lastDay);
        village.beginDay(day,policy,outstanding,uint16(activityBps));
        issuedToday=0;
        seed.collect();
        uint256 cash=seed.balanceOf(address(this))/CENT;
        uint256 locked=liquidity+market+ops+strategy+npc;
        require(cash>=locked+unallocated);
        uint256 receipts=cash-locked;
        Rules.Budget memory b=Rules.allocate(uint128(receipts),shares);
        uint256 publicPart=village.topup(b.publicSpending);
        uint256 reservePart=Math.min(b.reserve,500000-strategy);
        npc+=publicPart;
        strategy+=reservePart;
        ops+=b.operations;
        market+=b.liquidity+b.publicSpending+b.reserve-publicPart-reservePart;
        unallocated=b.remainder;
        if(b.burn!=0)seed.settleSupply(0,b.burn*CENT);
        Recipe memory recipe=kitchen;
        (uint256 servings,uint256 milkUsed)=_planMeals(day-1,recipe);
        uint8 current=village.season();
        (,uint256 volumeBps,)=village.demandRules();
        for(uint256 i;i<27;++i){
            uint256 id=_id(i);
            uint256 food=id==4000?recipe.wheat:id==6000?recipe.eggs:0;
            _closePool(id,day,Math.max(91,plots),id==6001?milkUsed:servings*food,current,volumeBps);
        }
        lastMealDay=day-1;
        lastMeals=servings;
        emit KitchenClosed(day-1,servings,servings*recipe.wheat,servings*recipe.eggs,milkUsed);
        emit Closed(day,receipts,b.burn,activityBps,dailyBudget);
    }
    function _available(uint256 id) private view returns(uint256){
        uint256 x=pools[id].stock;
        uint256 floor=records[id].stock;
        return x>floor?x-floor:0;
    }
    // Zero makes milk an optional side (at most one per meal). Positive
    // quantities preserve the original all-ingredients-required recipe.
    function _planMeals(uint256 day,Recipe memory r) private view returns(uint256 n,uint256 milk){
        n=Math.min(activeFarms[day],r.cap);
        if(n==0)return (0,0);
        n=Math.min(n,_available(4000)/r.wheat);
        n=Math.min(n,_available(6000)/r.eggs);
        milk=_available(6001);
        if(r.milk==0)return (n,Math.min(n,milk));
        n=Math.min(n,milk/r.milk);
        milk=n*r.milk;
    }
    function _closePool(uint256 id,uint256 day,uint256 population,uint256 food,uint8 current,uint256 volumeBps) private {
        Terms storage t=records[id];
        Rules.Pool storage p=pools[id];
        // Even the entire SEED cap in one pool with one item gives only
        // 24,000,000 * 1e6. Check the bound in case a future cap changes.
        uint256 sample=uint256(p.seed)*1e6/p.stock;
        require(sample<=type(uint48).max);
        history[day-1][id/5][id%5]=uint48(sample);
        uint256 volume=uint256(t.buys)+t.sells;
        if(volume*10000>=uint256(t.stock)*volumeBps && Math.min(t.buys,t.sells)*100>volume*30){
            t.paused=true;
            emit RefillControl(id,t.demand,true);
        }
        bool excluded=t.paused || uint256(p.stock)*10<t.stock || uint256(p.seed)*10<t.reserve;
        uint256 remaining=p.stock-food;
        uint256 surplus=remaining>t.stock?remaining-t.stock:0;
        (uint256 usedUnits,uint256 spoiled,uint16 fraction)=village.consume(id,surplus,population*t.demand,current,excluded);
        t.remainder=fraction;
        if(usedUnits!=0) emit Consumed(id,usedUnits);
        uint256 consumed=food+usedUnits+spoiled;
        if(consumed!=0) {
            p.stock-=uint128(consumed);
            goods.burnHeld(id,consumed);
        }
        t.buys=0; t.sells=0;
        t.pending=uint32(Math.min(_deficit(p,t),uint256(t.reserve)*15/100));
    }
    function _deficit(Rules.Pool memory p,Terms storage t) private view returns(uint256){
        if(t.paused || p.stock*10<t.stock || p.seed*10<t.reserve || p.seed>=t.reserve)return 0;
        return t.reserve-p.seed;
    }
    function _refill(uint256 slot) private {
        uint256[27] memory needs;
        uint256 total;
        for(uint256 i;i<27;++i){
            uint256 id=_id(i);
            Terms storage t=records[id];
            if(t.pending>0){
                needs[i]=Math.min(t.pending,_deficit(pools[id],t));
                total+=needs[i];
            }
        }
        if(total==0)return;
        uint256 recycled=Math.min(total,market);
        uint256 quota=dailyBudget*(slot%4+1)/4-issuedToday;
        uint256 mint=Math.min(quota,(total-recycled)/100);
        market-=recycled;
        issuedToday+=mint;
        if(mint!=0)seed.settleSupply(mint*1 ether,0);
        uint256 available=recycled+mint*100;
        liquidity+=available;
        for(uint256 i;i<27 && available!=0;++i){
            if(needs[i]==0)continue;
            uint256 id=_id(i);
            uint256 give=available*needs[i]/total;
            records[id].pending-=uint32(give);
            pools[id].seed+=uint128(give);
            total-=needs[i]; available-=give;
            emit LiquidityAdded(id,give);
        }
        emit Supplied(slot,recycled,mint);
    }
    // A reservation is debited by the board before the call. Other channels
    // may never spend committed funds or the core quest allocation.
    function spend(address player,uint256 amount,bool quest) external nonReentrant live {
        require(msg.sender==(quest?address(seed):seed.reservePool()) && amount!=0 && amount%CENT==0);
        uint256 c=amount/CENT;
        if(!quest){
            uint256 d=block.timestamp/1 days;
            if(animalDay!=d){ animalDay=d; animals=0; animalSpent=0; }
            animalSpent+=c;
            require(++animals<=3 && animalSpent<=12000);
        }
        village.debit(quest?0:1,c);
        npc-=c;
        require(questCash()>=IMoneyBoard(game.npcBoard()).reservedRewards());
        require(seed.transfer(player,amount));
    }
    // Quotes use exactly the same livestock budget and daily headroom as settlement.
    function availableCash(address reader) external view returns(uint256) {
        if(reader==appraiser){
            uint256 today=block.timestamp/1 days;
            if(today==animalDay && animals>=3)return 0;
            return Math.min(village.livestockCents(),today==animalDay?12000-animalSpent:12000)*CENT;
        }
        uint256 locked=IMoneyBoard(game.npcBoard()).reservedRewards();
        return npc*CENT>locked?npc*CENT-locked:0;
    }
    function questCash() public view returns(uint256){
        return village.questCents()*CENT;
    }
    function _payment(address to,uint256 amountWei,bytes32 purpose) private view returns(uint256){
        require(to!=address(0) && to!=address(this) && amountWei!=0 && purpose!=0 && amountWei%CENT==0);
        return amountWei/CENT;
    }
    function fundEvent(address recipient,uint256 amountWei,bytes32 purpose) external admin live nonReentrant {
        uint256 cents=_payment(recipient,amountWei,purpose);
        village.debit(2,cents);
        npc-=cents;
        require(seed.transfer(recipient,amountWei));
        emit EventFunded(recipient,amountWei,purpose);
    }
    function withdrawOperations(address to,uint256 amountWei,bytes32 purpose) external admin live nonReentrant {
        ops-=_payment(to,amountWei,purpose);
        require(seed.transfer(to,amountWei));
        emit TreasuryAction(0,to,amountWei,purpose);
    }
    function queueReserve(uint256 amountWei,bytes32 purpose) external admin live {
        require(pendingReserve.amountWei==0 && amountWei!=0 && purpose!=0 && amountWei%CENT==0 && amountWei<=strategy*CENT/5);
        pendingReserve=Release(amountWei,block.timestamp+72 hours,purpose);
        emit TreasuryAction(1,address(this),amountWei,purpose);
    }
    function cancelReserve() external admin {
        Release memory r=pendingReserve;
        delete pendingReserve;
        emit TreasuryAction(2,address(this),r.amountWei,r.purpose);
    }
    function releaseReserve() external live {
        Release memory r=pendingReserve;
        require(r.amountWei!=0 && r.unlockAt<=block.timestamp);
        uint256 day=block.timestamp/1 days;
        uint256 prior;
        for(uint256 i;i<7 && i<=day;++i)prior+=released[day-i];
        uint256 c=r.amountWei/CENT;
        require(c*5<=strategy && (prior+c)*10<=(strategy+prior)*3);
        delete pendingReserve;
        released[day]+=c;
        strategy-=c;
        market+=c;
        emit TreasuryAction(3,address(this),r.amountWei,r.purpose);
    }
}

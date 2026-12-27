// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {CatalogLink,ICatalogRead} from "./CatalogRules.sol";
import {StudioArt} from "./StudioArt.sol";
import {FarmScope} from "./FarmScope.sol";
import {FarmRules} from "./FarmRules.sol";

import {IERC4906} from "@openzeppelin/contracts/interfaces/IERC4906.sol";
import {IERC165} from "@openzeppelin/contracts/interfaces/IERC165.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Economy} from "./Economy.sol";
interface ILifeBalance {
    function planner() external view returns (AnimalRenderer);
    function penFeeding(address,uint8) external view returns (uint32,uint32,uint32,uint32,uint16);
    function livestockState(address,uint8,uint8,uint8,uint256,uint256,uint256)
        external view returns (uint256,bool,bool,uint8,uint256,bool,uint256);
}

interface ILifeRegistry { function inventory() external view returns (address); }
interface ILifeRound {
    function attributes() external view returns (ILifeRegistry);
    function owner() external view returns (address);
    function policy() external view returns (address);
    function homestead() external view returns (ILifeHome);
    function active(address) external view returns (bool);
    function checkOpen(uint8 module) external view;
    function imageURI(address,uint256) external view returns (string memory);
}
interface ILifeDuration {
    function refresh(uint8 group,uint256 id) external;
    function validLife(uint256 tokenId,uint32 ticks) external view returns (bool); }
interface ILifeHome {
    function farmRoster() external view returns (address);
    function farmKey(address player) external view returns (uint256);
    function focusFarm(address player,uint256 key) external;
    function animalAppraisal() external view returns (ILifeDuration);
    function balanceRules() external view returns (ILifeBalance);
    function farmGoods() external view returns (address);
    function gameTick() external view returns (uint256);
    function currency() external view returns (IERC20);
    function shop() external view returns (address);
    function canPlay(address) external view returns (bool);
    function wildlife() external view returns (ILifeRanch);
}
interface ILifeRanch {
    function workshop() external view returns (ILifeWorkshop);
    function disposalFee(uint8 breed) external view returns (uint256);
    function animalFor(address,uint256,uint8,uint8) external view returns (uint8,bool,uint256);
    function animalAt(address,uint8,uint8) external view returns (uint8,bool,uint256);
    function animalOutcome(address,uint8,uint8) external view returns (uint256,bool,bool,uint8,uint256,bool);
    function moveLivestock(address player,uint8 slot,uint8 position,uint8 code,uint256 clock) external;
}
interface ILifeWorkshop {
    function penRules(address,uint8) external view returns (uint32,uint16,uint8,uint8,uint8,uint8);
}
interface IVoucherBurn { function burnHeld(uint256 id,uint256 amount) external; }
interface IFeeReader { function FEE_BPS() external view returns (uint256); }

/// A voucher is a stackable entitlement. Each redeemed unit backs exactly
/// one numbered animal. The market and the pen use the same identity.
abstract contract AnimalLife is FarmScope {
    function _focus(uint256 key) internal override { lifeHome.focusFarm(msg.sender, key); }
    using SafeERC20 for IERC20;
    ILifeRound internal lifeRound;
    ILifeHome private lifeHome;
    AnimalRenderer private renderer;
    AnimalNFT public animalNFT;
    uint64 public lifespanRevision;
    mapping(uint256 => uint32) private limits;
    uint256 public liveCount; // high water mark. Never reuse a retired serial.
    uint8 private constant BAG = 3;

    struct Care {
        uint32 hungry;
        uint32 stop;
        uint32 critical;
        uint32 starve;
        uint16 water;
        uint8 food;
        uint8 amount;
        uint32 period;
    }
    struct Record {
        uint8 breed;
        uint8 slot;
        uint8 position;
        bool deceased;
        uint64 farm;
        uint64 born;
        uint64 end;
        uint64 last;
        uint256 nonce;
        Care care;
    }
    struct Sale {
        uint128 price;
        uint64 expiry;
        uint16 bps;
    }
    mapping(uint256 => Record) private herd;
    mapping(address => mapping(uint256 => mapping(uint8 => mapping(uint8 => uint256)))) private serials;

    function serialAt(address player,uint8 slot,uint8 position) external view returns (uint256) {
        return serials[player][lifeHome.farmKey(player)][slot][position];
    }

    function animalFarm(uint256 id) external view returns (uint256) {
        return herd[id].farm;
    }

    mapping(uint256 => Sale) private animalOrders;
    bool transient private changingAnimals;

    error InvalidLife();
    error InvalidAnimalOrder();
    event MaxLifespanChanged(uint256 indexed tokenId,uint64 indexed revision,uint32 ticks);
    event AnimalPosition(uint256 indexed id,address indexed owner,uint8 slot,uint8 position,uint256 lastFed);
    event AnimalOffered(uint256 indexed id,address indexed seller,uint256 price,uint64 expiry,uint16 bps,uint256 nonce);
    event AnimalSaleCancelled(uint256 indexed id);
    event AnimalSold(uint256 indexed id,address indexed seller,address indexed buyer,uint256 price,uint256 fee,uint256 disposal);
    event AnimalRetired(uint256 indexed id,address indexed owner,uint256 disposal);

    constructor(address round) {
        lifeRound = ILifeRound(round);
        lifeHome = lifeRound.homestead();
        renderer = lifeHome.balanceRules().planner();
        animalNFT = new AnimalNFT(renderer,address(lifeHome.animalAppraisal()));
    }

    function _authorizeAnimal() private {
        if (changingAnimals || lifeRound.policy() != address(this)) revert InvalidLife();
        changingAnimals = true;
    }

    modifier animalAction() {
        _authorizeAnimal();
        _;
        changingAnimals = false;
    }

    /// One breed can have many owners. Signal a bounded range in one log.
    function refreshAnimalArt() external {
        if (msg.sender != lifeHome.farmGoods()) revert InvalidLife();
        if (liveCount != 0) animalNFT.breedChanged(liveCount);
    }

    function maxLifespan(uint256 tokenId) public view returns (uint32) {
        uint32 n = limits[tokenId];
        if (n != 0) return n;
        uint32 initial = FarmRules.defaultLife(tokenId);
        if (initial == 0) revert InvalidLife();
        return initial;
    }

    function setMaxLifespan(uint256 tokenId,uint32 ticks,uint64 expected) external {
        if (msg.sender != lifeRound.owner() || expected != lifespanRevision || ticks > 31536000) revert InvalidLife();
        if (!lifeHome.animalAppraisal().validLife(tokenId,ticks)) revert InvalidLife();
        limits[tokenId] = ticks;
        emit MaxLifespanChanged(tokenId, ++lifespanRevision, ticks);
        lifeHome.animalAppraisal().refresh(4,tokenId);
    }

    /// Numeric ranges are disjoint. Rigs use +1 so rig zero is representable.
    function designBase(uint256 id) public view returns (uint256) {
        ICatalogRead catalog = CatalogLink.ofGame(address(lifeRound));
        if (address(catalog) == address(0)) return 0;
        if (id < 256) return catalog.exists(13,id) ? 1 + catalog.baseOf(13,id) : 0;
        return catalog.baseOf(catalog.exists(12,id) ? 12 : 10,id);
    }

    mapping(uint256 => uint256) public animalVoucher;
    function animalCover(uint256 id) external view returns (string memory art) {
        uint256 token = animalVoucher[id];
        return VoucherArt.cover(lifeRound,token);
    }

    /// Transfer one voucher directly from its holder. A bad quote, missing pen
    /// or failed ERC-721 receipt rolls the entire ERC-1155 transfer back.
    function onERC1155Received(address operator,address from,uint256 token,uint256 amount,bytes calldata data)
        external animalAction returns (bytes4)
    {
        ILifeHome h = lifeHome;
        uint256 voucher = token;
        if (token >= 8000) token = designBase(token);
        if (msg.sender != h.farmGoods() || from != operator || amount != 1 ||
            token < 5000 || token > 5010 || (data.length != 96 && data.length != 128)) revert InvalidLife();
        (uint8 slot,uint8 position,uint32 life) = abi.decode(data,(uint8,uint8,uint32));
        if (life != maxLifespan(token)) revert InvalidLife();
        if (data.length == 128) h.focusFarm(from,abi.decode(data[96:],(uint256)));
        if (!h.canPlay(from)) revert InvalidLife();
        uint256 id = ++liveCount;
        Record storage a = herd[id];
        animalVoucher[id] = voucher;
        a.breed = uint8(token - 5000);
        a.born = a.last = uint64(h.gameTick());
        a.end = a.born + life;
        _place(h,from,id,slot,position);
        if (life <= a.care.period) revert InvalidLife();
        animalNFT.issue(from,id);
        return this.onERC1155Received.selector;
    }

    function _place(ILifeHome h,address player,uint256 id,uint8 slot,uint8 position) private {
        Record storage a = herd[id];
        ILifeRanch ranch = h.wildlife();
        a.farm = uint64(h.farmKey(player));
        serials[player][a.farm][slot][position] = id;
        ranch.moveLivestock(player,slot,position,a.breed,(uint256(a.end)<<128) | a.last);
        a.slot = slot;
        a.position = position;
        a.care = renderer.penTerms(h,player,slot);
        if (h.gameTick() >= uint256(a.last) + a.care.starve) revert InvalidLife();
        emit AnimalPosition(id,player,slot,position,a.last);
    }

    function animalCareTraits(uint256 id) external view returns (Care memory) { return herd[id].care; }

    function _state(Record storage a,address player)
        private view returns (uint256 fed,uint8 stage,uint256 ready)
    {
        ILifeHome h = lifeHome;
        fed = a.last;
        if (a.deceased) return (fed,4,0);
        if (a.slot < BAG) {
            bool dead;
            (fed,dead,ready) = renderer.animalClock(h,player,a.farm,a.slot,a.position);
            if (dead) return (fed,4,ready);
        }
        uint256 tick = h.gameTick();
        uint256 age = tick - fed;
        Care storage c = a.care;
        stage = tick >= a.end || age >= c.starve ? 4 :
            age >= c.critical ? 3 : age >= c.stop ? 2 : age >= c.hungry ? 1 : 0;
    }

    function animalView(uint256 id) external view returns (address owner,uint8 breed,uint8 slot,uint8 position,
        uint256 born,uint256 lastFed,uint256 expiresAt,uint8 stage,uint256 ready,uint256 nonce)
    {
        owner = animalNFT.holder(id);
        if (owner == address(0)) return (owner,0,BAG,0,0,0,0,4,0,0);
        Record storage a = herd[id];
        (lastFed,stage,ready) = _state(a,owner);
        return (owner,a.breed,a.slot,a.position,a.born,lastFed,a.end,stage,ready,a.nonce);
    }

    function _listed(uint256 id) private view returns (bool) { return animalOrders[id].expiry > block.number; }
    function _requireFree(uint256 id,address player) private view {
        if (animalNFT.ownerOf(id) != player || _listed(id)) revert InvalidLife();
    }

    // The ERC-721 collection calls this for voluntary transfers, never for a
    // mint, a burn or a policy-verified settlement. No stale order can revive.
    function permitAnimalTransfer(uint256 id,address,address to) external {
        Record storage a = herd[id];
        if (msg.sender != address(animalNFT) || changingAnimals || to == address(this) ||
            to == address(animalNFT) || a.slot != BAG || _listed(id)) revert InvalidLife();
        delete animalOrders[id];
        ++a.nonce;
    }

    function restable(uint256 id,uint8 slot,uint8 position) external animalAction {
        _requireFree(id,msg.sender);
        Record storage a = herd[id];
        ILifeHome h = lifeHome;
        if (a.slot != BAG || !h.canPlay(msg.sender)) revert InvalidLife();
        (,uint8 stage,) = _state(a,msg.sender);
        if (stage == 4) revert InvalidLife();
        _place(h,msg.sender,id,slot,position);
        animalNFT.careChanged(id);
    }

    function _leave(uint256 id,address player,uint256 fed,bool dead) private {
        Record storage a = herd[id];
        if (a.slot == BAG) return;
        // A market purchase is initiated by the buyer. Only the recorded
        // source farm may be debited, and the seller keeps their current view.
        ILifeHome h = lifeHome;
        uint256 key = h.farmKey(player);
        if (key != a.farm) h.focusFarm(player,a.farm);
        h.wildlife().moveLivestock(player,a.slot,a.position,dead ? 12 : 11,fed);
        if (key != a.farm) h.focusFarm(player,key);
        delete serials[player][a.farm][a.slot][a.position];
        delete a.farm;
        a.last = uint64(fed);
        // A weather death can precede both starvation and natural expiry.
        // Keep it final even after the originating production record is gone.
        a.deceased = dead;
        a.slot = BAG;
        a.position = 0;
        emit AnimalPosition(id,player,BAG,0,fed);
        animalNFT.careChanged(id);
    }

    /// Only the roster can evacuate its focused farm. Each serial and
    /// outstanding offer stays with the seller, along with all unused food.
    /// No owner approval, disposal charge or trading switch can block exit.
    function releaseFarmAnimals(address player) external animalAction {
        if (msg.sender != lifeHome.farmRoster()) revert InvalidLife();
        uint256 key = lifeHome.farmKey(player);
        for (uint8 slot; slot < 3; ++slot) {
            for (uint8 pos; pos < 3; ++pos) {
                uint256 id = serials[player][key][slot][pos];
                if (id != 0) _evacuate(id,player);
            }
        }
    }

    function _evacuate(uint256 id,address player) private {
        (uint256 fed,uint8 stage,) = _state(herd[id],player);
        _leave(id,player,fed,stage == 4);
    }

    function withdrawAnimal(uint256 id) external animalAction {
        _requireFree(id,msg.sender);
        Record storage a = herd[id];
        if (a.slot == BAG || a.farm != lifeHome.farmKey(msg.sender) || !lifeHome.canPlay(msg.sender)) revert InvalidLife();
        _evacuate(id,msg.sender);
    }

    /// Only the bound store may retire an animal as part of its atomic
    /// purchase. ERC-721 approvals do not confer this authority.
    function retireForStore(uint256 id,address seller) external animalAction {
        if (msg.sender != lifeRound.attributes().inventory()) revert InvalidLife();

        _requireFree(id,seller);
        Record storage a = herd[id];
        (uint256 fed,uint8 stage,uint256 ready) = _state(a,seller);
        if (stage == 4 || ready != 0) revert InvalidLife();
        _leave(id,seller,fed,false);
        _retire(id,seller,0);
    }

    function _retire(uint256 id,address owner,uint256 cost) private {
        IVoucherBurn(lifeHome.farmGoods()).burnHeld(animalVoucher[id],1);
        delete animalVoucher[id];
        animalNFT.retire(id);
        delete herd[id];
        delete animalOrders[id];
        emit AnimalRetired(id,owner,cost);
    }

    function disposeAnimal(uint256 id,uint256 expectedFee) external animalAction {
        _requireFree(id,msg.sender);
        ILifeHome h = lifeHome;
        Record storage a = herd[id];
        (uint256 fed,uint8 stage,) = _state(a,msg.sender);
        if (stage != 4 || h.wildlife().disposalFee(a.breed) != expectedFee) revert InvalidLife();
        _leave(id,msg.sender,fed,true);
        _retire(id,msg.sender,expectedFee);
        h.currency().safeTransferFrom(msg.sender,h.shop(),expectedFee);
    }

    function listAnimal(uint256 id,uint256 price,uint64 expiry,uint256 expectedFeeBps) external animalAction {
        lifeRound.checkOpen(3);
        _requireFree(id,msg.sender);
        uint256 bps = IFeeReader(address(this)).FEE_BPS();
        if (expiry <= block.number || !lifeRound.active(msg.sender) || price > type(uint128).max ||
            price % 1 ether != 0 || price <= Economy.marketFee(price,bps) || bps != expectedFeeBps) revert InvalidAnimalOrder();
        animalOrders[id] = Sale(uint128(price),expiry,uint16(bps));
        emit AnimalOffered(id,msg.sender,price,expiry,uint16(bps),++herd[id].nonce);
    }

    function cancelAnimal(uint256 id) external animalAction {
        if (animalNFT.ownerOf(id) != msg.sender || animalOrders[id].price == 0) revert InvalidAnimalOrder();
        delete animalOrders[id];
        emit AnimalSaleCancelled(id);
    }

    function animalSale(uint256 id) external view returns (uint256 price,uint64 expiry,uint16 bps,uint256 nonce) {
        Sale storage sale = animalOrders[id];
        return (_listed(id) ? sale.price : 0,sale.expiry,sale.bps,herd[id].nonce);
    }

    function buyAnimal(uint256 id,uint256 nonce,uint8 expectedStage,uint256 maxTotal,uint256 minTicksLeft)
        external animalAction
    {
        lifeRound.checkOpen(3);
        ILifeHome h = lifeHome;
        address seller = animalNFT.ownerOf(id);
        Record storage a = herd[id];
        Sale memory o = animalOrders[id];
        if (msg.sender == seller || !lifeRound.active(msg.sender) || !_listed(id) || nonce != a.nonce)
            revert InvalidAnimalOrder();
        (uint256 fed,uint8 stage,) = _state(a,seller);
        bool dead = stage == 4;
        if (expectedStage > 4 || dead != (expectedStage == 4) || stage > expectedStage ||
            minTicksLeft > (dead ? 0 : a.end - h.gameTick())) revert InvalidAnimalOrder();
        uint256 fee = Economy.marketFee(o.price,o.bps);
        if (o.price > maxTotal) revert InvalidAnimalOrder();
        delete animalOrders[id];
        ++a.nonce;
        _leave(id,seller,fed,dead);
        // Sale transfers the same individual, including a terminal state.
        // Only explicit paid disposal or a live NPC buyback can retire it.
        animalNFT.deliver(seller,msg.sender,id);
        h.currency().safeTransferFrom(msg.sender,seller,o.price - fee);
        h.currency().safeTransferFrom(msg.sender,h.shop(),fee);
        emit AnimalSold(id,seller,msg.sender,o.price,fee,0);
    }
}

/// On-chain individual identity and traits. Holding a voucher alone does not
/// create this NFT. An animal never becomes an unredeemed voucher again.
contract AnimalNFT is IERC4906, ERC721 {
    AnimalRenderer private renderer;
    AnimalLife public policy;
    error OnlyPolicy();

    address private appraisal;
    function name() public pure override returns (string memory) { return "BlockShire Livestock"; }
    function symbol() public pure override returns (string memory) { return "BSL"; }

    constructor(AnimalRenderer reader,address observer) ERC721("","") {
        appraisal = observer;
        policy = AnimalLife(msg.sender);
        renderer = reader;
    }
    modifier fromPolicy() {
        if (msg.sender != address(policy)) revert OnlyPolicy();
        _;
    }
    function supportsInterface(bytes4 key) public view override(ERC721, IERC165) returns (bool) {
        return key == 0x49064906 || super.supportsInterface(key);
    }
    function breedChanged(uint256 through) external fromPolicy { emit BatchMetadataUpdate(1, through); }
    function careChanged(uint256 id) external {
        if (msg.sender != appraisal && msg.sender != address(policy)) revert OnlyPolicy();
        emit MetadataUpdate(id);
    }

    function holder(uint256 id) external view returns (address) { return _ownerOf(id); }
    function issue(address owner,uint256 id) external fromPolicy { _safeMint(owner,id); }
    function retire(uint256 id) external fromPolicy { _burn(id); }
    function deliver(address from,address to,uint256 id) external fromPolicy { _safeTransfer(from,to,id); }

    function _update(address to,uint256 id,address auth) internal override returns (address from) {
        if (auth != address(0)) policy.permitAnimalTransfer(id,_ownerOf(id),to);
        return super._update(to,id,auth);
    }

    function metadataChanged(uint256 id) external {
        if (msg.sender != IPolicyIdentity(address(policy)).game() || id != type(uint256).max) revert OnlyPolicy();
        emit BatchMetadataUpdate(1, id);
    }

    function metadataJSON(uint256 id) public view returns (string memory) {
        _requireOwned(id);
        return renderer.animalURI(policy,id);
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        return metadataJSON(id);
    }
}

/// Read-only snapshots and metadata share the creating balance factory.
abstract contract AnimalRenderer {
    using Strings for uint256;

    function penTerms(ILifeHome h,address player,uint8 slot) external view returns (AnimalLife.Care memory c) {
        (c.hungry,c.stop,c.critical,c.starve,) = h.balanceRules().penFeeding(player,slot);
        (c.period,c.water,c.food,c.amount,,) = h.wildlife().workshop().penRules(player,slot);
    }

    function animalClock(ILifeHome h,address player,uint256 key,uint8 slot,uint8 position)
        external view returns (uint256 fed,bool dead,uint256 ready)
    {
        uint8 breed;
        (breed,,ready) = h.wildlife().animalFor(player,key,slot,position);
        (fed,,,,,dead,) = h.balanceRules().livestockState(player,slot,position,breed,key,ready,h.gameTick());
    }

    function _number(string memory key,uint256 v) private pure returns (string memory) {
        return string.concat('{"trait_type":"',key,'","value":',v.toString(),'}');
    }
    function animalURI(AnimalLife policy,uint256 id) public view returns (string memory) {
        (,uint8 breed,uint8 slot,uint8 position,uint256 born,uint256 fed,uint256 end,uint8 stage,uint256 ready,) = policy.animalView(id);
        AnimalLife.Care memory c = policy.animalCareTraits(id);
        string memory traits = string.concat(
            _number("Breed",breed),",",_number("Adopted at (tick)",born),",",
            _number("Maximum Lifespan (ticks)",end-born),",",_number("Expires at (tick)",end),",",
            _number("Last meal (tick)",fed),",",_number("Care stage",stage));
        traits = string.concat(traits,",",_number("Hunger (ticks)",c.hungry),",",
            _number("Production stop (ticks)",c.stop),",",_number("Critical (ticks)",c.critical),",",
            _number("Starvation (ticks)",c.starve));
        traits = string.concat(traits,",",_number("Water per tick",c.water),",",
            _number("Feed item ID",4000+uint256(c.food)),",",_number("Feed units",c.amount),",",
            _number("Production period (ticks)",c.period));
        traits = string.concat(traits,",",_number("Production ready (tick)",ready),",",
            _number("Pen",slot < 3 ? slot + 1 : 0),",",_number("Position",slot < 3 ? position + 1 : 0));
        string memory art = policy.animalCover(id);
        uint256 voucher = policy.animalVoucher(id);
        if (voucher >= 8000) traits = string.concat(traits,",",_number("Voucher Design",voucher));
        string memory serial = id.toString();
        return string.concat("data:application/json;base64,", Base64.encode(bytes(string.concat(
            '{"name":"BlockShire Livestock #',serial,
            '","token_id":"', serial, '","description":"An individual animal in BlockShire.","image":"',art,
            '","attributes":[{"trait_type":"Token ID","value":"', serial, '"},',traits,']}'))));
    }
}

library VoucherArt {
    function cover(ILifeRound round, uint256 token) internal view returns (string memory art) {
        art = round.imageURI(round.homestead().farmGoods(),token);
        if (bytes(art).length == 0) art = token >= 8000
            ? StudioArt.extension("Farm",token) : StudioArt.cover("Farm",token);
    }
}
interface IPolicyIdentity { function game() external view returns (address); }

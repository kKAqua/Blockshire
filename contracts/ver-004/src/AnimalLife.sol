// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {GenesisPlan} from "./GenesisPlan.sol";
import {FarmBalance} from "./FarmBalance.sol";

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
interface ILifeHome {
    function balanceRules() external view returns (FarmBalance);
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
abstract contract AnimalLife {
    using SafeERC20 for IERC20;
    ILifeRound private lifeRound;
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
    mapping(address => mapping(uint8 => mapping(uint8 => uint256))) public serialAt;
    mapping(uint256 => Sale) private animalOrders;
    bool private changingAnimals;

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
        animalNFT = new AnimalNFT();
    }

    modifier animalAction() {
        if (changingAnimals || lifeRound.policy() != address(this)) revert InvalidLife();
        changingAnimals = true;
        _;
        changingAnimals = false;
    }

    function maxLifespan(uint256 tokenId) public view returns (uint32) {
        uint32 n = limits[tokenId];
        if (n != 0) return n;
        if (tokenId >= 3000 && tokenId <= 3015) return 864000;
        if (tokenId >= 5000 && tokenId <= 5010) return 6048000;
        revert InvalidLife();
    }

    function _longest(uint256 base, uint8 a, uint8 b, uint8 c) private pure returns (uint256) {
        return (base * Math.max(Math.max(a,b),c) + 9) / 10;
    }

    function setMaxLifespan(uint256 tokenId,uint32 ticks,uint64 expected) external {
        if (msg.sender != lifeRound.owner() || expected != lifespanRevision || ticks > 31536000) revert InvalidLife();
        FarmBalance rules = lifeRound.homestead().balanceRules();
        uint256 longest;
        if (tokenId >= 3000 && tokenId <= 3015) {
            (GenesisPlan.Crop memory c,) = rules.cropRule(uint8(tokenId-3000));
            longest = _longest(c.baseBlocks,c.plains,c.coast,c.highlands);
        } else if (tokenId >= 5000 && tokenId <= 5010) {
            (GenesisPlan.Breed memory a,,) = rules.breedRule(uint8(tokenId-5000));
            longest = _longest(a.blocks,a.plains,a.coast,a.highlands);
        } else revert InvalidLife();
        if (ticks <= longest) revert InvalidLife();
        limits[tokenId] = ticks;
        emit MaxLifespanChanged(tokenId, ++lifespanRevision, ticks);
    }

    /// Transfer one voucher directly from its holder. A bad quote, missing pen
    /// or failed ERC-721 receipt rolls the entire ERC-1155 transfer back.
    function onERC1155Received(address operator,address from,uint256 token,uint256 amount,bytes calldata data)
        external animalAction returns (bytes4)
    {
        ILifeHome h = lifeRound.homestead();
        if (msg.sender != h.farmGoods() || from != operator || amount != 1 ||
            token < 5000 || token > 5010 || data.length != 96 || !h.canPlay(from)) revert InvalidLife();
        (uint8 slot,uint8 position,uint32 life) = abi.decode(data,(uint8,uint8,uint32));
        if (life != maxLifespan(token)) revert InvalidLife();
        uint256 id = ++liveCount;
        Record storage a = herd[id];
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
        serialAt[player][slot][position] = id;
        ranch.moveLivestock(player,slot,position,a.breed,(uint256(a.end)<<128) | a.last);
        a.slot = slot;
        a.position = position;
        Care storage c = a.care;
        (c.hungry,c.stop,c.critical,c.starve,) = h.balanceRules().penFeeding(player,slot);
        (c.period,c.water,c.food,c.amount,,) = ranch.workshop().penRules(player,slot);
        if (h.gameTick() >= uint256(a.last) + c.starve) revert InvalidLife();
        emit AnimalPosition(id,player,slot,position,a.last);
    }

    function animalCareTraits(uint256 id) external view returns (Care memory) { return herd[id].care; }

    function _state(Record storage a,address player)
        private view returns (uint256 fed,uint8 stage,uint256 ready)
    {
        ILifeHome h = lifeRound.homestead();
        fed = a.last;
        if (a.slot < BAG) {
            ILifeRanch ranch = h.wildlife();
            (,,ready) = ranch.animalAt(player,a.slot,a.position);
            bool dead;
            (fed,,,,,dead) = ranch.animalOutcome(player,a.slot,a.position);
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
    function permitAnimalTransfer(uint256 id,address from,address to) external {
        Record storage a = herd[id];
        if (msg.sender != address(animalNFT) || changingAnimals || to == address(this) ||
            to == address(animalNFT) || a.slot != BAG || _listed(id)) revert InvalidLife();
        (,uint8 stage,) = _state(a,from);
        if (stage == 4) revert InvalidLife();
        delete animalOrders[id];
        ++a.nonce;
    }

    function restable(uint256 id,uint8 slot,uint8 position) external animalAction {
        _requireFree(id,msg.sender);
        Record storage a = herd[id];
        ILifeHome h = lifeRound.homestead();
        if (a.slot != BAG || !h.canPlay(msg.sender)) revert InvalidLife();
        (,uint8 stage,) = _state(a,msg.sender);
        if (stage == 4) revert InvalidLife();
        _place(h,msg.sender,id,slot,position);
    }

    function _leave(uint256 id,address player,uint256 fed,bool dead) private {
        Record storage a = herd[id];
        if (a.slot == BAG) return;
        lifeRound.homestead().wildlife().moveLivestock(player,a.slot,a.position,dead ? 12 : 11,fed);
        delete serialAt[player][a.slot][a.position];
        a.last = uint64(fed);
        a.slot = BAG;
        a.position = 0;
        emit AnimalPosition(id,player,BAG,0,fed);
    }

    function withdrawAnimal(uint256 id) external animalAction {
        _release(id,msg.sender,false);
    }

    /// Only the bound store may retire an animal as part of its atomic
    /// purchase. ERC-721 approvals do not confer this authority.
    function retireForStore(uint256 id,address seller) external animalAction {
        if (msg.sender != lifeRound.attributes().inventory()) revert InvalidLife();
        _release(id,seller,true);
    }

    function _release(uint256 id,address seller,bool purchased) private {
        _requireFree(id,seller);
        Record storage a = herd[id];
        (uint256 fed,uint8 stage,uint256 ready) = _state(a,seller);
        if (stage == 4 || ready != 0 || (!purchased && a.slot == BAG)) revert InvalidLife();
        _leave(id,seller,fed,false);
        if (purchased) _retire(id,seller,0);
    }

    function _retire(uint256 id,address owner,uint256 cost) private {
        IVoucherBurn(lifeRound.homestead().farmGoods()).burnHeld(5000 + uint256(herd[id].breed),1);
        animalNFT.retire(id);
        delete herd[id];
        delete animalOrders[id];
        emit AnimalRetired(id,owner,cost);
    }

    function disposeAnimal(uint256 id,uint256 expectedFee) external animalAction {
        _requireFree(id,msg.sender);
        ILifeHome h = lifeRound.homestead();
        Record storage a = herd[id];
        (uint256 fed,uint8 stage,) = _state(a,msg.sender);
        if (stage != 4 || h.wildlife().disposalFee(a.breed) != expectedFee) revert InvalidLife();
        _leave(id,msg.sender,fed,true);
        _retire(id,msg.sender,expectedFee);
        h.currency().safeTransferFrom(msg.sender,h.shop(),expectedFee);
    }

    function _animalFee(uint256 price,uint256 bps) private pure returns (uint256) {
        return Math.ceilDiv(price / 1 ether * bps,10000) * 1 ether;
    }

    function listAnimal(uint256 id,uint256 price,uint64 expiry,uint256 expectedFeeBps) external animalAction {
        lifeRound.checkOpen(3);
        _requireFree(id,msg.sender);
        uint256 bps = IFeeReader(address(this)).FEE_BPS();
        if (expiry <= block.number || !lifeRound.active(msg.sender) || price > type(uint128).max ||
            price % 1 ether != 0 || price <= _animalFee(price,bps) || bps != expectedFeeBps) revert InvalidAnimalOrder();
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
        ILifeHome h = lifeRound.homestead();
        address seller = animalNFT.ownerOf(id);
        Record storage a = herd[id];
        Sale memory o = animalOrders[id];
        if (msg.sender == seller || !lifeRound.active(msg.sender) || !_listed(id) || nonce != a.nonce)
            revert InvalidAnimalOrder();
        (uint256 fed,uint8 stage,uint256 ready) = _state(a,seller);
        bool dead = stage == 4;
        if (expectedStage > 4 || dead != (expectedStage == 4) || stage > expectedStage ||
            (!dead && (ready != 0 || minTicksLeft > a.end - h.gameTick()))) revert InvalidAnimalOrder();
        uint256 disposal = dead ? h.wildlife().disposalFee(a.breed) : 0;
        uint256 fee = _animalFee(o.price,o.bps);
        if (o.price + disposal > maxTotal) revert InvalidAnimalOrder();
        delete animalOrders[id];
        ++a.nonce;
        _leave(id,seller,fed,dead);
        if (dead) _retire(id,seller,disposal);
        else animalNFT.deliver(seller,msg.sender,id);
        h.currency().safeTransferFrom(msg.sender,seller,o.price - fee);
        h.currency().safeTransferFrom(msg.sender,h.shop(),fee + disposal);
        emit AnimalSold(id,seller,msg.sender,o.price,fee,disposal);
    }
}

/// On-chain individual identity and traits. Holding a voucher alone does not
/// create this NFT. An animal never becomes an unredeemed voucher again.
contract AnimalNFT is ERC721 {
    using Strings for uint256;
    AnimalLife public policy;
    error OnlyPolicy();

    constructor() ERC721("BlockShire Livestock","BSL") { policy = AnimalLife(msg.sender); }
    modifier fromPolicy() {
        if (msg.sender != address(policy)) revert OnlyPolicy();
        _;
    }
    function holder(uint256 id) external view returns (address) { return _ownerOf(id); }
    function issue(address owner,uint256 id) external fromPolicy { _safeMint(owner,id); }
    function retire(uint256 id) external fromPolicy { _burn(id); }
    function deliver(address from,address to,uint256 id) external fromPolicy { _safeTransfer(from,to,id); }

    function _update(address to,uint256 id,address auth) internal override returns (address from) {
        if (auth != address(0)) policy.permitAnimalTransfer(id,_ownerOf(id),to);
        return super._update(to,id,auth);
    }

    function _number(string memory key,uint256 v) private pure returns (string memory) {
        return string.concat('{"trait_type":"',key,'","value":',v.toString(),'}');
    }
    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        (,uint8 breed,,,uint256 born,uint256 fed,uint256 end,uint8 stage,,) = policy.animalView(id);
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
        ILifeRound round = ILifeRound(IPolicyIdentity(address(policy)).game());
        string memory art = round.imageURI(round.homestead().farmGoods(),5000+uint256(breed));
        string memory image = bytes(art).length == 0 ? "" : string.concat(',"image":"',art,'"');
        return string.concat("data:application/json;base64,", Base64.encode(bytes(string.concat(
            '{"name":"BlockShire Livestock #',id.toString(),'","attributes":[',traits,']',image,'}'))));
    }
}

interface IPolicyIdentity { function game() external view returns (address); }

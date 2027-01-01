// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "./ActionGuard.sol";

interface IUnlockGame {
    function active(address player) external view returns (bool);
    function checkOpen(uint8 group) external view;
}
interface IUnlockFarms {
    function ownedBy(address player, uint256 farm) external view returns (bool);
    function designOf(uint256 farm) external view returns (uint32);
}
interface IUnlockRoutes {
    function repairedFarm(uint256 farm) external view returns (bool);
    function applyUnlock(uint256 farm, uint256 option, uint256 target) external;
}
interface IUnlockWildlife { function habitat() external view returns (IUnlockRoutes); }
interface IUnlockPlots { function recordUnlock(uint256 farm) external; }
interface IUnlockHome {
    function owner() external view returns (address);
    function admission() external view returns (IUnlockGame);
    function farms() external view returns (IUnlockFarms);
    function wildlife() external view returns (IUnlockWildlife);
    function cropland() external view returns (IUnlockPlots);
    function unlockCatalog() external view returns (address);
    function currency() external view returns (IERC20);
    function shop() external view returns (address);
    function propertyInfo(uint8 kind, uint256 design) external view returns (uint8, uint32, uint8);
}

/// @notice One-time access only. No executable instructions, alternate token,
/// destination address or revocation can be configured by an operator.
contract UnlockCatalog is ReentrancyGuard {
    using SafeERC20 for IERC20;
    // Scope explicitly distinguishes the wallet sentinel from real Farm #0.
    struct Entry {
        uint32 id;
        string key;
        string title;
        uint8 kind; // region, facility or feature
        uint8 scope; // wallet or Farm NFT
        uint32 prerequisite;
        uint128 price; // SEED wei
        bool open;
        uint32 revision;
    }

    IUnlockHome public home; // Constructor only, identical runtime for every round.
    uint32 public count;
    mapping(string => uint32) public idOf;
    mapping(uint32 => Entry) private entries;
    mapping(uint32 => mapping(uint256 => bool)) private access;
    event Created(uint32 indexed id, string key, string title, uint8 kind, uint8 scope,
        uint32 prerequisite, uint128 price, bool open);
    event TermsChanged(uint32 indexed id, uint128 price, bool open, uint32 revision);
    event Unlocked(uint32 indexed id, address indexed player, uint256 indexed farm,
        address operator, uint128 paid, uint32 revision, bool granted);
    error Unauthorized();
    error InvalidEntry();
    error Changed();
    error Ineligible();
    error AlreadyUnlocked();

    constructor(address source) {
        home = IUnlockHome(source);
        // The three permanent routes use their actual climate numbers and
        // Habitat's existing progress. Never shadow them with a second flag.
        count = 3;
        for (uint32 i = 1; i <= 3; ++i) {
            Entry storage item = entries[i];
            item.id = i;
            item.scope = 1;
            item.revision = 1;
            item.price = 100 ether;
            item.open = true;
            string memory key = i == 1 ? "plains-bridge" : i == 2 ? "coast-skiff" : "highlands-bridge";
            item.key = key;
            item.title = i == 1 ? "Plains Bridge" : i == 2 ? "Coast Skiff" : "Highlands Bridge";
            idOf[key] = i;
        }
    }

    function owner() public view returns (address) { return home.owner(); }

    function _linked() private view returns (bool) { return home.unlockCatalog() == address(this); }

    modifier onlyOwner() {
        if (msg.sender != owner() || !_linked()) revert Unauthorized();
        _;
    }

    function get(uint32 id) external view returns (Entry memory) {
        if (id == 0 || id > count) revert InvalidEntry();
        return entries[id];
    }

    function create(string calldata key, string calldata title, uint8 kind, uint8 scope,
        uint32 prerequisite, uint128 price, bool open) external onlyOwner returns (uint32)
    {
        if (kind > 2 || scope > 1 || idOf[key] != 0 || bytes(key).length == 0 || bytes(key).length > 32
            || prerequisite > count || (prerequisite != 0 && entries[prerequisite].scope != scope)) revert InvalidEntry();
        for (uint256 i; i < bytes(key).length; ++i) {
            bytes1 c = bytes(key)[i];
            if (c != "-" && !(c >= "a" && c <= "z") && !(c >= "0" && c <= "9")) revert InvalidEntry();
        }
        _title(bytes(title));
        return _add(key, title, kind, scope, prerequisite, price, open);
    }

    // A malformed UTF-8 string must not poison decoding of a whole page.
    function _title(bytes calldata s) private pure {
        if (s.length == 0 || s.length > 64 || s[0] == " " || s[s.length - 1] == " ") revert InvalidEntry();
        for (uint256 i; i < s.length;) {
            uint8 b = uint8(s[i++]);
            if (b < 32 || b == 127) revert InvalidEntry();
            if (b < 128) continue;
            if (b < 0xc2 || b > 0xf4) revert InvalidEntry();
            uint256 end = i + (b < 0xe0 ? 1 : b < 0xf0 ? 2 : 3);
            if (end > s.length || (b == 0xe0 && s[i] < 0xa0) || (b == 0xed && s[i] >= 0xa0)
                || (b == 0xf0 && s[i] < 0x90) || (b == 0xf4 && s[i] >= 0x90)) revert InvalidEntry();
            while (i < end) if (uint8(s[i++]) >> 6 != 2) revert InvalidEntry();
        }
    }

    function _add(string memory key, string memory title, uint8 kind, uint8 scope,
        uint32 prerequisite, uint128 price, bool open) private returns (uint32 id)
    {
        id = ++count;
        idOf[key] = id;
        entries[id] = Entry(id, key, title, kind, scope, prerequisite, price, open, 1);
        emit Created(id, key, title, kind, scope, prerequisite, price, open);
    }

    function setTerms(uint32 id, uint128 price, bool open, uint32 expectedRevision) external onlyOwner {
        Entry storage e = entries[id];
        if (e.id == 0 || e.revision != expectedRevision || (e.price == price && e.open == open)) revert Changed();
        e.price = price;
        e.open = open;
        emit TermsChanged(id, price, open, ++e.revision);
    }

    function applicable(uint32 id, address player, uint256 farm) public view returns (bool) {
        if (id == 0 || id > count || player == address(0)) return false;
        if (entries[id].scope == 0) return farm == 0;
        IUnlockFarms farms = home.farms();
        if (!farms.ownedBy(player, farm)) return false;
        if (id > 3) return true;
        (,, uint8 climate) = home.propertyInfo(2, farms.designOf(farm));
        return climate == id;
    }

    function hasAccess(uint32 id, address player, uint256 farm) public view returns (bool) {
        if (!applicable(id, player, farm)) return false;
        if (id <= 3) return home.wildlife().habitat().repairedFarm(farm);
        return access[id][entries[id].scope == 0 ? uint160(player) : farm];
    }

    /// A gameplay module must pass its authenticated actor and the actual
    /// asset being used. A client-side visibility check cannot protect rewards.
    function requireAccess(string calldata key, address player, uint256 farm) external view {
        if (!hasAccess(idOf[key], player, farm)) revert Ineligible();
    }

    function purchase(uint32 id, uint256 farm, uint128 expectedPrice, uint32 expectedRevision) external nonReentrant {
        if (entries[id].price != expectedPrice || !_linked()) revert Changed();
        _unlock(id, msg.sender, farm, expectedRevision);
    }

    function grant(uint32 id, address player, uint256 farm, uint32 expectedRevision) external onlyOwner nonReentrant {
        _unlock(id, player, farm, expectedRevision);
    }

    function _unlock(uint32 id, address player, uint256 farm, uint32 revision) private {
        // The two entry points share validation. Only grant() can execute the free admin path.
        bool granted = msg.sig == this.grant.selector;
        Entry storage e = entries[id];
        if (!e.open || e.revision != revision) revert Changed();
        IUnlockGame game = home.admission();
        game.checkOpen(id <= 3 ? 6 : 4);
        if (!game.active(player) || !applicable(id, player, farm)
            || (e.prerequisite != 0 && !hasAccess(e.prerequisite, player, farm))) revert Ineligible();
        if (id <= 3) {
            home.wildlife().habitat().applyUnlock(farm, 0, 1);
        } else {
            uint256 subject = e.scope == 0 ? uint160(player) : farm;
            if (access[id][subject]) revert AlreadyUnlocked();
            access[id][subject] = true;
        }
        uint128 paid = granted ? 0 : e.price;
        if (paid != 0) home.currency().safeTransferFrom(player, home.shop(), paid);
        if (e.scope == 1) home.cropland().recordUnlock(farm);
        emit Unlocked(id, player, farm, msg.sender, paid, revision, granted);
    }
}

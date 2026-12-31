// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

// Replaced only in a deployment build, after deploying and verifying the
// unbound GameSessions gateway. An unconfigured public build trusts nobody.
address constant SESSION_GATEWAY = address(0);
address constant SESSION_FIXTURE = address(uint160(uint256(keccak256("BlockShire 005 local session fixture"))));

/// Used only at audited gameplay entry points. Admin, ERC token, module and
/// operator checks continue to use the immediate caller. Both the outer farm
/// selection and its inner delegatecall are constructed by GameSessions.
function sessionPlayer() view returns (address player) {
    address trusted = SESSION_GATEWAY == address(0) ? SESSION_FIXTURE : SESSION_GATEWAY;
    assembly ("memory-safe") {
        player := caller()
        if eq(player, trusted) { player := shr(96,calldataload(sub(calldatasize(),20))) }
    }
    if (SESSION_GATEWAY == address(0) && block.chainid != 31337) return msg.sender;
}

interface ISessionHome {
    function owner() external view returns (address);
    function farmRoster() external view returns (ISessionRoster);
    function farmGoods() external view returns (address);
    function items() external view returns (address);
}
interface ISessionRoster {
    function requireKey(address player, uint256 key) external view returns (uint256);
    function houseOf(address player, uint256 key) external view returns (uint256);
}

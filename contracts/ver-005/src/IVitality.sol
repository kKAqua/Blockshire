// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// The ledger lives at the immutable child of the world's own monetary policy.
/// Earlier fixtures that never bind a policy do not have a survival module.
interface IVitality {
    function work(address player, uint8 action, uint256 wear) external returns (uint256);
    function interrupt(address player, uint256 house) external;
}
interface IVitalLink { function village() external view returns (IVitality); }
interface IVitalCurrency { function monetary() external view returns (address); }

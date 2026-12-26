// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Groups follow Metadata.Collection. Signals carry identities only.
/// The receiver resolves the targets from the same round and checks the sender.
interface IMetadataNotification {
    function refresh(uint8 group, uint256 id) external;
}
interface IMetadataHome {
    function animalAppraisal() external view returns (IMetadataNotification);
    function characters() external view returns (address);
    function houses() external view returns (address);
    function farms() external view returns (address);
    function farmGoods() external view returns (address);
    function items() external view returns (address);
    function cropland() external view returns (address);
    function farmRoster() external view returns (address);
    function talentLogic() external view returns (address);
}
interface IMetadataRanch {
    function habitat() external view returns (address);
    function workshop() external view returns (address);
}
interface IMetadataRegistry {
    function talents() external view returns (address);
}
interface IMetadataPublisher {
    function publishMetadata(address token, uint256 id) external;
}

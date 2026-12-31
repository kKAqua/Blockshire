// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Only for the local player/relay integration. Checks both player suffixes.
contract RelayMock {
    address public immutable owner;
    address private immutable gateway;
    address private immutable player;
    uint256 public draws;

    constructor(address verifier, address wallet) {
        owner = msg.sender;
        gateway = verifier;
        player = wallet;
    }

    function farmRoster() external view returns (address) { return address(this); }

    function requireKey(address wallet, uint256 farm) external view returns (uint256) {
        require(wallet == player && farm == 7);
        return 0;
    }

    function atFarm(uint256 farm, bytes calldata action) external returns (bytes memory) {
        require(msg.sender == gateway && farm == 7 && address(bytes20(msg.data[msg.data.length - 20:])) == player);
        require(action.length == 56 && bytes4(action[:4]) == this.drawWater.selector);
        (bool ok, bytes memory result) = address(this).delegatecall(action);
        require(ok);
        return result;
    }

    function drawWater(uint256 tool) external {
        require(msg.sender == gateway && tool == 7002 + (draws % 2));
        require(address(bytes20(msg.data[36:])) == player);
        draws++;
    }
}

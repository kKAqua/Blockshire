// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FarmRoster} from "../src/FarmRoster.sol";
import {VillageEconomy} from "../src/VillageEconomy.sol";
import {MonetaryPolicy} from "../src/MonetaryPolicy.sol";

interface WalletVm {
    function warp(uint256 timestamp) external;
    function getCode(string calldata artifact) external view returns (bytes memory);
}

// Exercise the production roster hook and the actual ledger created by the policy.
// Only the identity, roster owner and unrelated farm dependencies are stand-ins.
contract WalletClockTest {
    WalletVm private constant vm = WalletVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    FarmRoster public farmRoster;
    MonetaryPolicy public monetary;
    function issuer() external view returns(address) { return address(this); }
    function homestead() external view returns(address) { return address(this); }
    function owner() external view returns(address) { return address(this); }
    function cropland() external view returns(address) { return address(this); }
    function animalAppraisal() external view returns(address) { return address(this); }
    function farmGoods() external view returns(address) { return address(this); }
    function items() external view returns(address) { return address(this); }
    function currency() external view returns(address) { return address(this); }
    function farmKey(address) external pure returns(uint256) { return type(uint256).max; }

    uint256 private notices;
    function equipped(address) external view returns (bool, uint256, uint256, uint256, bool, bool) {
        return (notices != 0, 0, 0, 0, false, false);
    }
    function refresh(uint8 group, uint256 id) external {
        require(msg.sender == address(farmRoster) && group == 0 && id == 0);
        ++notices;
    }

    function testEquippingStartsRealPolicyLedgerAndOnlyThatWallet() public {
        farmRoster = new FarmRoster(address(this), address(0), address(0));
        bytes memory init = abi.encodePacked(vm.getCode("MonetaryPolicy.sol:MonetaryPolicy"),
            abi.encode(address(this),address(this)));
        require(init.length <= 49152, "policy creation too large");
        address deployed;
        assembly ("memory-safe") { deployed := create(0,add(init,32),mload(init)) }
        require(deployed != address(0) && deployed.code.length <= 24576, "policy deployment failed");
        monetary = MonetaryPolicy(deployed);
        VillageEconomy village = monetary.village();
        require(address(village).code.length <= 24576 && village.staminaVersion() == 5);
        uint256 start = 1_800_000_000;
        vm.warp(start);
        farmRoster.checkpointCharacter(address(this), 0);
        vm.warp(start+900);
        farmRoster.checkpointCharacter(address(this), 0);
        require(notices == 1, "same character signaled twice");
        vm.warp(start+1800);
        (uint256 energy, uint256 food,,,,) = village.vitals(address(this));
        require(energy==8000 && food==9000, "one day awake");
        (energy, food,,,,) = village.vitals(address(0xbeef));
        require(energy==10000 && food==10000, "different wallet");
        village.work(address(this),0,0);
        (energy, food,,,,) = village.vitals(address(this));
        require(energy==7850 && food==8910, "charge planting once");

        // A real owner edit, without a roster callback or action by this wallet.
        (uint32[48] memory r,uint64 rev)=village.vitalityRules();
        vm.warp(start+3600);
        r[2]=180;
        r[40]=1000;
        r[41]=40;
        village.setVitalityRules(r,rev);
        vm.warp(start+5400);
        (energy,food,,,,)=village.vitals(address(this));
        require(energy==4850 && food==7410, "split at the admin block");
        (uint64 meal, uint64 rest,) = village.routineClock(address(this));
        require(meal == 5400 && rest == 5400, "owner edit reset awake time");
        (meal, rest,) = village.routineClock(address(0xbeef));
        require(meal == 0 && rest == 0, "unused wallet backdated");
        // At the third day the due rest adds 20% to work but food still uses the base cost.
        village.work(address(this),0,0);
        (energy,food,,,,)=village.vitals(address(this));
        require(energy==4670 && food==7320, "do not replay old time");
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {WorkshopFixture} from "../workshop/Workshop.t.sol";
import {AttributeRegistry} from "../../src/AttributeRegistry.sol";
import {TalentBook} from "../../src/TalentBook.sol";
import {TalentLogic} from "../../src/TalentLogic.sol";
import {Traits} from "../../src/Traits.sol";

contract TalentReadsTest is WorkshopFixture {
    function testSevenConditionalFieldsKeepIndependentPresenceAndHistory() public {
        _open();
        TalentBook book = reg.talents();
        TalentLogic logic = home.talentLogic();
        for (uint16 i; i < 7; ++i) {
            Traits.Effect effect = Traits.Effect(uint8(Traits.Effect.TropicalGrowth) + uint8(i));
            book.setRaceTalent(0, effect, 100 + i);
            book.setTalent(CHARACTER, 1, 0, effect, i % 2 == 0 ? 0 : 500 + i);
            book.setTalent(HOUSE, 1, 0, effect, 300 + i);
            book.setTalent(FARM, 1, 0, effect, 400 + i);
        }
        uint64 beforeClear = book.revision();
        for (uint8 i; i < 7; ++i) {
            book.clearTalent(CHARACTER, 1, 0, Traits.Effect(uint8(Traits.Effect.TropicalGrowth) + i));
        }

        uint256[7] memory current = logic.activeAt(ALICE, type(uint64).max);
        uint256[7] memory past = logic.activeAt(ALICE, beforeClear);
        uint256[7] memory initial = logic.activeAt(ALICE, 0);
        uint16[7] memory design = logic.specialAt(CHARACTER, 1, 0, beforeClear);
        for (uint256 i; i < 7; ++i) {
            uint256 selected = i % 2 == 0 ? 0 : 500 + i;
            assert(initial[i] == 0 && design[i] == selected);
            assert(past[i] == selected + 700 + 2 * i);
            assert(current[i] == 800 + 3 * i);
        }
    }

    function testZeroRevisionStillRejectsUnregisteredDesign() public {
        TalentLogic logic = home.talentLogic();
        vm.expectRevert(AttributeRegistry.UnknownDesign.selector);
        logic.specialAt(HOUSE, 1, 999, 0);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Bestiary} from "../../src/Bestiary.sol";

contract BestiaryTest {
    function testAllFifteenMeals() public pure {
        uint8[15] memory primary = [uint8(0), 1, 6, 15, 15, 7, 8, 9, 10, 10, 2, 12, 13, 14, 14];
        uint8[5] memory amounts = [uint8(5), 10, 15, 20, 25];
        for (uint8 i = 1; i <= 15; ++i) {
            Bestiary.Recipe memory f = Bestiary.recipe(i);
            assert(f.crop == primary[i - 1] && f.units == amounts[(i - 1) % 5]);
            if (i % 5 == 0) assert(f.extraUnits == 5 && f.extra == (i == 5 ? 14 : i == 10 ? 15 : 10));
            else assert(f.extraUnits == 0);
        }
    }

    function testEveryTierAndWeatherBoundary() public pure {
        for (uint8 r = 1; r <= 3; ++r) {
            uint256 step = r == 1 ? 10 : r == 2 ? 8 : 6;
            uint256[5] memory cuts = [step, step * 5, step * 15, step * 35, step * 70];
            for (uint8 i; i < 5; ++i) {
                assert(Bestiary.ceiling(r, cuts[i] - 1, 5, true, 0, false) == i);
                assert(Bestiary.ceiling(r, cuts[i], 5, true, 0, false) == i + 1);
                assert(Bestiary.ceiling(r, cuts[i], i, true, 0, false) == i);
            }
            assert(Bestiary.ceiling(r, 2000, 5, false, 0, true) == 4);
            assert(Bestiary.ceiling(r, 2000, 5, true, 1, false) == 5);
            assert(Bestiary.ceiling(r, 2000, 5, true, 2, false) == 4);
            assert(Bestiary.ceiling(r, 2000, 5, true, 3, true) == 5);
            assert(Bestiary.ceiling(r, 2000, 5, true, 4, true) == 3);
            assert(Bestiary.ceiling(r, 2000, 5, true, 5, true) == 3);
            assert(Bestiary.ceiling(r, 2000, 5, true, 6, true) == 2);
            assert(Bestiary.ceiling(r, 2000, 5, true, 11, true) == 2);
        }
    }

    function testFiveWeightDistributionsAndAllChanceBoundaries() public pure {
        uint8[5] memory weights = [uint8(54), 25, 12, 6, 3];

        uint16[5] memory windows = [uint16(900), 600, 450, 450, 450];
        uint16[5] memory chance = [uint16(8000), 5000, 3000, 2000, 1000];
        uint256 total;
        for (uint8 i = 1; i <= 5; ++i) {
            (uint16 window, uint16 prob,) = Bestiary.stats(i);
            assert(prob == chance[i - 1] && window == windows[i - 1]);
            total += weights[i - 1];
            uint256[6] memory counts;
            for (uint256 j; j < total; ++j) {
                ++counts[Bestiary.pick(j * 100 + 19, i)];
            }
            assert(counts[0] == 0);
            for (uint8 k = 1; k <= i; ++k) {
                assert(counts[k] == weights[k - 1]);
            }
            assert(Bestiary.pick(total * 100 + 20, i) == 0);
        }
    }

    function testFuzzNoIneligibleMonster(uint256 word, uint8 cap) public pure {
        cap %= 6;
        uint8 tier = Bestiary.pick(word, cap);
        assert(tier <= cap && (tier == 0) == (cap == 0 || word % 100 >= 20));
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Bestiary} from "../src/Bestiary.sol";

contract BestiaryTest {
    function testAllFifteenMeals() public pure {
        uint8[15] memory primary = [uint8(0), 1, 6, 15, 15, 7, 8, 9, 10, 10, 2, 12, 13, 14, 14];
        uint8[5] memory amounts = [uint8(5), 10, 15, 30, 50];
        for (uint8 i = 1; i <= 15; ++i) {
            Bestiary.Recipe memory f = Bestiary.recipe(i);
            assert(f.crop == primary[i - 1] && f.units == amounts[(i - 1) % 5]);
            if (i % 5 == 0) assert(f.extraUnits == 10 && f.extra == (i == 5 ? 14 : i == 10 ? 15 : 10));
            else assert(f.extraUnits == 0);
        }
    }

    function testEveryTierAndWeatherBoundary() public pure {
        assert(Bestiary.ceiling(9, 5, true, 0, true) == 0);
        assert(Bestiary.ceiling(10, 1, false, 11, true) == 1);
        assert(Bestiary.ceiling(50, 2, false, 11, true) == 2);
        assert(Bestiary.ceiling(200, 3, false, 2, true) == 3);
        assert(Bestiary.ceiling(500, 4, false, 1, true) == 4);
        assert(Bestiary.ceiling(2000, 5, false, 0, true) == 4);
        assert(Bestiary.ceiling(2000, 5, true, 0, true) == 5);
        assert(Bestiary.ceiling(2000, 5, true, 0, false) == 4);
        assert(Bestiary.ceiling(2000, 5, true, 1, true) == 4);
        assert(Bestiary.ceiling(2000, 5, true, 2, true) == 3);
        assert(Bestiary.ceiling(2000, 5, true, 3, true) == 2);
        assert(Bestiary.ceiling(2000, 1, true, 0, true) == 1);
    }

    function testFiveWeightDistributionsAndAllChanceBoundaries() public pure {
        uint8[5] memory weights = [uint8(60), 25, 10, 4, 1];
        uint16[5] memory bonuses = [uint16(300), 600, 1000, 1500, 2500];
        uint16[5] memory chance = [uint16(8000), 5000, 3000, 1500, 500];
        uint256 total;
        for (uint8 i = 1; i <= 5; ++i) {
            (uint16 window, uint16 prob, uint16 bonus,) = Bestiary.stats(i);
            assert(bonus == bonuses[i - 1] && prob == chance[i - 1] && window > 0);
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

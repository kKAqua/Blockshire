// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Equipment} from "./Equipment.sol";
import {IPlayTime} from "./GameTime.sol";

/// @notice The sole on-chain calendar for one round. No oracle or mutable clock.
/// @dev Calendar heights and legacy block-named fields are expressed in game ticks.
abstract contract WorldClock is Equipment {
    uint32 public constant BLOCKS_PER_DAY = 900;
    uint32 public constant REAL_HOUR_BLOCKS = 1_800;
    uint32 public constant REAL_DAY_BLOCKS = 43_200;
    uint32 public constant BLOCKS_PER_HALF_DAY = 450;
    uint32 public constant BLOCKS_PER_SEASON = 81_000;
    uint32 public constant BLOCKS_PER_YEAR = 324_000;
    uint256 public immutable epochBlock;

    constructor() {
        epochBlock = gameTick();
    }

    function gameTick() public view returns (uint256) {
        return IPlayTime(address(admission)).playTime();
    }

    enum Season {
        Spring,
        Summer,
        Autumn,
        Winter
    }
    enum Weather {
        Clear,
        Rain,
        Thunderstorm,
        Snow
    }

    struct Calendar {
        uint256 dayIndex; // zero-based, never resets
        uint256 year; // one-based
        uint16 dayOfYear; // 1..360
        Season season;
        uint8 dayOfSeason; // 1..90
        uint16 dayBlock; // 0..899
        bool night;
        uint8 phase; // 12 two-hour phases, phase 0 starts at dawn
        uint16 minuteOfDay; // displayed clock: 06:00 at dayBlock 0
    }

    error BeforeEpoch();
    error InvalidClimate();

    function calendarAt(uint256 height) public view returns (Calendar memory c) {
        if (height < epochBlock) revert BeforeEpoch();
        uint256 elapsed = height - epochBlock;
        c.dayIndex = elapsed / BLOCKS_PER_DAY;
        c.year = c.dayIndex / 360 + 1;
        uint256 day = c.dayIndex % 360;
        c.dayOfYear = uint16(day + 1);
        c.season = Season(day / 90);
        c.dayOfSeason = uint8(day % 90 + 1);
        c.dayBlock = uint16(elapsed % BLOCKS_PER_DAY);
        c.night = c.dayBlock >= BLOCKS_PER_HALF_DAY;
        c.phase = uint8(c.dayBlock / 75);
        c.minuteOfDay = uint16((360 + uint256(c.dayBlock) * 1440 / BLOCKS_PER_DAY) % 1440);
    }

    /// @notice Percent weights for mutually exclusive weather. Climate IDs are the registry values.
    function weatherWeights(Climate climate, Season season)
        public
        pure
        returns (uint8 clear, uint8 rain, uint8 thunder, uint8 snow)
    {
        if (climate == Climate.None) revert InvalidClimate();
        rain = 20;
        if (season == Season.Summer && climate != Climate.Highlands) thunder = 10;
        if (climate == Climate.Highlands) snow = 30;
        else if (climate == Climate.Plains && season == Season.Winter) snow = 25;
        clear = 100 - rain - thunder - snow;
    }

    /// @dev Deterministic, public calendar weather, not a source of random prizes.
    /// All farms of one climate share a daily forecast; switching wallets cannot reroll it.
    function weatherForDay(Climate climate, uint256 dayIndex) public view virtual returns (Weather) {
        Season season = Season(dayIndex % 360 / 90);
        (, uint8 rain, uint8 thunder, uint8 snow) = weatherWeights(climate, season);
        uint256 draw = uint256(keccak256(abi.encode(address(this), block.chainid, climate, dayIndex))) % 100;
        if (draw < rain) return Weather.Rain;
        if (draw < uint256(rain) + thunder) return Weather.Thunderstorm;
        if (draw < uint256(rain) + thunder + snow) return Weather.Snow;
        return Weather.Clear;
    }

    function worldAt(uint256 farmId, uint256 height)
        public
        view
        returns (Calendar memory calendar, Weather weather, bool clearedAfterRain)
    {
        Property memory farm = propertyInfo[Kind.Farm][farmId];
        if (farm.kind != Kind.Farm || farm.generation == 0) revert InvalidProperty();
        calendar = calendarAt(height);
        weather = weatherForDay(farm.climate, calendar.dayIndex);
        if (calendar.dayIndex != 0 && weather == Weather.Clear) {
            Weather previous = weatherForDay(farm.climate, calendar.dayIndex - 1);
            clearedAfterRain = previous == Weather.Rain || previous == Weather.Thunderstorm;
        }
    }

    function currentWorld(uint256 farmId) external view returns (Calendar memory, Weather, bool) {
        return worldAt(farmId, gameTick());
    }

    /// @notice Shared production rules; caller supplies the authoritative climate,
    /// adaptability and locked completion tick, never an IPFS or UI attribute.
    /// @dev Output rounding uses a separate domain from the mortality roll.
    function productionResult(
        Climate climate,
        uint8 suitability,
        uint256 finish,
        bytes32 key,
        uint256 baseUnits,
        bool neglected
    ) public view virtual returns (Weather weather, uint256 units, bool dead) {
        if (finish < epochBlock) revert BeforeEpoch();
        weather = weatherForDay(climate, (finish - epochBlock) / BLOCKS_PER_DAY);
        uint256 rate = 10_000;
        uint256 deathBps;
        if (weather == Weather.Rain) {
            rate = 12_000;
        } else if (weather == Weather.Thunderstorm) {
            rate = 7_000;
            deathBps = 500;
        } else if (weather == Weather.Snow) {
            if (climate == Climate.Highlands && suitability == 8) {
                rate = 12_000;
            } else {
                rate = climate == Climate.Plains ? 6_000 : 7_500;
                deathBps = climate == Climate.Plains ? 800 : 300;
            }
        }
        if (uint256(keccak256(abi.encode(key, uint8(0)))) % 10_000 < deathBps) return (weather, 0, true);
        if (neglected) rate = rate * 75 / 100;
        uint256 scaled = baseUnits * rate;
        units = scaled / 10_000;
        if (uint256(keccak256(abi.encode(key, uint8(1)))) % 10_000 < scaled % 10_000) ++units;
    }
}

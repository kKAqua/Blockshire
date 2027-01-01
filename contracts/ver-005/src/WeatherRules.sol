// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface IWeatherHome {
    function owner() external view returns (address);
    function gameTick() external view returns (uint256);
    function epochBlock() external view returns (uint256);
}

/// @notice Rules only change at dawn. Historical hydration and late harvests
/// must resolve against the weather that actually applied on the day in question.
abstract contract WeatherRules {
    struct Entry {
        uint64 day;
        uint32 value;
    }

    // Keys 0..6 are production modes. Climate * 4 + season + 8 is a weight table.
    mapping(uint256 => Entry[]) private history;
    uint64 public weatherRevision;

    error WeatherUnauthorized();
    error StaleWeather();
    error InvalidWeather();
    error InvalidClimate();

    event WeightsChanged(
        uint64 indexed revision, uint8 indexed climate, uint8 indexed season,
        uint64 effectiveDay, uint8 rain, uint8 thunder, uint8 snow
    );
    event ProductionRatesChanged(
        uint64 indexed revision, uint8 indexed mode, uint64 effectiveDay, uint16 yieldBps, uint16 deathBps
    );

    function _weatherHome() internal view virtual returns (address);

    function _queue(uint256 key, uint32 value, uint64 expected) private returns (uint64 day) {
        IWeatherHome farm = IWeatherHome(_weatherHome());
        if (msg.sender != farm.owner()) revert WeatherUnauthorized();
        if (expected != weatherRevision) revert StaleWeather();
        ++weatherRevision;
        uint256 dawn = (farm.gameTick() - farm.epochBlock()) / 900 + 1;
        if (dawn > type(uint64).max) revert InvalidWeather();
        day = uint64(dawn);
        Entry[] storage changes = history[key];
        uint256 n = changes.length;
        if (n > 0) {
            Entry storage last = changes[n - 1];
            // A pre-launch clock must never append a checkpoint out of order.
            if (last.day > day) revert InvalidWeather();
            if (last.day == day) {
                last.value = value;
                return day;
            }
        }
        changes.push(Entry(day, value));
    }

    // Constant cost for a current forecast, logarithmic for a historical lookup.
    function _read(uint256 key, uint256 day, uint32 fallbackValue) private view returns (uint32) {
        Entry[] storage changes = history[key];
        uint256 hi = changes.length;
        if (hi == 0) return fallbackValue;
        Entry storage latest = changes[--hi];
        if (latest.day <= day) return latest.value;
        uint256 lo;
        while (lo < hi) {
            uint256 mid = (hi + lo) / 2;
            if (changes[mid].day <= day) lo = mid + 1;
            else hi = mid;
        }
        return lo == 0 ? fallbackValue : changes[lo - 1].value;
    }

    function _weightKey(uint8 climate, uint8 season) private pure returns (uint256) {
        if (climate == 0 || climate > 3 || season > 3) revert InvalidWeather();
        unchecked { return 8 + climate * 4 + season; } // validated key in [12,23]
    }

    /// @notice Values are percentages; residual weight belongs to clear weather.
    /// Pass type(uint256).max to include queued changes in a preflight.
    function weights(uint8 climate, uint8 season, uint256 day)
        public view returns (uint8 rain, uint8 thunder, uint8 snow)
    {
        uint32 base = 20;
        if (season == 1 && climate != 3) base |= 10 << 8;
        if (climate == 3) base |= 30 << 16;
        else if (climate == 1 && season == 3) base |= 25 << 16;
        uint32 v = _read(_weightKey(climate, season), day, base);
        return (uint8(v), uint8(v >> 8), uint8(v >> 16));
    }

    function currentWeights(uint8 climate, uint8 season)
        external view returns (uint8 clear, uint8 rain, uint8 thunder, uint8 snow)
    {
        if (climate == 0) revert InvalidClimate();
        IWeatherHome farm = IWeatherHome(_weatherHome());
        (rain, thunder, snow) = weights(climate, season, (farm.gameTick() - farm.epochBlock()) / 900);
        unchecked { clear = 100 - rain - thunder - snow; } // setWeights checks the sum
    }

    function setWeights(uint8 climate, uint8 season, uint8 rain, uint8 thunder, uint8 snow, uint64 expected) external {
        if (uint256(rain) + thunder + snow > 100
            || (thunder > 0 && (season != 1 || climate == 3))
            || (snow > 0 && climate != 3 && !(climate == 1 && season == 3))) revert InvalidWeather();
        uint32 v = uint32(rain) | uint32(thunder) << 8 | uint32(snow) << 16;
        uint64 day = _queue(_weightKey(climate, season), v, expected);
        emit WeightsChanged(weatherRevision, climate, season, day, rain, thunder, snow);
    }

    /// @dev Use the home address as in the original deterministic weather draw.
    function weatherAt(uint8 climate, uint256 day) external view returns (uint8) {
        if (climate == 0) revert InvalidClimate();
        (uint8 rain, uint8 thunder, uint8 snow) = weights(climate, uint8(day % 360 / 90), day);
        uint256 draw = uint256(keccak256(abi.encode(_weatherHome(), block.chainid, climate, day))) % 100;
        // Weights have a validated sum <= 100.
        unchecked {
            if (draw < rain) return 1;
            if (draw < rain + thunder) return 2;
            if (draw < rain + thunder + snow) return 3;
        }
        return 0;
    }

    /// @notice Clear, rain, storm, plains snow, highland snow, adapted highland
    /// snow and the additional neglected yield multiplier, respectively.
    function productionRates(uint8 mode, uint256 day) public view returns (uint16 yieldBps, uint16 deathBps) {
        if (mode > 6) revert InvalidWeather();
        // One (deathBps, yieldBps) pair per mode, mode zero in the low word.
        uint32 base = uint32(uint256(0x1d4c00002ee0012c1d4c0320177001f41b5800002ee000002710) >> (uint256(mode) << 5));
        uint32 v = _read(mode, day, base);
        return (uint16(v), uint16(v >> 16));
    }

    function setProductionRates(uint8 mode, uint16 yieldBps, uint16 deathBps, uint64 expected) external {
        if (mode > 6 || yieldBps > 30_000 || deathBps > 10_000
            || (mode == 6 && (deathBps != 0 || yieldBps > 10_000))) revert InvalidWeather();
        uint64 day = _queue(mode, uint32(yieldBps) | uint32(deathBps) << 16, expected);
        emit ProductionRatesChanged(weatherRevision, mode, day, yieldBps, deathBps);
    }

    /// @dev Mortality and stochastic rounding retain their original distinct domains.
    function weatherOutcome(
        uint8 climate, uint8 suitability, uint8 weather, uint256 day, bytes32 key, uint256 baseUnits, bool neglected
    ) external view returns (uint256 units, bool dead) {
        uint8 mode = weather;
        if (weather == 3 && climate == 3) mode = suitability == 8 ? 5 : 4;
        (uint256 rate, uint16 deathBps) = productionRates(mode, day);
        if (uint256(keccak256(abi.encode(key, uint8(0)))) % 10_000 < deathBps) return (0, true);
        if (neglected) {
            (uint16 penalty,) = productionRates(6, day);
            rate = rate * penalty / 10_000;
        }
        uint256 scaled = baseUnits * rate;
        units = scaled / 10_000;
        if (uint256(keccak256(abi.encode(key, uint8(1)))) % 10_000 < scaled % 10_000) ++units;
    }
}

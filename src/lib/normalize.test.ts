import { describe, expect, it } from "vitest";

import {
  buildNormalizationStats,
  clamp01,
  inverseNormalizeValue,
  normalizeValue,
  normalizeWeatherRecord,
  percentile,
} from "./normalize";
import type { CleanDailyWeatherRecord } from "../types/weather";

describe("percentile", () => {
  it("calculates interpolated percentiles from finite values", () => {
    const values = [0, 10, 20, 30, 40];

    expect(percentile(values, 0.05)).toBe(2);
    expect(percentile(values, 0.95)).toBe(38);
  });

  it("ignores non-finite values and returns 0 for empty input", () => {
    expect(percentile([Number.NaN, Number.POSITIVE_INFINITY], 0.5)).toBe(0);
  });
});

describe("normalizeValue", () => {
  it("normalizes with the P5-P95 formula and clamps to 0-1", () => {
    const range = { p5: 10, p95: 30 };

    expect(normalizeValue(20, range)).toBe(0.5);
    expect(normalizeValue(0, range)).toBe(0);
    expect(normalizeValue(40, range)).toBe(1);
  });

  it("uses a safe fallback when P95 equals P5", () => {
    expect(normalizeValue(20, { p5: 10, p95: 10 })).toBe(0.5);
  });

  it("supports inverse normalization", () => {
    expect(inverseNormalizeValue(20, { p5: 10, p95: 30 })).toBe(0.5);
    expect(inverseNormalizeValue(30, { p5: 10, p95: 30 })).toBe(0);
  });
});

describe("clamp01", () => {
  it("keeps values inside the inclusive 0-1 range", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(0.25)).toBe(0.25);
    expect(clamp01(2)).toBe(1);
  });
});

describe("buildNormalizationStats", () => {
  it("builds P5 and P95 stats from cleaned weather records", () => {
    const records = [10, 20, 30, 40, 50].map((temperatureMean, index) =>
      cleanRecord({
        date: `2025-01-0${index + 1}`,
        temperatureMean,
      }),
    );

    const stats = buildNormalizationStats(records, ["temperatureMean"]);

    expect(stats.temperatureMean).toEqual({ p5: 12, p95: 48 });
  });

  it("uses log1p values for precipitation stats", () => {
    const records = [0, 1, 3].map((precipitationSum, index) =>
      cleanRecord({
        date: `2025-01-0${index + 1}`,
        precipitationSum,
      }),
    );

    const stats = buildNormalizationStats(records, ["logRain"]);

    expect(stats.logRain.p5).toBeCloseTo(Math.log1p(1) * 0.1);
    expect(stats.logRain.p95).toBeCloseTo(
      Math.log1p(1) * 0.1 + Math.log1p(3) * 0.9,
    );
  });
});

describe("normalizeWeatherRecord", () => {
  it("normalizes weather records and keeps derived ratios in range", () => {
    const records = [
      cleanRecord({
        date: "2025-01-01",
        temperatureMean: 10,
        precipitationSum: 0,
        rainIntensity: 0,
        pressureMslMean: 1000,
        cloudCoverMean: 0,
        rainStreak: 0,
      }),
      cleanRecord({
        date: "2025-01-02",
        temperatureMean: 20,
        precipitationSum: 3,
        rainIntensity: 2,
        pressureMslMean: 1020,
        cloudCoverMean: 150,
        rainStreak: 10,
      }),
    ];
    const stats = buildNormalizationStats(records);
    const normalized = normalizeWeatherRecord(records[1], stats);

    expect(normalized.date).toBe("2025-01-02");
    expect(normalized.temperatureMean).toBe(1);
    expect(normalized.logRain).toBe(1);
    expect(normalized.logRainIntensity).toBe(1);
    expect(normalized.lowPressure).toBe(0);
    expect(normalized.cloudCoverMean).toBe(1);
    expect(normalized.rainStreak).toBe(1);
  });
});

function cleanRecord(
  overrides: Partial<CleanDailyWeatherRecord> = {},
): CleanDailyWeatherRecord {
  return {
    date: "2025-01-01",
    year: 2025,
    month: 1,
    day: 1,
    temperatureMean: 20,
    temperatureMax: 24,
    temperatureMin: 16,
    apparentTemperatureMean: 21,
    relativeHumidityMean: 70,
    dewPointMean: 14,
    precipitationSum: 0,
    precipitationHours: 0,
    rainSum: 0,
    sunshineDuration: 3600,
    shortwaveRadiationSum: 12,
    windSpeedMean: 2,
    windSpeedMax: 4,
    windGustsMax: 6,
    pressureMslMean: 1010,
    cloudCoverMean: 40,
    sunshineHours: 1,
    dailyTempRange: 8,
    tempDelta1d: 0,
    pressureDelta1d: 0,
    humidityDelta1d: 0,
    windDelta1d: 0,
    rainIntensity: 0,
    rainStreak: 0,
    validity: "valid",
    missingFields: [],
    ...overrides,
  };
}

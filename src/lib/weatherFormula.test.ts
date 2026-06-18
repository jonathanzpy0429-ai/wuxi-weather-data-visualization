import { describe, expect, it } from "vitest";

import {
  calculateWeatherPersonalityScore,
  clampScore,
} from "./weatherFormula";
import type { CleanDailyWeatherRecord, NormalizedWeatherRecord } from "../types/weather";

describe("calculateWeatherPersonalityScore", () => {
  it("scores hot sunny weather as highly enthusiastic and less melancholic", () => {
    const scores = scoreFor({
      normalized: normalizedRecord({
        temperatureMean: 0.95,
        temperatureMax: 0.98,
        apparentTemperatureMean: 0.96,
        sunshineHours: 0.95,
        relativeHumidityMean: 0.35,
        logRain: 0,
        precipitationHours: 0,
        cloudCoverMean: 0.05,
        rainStreak: 0,
      }),
      clean: cleanRecord({
        temperatureMean: 34,
        relativeHumidityMean: 50,
        windSpeedMean: 2,
        precipitationSum: 0,
        sunshineHours: 10,
      }),
    });

    expect(scores.enthusiasm).toBeGreaterThan(90);
    expect(scores.melancholy).toBeLessThan(25);
    expect(scores.comfort).toBeLessThan(70);
  });

  it("scores rainy overcast weather as moist and melancholic", () => {
    const scores = scoreFor({
      normalized: normalizedRecord({
        sunshineHours: 0.05,
        relativeHumidityMean: 0.92,
        dewPointMean: 0.85,
        logRain: 0.8,
        precipitationHours: 0.75,
        cloudCoverMean: 0.95,
        rainStreak: 0.85,
        lowPressure: 0.8,
      }),
      clean: cleanRecord({
        temperatureMean: 18,
        relativeHumidityMean: 92,
        windSpeedMean: 2,
        precipitationSum: 18,
        sunshineHours: 0.5,
      }),
    });

    expect(scores.moisture).toBeGreaterThan(80);
    expect(scores.melancholy).toBeGreaterThan(80);
    expect(scores.enthusiasm).toBeLessThan(45);
  });

  it("scores strong rainfall and gusts as bursty", () => {
    const scores = scoreFor({
      normalized: normalizedRecord({
        logRainIntensity: 1,
        windGustsMax: 0.95,
        windSpeedMax: 0.8,
        tempDelta1d: 0.7,
        pressureDelta1d: 0.75,
      }),
      clean: cleanRecord(),
    });

    expect(scores.burstiness).toBeGreaterThan(85);
  });

  it("scores mild balanced weather as comfortable", () => {
    const scores = scoreFor({
      normalized: normalizedRecord({
        logRain: 0,
        sunshineHours: 0.55,
        relativeHumidityMean: 0.45,
        cloudCoverMean: 0.35,
      }),
      clean: cleanRecord({
        temperatureMean: 22,
        relativeHumidityMean: 55,
        windSpeedMean: 2,
        precipitationSum: 0,
        sunshineHours: 6,
      }),
    });

    expect(scores.comfort).toBeGreaterThan(90);
    expect(scores.burstiness).toBeLessThan(60);
  });

  it("scores large daily shifts as volatile", () => {
    const scores = scoreFor({
      normalized: normalizedRecord({
        dailyTempRange: 0.95,
        tempDelta1d: 0.9,
        pressureDelta1d: 0.85,
        humidityDelta1d: 0.8,
        windDelta1d: 0.75,
      }),
      clean: cleanRecord(),
    });

    expect(scores.volatility).toBeGreaterThan(85);
  });

  it("falls back safely when normalized fields are missing", () => {
    const scores = scoreFor({
      normalized: { date: "2025-01-01" },
      clean: {},
    });

    const numericScores = [
      scores.enthusiasm,
      scores.moisture,
      scores.volatility,
      scores.burstiness,
      scores.comfort,
      scores.melancholy,
    ];

    expect(numericScores.every((score) => Number.isFinite(score))).toBe(true);
    expect(scores.enthusiasm).toBe(50);
    expect(scores.moisture).toBe(50);
    expect(scores.volatility).toBe(50);
    expect(scores.burstiness).toBe(50);
    expect(scores.comfort).toBe(92.5);
    expect(scores.melancholy).toBe(50);
  });
});

describe("clampScore", () => {
  it("limits scores to the 0-100 range", () => {
    expect(clampScore(-10)).toBe(0);
    expect(clampScore(42)).toBe(42);
    expect(clampScore(110)).toBe(100);
    expect(clampScore(Number.NaN)).toBe(50);
  });
});

function scoreFor(input: {
  normalized: Partial<NormalizedWeatherRecord> & Pick<NormalizedWeatherRecord, "date">;
  clean: Partial<CleanDailyWeatherRecord>;
}) {
  return calculateWeatherPersonalityScore({
    normalized: input.normalized,
    clean: input.clean,
  });
}

function normalizedRecord(
  overrides: Partial<NormalizedWeatherRecord> = {},
): NormalizedWeatherRecord {
  return {
    date: "2025-01-01",
    temperatureMean: 0.5,
    temperatureMax: 0.5,
    apparentTemperatureMean: 0.5,
    relativeHumidityMean: 0.5,
    dewPointMean: 0.5,
    sunshineHours: 0.5,
    logRain: 0.5,
    precipitationHours: 0.5,
    dailyTempRange: 0.5,
    tempDelta1d: 0.5,
    pressureDelta1d: 0.5,
    humidityDelta1d: 0.5,
    windDelta1d: 0.5,
    logRainIntensity: 0.5,
    windSpeedMean: 0.5,
    windSpeedMax: 0.5,
    windGustsMax: 0.5,
    pressureMslMean: 0.5,
    lowPressure: 0.5,
    cloudCoverMean: 0.5,
    rainStreak: 0.5,
    ...overrides,
  };
}

function cleanRecord(
  overrides: Partial<CleanDailyWeatherRecord> = {},
): CleanDailyWeatherRecord {
  return {
    date: "2025-01-01",
    year: 2025,
    month: 1,
    day: 1,
    temperatureMean: 22,
    temperatureMax: 26,
    temperatureMin: 18,
    apparentTemperatureMean: 22,
    relativeHumidityMean: 55,
    dewPointMean: 12,
    precipitationSum: 0,
    precipitationHours: 0,
    rainSum: 0,
    sunshineDuration: 21600,
    shortwaveRadiationSum: 14,
    windSpeedMean: 2,
    windSpeedMax: 4,
    windGustsMax: 6,
    pressureMslMean: 1013,
    cloudCoverMean: 35,
    sunshineHours: 6,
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

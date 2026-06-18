import { describe, expect, it } from "vitest";

import {
  aggregateMonthlyPersonality,
  aggregateYearlyPersonality,
  analyzePersonalityTrends,
  buildTopTwoDimensionLabel,
  calculateDominantWeatherType,
  createDailyPersonalityResult,
} from "./aggregate";
import type {
  DailyPersonalityResult,
  WeatherPersonalityScoreValues,
} from "../types/personality";
import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
  RawDailyWeatherRecord,
} from "../types/weather";

describe("aggregateMonthlyPersonality", () => {
  it("aggregates valid daily scores into monthly averages", () => {
    const days = [
      dailyResult("2025-01-01", {
        enthusiasm: 80,
        moisture: 20,
        volatility: 10,
        burstiness: 5,
        comfort: 40,
        melancholy: 30,
      }),
      dailyResult("2025-01-02", {
        enthusiasm: 60,
        moisture: 40,
        volatility: 30,
        burstiness: 15,
        comfort: 50,
        melancholy: 20,
      }),
      dailyResult(
        "2025-02-01",
        {
          enthusiasm: 100,
          moisture: 100,
          volatility: 100,
          burstiness: 100,
          comfort: 100,
          melancholy: 100,
        },
        false,
      ),
      dailyResult("2025-02-02", {
        enthusiasm: 20,
        moisture: 70,
        volatility: 25,
        burstiness: 35,
        comfort: 60,
        melancholy: 50,
      }),
    ];

    const monthly = aggregateMonthlyPersonality(days);

    expect(monthly).toHaveLength(2);
    expect(monthly[0]).toMatchObject({
      year: 2025,
      month: 1,
      dayCount: 2,
      scores: {
        enthusiasm: 70,
        moisture: 30,
        volatility: 20,
        burstiness: 10,
        comfort: 45,
        melancholy: 25,
      },
    });
    expect(monthly[0].dominantType.primary).toBe("enthusiasm");
    expect(monthly[0].monthlyLabel).toBe("热情度-宜人度");
    expect(monthly[1].dayCount).toBe(1);
    expect(monthly[1].scores.moisture).toBe(70);
  });
});

describe("aggregateYearlyPersonality", () => {
  it("aggregates valid daily scores into yearly averages", () => {
    const yearly = aggregateYearlyPersonality([
      dailyResult("2024-12-31", {
        enthusiasm: 40,
        moisture: 60,
        volatility: 20,
        burstiness: 30,
        comfort: 50,
        melancholy: 70,
      }),
      dailyResult("2025-01-01", {
        enthusiasm: 80,
        moisture: 20,
        volatility: 10,
        burstiness: 5,
        comfort: 40,
        melancholy: 30,
      }),
      dailyResult("2025-07-01", {
        enthusiasm: 60,
        moisture: 40,
        volatility: 30,
        burstiness: 15,
        comfort: 50,
        melancholy: 20,
      }),
    ]);

    expect(yearly).toHaveLength(2);
    expect(yearly[0].year).toBe(2024);
    expect(yearly[0].scores.melancholy).toBe(70);
    expect(yearly[1]).toMatchObject({
      year: 2025,
      dayCount: 2,
      scores: {
        enthusiasm: 70,
        moisture: 30,
        volatility: 20,
        burstiness: 10,
        comfort: 45,
        melancholy: 25,
      },
      yearlyLabel: "热情度-宜人度",
    });
  });
});

describe("dominant weather type", () => {
  it("detects dual dominant dimensions when top scores are close", () => {
    const dominantType = calculateDominantWeatherType(
      scoreValues({
        enthusiasm: 80,
        moisture: 77,
        volatility: 30,
        burstiness: 20,
        comfort: 60,
        melancholy: 10,
      }),
    );

    expect(dominantType).toMatchObject({
      primary: "enthusiasm",
      secondary: "moisture",
      score: 80,
      gapToSecondary: 3,
      isDual: true,
      label: "热情度-湿润度",
    });
  });

  it("builds a top-two label independent of dual threshold", () => {
    expect(
      buildTopTwoDimensionLabel(
        scoreValues({
          enthusiasm: 10,
          moisture: 80,
          volatility: 20,
          burstiness: 60,
          comfort: 40,
          melancholy: 30,
        }),
      ),
    ).toBe("湿润度-爆发度");
  });
});

describe("analyzePersonalityTrends", () => {
  it("calculates trend slope, extremes, and largest turning points", () => {
    const yearly = aggregateYearlyPersonality([
      dailyResult("2023-01-01", {
        enthusiasm: 10,
        moisture: 50,
        volatility: 30,
        burstiness: 20,
        comfort: 40,
        melancholy: 60,
      }),
      dailyResult("2024-01-01", {
        enthusiasm: 20,
        moisture: 50,
        volatility: 30,
        burstiness: 20,
        comfort: 40,
        melancholy: 60,
      }),
      dailyResult("2025-01-01", {
        enthusiasm: 50,
        moisture: 50,
        volatility: 30,
        burstiness: 20,
        comfort: 40,
        melancholy: 60,
      }),
    ]);

    const trend = analyzePersonalityTrends(yearly);

    expect(trend.dimensions.enthusiasm).toMatchObject({
      direction: "rising",
      highestYear: 2025,
      lowestYear: 2023,
      turningPoint: {
        dimension: "enthusiasm",
        previousYear: 2024,
        year: 2025,
        from: 20,
        to: 50,
        change: 30,
      },
    });
    expect(trend.dimensions.enthusiasm.slope).toBe(20);
    expect(trend.dimensions.moisture.direction).toBe("stable");
    expect(trend.turningPoints[0]).toMatchObject({
      dimension: "enthusiasm",
      change: 30,
    });
  });
});

describe("createDailyPersonalityResult", () => {
  it("creates a full daily result with dominant type and validity", () => {
    const clean = cleanRecord("2025-01-01", { validity: "invalid" });
    const result = createDailyPersonalityResult({
      raw: rawRecord("2025-01-01"),
      clean,
      normalized: normalizedRecord("2025-01-01"),
      scores: {
        date: "2025-01-01",
        ...scoreValues({
          enthusiasm: 90,
          moisture: 20,
          volatility: 10,
          burstiness: 5,
          comfort: 50,
          melancholy: 30,
        }),
      },
    });

    expect(result.date).toBe("2025-01-01");
    expect(result.dominantType.primary).toBe("enthusiasm");
    expect(result.isValid).toBe(false);
  });
});

function dailyResult(
  date: string,
  scores: WeatherPersonalityScoreValues,
  isValid = true,
): DailyPersonalityResult {
  const clean = cleanRecord(date);

  return {
    date,
    year: clean.year,
    month: clean.month,
    day: clean.day,
    raw: rawRecord(date),
    clean,
    normalized: normalizedRecord(date),
    scores: {
      date,
      ...scores,
    },
    dominantType: calculateDominantWeatherType(scores),
    summary: "",
    isValid,
  };
}

function scoreValues(
  overrides: Partial<WeatherPersonalityScoreValues>,
): WeatherPersonalityScoreValues {
  return {
    enthusiasm: 0,
    moisture: 0,
    volatility: 0,
    burstiness: 0,
    comfort: 0,
    melancholy: 0,
    ...overrides,
  };
}

function rawRecord(date: string): RawDailyWeatherRecord {
  return {
    date,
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
  };
}

function cleanRecord(
  date: string,
  overrides: Partial<CleanDailyWeatherRecord> = {},
): CleanDailyWeatherRecord {
  const [year, month, day] = date.split("-").map(Number);

  return {
    date,
    year,
    month,
    day,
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

function normalizedRecord(date: string): NormalizedWeatherRecord {
  return {
    date,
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
  };
}

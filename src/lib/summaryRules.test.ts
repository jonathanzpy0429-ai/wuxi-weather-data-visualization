import { describe, expect, it } from "vitest";

import {
  applyDailySummaries,
  applyYearlyTrendSummaries,
  generateDailyPersonalitySummary,
  generateLongTermTrendSummary,
} from "./summaryRules";
import { analyzePersonalityTrends } from "./aggregate";
import type {
  DailyPersonalityResult,
  WeatherPersonalityScore,
  YearlyPersonalitySummary,
} from "../types/personality";
import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
  RawDailyWeatherRecord,
} from "../types/weather";

describe("generateDailyPersonalitySummary", () => {
  it("describes hot and moist weather as muggy", () => {
    const summary = generateDailyPersonalitySummary({
      date: "2025-07-12",
      scores: scores({
        enthusiasm: 82,
        moisture: 78,
        comfort: 38,
      }),
      clean: clean({
        temperatureMean: 33,
        relativeHumidityMean: 82,
        sunshineHours: 6,
        cloudCoverMean: 40,
      }),
      dominantLabel: "热情度-湿润度",
    });

    expect(summary).toContain("闷热感较强");
    expect(summary).not.toContain("2025-07-12 专属");
  });

  it("describes high melancholy and low sunshine as gloomy", () => {
    const summary = generateDailyPersonalitySummary({
      date: "2025-02-01",
      scores: scores({
        melancholy: 85,
        moisture: 72,
      }),
      clean: clean({
        sunshineHours: 1,
        cloudCoverMean: 88,
      }),
      dominantLabel: "忧郁度",
    });

    expect(summary).toContain("阴沉压抑");
  });

  it("describes high comfort and low volatility as stable and comfortable", () => {
    const summary = generateDailyPersonalitySummary({
      date: "2025-04-18",
      scores: scores({
        comfort: 86,
        volatility: 22,
      }),
      clean: clean(),
      dominantLabel: "宜人度",
    });

    expect(summary).toContain("稳定舒适");
  });

  it("describes high burstiness as obvious abrupt weather", () => {
    const summary = generateDailyPersonalitySummary({
      date: "2025-06-20",
      scores: scores({
        burstiness: 92,
      }),
      clean: clean({
        precipitationSum: 45,
        windGustsMax: 18,
      }),
      dominantLabel: "爆发度",
    });

    expect(summary).toContain("突发性降水或强风特征明显");
  });

  it("always returns a non-empty fallback summary", () => {
    const summary = generateDailyPersonalitySummary({
      date: "2025-01-01",
      scores: scores({
        enthusiasm: 55,
      }),
      clean: clean({
        sunshineHours: 3,
      }),
      dominantLabel: "热情度",
    });

    expect(summary.length).toBeGreaterThan(0);
    expect(summary).toContain("热情度");
  });

  it("formats fallback summary numbers to one decimal place", () => {
    const summary = generateDailyPersonalitySummary({
      date: "2025-03-02",
      scores: scores({
        enthusiasm: 65.18332399052672,
      }),
      clean: clean({
        precipitationSum: 0.24,
      }),
      dominantLabel: "热情度-宜人度",
    });

    expect(summary).toContain("0.2mm");
    expect(summary).toContain("分数为 65.2");
  });
});

describe("generateLongTermTrendSummary", () => {
  it("summarizes rising, falling, and stable trend directions", () => {
    const yearly = [
      yearlySummary(2023, { enthusiasm: 30, moisture: 70, comfort: 50 }),
      yearlySummary(2024, { enthusiasm: 50, moisture: 60, comfort: 50 }),
      yearlySummary(2025, { enthusiasm: 70, moisture: 50, comfort: 50 }),
    ];
    const trend = analyzePersonalityTrends(yearly);

    expect(generateLongTermTrendSummary(yearly, trend, "enthusiasm")).toContain(
      "整体上升",
    );
    expect(generateLongTermTrendSummary(yearly, trend, "moisture")).toContain(
      "整体下降",
    );
    expect(generateLongTermTrendSummary(yearly, trend, "comfort")).toContain(
      "整体稳定",
    );
  });
});

describe("summary application helpers", () => {
  it("applies daily and yearly summaries without changing scores", () => {
    const daily = [dailyResult("2025-01-01")];
    const withDailySummaries = applyDailySummaries(daily);
    const yearly = [
      yearlySummary(2024, { enthusiasm: 40 }),
      yearlySummary(2025, { enthusiasm: 60 }),
    ];
    const trend = analyzePersonalityTrends(yearly);
    const withYearlySummaries = applyYearlyTrendSummaries(yearly, trend);

    expect(withDailySummaries[0].summary).not.toBe("");
    expect(withDailySummaries[0].scores).toBe(daily[0].scores);
    expect(withYearlySummaries[0].trendSummary).not.toBe("");
    expect(withYearlySummaries[1].trendSummary).toContain("2025");
  });
});

function scores(
  overrides: Partial<WeatherPersonalityScore> = {},
): WeatherPersonalityScore {
  return {
    date: "2025-01-01",
    enthusiasm: 50,
    moisture: 50,
    volatility: 50,
    burstiness: 50,
    comfort: 50,
    melancholy: 50,
    ...overrides,
  };
}

function clean(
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

function yearlySummary(
  year: number,
  overrides: Partial<YearlyPersonalitySummary["scores"]> = {},
): YearlyPersonalitySummary {
  const summaryScores = {
    enthusiasm: 50,
    moisture: 50,
    volatility: 50,
    burstiness: 50,
    comfort: 50,
    melancholy: 50,
    ...overrides,
  };

  return {
    year,
    dayCount: 365,
    scores: summaryScores,
    dominantType: {
      primary: "enthusiasm",
      secondary: null,
      score: summaryScores.enthusiasm,
      gapToSecondary: 10,
      isDual: false,
      label: "热情度",
    },
    yearlyLabel: "热情度-宜人度",
    trendSummary: "",
  };
}

function dailyResult(date: string): DailyPersonalityResult {
  const cleanRecord = clean({ date });

  return {
    date,
    year: cleanRecord.year,
    month: cleanRecord.month,
    day: cleanRecord.day,
    raw: raw(date),
    clean: cleanRecord,
    normalized: normalized(date),
    scores: scores({ date, comfort: 80, volatility: 20 }),
    dominantType: {
      primary: "comfort",
      secondary: null,
      score: 80,
      gapToSecondary: 20,
      isDual: false,
      label: "宜人度",
    },
    summary: "",
    isValid: true,
  };
}

function raw(date: string): RawDailyWeatherRecord {
  return {
    date,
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
  };
}

function normalized(date: string): NormalizedWeatherRecord {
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

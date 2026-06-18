import { afterEach, describe, expect, it, vi } from "vitest";

import type { RawDailyWeatherRecord } from "../types/weather";
import {
  buildMockWeatherPersonalityDataset,
  buildWeatherPersonalityDataset,
  extractRawDailyWeatherRecords,
  loadWeatherPersonalityDataset,
} from "./weatherPipeline";

describe("buildWeatherPersonalityDataset", () => {
  it("runs the full real-data processing pipeline", () => {
    const dataset = buildWeatherPersonalityDataset([
      rawRecord("2025-01-01", {
        temperatureMean: 4,
        temperatureMax: 8,
        temperatureMin: 1,
        apparentTemperatureMean: 2,
        relativeHumidityMean: 75,
        dewPointMean: 0,
        precipitationSum: 0,
        precipitationHours: 0,
        rainSum: 0,
        sunshineDuration: 3600,
        windSpeedMean: 2,
        windSpeedMax: 4,
        windGustsMax: 7,
        pressureMslMean: 1020,
        cloudCoverMean: 60,
      }),
      rawRecord("2025-01-02", {
        temperatureMean: 10,
        temperatureMax: 15,
        temperatureMin: 6,
        apparentTemperatureMean: 9,
        relativeHumidityMean: 60,
        dewPointMean: 3,
        precipitationSum: 1,
        precipitationHours: 2,
        rainSum: 1,
        sunshineDuration: 7200,
        windSpeedMean: 3,
        windSpeedMax: 6,
        windGustsMax: 10,
        pressureMslMean: 1014,
        cloudCoverMean: 40,
      }),
      rawRecord("2025-02-01", {
        temperatureMean: 22,
        temperatureMax: 27,
        temperatureMin: 17,
        apparentTemperatureMean: 23,
        relativeHumidityMean: 52,
        dewPointMean: 12,
        precipitationSum: 4,
        precipitationHours: 4,
        rainSum: 4,
        sunshineDuration: 21600,
        windSpeedMean: 2,
        windSpeedMax: 5,
        windGustsMax: 9,
        pressureMslMean: 1008,
        cloudCoverMean: 25,
      }),
    ]);

    expect(dataset.source).toBe("real");
    expect(dataset.rawRecordCount).toBe(3);
    expect(dataset.daily).toHaveLength(32);
    expect(dataset.monthly).toHaveLength(2);
    expect(dataset.yearly).toHaveLength(1);
    expect(dataset.availableYears).toEqual([2025]);
    expect(dataset.trendAnalysis.dimensions.enthusiasm.direction).toBe("stable");
    expect(
      dataset.daily.every((day) =>
        [
          day.scores.enthusiasm,
          day.scores.moisture,
          day.scores.volatility,
          day.scores.burstiness,
          day.scores.comfort,
          day.scores.melancholy,
        ].every((score) => score >= 0 && score <= 100),
      ),
    ).toBe(true);
  });
});

describe("extractRawDailyWeatherRecords", () => {
  it("accepts either records[] payloads or raw arrays", () => {
    const records = [rawRecord("2025-01-01")];

    expect(extractRawDailyWeatherRecords({ records })).toBe(records);
    expect(extractRawDailyWeatherRecords(records)).toBe(records);
  });

  it("rejects unsupported JSON shapes", () => {
    expect(() => extractRawDailyWeatherRecords({ daily: [] })).toThrow(
      "records",
    );
  });
});

describe("loadWeatherPersonalityDataset", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to mock data when the local JSON is missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 404,
      })),
    );

    const dataset = await loadWeatherPersonalityDataset("/missing.json");

    expect(dataset.source).toBe("mock");
    expect(dataset.message).toContain("mock");
    expect(dataset.daily.length).toBeGreaterThan(0);
  });

  it("loads and processes real JSON payloads when available", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          records: [
            rawRecord("2025-01-01"),
            rawRecord("2025-01-02", {
              temperatureMean: 18,
              temperatureMax: 24,
              temperatureMin: 12,
              precipitationSum: 3,
              precipitationHours: 2,
              rainSum: 3,
            }),
          ],
        }),
      })),
    );

    const dataset = await loadWeatherPersonalityDataset("/weather.json");

    expect(dataset.source).toBe("real");
    expect(dataset.rawRecordCount).toBe(2);
    expect(dataset.daily).toHaveLength(2);
  });
});

describe("buildMockWeatherPersonalityDataset", () => {
  it("keeps mock data available as a fallback dataset", () => {
    const dataset = buildMockWeatherPersonalityDataset();

    expect(dataset.source).toBe("mock");
    expect(dataset.daily.length).toBeGreaterThan(0);
    expect(dataset.monthly.length).toBeGreaterThan(0);
    expect(dataset.yearly.length).toBeGreaterThan(0);
  });
});

function rawRecord(
  date: string,
  overrides: Partial<RawDailyWeatherRecord> = {},
): RawDailyWeatherRecord {
  return {
    date,
    temperatureMean: 12,
    temperatureMax: 16,
    temperatureMin: 8,
    apparentTemperatureMean: 11,
    relativeHumidityMean: 65,
    dewPointMean: 6,
    precipitationSum: 0,
    precipitationHours: 0,
    rainSum: 0,
    sunshineDuration: 10800,
    shortwaveRadiationSum: 12,
    windSpeedMean: 2,
    windSpeedMax: 4,
    windGustsMax: 6,
    pressureMslMean: 1015,
    cloudCoverMean: 45,
    ...overrides,
  };
}

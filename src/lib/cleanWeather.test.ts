import { describe, expect, it } from "vitest";

import {
  cleanDailyWeatherRecords,
  normalizeWeatherDate,
} from "./cleanWeather";
import type { RawDailyWeatherRecord } from "../types/weather";

describe("normalizeWeatherDate", () => {
  it("normalizes slash and non-padded dates to YYYY-MM-DD", () => {
    expect(normalizeWeatherDate("2025/1/2")).toBe("2025-01-02");
  });
});

describe("cleanDailyWeatherRecords", () => {
  it("interpolates missing numeric fields and derives daily changes", () => {
    const cleanRecords = cleanDailyWeatherRecords([
      rawRecord({
        date: "2025-01-01",
        temperatureMean: 10,
        pressureMslMean: 1000,
        relativeHumidityMean: 60,
        windSpeedMean: 2,
        precipitationSum: 0,
        precipitationHours: 0,
        rainSum: 0,
      }),
      rawRecord({
        date: "2025-01-02",
        temperatureMean: null,
        pressureMslMean: null,
        relativeHumidityMean: null,
        windSpeedMean: null,
        temperatureMax: 15,
        temperatureMin: 9,
        precipitationSum: 2,
        precipitationHours: 2,
        rainSum: 2,
        sunshineDuration: 7200,
      }),
      rawRecord({
        date: "2025-01-03",
        temperatureMean: 14,
        pressureMslMean: 1004,
        relativeHumidityMean: 64,
        windSpeedMean: 4,
        precipitationSum: 3,
        precipitationHours: 3,
        rainSum: 3,
      }),
    ]);

    expect(cleanRecords).toHaveLength(3);
    expect(cleanRecords[1].validity).toBe("interpolated");
    expect(cleanRecords[1].temperatureMean).toBe(12);
    expect(cleanRecords[1].pressureMslMean).toBe(1002);
    expect(cleanRecords[1].relativeHumidityMean).toBe(62);
    expect(cleanRecords[1].windSpeedMean).toBe(3);
    expect(cleanRecords[1].dailyTempRange).toBe(6);
    expect(cleanRecords[1].sunshineHours).toBe(2);
    expect(cleanRecords[1].tempDelta1d).toBe(2);
    expect(cleanRecords[1].pressureDelta1d).toBe(2);
    expect(cleanRecords[1].humidityDelta1d).toBe(2);
    expect(cleanRecords[1].windDelta1d).toBe(1);
    expect(cleanRecords[1].rainIntensity).toBe(1);
    expect(cleanRecords[1].rainStreak).toBe(1);
    expect(cleanRecords[2].rainStreak).toBe(2);
  });

  it("fills missing calendar dates before deriving records", () => {
    const cleanRecords = cleanDailyWeatherRecords([
      rawRecord({
        date: "2025-01-01",
        temperatureMean: 10,
        temperatureMax: 12,
        temperatureMin: 8,
      }),
      rawRecord({
        date: "2025-01-03",
        temperatureMean: 14,
        temperatureMax: 16,
        temperatureMin: 10,
      }),
    ]);

    expect(cleanRecords.map((record) => record.date)).toEqual([
      "2025-01-01",
      "2025-01-02",
      "2025-01-03",
    ]);
    expect(cleanRecords[1].validity).toBe("interpolated");
    expect(cleanRecords[1].temperatureMean).toBe(12);
    expect(cleanRecords[1].temperatureMax).toBe(14);
    expect(cleanRecords[1].temperatureMin).toBe(9);
  });

  it("uses same-month median when interpolation is not available", () => {
    const cleanRecords = cleanDailyWeatherRecords(
      [
        rawRecord({
          date: "2025-01-01",
          temperatureMean: null,
        }),
        rawRecord({
          date: "2025-01-10",
          temperatureMean: 10,
        }),
        rawRecord({
          date: "2025-01-11",
          temperatureMean: 20,
        }),
      ],
      { fillDateGaps: false },
    );

    expect(cleanRecords[0].validity).toBe("interpolated");
    expect(cleanRecords[0].temperatureMean).toBe(15);
  });

  it("marks records invalid when a required field cannot be resolved", () => {
    const recordWithMissingProperty = rawRecord({
      date: "2025-01-01",
    }) as Partial<RawDailyWeatherRecord>;
    delete recordWithMissingProperty.temperatureMean;

    const cleanRecords = cleanDailyWeatherRecords(
      [recordWithMissingProperty as RawDailyWeatherRecord],
      { fillDateGaps: false },
    );

    expect(cleanRecords[0].validity).toBe("invalid");
    expect(cleanRecords[0].missingFields).toContain("temperatureMean");
  });
});

function rawRecord(
  overrides: Partial<RawDailyWeatherRecord> = {},
): RawDailyWeatherRecord {
  return {
    date: "2025-01-01",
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
    ...overrides,
  };
}

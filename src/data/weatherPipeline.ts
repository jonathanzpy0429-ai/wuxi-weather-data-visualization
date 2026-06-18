import {
  aggregateMonthlyPersonality,
  aggregateYearlyPersonality,
  analyzePersonalityTrends,
  createDailyPersonalityResult,
} from "../lib/aggregate";
import { cleanDailyWeatherRecords } from "../lib/cleanWeather";
import {
  buildNormalizationStats,
  normalizeWeatherRecord,
} from "../lib/normalize";
import {
  applyDailySummaries,
  applyYearlyTrendSummaries,
} from "../lib/summaryRules";
import { calculateWeatherPersonalityScore } from "../lib/weatherFormula";
import type {
  DailyPersonalityResult,
  MonthlyPersonalitySummary,
  PersonalityTrendAnalysis,
  YearlyPersonalitySummary,
} from "../types/personality";
import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
  RawDailyWeatherRecord,
} from "../types/weather";
import {
  DEFAULT_MOCK_DATE,
  DEFAULT_MOCK_YEAR,
  MOCK_DAILY_PERSONALITY_RESULTS,
  MOCK_YEARS,
} from "./mockPersonality";

export const RAW_WEATHER_DATA_URL = "/data/wuxi_weather_raw_daily.json";

export type WeatherDatasetSource = "real" | "mock";

export interface WeatherPersonalityDataset {
  source: WeatherDatasetSource;
  sourceLabel: string;
  daily: DailyPersonalityResult[];
  monthly: MonthlyPersonalitySummary[];
  yearly: YearlyPersonalitySummary[];
  trendAnalysis: PersonalityTrendAnalysis;
  availableYears: number[];
  defaultYear: number;
  defaultDate: string;
  rawRecordCount: number;
  invalidRecordCount: number;
  message: string;
}

interface RawWeatherDatasetPayload {
  records?: RawDailyWeatherRecord[];
}

export function buildWeatherPersonalityDataset(
  rawRecords: readonly RawDailyWeatherRecord[],
  sourceLabel = "Open-Meteo Historical Weather API",
): WeatherPersonalityDataset {
  const cleanRecords = cleanDailyWeatherRecords(rawRecords);
  const validCleanRecords = cleanRecords.filter(
    (record) => record.validity !== "invalid",
  );

  if (validCleanRecords.length === 0) {
    throw new Error("No valid weather records remained after cleaning");
  }

  const stats = buildNormalizationStats(validCleanRecords);
  const rawRecordsByDate = new Map(
    rawRecords.map((record) => [record.date, record]),
  );
  const dailyWithoutSummaries = validCleanRecords.map((cleanRecord) => {
    const normalized = normalizeWeatherRecord(cleanRecord, stats);
    const scores = calculateWeatherPersonalityScore({
      clean: cleanRecord,
      normalized,
    });

    return createDailyPersonalityResult({
      raw: rawRecordsByDate.get(cleanRecord.date) ?? rawFromClean(cleanRecord),
      clean: cleanRecord,
      normalized,
      scores,
    });
  });
  const daily = applyDailySummaries(dailyWithoutSummaries);
  const monthly = aggregateMonthlyPersonality(daily);
  const yearlyWithoutSummaries = aggregateYearlyPersonality(daily);
  const trendAnalysis = analyzePersonalityTrends(yearlyWithoutSummaries);
  const yearly = applyYearlyTrendSummaries(yearlyWithoutSummaries, trendAnalysis);
  const availableYears = getAvailableYears(daily);

  return {
    source: "real",
    sourceLabel,
    daily,
    monthly,
    yearly,
    trendAnalysis,
    availableYears,
    defaultYear: availableYears.at(-1) ?? daily[0].year,
    defaultDate: daily.at(-1)?.date ?? daily[0].date,
    rawRecordCount: rawRecords.length,
    invalidRecordCount: cleanRecords.length - validCleanRecords.length,
    message: `已从本地 JSON 读取 ${rawRecords.length} 条原始天气记录，并完成真实数据管线处理。`,
  };
}

export function buildMockWeatherPersonalityDataset(
  message = "未找到真实天气 JSON，当前使用 mock 数据 fallback。",
): WeatherPersonalityDataset {
  const daily = MOCK_DAILY_PERSONALITY_RESULTS;
  const monthly = aggregateMonthlyPersonality(daily);
  const yearlyWithoutSummaries = aggregateYearlyPersonality(daily);
  const trendAnalysis = analyzePersonalityTrends(yearlyWithoutSummaries);
  const yearly = applyYearlyTrendSummaries(yearlyWithoutSummaries, trendAnalysis);

  return {
    source: "mock",
    sourceLabel: "Mock fallback",
    daily,
    monthly,
    yearly,
    trendAnalysis,
    availableYears: [...MOCK_YEARS],
    defaultYear: DEFAULT_MOCK_YEAR,
    defaultDate: DEFAULT_MOCK_DATE,
    rawRecordCount: 0,
    invalidRecordCount: 0,
    message,
  };
}

export async function loadWeatherPersonalityDataset(
  dataUrl = RAW_WEATHER_DATA_URL,
): Promise<WeatherPersonalityDataset> {
  try {
    const response = await fetch(dataUrl, {
      cache: "no-cache",
    });

    if (!response.ok) {
      return buildMockWeatherPersonalityDataset(
        `未找到真实天气数据文件 ${dataUrl}，当前使用 mock 数据 fallback。请运行 npm run fetch:weather 生成本地 JSON。`,
      );
    }

    const payload = (await response.json()) as unknown;
    const rawRecords = extractRawDailyWeatherRecords(payload);

    return buildWeatherPersonalityDataset(rawRecords);
  } catch (error) {
    return buildMockWeatherPersonalityDataset(
      `真实天气数据加载失败，当前使用 mock 数据 fallback。${getErrorMessage(error)}`,
    );
  }
}

export function extractRawDailyWeatherRecords(
  payload: unknown,
): RawDailyWeatherRecord[] {
  if (Array.isArray(payload)) {
    return payload as RawDailyWeatherRecord[];
  }

  if (isRawWeatherDatasetPayload(payload) && Array.isArray(payload.records)) {
    return payload.records;
  }

  throw new Error("Weather JSON must be an array or an object with records[]");
}

function getAvailableYears(days: readonly DailyPersonalityResult[]): number[] {
  return Array.from(new Set(days.map((day) => day.year))).sort(
    (left, right) => left - right,
  );
}

function rawFromClean(record: CleanDailyWeatherRecord): RawDailyWeatherRecord {
  return {
    date: record.date,
    temperatureMean: record.temperatureMean,
    temperatureMax: record.temperatureMax,
    temperatureMin: record.temperatureMin,
    apparentTemperatureMean: record.apparentTemperatureMean,
    relativeHumidityMean: record.relativeHumidityMean,
    dewPointMean: record.dewPointMean,
    precipitationSum: record.precipitationSum,
    precipitationHours: record.precipitationHours,
    rainSum: record.rainSum,
    sunshineDuration: record.sunshineDuration,
    shortwaveRadiationSum: record.shortwaveRadiationSum,
    windSpeedMean: record.windSpeedMean,
    windSpeedMax: record.windSpeedMax,
    windGustsMax: record.windGustsMax,
    pressureMslMean: record.pressureMslMean,
    cloudCoverMean: record.cloudCoverMean,
  };
}

function isRawWeatherDatasetPayload(
  payload: unknown,
): payload is RawWeatherDatasetPayload {
  return typeof payload === "object" && payload !== null && "records" in payload;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export type { NormalizedWeatherRecord };

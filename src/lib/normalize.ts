import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
} from "../types/weather";

export interface NormalizationRange {
  p5: number;
  p95: number;
}

export type NormalizationStats = Record<string, NormalizationRange>;

export type NormalizationMetric =
  | keyof Omit<NormalizedWeatherRecord, "date">
  | "precipitationSum"
  | "rainIntensity";

type MetricReader = (record: CleanDailyWeatherRecord) => number;

const NORMALIZATION_METRICS: Record<NormalizationMetric, MetricReader> = {
  temperatureMean: (record) => record.temperatureMean,
  temperatureMax: (record) => record.temperatureMax,
  apparentTemperatureMean: (record) => record.apparentTemperatureMean,
  relativeHumidityMean: (record) => record.relativeHumidityMean,
  dewPointMean: (record) => record.dewPointMean,
  sunshineHours: (record) => record.sunshineHours,
  precipitationSum: (record) => record.precipitationSum,
  logRain: (record) => Math.log1p(Math.max(0, record.precipitationSum)),
  precipitationHours: (record) => record.precipitationHours / 24,
  dailyTempRange: (record) => record.dailyTempRange,
  tempDelta1d: (record) => record.tempDelta1d,
  pressureDelta1d: (record) => record.pressureDelta1d,
  humidityDelta1d: (record) => record.humidityDelta1d,
  windDelta1d: (record) => record.windDelta1d,
  rainIntensity: (record) => record.rainIntensity,
  logRainIntensity: (record) => Math.log1p(Math.max(0, record.rainIntensity)),
  windSpeedMean: (record) => record.windSpeedMean,
  windSpeedMax: (record) => record.windSpeedMax,
  windGustsMax: (record) => record.windGustsMax,
  pressureMslMean: (record) => record.pressureMslMean,
  lowPressure: (record) => record.pressureMslMean,
  cloudCoverMean: (record) => record.cloudCoverMean / 100,
  rainStreak: (record) => record.rainStreak,
};

export const DEFAULT_FLAT_RANGE_VALUE = 0.5;

export function buildNormalizationStats(
  records: readonly CleanDailyWeatherRecord[],
  metrics: readonly NormalizationMetric[] = Object.keys(
    NORMALIZATION_METRICS,
  ) as NormalizationMetric[],
): NormalizationStats {
  const stats: NormalizationStats = {};

  for (const metric of metrics) {
    const values = records
      .map((record) => NORMALIZATION_METRICS[metric](record))
      .filter(isFiniteNumber);

    stats[metric] = {
      p5: percentile(values, 0.05),
      p95: percentile(values, 0.95),
    };
  }

  return stats;
}

export function normalizeWeatherRecord(
  record: CleanDailyWeatherRecord,
  stats: NormalizationStats,
): NormalizedWeatherRecord {
  return {
    date: record.date,
    temperatureMean: normalizeMetricValue(record.temperatureMean, stats, "temperatureMean"),
    temperatureMax: normalizeMetricValue(record.temperatureMax, stats, "temperatureMax"),
    apparentTemperatureMean: normalizeMetricValue(
      record.apparentTemperatureMean,
      stats,
      "apparentTemperatureMean",
    ),
    relativeHumidityMean: normalizeMetricValue(
      record.relativeHumidityMean,
      stats,
      "relativeHumidityMean",
    ),
    dewPointMean: normalizeMetricValue(record.dewPointMean, stats, "dewPointMean"),
    sunshineHours: normalizeMetricValue(record.sunshineHours, stats, "sunshineHours"),
    logRain: normalizeMetricValue(
      Math.log1p(Math.max(0, record.precipitationSum)),
      stats,
      "logRain",
    ),
    precipitationHours: clamp01(record.precipitationHours / 24),
    dailyTempRange: normalizeMetricValue(record.dailyTempRange, stats, "dailyTempRange"),
    tempDelta1d: normalizeMetricValue(record.tempDelta1d, stats, "tempDelta1d"),
    pressureDelta1d: normalizeMetricValue(
      record.pressureDelta1d,
      stats,
      "pressureDelta1d",
    ),
    humidityDelta1d: normalizeMetricValue(
      record.humidityDelta1d,
      stats,
      "humidityDelta1d",
    ),
    windDelta1d: normalizeMetricValue(record.windDelta1d, stats, "windDelta1d"),
    logRainIntensity: normalizeMetricValue(
      Math.log1p(Math.max(0, record.rainIntensity)),
      stats,
      "logRainIntensity",
    ),
    windSpeedMean: normalizeMetricValue(record.windSpeedMean, stats, "windSpeedMean"),
    windSpeedMax: normalizeMetricValue(record.windSpeedMax, stats, "windSpeedMax"),
    windGustsMax: normalizeMetricValue(record.windGustsMax, stats, "windGustsMax"),
    pressureMslMean: normalizeMetricValue(
      record.pressureMslMean,
      stats,
      "pressureMslMean",
    ),
    lowPressure: inverseNormalizeMetricValue(
      record.pressureMslMean,
      stats,
      "pressureMslMean",
    ),
    cloudCoverMean: clamp01(record.cloudCoverMean / 100),
    rainStreak: clamp01(record.rainStreak / 7),
  };
}

export function normalizeWeatherRecords(
  records: readonly CleanDailyWeatherRecord[],
  stats = buildNormalizationStats(records),
): NormalizedWeatherRecord[] {
  return records.map((record) => normalizeWeatherRecord(record, stats));
}

export function normalizeMetricValue(
  value: number,
  stats: NormalizationStats,
  metric: NormalizationMetric,
): number {
  return normalizeValue(value, stats[metric]);
}

export function inverseNormalizeMetricValue(
  value: number,
  stats: NormalizationStats,
  metric: NormalizationMetric,
): number {
  return 1 - normalizeMetricValue(value, stats, metric);
}

export function normalizeValue(
  value: number,
  range: NormalizationRange | undefined,
): number {
  if (!isFiniteNumber(value) || !range) {
    return DEFAULT_FLAT_RANGE_VALUE;
  }

  const { p5, p95 } = range;

  if (!isFiniteNumber(p5) || !isFiniteNumber(p95) || p95 === p5) {
    return DEFAULT_FLAT_RANGE_VALUE;
  }

  return clamp01((value - p5) / (p95 - p5));
}

export function inverseNormalizeValue(
  value: number,
  range: NormalizationRange | undefined,
): number {
  return 1 - normalizeValue(value, range);
}

export function percentile(values: readonly number[], ratio: number): number {
  const sortedValues = values.filter(isFiniteNumber).sort((a, b) => a - b);

  if (sortedValues.length === 0) {
    return 0;
  }

  const clampedRatio = clamp01(ratio);
  const index = (sortedValues.length - 1) * clampedRatio;
  const lowerIndex = Math.floor(index);
  const upperIndex = Math.ceil(index);

  if (lowerIndex === upperIndex) {
    return sortedValues[lowerIndex];
  }

  const weight = index - lowerIndex;

  return (
    sortedValues[lowerIndex] * (1 - weight) + sortedValues[upperIndex] * weight
  );
}

export function clamp01(value: number): number {
  if (!isFiniteNumber(value)) {
    return DEFAULT_FLAT_RANGE_VALUE;
  }

  return Math.max(0, Math.min(1, value));
}

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

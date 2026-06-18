import type { WeatherPersonalityScore } from "../types/personality";
import type { CleanDailyWeatherRecord, NormalizedWeatherRecord } from "../types/weather";
import { clamp01, DEFAULT_FLAT_RANGE_VALUE } from "./normalize";

type NormalizedFormulaInput = Partial<NormalizedWeatherRecord> &
  Pick<NormalizedWeatherRecord, "date">;

type ComfortWeatherInput = Pick<
  CleanDailyWeatherRecord,
  | "temperatureMean"
  | "relativeHumidityMean"
  | "windSpeedMean"
  | "precipitationSum"
  | "sunshineHours"
>;

export interface DailyPersonalityFormulaInput {
  normalized: NormalizedFormulaInput;
  clean: Partial<ComfortWeatherInput>;
}

export const FORMULA_WEIGHTS = {
  enthusiasm: {
    temperatureMean: 0.35,
    temperatureMax: 0.25,
    apparentTemperatureMean: 0.2,
    sunshineHours: 0.2,
  },
  moisture: {
    relativeHumidityMean: 0.35,
    dewPointMean: 0.25,
    logRain: 0.25,
    precipitationHours: 0.15,
  },
  volatility: {
    dailyTempRange: 0.25,
    tempDelta1d: 0.25,
    pressureDelta1d: 0.2,
    humidityDelta1d: 0.15,
    windDelta1d: 0.15,
  },
  burstiness: {
    logRainIntensity: 0.3,
    windGustsMax: 0.25,
    windSpeedMax: 0.15,
    tempDelta1d: 0.15,
    pressureDelta1d: 0.15,
  },
  comfort: {
    temperature: 0.35,
    humidity: 0.2,
    wind: 0.15,
    rain: 0.15,
    sunshine: 0.15,
  },
  melancholy: {
    lowSunshine: 0.35,
    cloudCover: 0.25,
    rainStreak: 0.2,
    humidity: 0.1,
    lowPressure: 0.1,
  },
} as const;

export function calculateWeatherPersonalityScore(
  input: DailyPersonalityFormulaInput,
): WeatherPersonalityScore {
  return {
    date: input.normalized.date,
    enthusiasm: calculateEnthusiasm(input.normalized),
    moisture: calculateMoisture(input.normalized),
    volatility: calculateVolatility(input.normalized),
    burstiness: calculateBurstiness(input.normalized),
    comfort: calculateComfort(input.clean, input.normalized),
    melancholy: calculateMelancholy(input.normalized),
  };
}

export function calculateEnthusiasm(
  record: NormalizedFormulaInput,
): number {
  return weightedScore([
    [valueOrFallback(record.temperatureMean), FORMULA_WEIGHTS.enthusiasm.temperatureMean],
    [valueOrFallback(record.temperatureMax), FORMULA_WEIGHTS.enthusiasm.temperatureMax],
    [
      valueOrFallback(record.apparentTemperatureMean),
      FORMULA_WEIGHTS.enthusiasm.apparentTemperatureMean,
    ],
    [valueOrFallback(record.sunshineHours), FORMULA_WEIGHTS.enthusiasm.sunshineHours],
  ]);
}

export function calculateMoisture(record: NormalizedFormulaInput): number {
  return weightedScore([
    [
      valueOrFallback(record.relativeHumidityMean),
      FORMULA_WEIGHTS.moisture.relativeHumidityMean,
    ],
    [valueOrFallback(record.dewPointMean), FORMULA_WEIGHTS.moisture.dewPointMean],
    [valueOrFallback(record.logRain), FORMULA_WEIGHTS.moisture.logRain],
    [
      valueOrFallback(record.precipitationHours),
      FORMULA_WEIGHTS.moisture.precipitationHours,
    ],
  ]);
}

export function calculateVolatility(record: NormalizedFormulaInput): number {
  return weightedScore([
    [valueOrFallback(record.dailyTempRange), FORMULA_WEIGHTS.volatility.dailyTempRange],
    [valueOrFallback(record.tempDelta1d), FORMULA_WEIGHTS.volatility.tempDelta1d],
    [
      valueOrFallback(record.pressureDelta1d),
      FORMULA_WEIGHTS.volatility.pressureDelta1d,
    ],
    [
      valueOrFallback(record.humidityDelta1d),
      FORMULA_WEIGHTS.volatility.humidityDelta1d,
    ],
    [valueOrFallback(record.windDelta1d), FORMULA_WEIGHTS.volatility.windDelta1d],
  ]);
}

export function calculateBurstiness(record: NormalizedFormulaInput): number {
  return weightedScore([
    [
      valueOrFallback(record.logRainIntensity),
      FORMULA_WEIGHTS.burstiness.logRainIntensity,
    ],
    [valueOrFallback(record.windGustsMax), FORMULA_WEIGHTS.burstiness.windGustsMax],
    [valueOrFallback(record.windSpeedMax), FORMULA_WEIGHTS.burstiness.windSpeedMax],
    [valueOrFallback(record.tempDelta1d), FORMULA_WEIGHTS.burstiness.tempDelta1d],
    [
      valueOrFallback(record.pressureDelta1d),
      FORMULA_WEIGHTS.burstiness.pressureDelta1d,
    ],
  ]);
}

export function calculateComfort(
  clean: Partial<ComfortWeatherInput>,
  normalized: NormalizedFormulaInput,
): number {
  const temperatureMean = finiteOrFallback(clean.temperatureMean, 22);
  const relativeHumidityMean = finiteOrFallback(clean.relativeHumidityMean, 55);
  const windSpeedMean = finiteOrFallback(clean.windSpeedMean, 2);
  const sunshineHours = finiteOrFallback(clean.sunshineHours, 6);

  const comfortBase =
    100 *
    (FORMULA_WEIGHTS.comfort.temperature *
      gaussianComfort(temperatureMean, 22, 7) +
      FORMULA_WEIGHTS.comfort.humidity *
        gaussianComfort(relativeHumidityMean, 55, 20) +
      FORMULA_WEIGHTS.comfort.wind * gaussianComfort(windSpeedMean, 2, 2.5) +
      FORMULA_WEIGHTS.comfort.rain * (1 - valueOrFallback(normalized.logRain)) +
      FORMULA_WEIGHTS.comfort.sunshine *
        gaussianComfort(sunshineHours, 6, 4));
  const heatHumidityPenalty =
    clamp01((temperatureMean - 28) / 8) *
    clamp01((relativeHumidityMean - 70) / 25);

  return clampScore(comfortBase - 15 * heatHumidityPenalty);
}

export function calculateMelancholy(record: NormalizedFormulaInput): number {
  return weightedScore([
    [
      1 - valueOrFallback(record.sunshineHours),
      FORMULA_WEIGHTS.melancholy.lowSunshine,
    ],
    [valueOrFallback(record.cloudCoverMean), FORMULA_WEIGHTS.melancholy.cloudCover],
    [valueOrFallback(record.rainStreak), FORMULA_WEIGHTS.melancholy.rainStreak],
    [
      valueOrFallback(record.relativeHumidityMean),
      FORMULA_WEIGHTS.melancholy.humidity,
    ],
    [valueOrFallback(record.lowPressure), FORMULA_WEIGHTS.melancholy.lowPressure],
  ]);
}

export function clampScore(score: number): number {
  if (!Number.isFinite(score)) {
    return DEFAULT_FLAT_RANGE_VALUE * 100;
  }

  return Math.max(0, Math.min(100, score));
}

function weightedScore(weightedValues: readonly (readonly [number, number])[]): number {
  const total = weightedValues.reduce(
    (sum, [value, weight]) => sum + clamp01(value) * weight,
    0,
  );

  return clampScore(total * 100);
}

function valueOrFallback(value: number | undefined | null): number {
  return Number.isFinite(value) ? clamp01(value as number) : DEFAULT_FLAT_RANGE_VALUE;
}

function finiteOrFallback(value: number | undefined | null, fallback: number): number {
  return Number.isFinite(value) ? (value as number) : fallback;
}

function gaussianComfort(value: number, ideal: number, spread: number): number {
  const distance = (value - ideal) / spread;

  return clamp01(Math.exp(-(distance ** 2)));
}

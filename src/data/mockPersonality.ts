import { calculateDominantWeatherType } from "../lib/aggregate";
import { generateDailyPersonalitySummary } from "../lib/summaryRules";
import type {
  DailyPersonalityResult,
  WeatherPersonalityScore,
  WeatherPersonalityScoreValues,
} from "../types/personality";
import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
  RawDailyWeatherRecord,
} from "../types/weather";

export const MOCK_YEARS = [2023, 2024, 2025] as const;
export const DEFAULT_MOCK_YEAR = 2025;
export const DEFAULT_MOCK_DATE = "2025-07-12";

export const MOCK_DAILY_PERSONALITY_RESULTS: DailyPersonalityResult[] =
  MOCK_YEARS.flatMap((year) => createMockYear(year));

function createMockYear(year: number): DailyPersonalityResult[] {
  const daysInYear = isLeapYear(year) ? 366 : 365;

  return Array.from({ length: daysInYear }, (_, index) => {
    const date = formatDateFromDayOfYear(year, index + 1);
    const season = index / daysInYear;
    const heatWave = Math.max(0, Math.sin((season - 0.18) * Math.PI * 2));
    const plumRain = Math.max(0, Math.sin((season - 0.42) * Math.PI * 8));
    const winterCloud = Math.max(0, Math.cos(season * Math.PI * 2));
    const pulse = ((index * 17 + year) % 100) / 100;
    const scores = createMockScores(date, {
      heatWave,
      plumRain,
      winterCloud,
      pulse,
    });
    const clean = createMockCleanRecord(date, scores, {
      heatWave,
      plumRain,
      winterCloud,
      pulse,
    });
    const raw = createMockRawRecord(clean);
    const normalized = createMockNormalizedRecord(date, scores);

    const dominantType = calculateDominantWeatherType(scores);

    return {
      date,
      year: clean.year,
      month: clean.month,
      day: clean.day,
      raw,
      clean,
      normalized,
      scores,
      dominantType,
      summary: generateDailyPersonalitySummary({
        date,
        scores,
        clean,
        dominantLabel: dominantType.label,
      }),
      isValid: true,
    };
  });
}

function createMockScores(
  date: string,
  seeds: {
    heatWave: number;
    plumRain: number;
    winterCloud: number;
    pulse: number;
  },
): WeatherPersonalityScore {
  const values: WeatherPersonalityScoreValues = {
    enthusiasm: clampScoreValue(28 + seeds.heatWave * 58 + seeds.pulse * 12),
    moisture: clampScoreValue(24 + seeds.plumRain * 52 + seeds.pulse * 18),
    volatility: clampScoreValue(22 + Math.abs(seeds.pulse - 0.5) * 70),
    burstiness: clampScoreValue(15 + seeds.plumRain * seeds.pulse * 62),
    comfort: clampScoreValue(
      78 - Math.abs(seeds.heatWave - 0.45) * 48 - seeds.plumRain * 12,
    ),
    melancholy: clampScoreValue(
      18 + seeds.winterCloud * 42 + seeds.plumRain * 28,
    ),
  };

  return {
    date,
    ...values,
  };
}

function createMockCleanRecord(
  date: string,
  scores: WeatherPersonalityScore,
  seeds: {
    heatWave: number;
    plumRain: number;
    winterCloud: number;
    pulse: number;
  },
): CleanDailyWeatherRecord {
  const [year, month, day] = date.split("-").map(Number);
  const precipitationSum = Number((seeds.plumRain * 18 + seeds.pulse * 2).toFixed(1));
  const precipitationHours = Math.min(24, Math.round(seeds.plumRain * 14));
  const sunshineHours = Number(
    Math.max(0.5, 9 - seeds.plumRain * 6 - seeds.winterCloud * 3).toFixed(1),
  );
  const temperatureMean = Number((8 + seeds.heatWave * 25).toFixed(1));
  const temperatureMax = Number((temperatureMean + 3 + seeds.pulse * 4).toFixed(1));
  const temperatureMin = Number((temperatureMean - 4 - seeds.pulse * 2).toFixed(1));
  const pressureMslMean = Number(
    (1016 - seeds.plumRain * 8 + seeds.winterCloud * 5).toFixed(1),
  );
  const windSpeedMean = Number((1.5 + seeds.pulse * 3).toFixed(1));

  return {
    date,
    year,
    month,
    day,
    temperatureMean,
    temperatureMax,
    temperatureMin,
    apparentTemperatureMean: Number((temperatureMean + seeds.heatWave * 2).toFixed(1)),
    relativeHumidityMean: Math.round(45 + seeds.plumRain * 42),
    dewPointMean: Number((temperatureMean - 5 + seeds.plumRain * 8).toFixed(1)),
    precipitationSum,
    precipitationHours,
    rainSum: precipitationSum,
    sunshineDuration: sunshineHours * 3600,
    shortwaveRadiationSum: Number((scores.enthusiasm / 6).toFixed(1)),
    windSpeedMean,
    windSpeedMax: Number((windSpeedMean + 2 + seeds.pulse * 2).toFixed(1)),
    windGustsMax: Number((windSpeedMean + 4 + scores.burstiness / 18).toFixed(1)),
    pressureMslMean,
    cloudCoverMean: Math.min(100, Math.round(20 + seeds.plumRain * 60)),
    sunshineHours,
    dailyTempRange: Number((temperatureMax - temperatureMin).toFixed(1)),
    tempDelta1d: Number((scores.volatility / 18).toFixed(1)),
    pressureDelta1d: Number((scores.volatility / 22).toFixed(1)),
    humidityDelta1d: Number((scores.volatility / 16).toFixed(1)),
    windDelta1d: Number((scores.volatility / 30).toFixed(1)),
    rainIntensity: precipitationSum / Math.max(precipitationHours, 1),
    rainStreak: seeds.plumRain > 0.45 ? Math.ceil(seeds.plumRain * 5) : 0,
    validity: "valid",
    missingFields: [],
  };
}

function createMockRawRecord(
  clean: CleanDailyWeatherRecord,
): RawDailyWeatherRecord {
  return {
    date: clean.date,
    temperatureMean: clean.temperatureMean,
    temperatureMax: clean.temperatureMax,
    temperatureMin: clean.temperatureMin,
    apparentTemperatureMean: clean.apparentTemperatureMean,
    relativeHumidityMean: clean.relativeHumidityMean,
    dewPointMean: clean.dewPointMean,
    precipitationSum: clean.precipitationSum,
    precipitationHours: clean.precipitationHours,
    rainSum: clean.rainSum,
    sunshineDuration: clean.sunshineDuration,
    shortwaveRadiationSum: clean.shortwaveRadiationSum,
    windSpeedMean: clean.windSpeedMean,
    windSpeedMax: clean.windSpeedMax,
    windGustsMax: clean.windGustsMax,
    pressureMslMean: clean.pressureMslMean,
    cloudCoverMean: clean.cloudCoverMean,
  };
}

function createMockNormalizedRecord(
  date: string,
  scores: WeatherPersonalityScore,
): NormalizedWeatherRecord {
  return {
    date,
    temperatureMean: scores.enthusiasm / 100,
    temperatureMax: scores.enthusiasm / 100,
    apparentTemperatureMean: scores.enthusiasm / 100,
    relativeHumidityMean: scores.moisture / 100,
    dewPointMean: scores.moisture / 100,
    sunshineHours: scores.enthusiasm / 100,
    logRain: scores.moisture / 100,
    precipitationHours: scores.moisture / 100,
    dailyTempRange: scores.volatility / 100,
    tempDelta1d: scores.volatility / 100,
    pressureDelta1d: scores.volatility / 100,
    humidityDelta1d: scores.volatility / 100,
    windDelta1d: scores.volatility / 100,
    logRainIntensity: scores.burstiness / 100,
    windSpeedMean: scores.burstiness / 100,
    windSpeedMax: scores.burstiness / 100,
    windGustsMax: scores.burstiness / 100,
    pressureMslMean: 1 - scores.melancholy / 100,
    lowPressure: scores.melancholy / 100,
    cloudCoverMean: scores.melancholy / 100,
    rainStreak: scores.melancholy / 100,
  };
}

function clampScoreValue(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatDateFromDayOfYear(year: number, dayOfYear: number): string {
  const date = new Date(Date.UTC(year, 0, dayOfYear));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

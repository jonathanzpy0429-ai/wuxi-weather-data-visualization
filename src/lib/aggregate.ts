import type {
  DailyPersonalityResult,
  DimensionTrendSummary,
  DominantWeatherType,
  MonthlyPersonalitySummary,
  PersonalityTrendAnalysis,
  PersonalityTrendDirection,
  PersonalityTurningPoint,
  WeatherDimension,
  WeatherPersonalityScore,
  WeatherPersonalityScoreValues,
  YearlyPersonalitySummary,
} from "../types/personality";
import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
  RawDailyWeatherRecord,
} from "../types/weather";
import { DIMENSION_META, WEATHER_DIMENSIONS } from "../data/dimensions";
import { clampScore } from "./weatherFormula";

export { DIMENSION_META, WEATHER_DIMENSIONS } from "../data/dimensions";

export const DEFAULT_DUAL_DOMINANT_THRESHOLD = 5;
export const DEFAULT_TREND_SLOPE_THRESHOLD = 0.8;

export interface CreateDailyPersonalityResultInput {
  raw: RawDailyWeatherRecord;
  clean: CleanDailyWeatherRecord;
  normalized: NormalizedWeatherRecord;
  scores: WeatherPersonalityScore;
  summary?: string;
  isValid?: boolean;
}

export function createDailyPersonalityResult(
  input: CreateDailyPersonalityResultInput,
): DailyPersonalityResult {
  return {
    date: input.clean.date,
    year: input.clean.year,
    month: input.clean.month,
    day: input.clean.day,
    raw: input.raw,
    clean: input.clean,
    normalized: input.normalized,
    scores: input.scores,
    dominantType: calculateDominantWeatherType(input.scores),
    summary: input.summary ?? "",
    isValid: input.isValid ?? input.clean.validity !== "invalid",
  };
}

export function aggregateMonthlyPersonality(
  days: readonly DailyPersonalityResult[],
): MonthlyPersonalitySummary[] {
  const groups = groupValidDays(days, (day) =>
    `${day.year}-${String(day.month).padStart(2, "0")}`,
  );

  return Array.from(groups.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, groupDays]) => {
      const [year, month] = key.split("-").map(Number);
      const scores = calculateAveragePersonalityScores(
        groupDays.map((day) => day.scores),
      );

      return {
        year,
        month,
        dayCount: groupDays.length,
        scores,
        dominantType: calculateDominantWeatherType(scores),
        monthlyLabel: buildTopTwoDimensionLabel(scores),
      };
    });
}

export function aggregateYearlyPersonality(
  days: readonly DailyPersonalityResult[],
): YearlyPersonalitySummary[] {
  const groups = groupValidDays(days, (day) => String(day.year));

  return Array.from(groups.entries())
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([year, groupDays]) => {
      const scores = calculateAveragePersonalityScores(
        groupDays.map((day) => day.scores),
      );

      return {
        year: Number(year),
        dayCount: groupDays.length,
        scores,
        dominantType: calculateDominantWeatherType(scores),
        yearlyLabel: buildTopTwoDimensionLabel(scores),
        trendSummary: "",
      };
    });
}

export function analyzePersonalityTrends(
  yearlySummaries: readonly YearlyPersonalitySummary[],
  slopeThreshold = DEFAULT_TREND_SLOPE_THRESHOLD,
): PersonalityTrendAnalysis {
  const sortedSummaries = [...yearlySummaries].sort((a, b) => a.year - b.year);
  const dimensions = WEATHER_DIMENSIONS.reduce(
    (trendSummaries, dimension) => {
      trendSummaries[dimension] = analyzeDimensionTrend(
        sortedSummaries,
        dimension,
        slopeThreshold,
      );

      return trendSummaries;
    },
    {} as Record<WeatherDimension, DimensionTrendSummary>,
  );
  const turningPoints = WEATHER_DIMENSIONS.flatMap((dimension) => {
    const turningPoint = dimensions[dimension].turningPoint;

    return turningPoint ? [turningPoint] : [];
  }).sort((left, right) => right.change - left.change);

  return {
    dimensions,
    turningPoints,
  };
}

export function calculateAveragePersonalityScores(
  scores: readonly WeatherPersonalityScore[],
): WeatherPersonalityScoreValues {
  if (scores.length === 0) {
    return createEmptyScoreValues();
  }

  return WEATHER_DIMENSIONS.reduce((averages, dimension) => {
    const total = scores.reduce((sum, score) => sum + score[dimension], 0);
    averages[dimension] = roundScore(total / scores.length);

    return averages;
  }, createEmptyScoreValues());
}

export function calculateDominantWeatherType(
  scores: WeatherPersonalityScore | WeatherPersonalityScoreValues,
  dualThreshold = DEFAULT_DUAL_DOMINANT_THRESHOLD,
): DominantWeatherType {
  const rankedDimensions = WEATHER_DIMENSIONS.map((dimension) => ({
    dimension,
    score: scores[dimension],
  })).sort((left, right) => right.score - left.score);
  const primary = rankedDimensions[0];
  const secondary = rankedDimensions[1] ?? null;
  const gapToSecondary = secondary ? primary.score - secondary.score : primary.score;
  const isDual = Boolean(secondary && gapToSecondary < dualThreshold);
  const secondaryDimension = isDual && secondary ? secondary.dimension : null;

  return {
    primary: primary.dimension,
    secondary: secondaryDimension,
    score: roundScore(primary.score),
    gapToSecondary: roundScore(gapToSecondary),
    isDual,
    label: secondaryDimension
      ? `${DIMENSION_META[primary.dimension].label}-${DIMENSION_META[secondaryDimension].label}`
      : DIMENSION_META[primary.dimension].label,
  };
}

export function buildTopTwoDimensionLabel(
  scores: WeatherPersonalityScore | WeatherPersonalityScoreValues,
): string {
  return WEATHER_DIMENSIONS.map((dimension) => ({
    dimension,
    score: scores[dimension],
  }))
    .sort((left, right) => right.score - left.score)
    .slice(0, 2)
    .map(({ dimension }) => DIMENSION_META[dimension].label)
    .join("-");
}

function analyzeDimensionTrend(
  yearlySummaries: readonly YearlyPersonalitySummary[],
  dimension: WeatherDimension,
  slopeThreshold: number,
): DimensionTrendSummary {
  const points = yearlySummaries.map((summary) => ({
    year: summary.year,
    value: summary.scores[dimension],
  }));
  const slope = roundNumber(calculateLinearRegressionSlope(points));

  return {
    dimension,
    slope,
    direction: getTrendDirection(slope, slopeThreshold),
    highestYear: getExtremeYear(points, "highest"),
    lowestYear: getExtremeYear(points, "lowest"),
    turningPoint: getLargestTurningPoint(points, dimension),
  };
}

function groupValidDays(
  days: readonly DailyPersonalityResult[],
  getKey: (day: DailyPersonalityResult) => string,
): Map<string, DailyPersonalityResult[]> {
  const groups = new Map<string, DailyPersonalityResult[]>();

  for (const day of days) {
    if (!day.isValid) {
      continue;
    }

    const key = getKey(day);
    groups.set(key, [...(groups.get(key) ?? []), day]);
  }

  return groups;
}

function calculateLinearRegressionSlope(
  points: readonly { year: number; value: number }[],
): number {
  if (points.length < 2) {
    return 0;
  }

  const meanYear =
    points.reduce((sum, point) => sum + point.year, 0) / points.length;
  const meanValue =
    points.reduce((sum, point) => sum + point.value, 0) / points.length;
  const numerator = points.reduce(
    (sum, point) =>
      sum + (point.year - meanYear) * (point.value - meanValue),
    0,
  );
  const denominator = points.reduce(
    (sum, point) => sum + (point.year - meanYear) ** 2,
    0,
  );

  return denominator === 0 ? 0 : numerator / denominator;
}

function getTrendDirection(
  slope: number,
  threshold: number,
): PersonalityTrendDirection {
  if (slope > threshold) {
    return "rising";
  }

  if (slope < -threshold) {
    return "falling";
  }

  return "stable";
}

function getExtremeYear(
  points: readonly { year: number; value: number }[],
  mode: "highest" | "lowest",
): number | null {
  if (points.length === 0) {
    return null;
  }

  return points.reduce((current, point) => {
    if (mode === "highest") {
      return point.value > current.value ? point : current;
    }

    return point.value < current.value ? point : current;
  }).year;
}

function getLargestTurningPoint(
  points: readonly { year: number; value: number }[],
  dimension: WeatherDimension,
): PersonalityTurningPoint | null {
  if (points.length < 2) {
    return null;
  }

  let largestPoint: PersonalityTurningPoint | null = null;

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const change = Math.abs(current.value - previous.value);

    if (!largestPoint || change > largestPoint.change) {
      largestPoint = {
        dimension,
        previousYear: previous.year,
        year: current.year,
        from: roundScore(previous.value),
        to: roundScore(current.value),
        change: roundScore(change),
      };
    }
  }

  return largestPoint;
}

function createEmptyScoreValues(): WeatherPersonalityScoreValues {
  return {
    enthusiasm: 0,
    moisture: 0,
    volatility: 0,
    burstiness: 0,
    comfort: 0,
    melancholy: 0,
  };
}

function roundScore(value: number): number {
  return Math.round(clampScore(value) * 100) / 100;
}

function roundNumber(value: number): number {
  return Math.round(value * 100) / 100;
}

import { DIMENSION_META } from "../data/dimensions";
import type {
  DailyPersonalityResult,
  PersonalityTrendAnalysis,
  WeatherDimension,
  WeatherPersonalityScore,
  WeatherPersonalityScoreValues,
  YearlyPersonalitySummary,
} from "../types/personality";
import type { CleanDailyWeatherRecord } from "../types/weather";

export const SUMMARY_THRESHOLDS = {
  high: 70,
  mediumHigh: 60,
  low: 40,
  comfortHigh: 70,
  comfortLow: 45,
  volatilityLow: 35,
  lowSunHours: 2,
  highCloudCover: 75,
  slope: 0.8,
} as const;

export interface DailySummaryInput {
  date: string;
  scores: WeatherPersonalityScore;
  clean: Pick<
    CleanDailyWeatherRecord,
    | "sunshineHours"
    | "cloudCoverMean"
    | "temperatureMean"
    | "relativeHumidityMean"
    | "precipitationSum"
    | "windGustsMax"
  >;
  dominantLabel: string;
}

export function generateDailyPersonalitySummary(
  input: DailySummaryInput,
): string {
  const fragments: string[] = [
    `这一天的天气人格偏向「${input.dominantLabel}」。`,
  ];
  const { scores, clean } = input;

  if (
    scores.enthusiasm >= SUMMARY_THRESHOLDS.high &&
    scores.moisture >= SUMMARY_THRESHOLDS.high
  ) {
    fragments.push("热情度和湿润度同时偏高，闷热感较强。");
  }

  if (
    scores.melancholy >= SUMMARY_THRESHOLDS.high &&
    (clean.sunshineHours < SUMMARY_THRESHOLDS.lowSunHours ||
      clean.cloudCoverMean >= SUMMARY_THRESHOLDS.highCloudCover)
  ) {
    fragments.push("忧郁度高且日照不足，整体氛围偏阴沉压抑。");
  }

  if (
    scores.comfort >= SUMMARY_THRESHOLDS.comfortHigh &&
    scores.volatility <= SUMMARY_THRESHOLDS.volatilityLow
  ) {
    fragments.push("宜人度高且波动度低，呈现稳定舒适的天气状态。");
  }

  if (scores.burstiness >= SUMMARY_THRESHOLDS.high) {
    fragments.push("爆发度较高，突发性降水或强风特征明显。");
  }

  if (scores.volatility >= SUMMARY_THRESHOLDS.high) {
    fragments.push("波动度较高，日内或日际变化幅度明显。");
  }

  if (
    scores.moisture >= SUMMARY_THRESHOLDS.high &&
    scores.melancholy >= SUMMARY_THRESHOLDS.mediumHigh
  ) {
    fragments.push("湿润度叠加忧郁度，带有典型的连绵湿冷或湿闷感。");
  }

  if (scores.comfort <= SUMMARY_THRESHOLDS.comfortLow) {
    fragments.push("宜人度偏低，体感或户外活动条件不算理想。");
  }

  if (fragments.length === 1) {
    fragments.push(
      buildFallbackDailyFragment(scores, clean),
    );
  }

  return fragments.join("");
}

export function generateLongTermTrendSummary(
  yearlyData: readonly YearlyPersonalitySummary[],
  trendAnalysis: PersonalityTrendAnalysis,
  selectedDimension: WeatherDimension,
): string {
  const trend = trendAnalysis.dimensions[selectedDimension];
  const label = DIMENSION_META[selectedDimension].label;
  const directionText = getDirectionText(trend.direction);
  const fragments = [
    `${label}在当前年份范围内整体${directionText}，年度斜率约为 ${trend.slope}。`,
  ];

  if (trend.highestYear !== null && trend.lowestYear !== null) {
    fragments.push(
      `最高年份为 ${trend.highestYear}，最低年份为 ${trend.lowestYear}。`,
    );
  }

  if (trend.turningPoint) {
    fragments.push(
      `关键变化出现在 ${trend.turningPoint.previousYear} 到 ${trend.turningPoint.year}，分数由 ${trend.turningPoint.from} 变为 ${trend.turningPoint.to}，变化幅度 ${trend.turningPoint.change}。`,
    );
  }

  const lastYear = yearlyData.at(-1);

  if (lastYear) {
    fragments.push(
      `最近一年该维度均值为 ${lastYear.scores[selectedDimension]}，可与月度趋势一起观察季节性变化。`,
    );
  }

  return fragments.join("");
}

export function applyDailySummaries(
  daily: readonly DailyPersonalityResult[],
): DailyPersonalityResult[] {
  return daily.map((day) => ({
    ...day,
    summary: generateDailyPersonalitySummary({
      date: day.date,
      scores: day.scores,
      clean: day.clean,
      dominantLabel: day.dominantType.label,
    }),
  }));
}

export function applyYearlyTrendSummaries(
  yearly: readonly YearlyPersonalitySummary[],
  trendAnalysis: PersonalityTrendAnalysis,
): YearlyPersonalitySummary[] {
  return yearly.map((year) => ({
    ...year,
    trendSummary: generateYearlySummary(year, trendAnalysis),
  }));
}

function generateYearlySummary(
  year: YearlyPersonalitySummary,
  trendAnalysis: PersonalityTrendAnalysis,
): string {
  const dominantDimension = year.dominantType.primary;
  const trend = trendAnalysis.dimensions[dominantDimension];

  return `${year.year} 年整体偏向「${year.yearlyLabel}」，其中${
    DIMENSION_META[dominantDimension].label
  }均值为 ${year.scores[dominantDimension]}，长期趋势为${getDirectionText(
    trend.direction,
  )}。`;
}

function buildFallbackDailyFragment(
  scores: WeatherPersonalityScoreValues,
  clean: DailySummaryInput["clean"],
): string {
  const ranked = Object.entries(scores)
    .filter(([key]) => key !== "date")
    .map(([dimension, score]) => ({
      dimension: dimension as WeatherDimension,
      score: score as number,
    }))
    .sort((left, right) => right.score - left.score);
  const top = ranked[0];
  const weatherClue =
    clean.precipitationSum > 0
      ? `当日降水量为 ${formatOneDecimal(clean.precipitationSum)}mm，`
      : `当日日照约 ${formatOneDecimal(clean.sunshineHours)} 小时，`;

  return `${weatherClue}${DIMENSION_META[top.dimension].label}相对突出，分数为 ${formatOneDecimal(top.score)}。`;
}

function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}

function getDirectionText(direction: string): string {
  if (direction === "rising") {
    return "上升";
  }

  if (direction === "falling") {
    return "下降";
  }

  return "稳定";
}

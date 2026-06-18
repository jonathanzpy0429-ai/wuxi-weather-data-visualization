import type {
  CleanDailyWeatherRecord,
  NormalizedWeatherRecord,
  RawDailyWeatherRecord,
} from "./weather";

export type WeatherDimension =
  | "enthusiasm"
  | "moisture"
  | "volatility"
  | "burstiness"
  | "comfort"
  | "melancholy";

export interface WeatherPersonalityScore {
  date: string;
  enthusiasm: number;
  moisture: number;
  volatility: number;
  burstiness: number;
  comfort: number;
  melancholy: number;
}

export type WeatherPersonalityScoreValues = Omit<WeatherPersonalityScore, "date">;

export interface DominantWeatherType {
  primary: WeatherDimension;
  secondary: WeatherDimension | null;
  score: number;
  gapToSecondary: number;
  isDual: boolean;
  label: string;
}

export interface DailyPersonalityResult {
  date: string;
  year: number;
  month: number;
  day: number;
  raw: RawDailyWeatherRecord;
  clean: CleanDailyWeatherRecord;
  normalized: NormalizedWeatherRecord;
  scores: WeatherPersonalityScore;
  dominantType: DominantWeatherType;
  summary: string;
  isValid: boolean;
}

export interface MonthlyPersonalitySummary {
  year: number;
  month: number;
  dayCount: number;
  scores: WeatherPersonalityScoreValues;
  dominantType: DominantWeatherType;
  monthlyLabel: string;
}

export interface YearlyPersonalitySummary {
  year: number;
  dayCount: number;
  scores: WeatherPersonalityScoreValues;
  dominantType: DominantWeatherType;
  yearlyLabel: string;
  trendSummary: string;
}

export type PersonalityTrendDirection = "rising" | "falling" | "stable";

export interface PersonalityTurningPoint {
  dimension: WeatherDimension;
  previousYear: number;
  year: number;
  from: number;
  to: number;
  change: number;
}

export interface DimensionTrendSummary {
  dimension: WeatherDimension;
  slope: number;
  direction: PersonalityTrendDirection;
  highestYear: number | null;
  lowestYear: number | null;
  turningPoint: PersonalityTurningPoint | null;
}

export interface PersonalityTrendAnalysis {
  dimensions: Record<WeatherDimension, DimensionTrendSummary>;
  turningPoints: PersonalityTurningPoint[];
}

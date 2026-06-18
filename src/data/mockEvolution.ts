import {
  aggregateMonthlyPersonality,
  aggregateYearlyPersonality,
  analyzePersonalityTrends,
} from "../lib/aggregate";
import { MOCK_DAILY_PERSONALITY_RESULTS } from "./mockPersonality";

export const MOCK_MONTHLY_PERSONALITY_SUMMARIES =
  aggregateMonthlyPersonality(MOCK_DAILY_PERSONALITY_RESULTS);

export const MOCK_YEARLY_PERSONALITY_SUMMARIES =
  aggregateYearlyPersonality(MOCK_DAILY_PERSONALITY_RESULTS);

export const MOCK_PERSONALITY_TREND_ANALYSIS = analyzePersonalityTrends(
  MOCK_YEARLY_PERSONALITY_SUMMARIES,
);

import type { CSSProperties } from "react";

import TrendLineChart, { type TrendLinePoint } from "./charts/TrendLineChart";
import { DIMENSION_META, WEATHER_DIMENSIONS } from "../data/dimensions";
import { generateLongTermTrendSummary } from "../lib/summaryRules";
import type {
  MonthlyPersonalitySummary,
  PersonalityTrendAnalysis,
  WeatherDimension,
  YearlyPersonalitySummary,
} from "../types/personality";
import styles from "./EvolutionPanel.module.css";

interface EvolutionPanelProps {
  monthlyData: readonly MonthlyPersonalitySummary[];
  yearlyData: readonly YearlyPersonalitySummary[];
  trendAnalysis: PersonalityTrendAnalysis;
  selectedDimension: WeatherDimension;
  onDimensionChange: (dimension: WeatherDimension) => void;
}

function EvolutionPanel({
  monthlyData,
  yearlyData,
  trendAnalysis,
  selectedDimension,
  onDimensionChange,
}: EvolutionPanelProps) {
  const dimensionTrend = trendAnalysis.dimensions[selectedDimension];
  const monthlyPoints = toMonthlyPoints(monthlyData, selectedDimension);
  const yearlyPoints = toYearlyPoints(yearlyData, selectedDimension, trendAnalysis);
  const topTurningPoints = trendAnalysis.turningPoints.slice(0, 4);
  const trendSummary = generateLongTermTrendSummary(
    yearlyData,
    trendAnalysis,
    selectedDimension,
  );

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <p className={styles.kicker}>Long range</p>
          <h2>长期天气人格演化</h2>
        </div>
        <span className={styles.mockBadge}>Mock aggregate data</span>
      </div>

      <div className={styles.dimensionSwitch} aria-label="长期趋势维度切换">
        {WEATHER_DIMENSIONS.map((dimension) => (
          <button
            className={
              dimension === selectedDimension
                ? styles.activeDimensionButton
                : styles.dimensionButton
            }
            key={dimension}
            onClick={() => onDimensionChange(dimension)}
            style={
              {
                "--dimension-color": DIMENSION_META[dimension].color,
              } as CSSProperties
            }
            type="button"
          >
            {DIMENSION_META[dimension].label}
          </button>
        ))}
      </div>

      <div className={styles.chartGrid}>
        <TrendLineChart
          dimension={selectedDimension}
          points={monthlyPoints}
          title="月度趋势折线"
        />
        <TrendLineChart
          dimension={selectedDimension}
          points={yearlyPoints}
          title="年度趋势折线"
        />
      </div>

      <div className={styles.insightGrid}>
        <section className={styles.summaryBox}>
          <p className={styles.kicker}>Trend note</p>
          <h3>{DIMENSION_META[selectedDimension].label}趋势解读</h3>
          <p>{trendSummary}</p>
        </section>

        <section className={styles.turningBox}>
          <p className={styles.kicker}>Turning points</p>
          <h3>关键转折点</h3>
          <div className={styles.turningList}>
            {topTurningPoints.map((point) => (
              <article key={`${point.dimension}-${point.year}`}>
                <span>{DIMENSION_META[point.dimension].label}</span>
                <strong>
                  {point.previousYear} → {point.year}
                </strong>
                <em>
                  {point.from} → {point.to}，变化 {point.change}
                </em>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}

function toMonthlyPoints(
  monthlyData: readonly MonthlyPersonalitySummary[],
  dimension: WeatherDimension,
): TrendLinePoint[] {
  return monthlyData.map((month) => ({
    label: `${String(month.year).slice(2)}/${month.month}`,
    value: month.scores[dimension],
  }));
}

function toYearlyPoints(
  yearlyData: readonly YearlyPersonalitySummary[],
  dimension: WeatherDimension,
  trendAnalysis: PersonalityTrendAnalysis,
): TrendLinePoint[] {
  const trend = trendAnalysis.dimensions[dimension];

  return yearlyData.map((year) => ({
    label: String(year.year),
    value: year.scores[dimension],
    marker: getYearMarker(year.year, trend),
  }));
}

function getYearMarker(
  year: number,
  trend: PersonalityTrendAnalysis["dimensions"][WeatherDimension],
): TrendLinePoint["marker"] {
  if (trend.turningPoint?.year === year) {
    return "turning";
  }

  if (trend.highestYear === year) {
    return "highest";
  }

  if (trend.lowestYear === year) {
    return "lowest";
  }

  return undefined;
}

export default EvolutionPanel;

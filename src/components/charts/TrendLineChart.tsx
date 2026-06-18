import type { CSSProperties } from "react";

import { DIMENSION_META } from "../../data/dimensions";
import type { WeatherDimension } from "../../types/personality";
import styles from "./TrendLineChart.module.css";

export interface TrendLinePoint {
  label: string;
  value: number;
  marker?: "highest" | "lowest" | "turning";
}

interface TrendLineChartProps {
  title: string;
  points: readonly TrendLinePoint[];
  dimension: WeatherDimension;
}

const width = 640;
const height = 220;
const padding = {
  top: 22,
  right: 26,
  bottom: 34,
  left: 36,
};

function TrendLineChart({ title, points, dimension }: TrendLineChartProps) {
  const color = DIMENSION_META[dimension].color;
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const path = points
    .map((point, index) => {
      const position = getPointPosition(point.value, index, points.length);

      return `${index === 0 ? "M" : "L"} ${position.x} ${position.y}`;
    })
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${path} L ${padding.left + chartWidth} ${padding.top + chartHeight} L ${
          padding.left
        } ${padding.top + chartHeight} Z`
      : "";

  return (
    <figure
      className={styles.chart}
      style={{ "--trend-color": color } as CSSProperties}
    >
      <figcaption>
        <span>{title}</span>
        <strong>{DIMENSION_META[dimension].label}</strong>
      </figcaption>

      <svg aria-label={`${title} ${DIMENSION_META[dimension].label}`} viewBox={`0 0 ${width} ${height}`}>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padding.top + chartHeight - (tick / 100) * chartHeight;

          return (
            <g key={tick}>
              <line
                className={styles.gridLine}
                x1={padding.left}
                x2={padding.left + chartWidth}
                y1={y}
                y2={y}
              />
              <text className={styles.tickLabel} x={padding.left - 10} y={y + 4}>
                {tick}
              </text>
            </g>
          );
        })}

        {areaPath && <path className={styles.area} d={areaPath} />}
        {path && <path className={styles.line} d={path} />}

        {points.map((point, index) => {
          const position = getPointPosition(point.value, index, points.length);

          return (
            <g key={`${point.label}-${index}`}>
              <circle
                className={point.marker ? styles.markedDot : styles.dot}
                cx={position.x}
                cy={position.y}
                r={point.marker ? 4.5 : 3}
              />
              {point.marker && (
                <text
                  className={styles.markerLabel}
                  textAnchor="middle"
                  x={position.x}
                  y={Math.max(12, position.y - 10)}
                >
                  {getMarkerLabel(point.marker)}
                </text>
              )}
            </g>
          );
        })}

        {points.map((point, index) => {
          if (!shouldShowXAxisLabel(index, points.length)) {
            return null;
          }

          const position = getPointPosition(point.value, index, points.length);

          return (
            <text
              className={styles.axisLabel}
              key={point.label}
              textAnchor="middle"
              x={position.x}
              y={height - 9}
            >
              {point.label}
            </text>
          );
        })}
      </svg>
    </figure>
  );
}

function getPointPosition(
  value: number,
  index: number,
  count: number,
): { x: number; y: number } {
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const safeCount = Math.max(1, count - 1);

  return {
    x: padding.left + (index / safeCount) * chartWidth,
    y: padding.top + chartHeight - (Math.max(0, Math.min(100, value)) / 100) * chartHeight,
  };
}

function getMarkerLabel(marker: TrendLinePoint["marker"]): string {
  if (marker === "highest") {
    return "最高";
  }

  if (marker === "lowest") {
    return "最低";
  }

  return "转折";
}

function shouldShowXAxisLabel(index: number, count: number): boolean {
  if (count <= 12) {
    return true;
  }

  return index === 0 || index === count - 1 || index % 6 === 0;
}

export default TrendLineChart;

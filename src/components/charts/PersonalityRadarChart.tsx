import { DIMENSION_META, WEATHER_DIMENSIONS } from "../../data/dimensions";
import type { DailyPersonalityResult } from "../../types/personality";
import styles from "./PersonalityRadarChart.module.css";

interface PersonalityRadarChartProps {
  day: DailyPersonalityResult;
}

const center = 120;
const radius = 78;
const rings = [25, 50, 75, 100];

function PersonalityRadarChart({ day }: PersonalityRadarChartProps) {
  const points = WEATHER_DIMENSIONS.map((dimension, index) => {
    const score = day.scores[dimension];
    const point = getPoint(index, score / 100);

    return `${point.x},${point.y}`;
  }).join(" ");

  return (
    <figure className={styles.figure}>
      <svg
        aria-label={`${day.date} 六维天气人格雷达图`}
        role="img"
        viewBox="0 0 240 240"
      >
        {rings.map((ring) => (
          <polygon
            className={styles.ring}
            key={ring}
            points={WEATHER_DIMENSIONS.map((_, index) => {
              const point = getPoint(index, ring / 100);

              return `${point.x},${point.y}`;
            }).join(" ")}
          />
        ))}

        {WEATHER_DIMENSIONS.map((dimension, index) => {
          const axis = getPoint(index, 1);
          const label = getPoint(index, 1.2);

          return (
            <g key={dimension}>
              <line
                className={styles.axis}
                x1={center}
                x2={axis.x}
                y1={center}
                y2={axis.y}
              />
              <text
                className={styles.label}
                textAnchor={getTextAnchor(label.x)}
                x={label.x}
                y={label.y}
              >
                {DIMENSION_META[dimension].shortLabel}
              </text>
            </g>
          );
        })}

        <polygon className={styles.shape} points={points} />
        <polyline className={styles.stroke} points={`${points} ${points.split(" ")[0]}`} />

        {WEATHER_DIMENSIONS.map((dimension, index) => {
          const point = getPoint(index, day.scores[dimension] / 100);

          return (
            <circle
              className={styles.dot}
              cx={point.x}
              cy={point.y}
              key={dimension}
              r="3"
            />
          );
        })}
      </svg>
    </figure>
  );
}

function getPoint(index: number, value: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index / WEATHER_DIMENSIONS.length) * Math.PI * 2;
  const distance = radius * Math.max(0, Math.min(1.25, value));

  return {
    x: center + Math.cos(angle) * distance,
    y: center + Math.sin(angle) * distance,
  };
}

function getTextAnchor(x: number): "start" | "middle" | "end" {
  if (x < center - 8) {
    return "end";
  }

  if (x > center + 8) {
    return "start";
  }

  return "middle";
}

export default PersonalityRadarChart;

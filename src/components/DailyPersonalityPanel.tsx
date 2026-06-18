import PersonalityRadarChart from "./charts/PersonalityRadarChart";
import { DIMENSION_META, WEATHER_DIMENSIONS } from "../data/dimensions";
import type { DailyPersonalityResult } from "../types/personality";
import styles from "./DailyPersonalityPanel.module.css";

interface DailyPersonalityPanelProps {
  day: DailyPersonalityResult | null;
}

function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}

function DailyPersonalityPanel({ day }: DailyPersonalityPanelProps) {
  if (!day) {
    return (
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <p className={styles.kicker}>Selected day</p>
            <h2>单日天气人格详情</h2>
          </div>
          <span className={styles.mockBadge}>Mock data</span>
        </div>
        <p className={styles.empty}>请选择日历中的一天。</p>
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <p className={styles.kicker}>Selected day</p>
          <h2>单日天气人格详情</h2>
        </div>
        <span className={styles.mockBadge}>Mock data</span>
      </div>

      <div className={styles.dateRow}>
        <div>
          <span>{day.date}</span>
          <strong>{day.dominantType.label}</strong>
        </div>
        <p>{day.summary}</p>
      </div>

      <div className={styles.detailGrid}>
        <PersonalityRadarChart day={day} />

        <div className={styles.scoreList}>
          {WEATHER_DIMENSIONS.map((dimension) => (
            <div key={dimension}>
              <span>{DIMENSION_META[dimension].label}</span>
              <meter max="100" min="0" value={day.scores[dimension]} />
              <strong>{formatOneDecimal(day.scores[dimension])}</strong>
            </div>
          ))}
        </div>
      </div>

      <dl className={styles.weatherFacts}>
        <div>
          <dt>日均温</dt>
          <dd>{formatOneDecimal(day.clean.temperatureMean)}°C</dd>
        </div>
        <div>
          <dt>最高温</dt>
          <dd>{formatOneDecimal(day.clean.temperatureMax)}°C</dd>
        </div>
        <div>
          <dt>相对湿度</dt>
          <dd>{formatOneDecimal(day.clean.relativeHumidityMean)}%</dd>
        </div>
        <div>
          <dt>降水量</dt>
          <dd>{formatOneDecimal(day.clean.precipitationSum)}mm</dd>
        </div>
        <div>
          <dt>风速</dt>
          <dd>{formatOneDecimal(day.clean.windSpeedMean)}m/s</dd>
        </div>
        <div>
          <dt>气压</dt>
          <dd>{formatOneDecimal(day.clean.pressureMslMean)}hPa</dd>
        </div>
      </dl>
    </section>
  );
}

export default DailyPersonalityPanel;

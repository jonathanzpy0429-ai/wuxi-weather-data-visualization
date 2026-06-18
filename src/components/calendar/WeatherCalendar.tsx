import { useMemo, type CSSProperties } from "react";

import { DIMENSION_META, WEATHER_DIMENSIONS } from "../../data/dimensions";
import type {
  DailyPersonalityResult,
  WeatherDimension,
} from "../../types/personality";
import styles from "./WeatherCalendar.module.css";

interface WeatherCalendarProps {
  data: readonly DailyPersonalityResult[];
  availableYears: readonly number[];
  year: number;
  selectedDate: string | null;
  selectedDimension: WeatherDimension;
  onYearChange: (year: number) => void;
  onDimensionChange: (dimension: WeatherDimension) => void;
  onSelectDate: (date: string) => void;
}

const weekdayLabels = ["一", "二", "三", "四", "五", "六", "日"];

function WeatherCalendar({
  data,
  availableYears,
  year,
  selectedDate,
  selectedDimension,
  onYearChange,
  onDimensionChange,
  onSelectDate,
}: WeatherCalendarProps) {
  const dates = useMemo(() => getDatesInYear(year), [year]);
  const recordsByDate = useMemo(
    () =>
      new Map(
        data
          .filter((record) => record.year === year)
          .map((record) => [record.date, record]),
      ),
    [data, year],
  );

  return (
    <section className={styles.calendarPanel}>
      <div className={styles.panelHeader}>
        <div>
          <p className={styles.kicker}>Year view</p>
          <h2>年度天气情绪日历</h2>
        </div>
        <span className={styles.mockBadge}>Mock data</span>
      </div>

      <div className={styles.controls} aria-label="日历控制">
        <label>
          <span>年份</span>
          <select
            value={year}
            onChange={(event) => onYearChange(Number(event.target.value))}
          >
            {availableYears.map((availableYear) => (
              <option key={availableYear} value={availableYear}>
                {availableYear}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>展示维度</span>
          <select
            value={selectedDimension}
            onChange={(event) =>
              onDimensionChange(event.target.value as WeatherDimension)
            }
          >
            {WEATHER_DIMENSIONS.map((dimension) => (
              <option key={dimension} value={dimension}>
                {DIMENSION_META[dimension].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.legend}>
        <span>{DIMENSION_META[selectedDimension].label}</span>
        <div>
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>

      <div className={styles.calendarScrollArea}>
        <div className={styles.weekdays} aria-hidden="true">
          {weekdayLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>

        <div className={styles.calendarGrid} aria-label={`${year} 年 mock 日历`}>
          {dates.map((date, index) => {
            const record = recordsByDate.get(date);
            const score = record?.scores[selectedDimension] ?? 0;
            const isSelected = selectedDate === date;
            const style = {
              "--cell-bg": record
                ? withAlpha(DIMENSION_META[selectedDimension].color, score)
                : "#e5e7eb",
              "--cell-border": record
                ? DIMENSION_META[record.dominantType.primary].color
                : "#cbd5e1",
              gridColumnStart: index === 0 ? getMondayColumn(date) : undefined,
            } as CSSProperties;

            return (
              <button
                aria-label={record ? getCellLabel(record, selectedDimension) : date}
                className={isSelected ? styles.selectedCell : styles.calendarCell}
                disabled={!record}
                key={date}
                onClick={() => onSelectDate(date)}
                style={style}
                title={record ? getCellLabel(record, selectedDimension) : date}
                type="button"
              >
                <span>{Number(date.slice(8, 10))}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function getDatesInYear(year: number): string[] {
  const dates: string[] = [];

  for (
    let date = new Date(Date.UTC(year, 0, 1));
    date.getUTCFullYear() === year;
    date = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate() + 1))
  ) {
    dates.push(formatDate(date));
  }

  return dates;
}

function getMondayColumn(date: string): number {
  const utcDate = new Date(`${date}T00:00:00Z`);
  const day = utcDate.getUTCDay();

  return day === 0 ? 7 : day;
}

function formatDate(date: Date): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function withAlpha(hex: string, score: number): string {
  const normalizedScore = Math.max(0, Math.min(100, score));
  const alpha = 0.18 + (normalizedScore / 100) * 0.72;
  const red = Number.parseInt(hex.slice(1, 3), 16);
  const green = Number.parseInt(hex.slice(3, 5), 16);
  const blue = Number.parseInt(hex.slice(5, 7), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(2)})`;
}

function getCellLabel(
  record: DailyPersonalityResult,
  dimension: WeatherDimension,
): string {
  return `${record.date} | 主导 ${record.dominantType.label} | ${
    DIMENSION_META[dimension].label
  } ${Math.round(record.scores[dimension])}`;
}

export default WeatherCalendar;

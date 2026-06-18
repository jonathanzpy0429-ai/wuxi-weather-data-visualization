import { useEffect, useMemo, useState } from "react";

import DailyPersonalityPanel from "../components/DailyPersonalityPanel";
import EvolutionPanel from "../components/EvolutionPanel";
import WeatherCalendar from "../components/calendar/WeatherCalendar";
import { DIMENSION_META } from "../data/dimensions";
import { useWeatherPersonalityData } from "../data/useWeatherPersonalityData";
import type { WeatherDimension } from "../types/personality";
import styles from "./Dashboard.module.css";

function Dashboard() {
  const { dataset, status } = useWeatherPersonalityData();
  const [selectedYear, setSelectedYear] = useState<number>(dataset.defaultYear);
  const [selectedDate, setSelectedDate] = useState<string>(dataset.defaultDate);
  const [selectedDimension, setSelectedDimension] =
    useState<WeatherDimension>("enthusiasm");

  useEffect(() => {
    if (!dataset.availableYears.includes(selectedYear)) {
      setSelectedYear(dataset.defaultYear);
    }

    if (!dataset.daily.some((record) => record.date === selectedDate)) {
      setSelectedDate(dataset.defaultDate);
    }
  }, [dataset, selectedDate, selectedYear]);

  const selectedDay = useMemo(
    () =>
      dataset.daily.find((record) => record.date === selectedDate) ?? null,
    [dataset.daily, selectedDate],
  );

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    setSelectedDate((currentDate) => {
      const sameMonthDay = `${year}-${currentDate.slice(5)}`;
      const matchingDay = dataset.daily.find(
        (record) => record.date === sameMonthDay,
      );

      if (matchingDay) {
        return matchingDay.date;
      }

      return (
        dataset.daily.find((record) => record.year === year)?.date ??
        dataset.defaultDate
      );
    });
  };

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.brand} aria-label="无锡天气性格图谱">
          <span className={styles.brandMark}>W</span>
          <span>
            <strong>无锡天气性格图谱</strong>
            <small>Wuxi Weather Personality Atlas</small>
          </span>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="page-title">
          <div>
            <p className={styles.kicker}>
              {status === "loading" ? "Loading data" : dataset.sourceLabel}
            </p>
            <h1 id="page-title">从原始天气记录生成城市天气人格</h1>
            <p className={styles.lead}>
              页面展示的数据经过完整管线处理：原始数据、清洗派生、分位数归一化、六维人格计算、月度和年度聚合，再进入可视化区域。
            </p>
          </div>

          <aside className={styles.statePanel} aria-label="当前交互状态">
            <span>{dataset.source === "real" ? "Real data" : "Mock fallback"}</span>
            <dl>
              <div>
                <dt>年份</dt>
                <dd>{selectedYear}</dd>
              </div>
              <div>
                <dt>日期</dt>
                <dd>{selectedDate}</dd>
              </div>
              <div>
                <dt>维度</dt>
                <dd>{DIMENSION_META[selectedDimension].label}</dd>
              </div>
            </dl>
          </aside>
        </section>

        <section className={styles.workspace} aria-label="页面原型区域">
          <WeatherCalendar
            availableYears={dataset.availableYears}
            data={dataset.daily}
            onDimensionChange={setSelectedDimension}
            onSelectDate={setSelectedDate}
            onYearChange={handleYearChange}
            selectedDate={selectedDate}
            selectedDimension={selectedDimension}
            year={selectedYear}
          />

          <DailyPersonalityPanel day={selectedDay} />

          <EvolutionPanel
            monthlyData={dataset.monthly}
            onDimensionChange={setSelectedDimension}
            selectedDimension={selectedDimension}
            trendAnalysis={dataset.trendAnalysis}
            yearlyData={dataset.yearly}
          />
        </section>
      </main>
    </div>
  );
}

export default Dashboard;

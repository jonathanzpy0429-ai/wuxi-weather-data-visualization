# AGENTS.md

## Project

This project is called “无锡天气性格图谱”.

It is a web application that analyzes Wuxi historical weather data from the last 10 years and transforms daily weather records into six personality-like weather dimensions:

- 热情度
- 湿润度
- 波动度
- 爆发度
- 宜人度
- 忧郁度

The app should present the results through:
1. 年度天气情绪日历
2. 单日天气人格雷达图
3. 长期天气人格演化分析

## Tech Direction

Use:
- React
- TypeScript
- Vite
- Recharts or ECharts
- Tailwind CSS or CSS Modules

Weather data should come from Open-Meteo Historical Weather API, or from local cached JSON/CSV files generated from that API.

## Core Rules

Do not hard-code final weather personality scores.

All personality dimensions must be calculated from weather data through explicit formulas.

Keep these layers separated:
- data fetching
- data cleaning
- normalization
- weather personality formula calculation
- UI rendering

Formula code must not be written inside UI components.

Use TypeScript types for:
- raw weather records
- normalized weather records
- daily personality scores
- monthly summaries
- yearly summaries

## Formula Rules

Each personality dimension outputs a score from 0 to 100.

Use percentile normalization based on Wuxi historical data:

X_n = (X - P5(X)) / (P95(X) - P5(X))

Clamp normalized values into [0, 1].

If hourly weather data is unavailable, use the daily fallback formula for 爆发度.

## Pages

### 1. Weather Calendar

A yearly calendar heatmap.

Each day is one grid cell.

The color represents the selected weather personality dimension or dominant daily type.

Clicking a day opens daily details.

### 2. Daily Personality Detail

Show:
- selected date
- six personality dimension scores
- radar chart
- rule-based weather personality summary

The summary must be generated from score thresholds and data rules, not manually written per day.

### 3. Long-Term Evolution

Show:
- monthly trends
- yearly trends
- line charts for each dimension
- turning points based on moving averages or year-over-year changes

## Code Quality

Before finishing each implementation task:
- run type checking
- run tests if tests exist
- make sure the app starts successfully
- explain what changed and where

Prefer small vertical slices over huge rewrites.

Do not add unnecessary dependencies without explaining why.
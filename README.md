# 无锡天气性格图谱

Wuxi Weather Personality Atlas 是一个 React + TypeScript + Vite 数据可视化应用。它读取无锡历史天气数据，将每日记录经过清洗、归一化和公式计算后，转换为六个天气人格维度：

- 热情度
- 湿润度
- 波动度
- 爆发度
- 宜人度
- 忧郁度

## 技术栈

- React
- TypeScript
- Vite
- Vitest
- CSS Modules / plain CSS
- Open-Meteo Historical Weather API

## 数据流

完整数据流在 `src/data/weatherPipeline.ts` 中编排：

```txt
Open-Meteo 原始 JSON
→ cleanDailyWeatherRecords
→ buildNormalizationStats / normalizeWeatherRecord
→ calculateWeatherPersonalityScore
→ aggregateMonthlyPersonality / aggregateYearlyPersonality
→ analyzePersonalityTrends
→ 页面展示
```

公式集中在 `src/lib/weatherFormula.ts`，UI 组件只消费处理好的 `DailyPersonalityResult`、`MonthlyPersonalitySummary` 和 `YearlyPersonalitySummary`。

## 本地运行

安装依赖：

```bash
npm install
```

启动开发服务器：

```bash
npm run dev
```

构建生产版本：

```bash
npm run build
```

运行测试：

```bash
npm run test
```

运行类型检查：

```bash
npm run typecheck
```

## 获取真实天气数据

默认数据文件位置：

```txt
public/data/wuxi_weather_raw_daily.json
```

生成或更新本地 Open-Meteo 数据：

```bash
npm run fetch:weather
```

也可以指定日期范围和输出路径：

```bash
npm run fetch:weather -- --start-date 2025-01-01 --end-date 2025-01-31 --output public/data/test.json
```

如果真实 JSON 文件不存在或加载失败，应用会显示清晰提示，并回退到 mock 数据，方便继续验证页面交互。

## 主要目录

```txt
src/components/      UI 组件
src/data/            mock 数据、真实数据加载 hook、数据管线
src/lib/             清洗、归一化、公式、聚合、摘要规则
src/pages/           页面容器
src/types/           核心 TypeScript 类型
public/data/         本地缓存天气 JSON
scripts/             数据拉取脚本
```

## 验收状态

当前项目支持：

- 年度天气情绪日历
- 单日天气人格详情和雷达图
- 长期天气人格演化趋势
- 真实 Open-Meteo 本地 JSON 接入
- mock fallback
- 基于规则的单日和长期摘要
- 自动化测试、类型检查和生产构建

所有最终人格分数均由数据管线和公式计算得到，没有按日期手写固定分数。

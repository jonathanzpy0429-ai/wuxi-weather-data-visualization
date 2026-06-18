# 004 数据清洗与派生字段

阶段：数据清洗

## 目标

把 Open-Meteo 原始响应清洗成项目内部稳定的日天气记录，并补充后续公式所需的派生字段。

## 任务范围

- 实现 API 字段到 `DailyWeatherRaw` 的命名转换。
- 校验每日字段长度、日期连续性和关键字段有效性。
- 实现缺失值处理策略：
  - 优先使用前后 3 天线性插值。
  - 无法插值时使用同月份历史中位数。
  - 仍无法处理时标记为 invalid。
- 计算派生字段：
  - `sunshineHours`
  - `dailyTempRange`
  - `tempDelta1d`
  - `pressureDelta1d`
  - `humidityDelta1d`
  - `windDelta1d`
  - `rainIntensity`
  - `rainStreak`

## 验收标准

- 清洗函数输入原始天气记录，输出派生日天气记录。
- 第一条记录的日际变化字段有明确处理方式。
- 连续降水天数按 `precipitationSum > 0.1` 计算。
- 清洗逻辑不依赖 React 组件。
- 类型检查通过。

## 不包含

- 不计算 P5/P95。
- 不计算六维人格分数。
- 不做 UI 展示。


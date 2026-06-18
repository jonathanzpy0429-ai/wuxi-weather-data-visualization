# 002 数据类型定义

阶段：数据类型

## 目标

建立天气数据、人格式分、聚合结果和维度配置的 TypeScript 类型，作为后续所有开发的稳定契约。

## 任务范围

- 定义原始日天气数据类型 `DailyWeatherRaw`。
- 定义派生日天气数据类型 `DailyWeatherDerived`。
- 定义天气人格维度联合类型 `WeatherDimension`。
- 定义每日六维分数类型 `WeatherPersonalityScore`。
- 定义每日完整对象 `WeatherPersonalityDay`。
- 定义月度汇总、年度汇总和趋势分析相关类型。
- 定义归一化统计类型 `NormalizationStats`。
- 明确字段单位，例如摄氏度、毫米、小时、秒、m/s、hPa。

## 验收标准

- 所有核心数据结构都有 TypeScript 类型。
- 类型文件和 UI 文件分离。
- 字段命名使用前端 camelCase。
- 后续任务可以直接引用这些类型，不需要重新定义。
- 类型检查通过。

## 不包含

- 不写数据请求。
- 不写清洗、归一化或公式逻辑。
- 不创建真实天气数据文件。


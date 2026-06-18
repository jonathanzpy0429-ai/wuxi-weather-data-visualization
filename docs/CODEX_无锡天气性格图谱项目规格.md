# Codex 项目规格文档：无锡天气性格图谱

> 项目目标：基于无锡近 10 年气象数据，构建一套类似 MBTI 的「城市天气性格」分析系统。系统需要将每日天气数据转化为 6 个天气人格维度，并在网页中展示年度天气情绪日历、单日人格雷达图、长期人格演化趋势。

---

## 0. 给 Codex 的执行要求

请按照本文档开发一个前端数据可视化项目，核心不是做一个普通天气看板，而是做一个「城市天气人格分析」应用。所有人格分数必须由数据公式计算得到，不能手写死。所有公式、权重、阈值需要集中放在配置文件中，方便后续调整。界面需要具有作品集展示感，避免做成土味政务大屏。人类已经发明了太多丑陋仪表盘，这个项目不要再添砖加瓦。

---

## 1. 项目名称

中文名：无锡天气性格图谱  
英文名：Wuxi Weather Personality Atlas

---

## 2. 技术路线

### 2.1 数据来源

优先使用 Open-Meteo Historical Weather API 获取无锡近 10 年历史天气数据。

推荐无锡坐标：

```txt
latitude=31.4912
longitude=120.3119
timezone=Asia/Shanghai
```

建议数据范围使用完整自然年，便于年度趋势分析：

```txt
start_date=2016-01-01
end_date=2025-12-31
```

如果希望做滚动近 10 年，也可以使用当前日期前推 10 年，但年度图表会不如完整自然年清晰。

### 2.2 推荐 API 参数

优先使用日数据，降低数据量和开发复杂度：

```txt
https://archive-api.open-meteo.com/v1/archive
?latitude=31.4912
&longitude=120.3119
&start_date=2016-01-01
&end_date=2025-12-31
&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min,apparent_temperature_mean,precipitation_sum,precipitation_hours,rain_sum,sunshine_duration,shortwave_radiation_sum,wind_speed_10m_mean,wind_speed_10m_max,wind_gusts_10m_max,pressure_msl_mean,cloud_cover_mean,relative_humidity_2m_mean,dew_point_2m_mean
&temperature_unit=celsius
&wind_speed_unit=ms
&precipitation_unit=mm
&timezone=Asia%2FShanghai
&models=era5
```

说明：

- `wind_speed_unit=ms`：统一使用 m/s，方便计算人体舒适风速。
- `temperature_unit=celsius`：统一摄氏度。
- `precipitation_unit=mm`：统一毫米。
- `models=era5`：为了 10 年尺度的一致性，优先使用同一再分析模型。

### 2.3 可选小时数据

「爆发度」如果想做得更准，可以额外请求小时数据：

```txt
hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,pressure_msl,wind_speed_10m,wind_gusts_10m,cloud_cover,weather_code
```

但小时数据量会明显变大，第一版可以先用日数据 fallback 方案，别一上来就把项目做成气象局数据仓库，前端会当场昏迷。

---

## 3. 原始天气字段规范

### 3.1 基础字段

每日数据对象统一整理为：

```ts
export interface DailyWeatherRaw {
  date: string;                    // YYYY-MM-DD
  temperatureMean: number;          // 日平均气温，°C
  temperatureMax: number;           // 日最高气温，°C
  temperatureMin: number;           // 日最低气温，°C
  apparentTemperatureMean: number;  // 平均体感温度，°C
  relativeHumidityMean: number;     // 平均相对湿度，%
  dewPointMean: number;             // 平均露点温度，°C
  precipitationSum: number;         // 日总降水量，mm
  precipitationHours: number;       // 降水小时数，h
  rainSum: number;                  // 日总降雨量，mm
  sunshineDuration: number;         // 日照时长，秒
  shortwaveRadiationSum: number;    // 短波辐射总量，MJ/m² 或 API 返回单位
  windSpeedMean: number;            // 平均风速，m/s
  windSpeedMax: number;             // 最大风速，m/s
  windGustsMax: number;             // 最大阵风，m/s
  pressureMslMean: number;          // 平均海平面气压，hPa
  cloudCoverMean: number;           // 平均云量，%
}
```

### 3.2 派生字段

清洗后补充以下派生字段：

```ts
export interface DailyWeatherDerived extends DailyWeatherRaw {
  sunshineHours: number;       // sunshineDuration / 3600
  dailyTempRange: number;      // temperatureMax - temperatureMin
  tempDelta1d: number;         // abs(today.temperatureMean - yesterday.temperatureMean)
  pressureDelta1d: number;     // abs(today.pressureMslMean - yesterday.pressureMslMean)
  humidityDelta1d: number;     // abs(today.relativeHumidityMean - yesterday.relativeHumidityMean)
  windDelta1d: number;         // abs(today.windSpeedMean - yesterday.windSpeedMean)
  rainIntensity: number;       // precipitationSum / max(precipitationHours, 1)
  rainStreak: number;          // 连续降水日数
}
```

---

## 4. 统一归一化方法

所有维度分数统一输出为 0–100。

为了避免极端天气把尺度拉歪，采用 5%–95% 分位数归一化，而不是简单最大最小值归一化。

### 4.1 普通归一化

```txt
norm(x, key) = clip((x - P5(key)) / (P95(key) - P5(key)), 0, 1)
```

其中：

```txt
P5(key)  = 该指标在 10 年数据中的第 5 百分位数
P95(key) = 该指标在 10 年数据中的第 95 百分位数
clip(v, 0, 1) = 小于 0 记为 0，大于 1 记为 1
```

### 4.2 降水类数据归一化

降水数据通常高度偏态，不能直接归一化，否则大多数无雨天会挤在 0 附近。使用 `log1p` 处理：

```txt
rainNorm = norm(log(1 + precipitationSum), logRain)
```

降水强度同理：

```txt
rainIntensityNorm = norm(log(1 + rainIntensity), logRainIntensity)
```

### 4.3 反向归一化

用于日照不足、低气压等指标：

```txt
inverseNorm(x, key) = 1 - norm(x, key)
```

---

## 5. 六个天气人格维度

最终每日输出：

```ts
export interface WeatherPersonalityScore {
  date: string;
  enthusiasm: number;   // 热情度
  moisture: number;     // 湿润度
  volatility: number;   // 波动度
  burstiness: number;   // 爆发度
  comfort: number;      // 宜人度
  melancholy: number;   // 忧郁度
}
```

---

# 5.1 热情度 Enthusiasm

## 含义

表示天气的炎热、明亮、活跃、能量充沛程度。

## 需要数据

- 日平均气温 `temperatureMean`
- 日最高气温 `temperatureMax`
- 平均体感温度 `apparentTemperatureMean`
- 日照时长 `sunshineHours`

## 归一化变量

```txt
TmeanN = norm(temperatureMean, temperatureMean)
TmaxN = norm(temperatureMax, temperatureMax)
ApparentN = norm(apparentTemperatureMean, apparentTemperatureMean)
SunN = norm(sunshineHours, sunshineHours)
```

## 计算公式

```txt
enthusiasm = 100 * (
  0.35 * TmeanN +
  0.25 * TmaxN +
  0.20 * ApparentN +
  0.20 * SunN
)
```

## 解释

- 气温越高，热情度越高。
- 体感温度越高，热情度越高。
- 日照越长，热情度越高。
- 这个维度不要加入湿度，否则会和湿润度混在一起，最后六个维度像一锅被雨泡烂的粥。

---

# 5.2 湿润度 Moisture

## 含义

表示空气潮湿、水汽充足、降水明显的程度。

## 需要数据

- 平均相对湿度 `relativeHumidityMean`
- 平均露点温度 `dewPointMean`
- 日总降水量 `precipitationSum`
- 降水小时数 `precipitationHours`

## 归一化变量

```txt
RHN = norm(relativeHumidityMean, relativeHumidityMean)
DewN = norm(dewPointMean, dewPointMean)
RainN = norm(log(1 + precipitationSum), logRain)
RainHoursN = precipitationHours / 24
```

## 计算公式

```txt
moisture = 100 * (
  0.35 * RHN +
  0.25 * DewN +
  0.25 * RainN +
  0.15 * RainHoursN
)
```

## 解释

- 相对湿度体现空气含水感。
- 露点温度体现真实水汽含量，比单纯相对湿度更稳定。
- 降水量体现地表湿润程度。
- 降水小时数体现“连绵感”，很适合无锡这种江南语境。

---

# 5.3 波动度 Volatility

## 含义

表示天气是否反复、不稳定、变化频繁。

## 需要数据

- 日最高气温 `temperatureMax`
- 日最低气温 `temperatureMin`
- 日平均气温 `temperatureMean`
- 平均海平面气压 `pressureMslMean`
- 平均相对湿度 `relativeHumidityMean`
- 平均风速 `windSpeedMean`

## 派生变量

```txt
dailyTempRange = temperatureMax - temperatureMin
tempDelta1d = abs(temperatureMean[t] - temperatureMean[t-1])
pressureDelta1d = abs(pressureMslMean[t] - pressureMslMean[t-1])
humidityDelta1d = abs(relativeHumidityMean[t] - relativeHumidityMean[t-1])
windDelta1d = abs(windSpeedMean[t] - windSpeedMean[t-1])
```

## 归一化变量

```txt
DTRN = norm(dailyTempRange, dailyTempRange)
DeltaTN = norm(tempDelta1d, tempDelta1d)
DeltaPN = norm(pressureDelta1d, pressureDelta1d)
DeltaRHN = norm(humidityDelta1d, humidityDelta1d)
DeltaWN = norm(windDelta1d, windDelta1d)
```

## 计算公式

```txt
volatility = 100 * (
  0.25 * DTRN +
  0.25 * DeltaTN +
  0.20 * DeltaPN +
  0.15 * DeltaRHN +
  0.15 * DeltaWN
)
```

## 解释

- 日较差大，说明一天内部变化明显。
- 日际温差大，说明天气切换明显。
- 气压变化常对应天气系统活动。
- 湿度和风速变化用于捕捉天气体感变化。

---

# 5.4 爆发度 Burstiness

## 含义

表示暴雨、强风、骤变等突发性天气冲击。

## 版本 A：只有日数据时使用

### 需要数据

- 日总降水量 `precipitationSum`
- 降水小时数 `precipitationHours`
- 最大风速 `windSpeedMax`
- 最大阵风 `windGustsMax`
- 日平均气温变化 `tempDelta1d`
- 平均气压变化 `pressureDelta1d`

### 派生变量

```txt
rainIntensity = precipitationSum / max(precipitationHours, 1)
```

### 归一化变量

```txt
RainIntensityN = norm(log(1 + rainIntensity), logRainIntensity)
WindMaxN = norm(windSpeedMax, windSpeedMax)
GustMaxN = norm(windGustsMax, windGustsMax)
DeltaTN = norm(tempDelta1d, tempDelta1d)
DeltaPN = norm(pressureDelta1d, pressureDelta1d)
```

### 计算公式

```txt
burstiness = 100 * (
  0.30 * RainIntensityN +
  0.25 * GustMaxN +
  0.15 * WindMaxN +
  0.15 * DeltaTN +
  0.15 * DeltaPN
)
```

## 版本 B：有小时数据时使用，推荐增强版

### 额外需要数据

- 小时降水 `hourly.precipitation`
- 小时阵风 `hourly.wind_gusts_10m`
- 小时气温 `hourly.temperature_2m`
- 小时气压 `hourly.pressure_msl`

### 派生变量

```txt
maxHourlyRain = max(hourly.precipitation of this day)
maxHourlyGust = max(hourly.wind_gusts_10m of this day)
maxTempChange3h = max(abs(temp[h] - temp[h-3]))
maxPressureChange3h = max(abs(pressure[h] - pressure[h-3]))
```

### 计算公式

```txt
burstiness = 100 * (
  0.35 * norm(log(1 + maxHourlyRain), logMaxHourlyRain) +
  0.25 * norm(maxHourlyGust, maxHourlyGust) +
  0.20 * norm(maxTempChange3h, maxTempChange3h) +
  0.20 * norm(maxPressureChange3h, maxPressureChange3h)
)
```

## 解释

- 爆发度强调短时冲击，不等于普通下雨。
- 如果只有日数据，只能做近似。
- 不要强行用 `weather_code` 判断雷暴，因为 Open-Meteo 历史天气的 weather code 不一定能可靠估计雷暴，强行用会让项目从数据分析滑向玄学民俗。

---

# 5.5 宜人度 Comfort

## 含义

表示天气是否适合人体感受和户外活动。它不是“越晴越好”，也不是“越热越好”。夏天晴朗高温高湿并不宜人，只是太阳把人类烤得很民主。

## 需要数据

- 日平均气温 `temperatureMean`
- 平均相对湿度 `relativeHumidityMean`
- 平均风速 `windSpeedMean`
- 日总降水量 `precipitationSum`
- 日照时长 `sunshineHours`

## 舒适函数

宜人度使用“接近理想值”的高斯型函数，不使用普通归一化。

### 温度舒适度

理想日均气温设为 22°C：

```txt
comfortTemp = exp(-((temperatureMean - 22) / 7)^2)
```

### 湿度舒适度

理想相对湿度设为 55%：

```txt
comfortHumidity = exp(-((relativeHumidityMean - 55) / 20)^2)
```

### 风速舒适度

理想平均风速设为 2 m/s：

```txt
comfortWind = exp(-((windSpeedMean - 2) / 2.5)^2)
```

### 降水舒适度

降水越多越不适合户外：

```txt
comfortRain = 1 - norm(log(1 + precipitationSum), logRain)
```

### 日照舒适度

理想日照时长设为 6 小时，过阴和暴晒都扣分：

```txt
comfortSun = exp(-((sunshineHours - 6) / 4)^2)
```

### 闷热惩罚项

无锡夏季高温高湿会显著降低舒适度，因此加入惩罚项：

```txt
heatHumidityPenalty = clip((temperatureMean - 28) / 8, 0, 1) * clip((relativeHumidityMean - 70) / 25, 0, 1)
```

## 计算公式

```txt
comfortBase = 100 * (
  0.35 * comfortTemp +
  0.20 * comfortHumidity +
  0.15 * comfortWind +
  0.15 * comfortRain +
  0.15 * comfortSun
)

comfort = clip(comfortBase - 15 * heatHumidityPenalty, 0, 100)
```

## 解释

- 宜人度是非线性指标。
- 过冷、过热、过湿、降水、暴晒都会降低宜人度。
- 这比简单用温度和晴天判断靠谱得多，虽然这要求我们承认人体不是一台只会“晴天开心”的廉价传感器。

---

# 5.6 忧郁度 Melancholy

## 含义

表示阴沉、少日照、连绵降水、低气压和潮湿带来的压抑感。

## 需要数据

- 日照时长 `sunshineHours`
- 平均云量 `cloudCoverMean`
- 日总降水量 `precipitationSum`
- 平均相对湿度 `relativeHumidityMean`
- 平均海平面气压 `pressureMslMean`

## 派生变量

### 连续降水日

```txt
if precipitationSum[t] > 0.1:
  rainStreak[t] = rainStreak[t-1] + 1
else:
  rainStreak[t] = 0
```

连续降水日归一化：

```txt
rainStreakN = clip(rainStreak / 7, 0, 1)
```

### 低气压感

```txt
lowPressureN = 1 - norm(pressureMslMean, pressureMslMean)
```

### 低日照感

```txt
lowSunN = 1 - norm(sunshineHours, sunshineHours)
```

### 云量归一化

```txt
cloudN = cloudCoverMean / 100
```

## 计算公式

```txt
melancholy = 100 * (
  0.35 * lowSunN +
  0.25 * cloudN +
  0.20 * rainStreakN +
  0.10 * norm(relativeHumidityMean, relativeHumidityMean) +
  0.10 * lowPressureN
)
```

## 解释

- 忧郁度不是“下雨量”本身，而是低日照、阴云、连绵和湿气的综合感受。
- 如果后续接入空气质量数据，可以加入 PM2.5 或能见度，但 Open-Meteo Historical Weather API 的基础历史天气字段里不应强行假设有能见度。

---

## 6. 每日天气人格对象

计算完成后，每天生成一个对象：

```ts
export interface WeatherPersonalityDay {
  date: string;
  year: number;
  month: number;
  day: number;
  raw: DailyWeatherRaw;
  derived: DailyWeatherDerived;
  scores: WeatherPersonalityScore;
  dominantDimension: WeatherDimension;
  dailyLabel: string;
  summary: string;
}
```

---

## 7. 人格标签生成规则

### 7.1 维度高低判断

为了避免所有夏天都被判为热情、所有冬天都被判为冷淡，提供两套标签模式。

### 模式 A：绝对人格标签

直接使用 0–100 分判断：

```txt
score >= 67: 高
score <= 33: 低
33 < score < 67: 中
```

适合每日雷达图和直观展示。

### 模式 B：相对人格标签

与同月份 10 年历史分布比较：

```txt
relativeScore = 当前分数在同月份历史分数中的百分位
relativeScore >= 0.60: 偏高
relativeScore <= 0.40: 偏低
otherwise: 接近常年
```

适合长期演化分析。

### 7.2 单日主导性格

```txt
dominantDimension = 分数最高的维度
```

如果最高维度与第二高维度差距小于 5 分，则显示双主导：

```txt
热情-湿润型
阴郁-波动型
宜人-明朗型
```

### 7.3 月度天气人格

每月维度分数取该月每日均值：

```txt
monthlyScore[dimension] = mean(dailyScore[dimension] in this month)
```

月度标签取前两个最高维度：

```txt
monthlyLabel = top2(monthlyScore)
```

示例：

```txt
热湿型
闷热波动型
阴雨忧郁型
清爽宜人型
```

---

## 8. 自动人格摘要生成规则

自动摘要必须由规则生成，不能手写死固定文案。

### 8.1 单日摘要模板

输入：当天 6 个维度分数。

规则示例：

```ts
if enthusiasm >= 70 && moisture >= 70 && comfort <= 45:
  add("高温与高湿叠加，闷热感明显。")

if melancholy >= 70 && sunshineHours < 2:
  add("日照不足且云量偏高，整体氛围偏阴沉。")

if volatility >= 70:
  add("天气变化幅度较大，呈现出不稳定特征。")

if burstiness >= 70:
  add("短时冲击性天气特征明显，需要关注强降水或强风。")

if comfort >= 70:
  add("整体体感较舒适，适合户外活动。")

if moisture >= 70 && melancholy >= 60:
  add("呈现出典型江南湿润与连绵感。")
```

### 8.2 摘要输出格式

```txt
今天的无锡天气人格偏向「热湿波动型」。高温与高湿叠加，闷热感明显；天气变化幅度较大，呈现出不稳定特征；整体宜人度偏低。
```

### 8.3 长期摘要规则

年度趋势摘要需要基于线性趋势和极值年份生成。

计算每个维度的年度均值：

```txt
yearlyScore[year][dimension] = mean(dailyScore[dimension] in year)
```

趋势斜率：

```txt
slope = linearRegression(year, yearlyScore).slope
```

判断规则：

```txt
if slope > 0.8:
  "该维度呈明显上升趋势"
elif slope < -0.8:
  "该维度呈明显下降趋势"
else:
  "该维度整体较稳定"
```

关键转折年：

```txt
change[year] = abs(yearlyScore[year] - yearlyScore[year-1])
turningYear = year with max(change)
```

---

## 9. 页面结构

项目需要 3 个核心界面。

---

# 9.1 页面一：年度天气情绪日历

## 功能

- 展示某一年的每日天气人格。
- 每一天一个格子，类似 GitHub contribution calendar。
- 颜色代表当天主导人格维度。
- 颜色深浅代表该主导维度强度。
- 点击某一天后，进入或联动显示人格雷达图。

## 交互

- 年份切换：2016–2025。
- 鼠标悬停显示：日期、主导人格、6 个维度简表。
- 点击日期：更新雷达图和摘要。

## 颜色建议

```ts
const dimensionColors = {
  enthusiasm: "#F59E0B",  // 暖橙
  moisture: "#38BDF8",    // 水蓝
  volatility: "#A78BFA",  // 紫色
  burstiness: "#EF4444",  // 红色
  comfort: "#22C55E",     // 绿色
  melancholy: "#64748B",  // 灰蓝
};
```

---

# 9.2 页面二：天气人格雷达图

## 功能

- 点击日历中的某一天后，展示该日 6 个维度分数。
- 使用雷达图展示：热情度、湿润度、波动度、爆发度、宜人度、忧郁度。
- 旁边展示规则生成的人格摘要。
- 展示原始关键天气数据，方便解释分数来源。

## 必须展示的数据

```txt
日期
日均温
最高温
相对湿度
降水量
风速
气压
日照时长
云量
6 个维度分数
自动摘要
```

---

# 9.3 页面三：长期人格演化

## 功能

- 展示 2016–2025 年各维度年度均值变化。
- 支持切换维度折线图。
- 展示月度热力图或堆叠趋势图。
- 自动识别关键转折年。
- 生成长期天气性格总结。

## 图表建议

- 年度折线图：展示单个维度 10 年变化。
- 多维雷达对比：比较不同年份的天气人格。
- 月度热力图：横轴月份，纵轴年份，颜色表示某维度强度。

---

## 10. 推荐前端技术栈

```txt
Vite + React + TypeScript
Tailwind CSS
Recharts
D3-scale 或自定义颜色映射
date-fns
PapaParse，可选，用于 CSV 读写
```

---

## 11. 推荐项目结构

```txt
wuxi-weather-personality/
  public/
    data/
      wuxi_weather_raw_daily.json
      wuxi_weather_personality_daily.json
      wuxi_weather_personality_monthly.json
      wuxi_weather_personality_yearly.json
  src/
    api/
      openMeteo.ts
    config/
      dimensions.ts
      thresholds.ts
      colors.ts
    data/
      transformWeather.ts
    utils/
      normalize.ts
      formulas.ts
      deriveFields.ts
      summaryRules.ts
      trendAnalysis.ts
    components/
      CalendarHeatmap.tsx
      RadarPanel.tsx
      PersonalitySummary.tsx
      TrendChart.tsx
      YearSelector.tsx
      MetricCard.tsx
    pages/
      Dashboard.tsx
    types/
      weather.ts
      personality.ts
    App.tsx
    main.tsx
```

---

## 12. 核心 TypeScript 类型

```ts
export type WeatherDimension =
  | "enthusiasm"
  | "moisture"
  | "volatility"
  | "burstiness"
  | "comfort"
  | "melancholy";

export interface DimensionConfig {
  key: WeatherDimension;
  name: string;
  description: string;
  color: string;
  lowLabel: string;
  highLabel: string;
}
```

```ts
export interface NormalizationStats {
  [key: string]: {
    p5: number;
    p95: number;
  };
}
```

---

## 13. 公式实现规范

### 13.1 所有权重集中管理

不要把权重散落在组件里。组件只负责展示，公式只在 `formulas.ts` 里计算。

```ts
export const FORMULA_WEIGHTS = {
  enthusiasm: {
    temperatureMean: 0.35,
    temperatureMax: 0.25,
    apparentTemperatureMean: 0.20,
    sunshineHours: 0.20,
  },
  moisture: {
    relativeHumidityMean: 0.35,
    dewPointMean: 0.25,
    precipitationSum: 0.25,
    precipitationHours: 0.15,
  },
  volatility: {
    dailyTempRange: 0.25,
    tempDelta1d: 0.25,
    pressureDelta1d: 0.20,
    humidityDelta1d: 0.15,
    windDelta1d: 0.15,
  },
  burstiness: {
    rainIntensity: 0.30,
    windGustsMax: 0.25,
    windSpeedMax: 0.15,
    tempDelta1d: 0.15,
    pressureDelta1d: 0.15,
  },
  comfort: {
    temperature: 0.35,
    humidity: 0.20,
    wind: 0.15,
    rain: 0.15,
    sunshine: 0.15,
  },
  melancholy: {
    lowSunshine: 0.35,
    cloudCover: 0.25,
    rainStreak: 0.20,
    humidity: 0.10,
    lowPressure: 0.10,
  },
} as const;
```

### 13.2 分数必须截断

每个最终分数必须保证在 0–100：

```ts
function clampScore(score: number) {
  return Math.max(0, Math.min(100, score));
}
```

### 13.3 缺失值处理

```txt
如果某天某字段缺失：
1. 优先使用前后 3 天线性插值。
2. 如果无法插值，使用同月份 10 年中位数。
3. 如果仍无法计算，该日标记为 invalid，不展示在人格分析中。
```

---

## 14. 数据处理流程

```txt
1. 请求 Open-Meteo 日数据
2. 转换字段命名：API snake_case -> 前端 camelCase
3. 计算派生字段
4. 计算 10 年各指标 P5 / P95
5. 按公式计算每日 6 维人格分数
6. 生成每日主导人格与摘要
7. 聚合月度数据
8. 聚合年度数据
9. 生成长期趋势分析
10. 输出 JSON 给前端展示
```

---

## 15. 数据输出格式

### 15.1 每日数据

```json
{
  "date": "2023-07-12",
  "year": 2023,
  "month": 7,
  "day": 12,
  "scores": {
    "enthusiasm": 86,
    "moisture": 82,
    "volatility": 45,
    "burstiness": 38,
    "comfort": 28,
    "melancholy": 55
  },
  "dominantDimension": "enthusiasm",
  "dailyLabel": "热湿闷热型",
  "summary": "今天的无锡天气人格偏向热湿闷热型。高温与高湿叠加，闷热感明显；宜人度偏低，不太适合长时间户外活动。"
}
```

### 15.2 月度数据

```json
{
  "year": 2023,
  "month": 7,
  "scores": {
    "enthusiasm": 81,
    "moisture": 76,
    "volatility": 51,
    "burstiness": 47,
    "comfort": 32,
    "melancholy": 49
  },
  "monthlyLabel": "热湿闷热型"
}
```

### 15.3 年度数据

```json
{
  "year": 2023,
  "scores": {
    "enthusiasm": 58,
    "moisture": 62,
    "volatility": 49,
    "burstiness": 41,
    "comfort": 54,
    "melancholy": 57
  },
  "trendSummary": "2023 年整体呈现湿润偏高、忧郁度略高的天气性格。"
}
```

---

## 16. 视觉风格规范

### 16.1 整体风格

```txt
克制、清晰、带有轻微情绪化表达。
不要赛博朋克。
不要低饱和灰到看不清。
不要把六个颜色全都怼满屏幕，用户不是来参加色彩过敏测试的。
```

### 16.2 推荐配色

背景：

```txt
#F8F7F2
#EEF2F3
#FFFFFF
```

文字：

```txt
#111827
#475569
#94A3B8
```

维度色：

```txt
热情度 enthusiasm: #F59E0B
湿润度 moisture: #38BDF8
波动度 volatility: #A78BFA
爆发度 burstiness: #EF4444
宜人度 comfort: #22C55E
忧郁度 melancholy: #64748B
```

---

## 17. 组件开发规范

### 17.1 CalendarHeatmap

Props：

```ts
interface CalendarHeatmapProps {
  year: number;
  data: WeatherPersonalityDay[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}
```

要求：

- 每天一个方格。
- 方格颜色由 `dominantDimension` 决定。
- 透明度或深浅由该维度分数决定。
- hover 显示 tooltip。
- click 更新 selectedDate。

### 17.2 RadarPanel

Props：

```ts
interface RadarPanelProps {
  day: WeatherPersonalityDay | null;
}
```

要求：

- 展示六维雷达图。
- 展示 6 个维度数值。
- 展示自动摘要。
- 展示关键天气原始数据。

### 17.3 TrendChart

Props：

```ts
interface TrendChartProps {
  yearlyData: YearlyPersonality[];
  selectedDimension: WeatherDimension;
}
```

要求：

- 展示所选维度年度变化折线。
- 标记最高年份、最低年份和最大变化年份。
- 生成一句趋势解读。

---

## 18. 验收标准

项目完成后必须满足：

```txt
1. 能成功获取或读取无锡 2016–2025 每日天气数据。
2. 能计算每日 6 个天气人格维度，所有分数为 0–100。
3. 所有分数来自公式，不允许硬编码。
4. 能显示年度天气情绪日历。
5. 点击某一天后能显示雷达图和自动摘要。
6. 能显示 10 年长期人格演化趋势。
7. 能生成月度和年度天气人格标签。
8. 公式权重集中管理，方便调整。
9. 缺失数据有处理逻辑。
10. 页面具有设计作品集展示感，而不是廉价后台管理系统。
```

---

## 19. 第一版开发顺序

```txt
第一步：搭建 Vite + React + TypeScript 项目。
第二步：写 Open-Meteo 数据请求函数。
第三步：写数据清洗和字段转换。
第四步：写归一化工具函数。
第五步：写六维人格公式。
第六步：生成 daily/monthly/yearly 三套数据。
第七步：做日历热力图。
第八步：做雷达图和摘要卡片。
第九步：做长期趋势图。
第十步：整体视觉优化。
```

---

## 20. 给 Codex 的简短任务提示词

可以直接把下面这段作为 Codex 的任务开头：

```txt
请基于本 Markdown 文档开发一个 Vite + React + TypeScript 网页应用，项目名为「无锡天气性格图谱」。应用需要使用 Open-Meteo Historical Weather API 获取无锡 2016–2025 年每日天气数据，并按照文档中的公式计算热情度、湿润度、波动度、爆发度、宜人度、忧郁度 6 个天气人格维度。请实现年度天气情绪日历、单日人格雷达图、长期人格演化趋势三个核心界面。所有公式权重集中管理，所有摘要由规则生成，不允许硬编码人格结果。
```

---

## 21. 注意事项

- 不要用随机数模拟最终数据。
- 不要把公式写在 React 组件里。
- 不要用静态假数据冒充 API 数据。
- 不要把「宜人度」做成「晴天程度」。
- 不要把「忧郁度」做成「下雨量」。
- 不要把「爆发度」和「波动度」写成同一个东西。
- 不要让页面里出现没有解释来源的神秘分数。
- 每个图表都要能追溯到原始天气字段。

---

## 22. 参考资料

- Open-Meteo Historical Weather API：`https://open-meteo.com/en/docs/historical-weather-api`
- 项目原始方向：无锡近 10 年气象数据、六个天气人格维度、年度天气情绪日历、人格雷达图、长期人格演化。

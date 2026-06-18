import type { WeatherDimension } from "../types/personality";

export const WEATHER_DIMENSIONS: readonly WeatherDimension[] = [
  "enthusiasm",
  "moisture",
  "volatility",
  "burstiness",
  "comfort",
  "melancholy",
];

export const DIMENSION_META: Record<
  WeatherDimension,
  {
    label: string;
    shortLabel: string;
    color: string;
  }
> = {
  enthusiasm: {
    label: "热情度",
    shortLabel: "热情",
    color: "#F59E0B",
  },
  moisture: {
    label: "湿润度",
    shortLabel: "湿润",
    color: "#38BDF8",
  },
  volatility: {
    label: "波动度",
    shortLabel: "波动",
    color: "#A78BFA",
  },
  burstiness: {
    label: "爆发度",
    shortLabel: "爆发",
    color: "#EF4444",
  },
  comfort: {
    label: "宜人度",
    shortLabel: "宜人",
    color: "#22C55E",
  },
  melancholy: {
    label: "忧郁度",
    shortLabel: "忧郁",
    color: "#64748B",
  },
};

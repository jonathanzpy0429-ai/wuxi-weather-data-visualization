import { useEffect, useState } from "react";

import {
  buildMockWeatherPersonalityDataset,
  loadWeatherPersonalityDataset,
  type WeatherPersonalityDataset,
} from "./weatherPipeline";

export type WeatherDataStatus = "loading" | "ready";

export interface WeatherPersonalityDataState {
  status: WeatherDataStatus;
  dataset: WeatherPersonalityDataset;
}

export function useWeatherPersonalityData(): WeatherPersonalityDataState {
  const [state, setState] = useState<WeatherPersonalityDataState>(() => ({
    status: "loading",
    dataset: buildMockWeatherPersonalityDataset(
      "正在加载真实天气数据；加载完成前暂用 mock 数据占位。",
    ),
  }));

  useEffect(() => {
    let isActive = true;

    loadWeatherPersonalityDataset().then((dataset) => {
      if (isActive) {
        setState({
          status: "ready",
          dataset,
        });
      }
    });

    return () => {
      isActive = false;
    };
  }, []);

  return state;
}

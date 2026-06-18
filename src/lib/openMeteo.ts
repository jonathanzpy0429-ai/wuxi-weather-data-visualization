import type { RawDailyWeatherRecord } from "../types/weather";

export interface OpenMeteoLocation {
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface OpenMeteoDateRange {
  startDate: string;
  endDate: string;
}

export interface OpenMeteoDailyWeatherOptions
  extends OpenMeteoLocation,
    OpenMeteoDateRange {
  model?: string;
}

export interface OpenMeteoDailyWeatherDataset {
  source: "Open-Meteo Historical Weather API";
  fetchedAt: string;
  location: OpenMeteoLocation;
  dateRange: OpenMeteoDateRange;
  model: string;
  records: RawDailyWeatherRecord[];
}

type DailyWeatherVariable =
  | "temperature_2m_mean"
  | "temperature_2m_max"
  | "temperature_2m_min"
  | "apparent_temperature_mean"
  | "precipitation_sum"
  | "precipitation_hours"
  | "rain_sum"
  | "sunshine_duration"
  | "shortwave_radiation_sum"
  | "wind_speed_10m_mean"
  | "wind_speed_10m_max"
  | "wind_gusts_10m_max"
  | "pressure_msl_mean"
  | "cloud_cover_mean"
  | "relative_humidity_2m_mean"
  | "dew_point_2m_mean";

type OpenMeteoDailyPayload = {
  time: string[];
} & Partial<Record<DailyWeatherVariable, Array<number | null>>>;

interface OpenMeteoArchiveResponse {
  daily?: OpenMeteoDailyPayload;
  reason?: string;
  error?: boolean;
}

export const WUXI_LOCATION: OpenMeteoLocation = {
  latitude: 31.4912,
  longitude: 120.3119,
  timezone: "Asia/Shanghai",
};

export const OPEN_METEO_ARCHIVE_URL =
  "https://archive-api.open-meteo.com/v1/archive";

export const OPEN_METEO_DAILY_VARIABLES: readonly DailyWeatherVariable[] = [
  "temperature_2m_mean",
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_mean",
  "precipitation_sum",
  "precipitation_hours",
  "rain_sum",
  "sunshine_duration",
  "shortwave_radiation_sum",
  "wind_speed_10m_mean",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "pressure_msl_mean",
  "cloud_cover_mean",
  "relative_humidity_2m_mean",
  "dew_point_2m_mean",
];

export const DEFAULT_OPEN_METEO_MODEL = "era5";

export const DEFAULT_WUXI_ARCHIVE_FILE =
  "public/data/wuxi_weather_raw_daily.json";

export function getLastCompleteYearsRange(
  years = 10,
  now = new Date(),
): OpenMeteoDateRange {
  const endYear = now.getFullYear() - 1;
  const startYear = endYear - years + 1;

  return {
    startDate: `${startYear}-01-01`,
    endDate: `${endYear}-12-31`,
  };
}

export function buildOpenMeteoArchiveUrl(
  options: OpenMeteoDailyWeatherOptions,
): string {
  const url = new URL(OPEN_METEO_ARCHIVE_URL);
  url.searchParams.set("latitude", String(options.latitude));
  url.searchParams.set("longitude", String(options.longitude));
  url.searchParams.set("start_date", options.startDate);
  url.searchParams.set("end_date", options.endDate);
  url.searchParams.set("daily", OPEN_METEO_DAILY_VARIABLES.join(","));
  url.searchParams.set("temperature_unit", "celsius");
  url.searchParams.set("wind_speed_unit", "ms");
  url.searchParams.set("precipitation_unit", "mm");
  url.searchParams.set("timezone", options.timezone);
  url.searchParams.set("models", options.model ?? DEFAULT_OPEN_METEO_MODEL);

  return url.toString();
}

export async function fetchWuxiHistoricalDailyWeather(
  range = getLastCompleteYearsRange(),
): Promise<OpenMeteoDailyWeatherDataset> {
  return fetchOpenMeteoDailyWeather({
    ...WUXI_LOCATION,
    ...range,
    model: DEFAULT_OPEN_METEO_MODEL,
  });
}

export async function fetchOpenMeteoDailyWeather(
  options: OpenMeteoDailyWeatherOptions,
): Promise<OpenMeteoDailyWeatherDataset> {
  const response = await fetch(buildOpenMeteoArchiveUrl(options));

  if (!response.ok) {
    throw new Error(
      `Open-Meteo request failed with ${response.status} ${response.statusText}`,
    );
  }

  const payload = (await response.json()) as OpenMeteoArchiveResponse;

  if (payload.error) {
    throw new Error(payload.reason ?? "Open-Meteo returned an unknown error");
  }

  return {
    source: "Open-Meteo Historical Weather API",
    fetchedAt: new Date().toISOString(),
    location: {
      latitude: options.latitude,
      longitude: options.longitude,
      timezone: options.timezone,
    },
    dateRange: {
      startDate: options.startDate,
      endDate: options.endDate,
    },
    model: options.model ?? DEFAULT_OPEN_METEO_MODEL,
    records: mapOpenMeteoDailyPayload(payload.daily),
  };
}

function mapOpenMeteoDailyPayload(
  daily: OpenMeteoDailyPayload | undefined,
): RawDailyWeatherRecord[] {
  if (!daily?.time?.length) {
    throw new Error("Open-Meteo response did not include daily weather records");
  }

  return daily.time.map((date, index) => ({
    date,
    temperatureMean: getDailyValue(daily, "temperature_2m_mean", index),
    temperatureMax: getDailyValue(daily, "temperature_2m_max", index),
    temperatureMin: getDailyValue(daily, "temperature_2m_min", index),
    apparentTemperatureMean: getDailyValue(
      daily,
      "apparent_temperature_mean",
      index,
    ),
    relativeHumidityMean: getDailyValue(
      daily,
      "relative_humidity_2m_mean",
      index,
    ),
    dewPointMean: getDailyValue(daily, "dew_point_2m_mean", index),
    precipitationSum: getDailyValue(daily, "precipitation_sum", index),
    precipitationHours: getDailyValue(daily, "precipitation_hours", index),
    // If rain_sum is unavailable, precipitation_sum is the safest daily water fallback.
    rainSum: getDailyValue(daily, "rain_sum", index, "precipitation_sum"),
    sunshineDuration: getDailyValue(daily, "sunshine_duration", index),
    shortwaveRadiationSum: getDailyValue(
      daily,
      "shortwave_radiation_sum",
      index,
    ),
    // If daily mean wind is unavailable for a model, keep the wind signal from max wind.
    windSpeedMean: getDailyValue(
      daily,
      "wind_speed_10m_mean",
      index,
      "wind_speed_10m_max",
    ),
    windSpeedMax: getDailyValue(daily, "wind_speed_10m_max", index),
    windGustsMax: getDailyValue(daily, "wind_gusts_10m_max", index),
    pressureMslMean: getDailyValue(daily, "pressure_msl_mean", index),
    cloudCoverMean: getDailyValue(daily, "cloud_cover_mean", index),
  }));
}

function getDailyValue(
  daily: OpenMeteoDailyPayload,
  key: DailyWeatherVariable,
  index: number,
  fallbackKey?: DailyWeatherVariable,
): number | null {
  const value = daily[key]?.[index];

  if (typeof value === "number") {
    return value;
  }

  if (fallbackKey) {
    const fallback = daily[fallbackKey]?.[index];
    return typeof fallback === "number" ? fallback : null;
  }

  return null;
}

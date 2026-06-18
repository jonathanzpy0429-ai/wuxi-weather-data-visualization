export type WeatherRecordValidity = "valid" | "interpolated" | "invalid";

export interface RawDailyWeatherRecord {
  date: string;
  temperatureMean: number | null;
  temperatureMax: number | null;
  temperatureMin: number | null;
  apparentTemperatureMean: number | null;
  relativeHumidityMean: number | null;
  dewPointMean: number | null;
  precipitationSum: number | null;
  precipitationHours: number | null;
  rainSum: number | null;
  sunshineDuration: number | null;
  shortwaveRadiationSum: number | null;
  windSpeedMean: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  pressureMslMean: number | null;
  cloudCoverMean: number | null;
}

export interface RawHourlyWeatherRecord {
  dateTime: string;
  date: string;
  temperature: number | null;
  relativeHumidity: number | null;
  dewPoint: number | null;
  precipitation: number | null;
  pressureMsl: number | null;
  windSpeed: number | null;
  windGusts: number | null;
  cloudCover: number | null;
  weatherCode: number | null;
}

export interface CleanDailyWeatherRecord {
  date: string;
  year: number;
  month: number;
  day: number;
  temperatureMean: number;
  temperatureMax: number;
  temperatureMin: number;
  apparentTemperatureMean: number;
  relativeHumidityMean: number;
  dewPointMean: number;
  precipitationSum: number;
  precipitationHours: number;
  rainSum: number;
  sunshineDuration: number;
  shortwaveRadiationSum: number;
  windSpeedMean: number;
  windSpeedMax: number;
  windGustsMax: number;
  pressureMslMean: number;
  cloudCoverMean: number;
  sunshineHours: number;
  dailyTempRange: number;
  tempDelta1d: number;
  pressureDelta1d: number;
  humidityDelta1d: number;
  windDelta1d: number;
  rainIntensity: number;
  rainStreak: number;
  validity: WeatherRecordValidity;
  missingFields: string[];
}

export interface NormalizedWeatherRecord {
  date: string;
  temperatureMean: number;
  temperatureMax: number;
  apparentTemperatureMean: number;
  relativeHumidityMean: number;
  dewPointMean: number;
  sunshineHours: number;
  logRain: number;
  precipitationHours: number;
  dailyTempRange: number;
  tempDelta1d: number;
  pressureDelta1d: number;
  humidityDelta1d: number;
  windDelta1d: number;
  logRainIntensity: number;
  windSpeedMean: number;
  windSpeedMax: number;
  windGustsMax: number;
  pressureMslMean: number;
  lowPressure: number;
  cloudCoverMean: number;
  rainStreak: number;
}

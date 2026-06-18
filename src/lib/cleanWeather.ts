import type {
  CleanDailyWeatherRecord,
  RawDailyWeatherRecord,
  WeatherRecordValidity,
} from "../types/weather";

type NumericDailyWeatherField = Exclude<keyof RawDailyWeatherRecord, "date">;

export interface WeatherCleaningOptions {
  fillDateGaps?: boolean;
  interpolationWindowDays?: number;
  rainStreakThreshold?: number;
}

const DEFAULT_CLEANING_OPTIONS: Required<WeatherCleaningOptions> = {
  fillDateGaps: true,
  interpolationWindowDays: 3,
  rainStreakThreshold: 0.1,
};

const NUMERIC_DAILY_FIELDS: readonly NumericDailyWeatherField[] = [
  "temperatureMean",
  "temperatureMax",
  "temperatureMin",
  "apparentTemperatureMean",
  "relativeHumidityMean",
  "dewPointMean",
  "precipitationSum",
  "precipitationHours",
  "rainSum",
  "sunshineDuration",
  "shortwaveRadiationSum",
  "windSpeedMean",
  "windSpeedMax",
  "windGustsMax",
  "pressureMslMean",
  "cloudCoverMean",
];

const DATE_PATTERN = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/;

export function cleanDailyWeatherRecords(
  rawRecords: readonly RawDailyWeatherRecord[],
  options: WeatherCleaningOptions = {},
): CleanDailyWeatherRecord[] {
  const cleaningOptions = {
    ...DEFAULT_CLEANING_OPTIONS,
    ...options,
  };
  const normalizedRecords = normalizeRawDailyWeatherRecords(rawRecords);
  const records = cleaningOptions.fillDateGaps
    ? fillMissingDateRecords(normalizedRecords)
    : normalizedRecords;
  const medians = calculateMonthlyFieldMedians(records);

  let previousRecord: CleanDailyWeatherRecord | null = null;
  let rainStreak = 0;

  return records.map((record, index) => {
    const values = resolveRecordValues(
      records,
      index,
      medians,
      cleaningOptions.interpolationWindowDays,
    );
    const { year, month, day } = parseNormalizedDate(record.date);
    const precipitationSum = values.resolved.precipitationSum;
    const precipitationHours = values.resolved.precipitationHours;

    rainStreak =
      precipitationSum > cleaningOptions.rainStreakThreshold
        ? rainStreak + 1
        : 0;

    const validity = getRecordValidity(
      values.missingFields,
      values.unresolvedFields,
    );

    const cleanRecord: CleanDailyWeatherRecord = {
      date: record.date,
      year,
      month,
      day,
      ...values.resolved,
      sunshineHours: values.resolved.sunshineDuration / 3600,
      dailyTempRange:
        values.resolved.temperatureMax - values.resolved.temperatureMin,
      tempDelta1d: previousRecord
        ? Math.abs(
            values.resolved.temperatureMean - previousRecord.temperatureMean,
          )
        : 0,
      pressureDelta1d: previousRecord
        ? Math.abs(
            values.resolved.pressureMslMean - previousRecord.pressureMslMean,
          )
        : 0,
      humidityDelta1d: previousRecord
        ? Math.abs(
            values.resolved.relativeHumidityMean -
              previousRecord.relativeHumidityMean,
          )
        : 0,
      windDelta1d: previousRecord
        ? Math.abs(values.resolved.windSpeedMean - previousRecord.windSpeedMean)
        : 0,
      rainIntensity: precipitationSum / Math.max(precipitationHours, 1),
      rainStreak,
      validity,
      missingFields: values.missingFields,
    };

    previousRecord = cleanRecord;

    return cleanRecord;
  });
}

export function normalizeRawDailyWeatherRecords(
  rawRecords: readonly RawDailyWeatherRecord[],
): RawDailyWeatherRecord[] {
  const recordsByDate = new Map<string, RawDailyWeatherRecord>();

  for (const rawRecord of rawRecords) {
    const normalizedRecord = normalizeRawDailyWeatherRecord(rawRecord);
    const existingRecord = recordsByDate.get(normalizedRecord.date);

    recordsByDate.set(
      normalizedRecord.date,
      existingRecord
        ? mergeRawDailyWeatherRecords(existingRecord, normalizedRecord)
        : normalizedRecord,
    );
  }

  return Array.from(recordsByDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function normalizeWeatherDate(date: string): string {
  const patternMatch = DATE_PATTERN.exec(date.trim());

  if (patternMatch) {
    const [, yearValue, monthValue, dayValue] = patternMatch;
    const year = Number(yearValue);
    const month = Number(monthValue);
    const day = Number(dayValue);

    if (isValidDateParts(year, month, day)) {
      return formatDateParts(year, month, day);
    }
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error(`Invalid weather date: ${date}`);
  }

  return formatDateParts(
    parsedDate.getUTCFullYear(),
    parsedDate.getUTCMonth() + 1,
    parsedDate.getUTCDate(),
  );
}

function normalizeRawDailyWeatherRecord(
  rawRecord: RawDailyWeatherRecord,
): RawDailyWeatherRecord {
  return {
    date: normalizeWeatherDate(rawRecord.date),
    temperatureMean: readNumericField(rawRecord, "temperatureMean"),
    temperatureMax: readNumericField(rawRecord, "temperatureMax"),
    temperatureMin: readNumericField(rawRecord, "temperatureMin"),
    apparentTemperatureMean: readNumericField(
      rawRecord,
      "apparentTemperatureMean",
    ),
    relativeHumidityMean: readNumericField(rawRecord, "relativeHumidityMean"),
    dewPointMean: readNumericField(rawRecord, "dewPointMean"),
    precipitationSum: readNumericField(rawRecord, "precipitationSum"),
    precipitationHours: readNumericField(rawRecord, "precipitationHours"),
    rainSum: readNumericField(rawRecord, "rainSum"),
    sunshineDuration: readNumericField(rawRecord, "sunshineDuration"),
    shortwaveRadiationSum: readNumericField(
      rawRecord,
      "shortwaveRadiationSum",
    ),
    windSpeedMean: readNumericField(rawRecord, "windSpeedMean"),
    windSpeedMax: readNumericField(rawRecord, "windSpeedMax"),
    windGustsMax: readNumericField(rawRecord, "windGustsMax"),
    pressureMslMean: readNumericField(rawRecord, "pressureMslMean"),
    cloudCoverMean: readNumericField(rawRecord, "cloudCoverMean"),
  };
}

function mergeRawDailyWeatherRecords(
  existingRecord: RawDailyWeatherRecord,
  incomingRecord: RawDailyWeatherRecord,
): RawDailyWeatherRecord {
  const mergedRecord = createEmptyRawDailyWeatherRecord(incomingRecord.date);

  for (const field of NUMERIC_DAILY_FIELDS) {
    const incomingValue = incomingRecord[field];
    const existingValue = existingRecord[field];

    mergedRecord[field] =
      typeof incomingValue === "number" ? incomingValue : existingValue;
  }

  return mergedRecord;
}

function fillMissingDateRecords(
  records: readonly RawDailyWeatherRecord[],
): RawDailyWeatherRecord[] {
  if (records.length === 0) {
    return [];
  }

  const recordsByDate = new Map(records.map((record) => [record.date, record]));
  const firstDate = records[0].date;
  const lastDate = records[records.length - 1].date;
  const filledRecords: RawDailyWeatherRecord[] = [];

  for (
    let date = firstDate;
    date <= lastDate;
    date = addDaysToNormalizedDate(date, 1)
  ) {
    filledRecords.push(
      recordsByDate.get(date) ?? createEmptyRawDailyWeatherRecord(date),
    );
  }

  return filledRecords;
}

function resolveRecordValues(
  records: readonly RawDailyWeatherRecord[],
  recordIndex: number,
  medians: ReadonlyMap<string, number>,
  interpolationWindowDays: number,
): {
  resolved: Record<NumericDailyWeatherField, number>;
  missingFields: string[];
  unresolvedFields: string[];
} {
  const record = records[recordIndex];
  const resolved = {} as Record<NumericDailyWeatherField, number>;
  const missingFields: string[] = [];
  const unresolvedFields: string[] = [];

  for (const field of NUMERIC_DAILY_FIELDS) {
    const value = record[field];

    if (typeof value === "number" && Number.isFinite(value)) {
      resolved[field] = value;
      continue;
    }

    missingFields.push(field);

    const interpolatedValue = interpolateFieldValue(
      records,
      recordIndex,
      field,
      interpolationWindowDays,
    );

    if (interpolatedValue !== null) {
      resolved[field] = interpolatedValue;
      continue;
    }

    const medianValue = medians.get(getMonthlyMedianKey(record.date, field));

    if (typeof medianValue === "number") {
      resolved[field] = medianValue;
      continue;
    }

    unresolvedFields.push(field);
    resolved[field] = 0;
  }

  return {
    resolved,
    missingFields,
    unresolvedFields,
  };
}

function interpolateFieldValue(
  records: readonly RawDailyWeatherRecord[],
  recordIndex: number,
  field: NumericDailyWeatherField,
  interpolationWindowDays: number,
): number | null {
  const currentDate = records[recordIndex].date;
  const previous = findNeighborValue(
    records,
    recordIndex,
    field,
    -1,
    interpolationWindowDays,
  );
  const next = findNeighborValue(
    records,
    recordIndex,
    field,
    1,
    interpolationWindowDays,
  );

  if (!previous || !next) {
    return null;
  }

  const totalDays = getDaysBetween(previous.date, next.date);

  if (totalDays <= 0) {
    return null;
  }

  const elapsedDays = getDaysBetween(previous.date, currentDate);

  return previous.value + ((next.value - previous.value) * elapsedDays) / totalDays;
}

function findNeighborValue(
  records: readonly RawDailyWeatherRecord[],
  startIndex: number,
  field: NumericDailyWeatherField,
  direction: -1 | 1,
  interpolationWindowDays: number,
): { date: string; value: number } | null {
  const currentDate = records[startIndex].date;

  for (
    let index = startIndex + direction;
    index >= 0 && index < records.length;
    index += direction
  ) {
    const date = records[index].date;
    const dayDistance = Math.abs(getDaysBetween(date, currentDate));

    if (dayDistance > interpolationWindowDays) {
      return null;
    }

    const value = records[index][field];

    if (typeof value === "number" && Number.isFinite(value)) {
      return { date, value };
    }
  }

  return null;
}

function calculateMonthlyFieldMedians(
  records: readonly RawDailyWeatherRecord[],
): Map<string, number> {
  const groupedValues = new Map<string, number[]>();

  for (const record of records) {
    for (const field of NUMERIC_DAILY_FIELDS) {
      const value = record[field];

      if (typeof value !== "number" || !Number.isFinite(value)) {
        continue;
      }

      const key = getMonthlyMedianKey(record.date, field);
      groupedValues.set(key, [...(groupedValues.get(key) ?? []), value]);
    }
  }

  return new Map(
    Array.from(groupedValues.entries()).map(([key, values]) => [
      key,
      median(values),
    ]),
  );
}

function getRecordValidity(
  missingFields: readonly string[],
  unresolvedFields: readonly string[],
): WeatherRecordValidity {
  if (unresolvedFields.length > 0) {
    return "invalid";
  }

  if (missingFields.length > 0) {
    return "interpolated";
  }

  return "valid";
}

function getMonthlyMedianKey(
  date: string,
  field: NumericDailyWeatherField,
): string {
  const { month } = parseNormalizedDate(date);

  return `${month}:${field}`;
}

function readNumericField(
  rawRecord: RawDailyWeatherRecord,
  field: NumericDailyWeatherField,
): number | null {
  const value = rawRecord[field];

  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function createEmptyRawDailyWeatherRecord(date: string): RawDailyWeatherRecord {
  return {
    date,
    temperatureMean: null,
    temperatureMax: null,
    temperatureMin: null,
    apparentTemperatureMean: null,
    relativeHumidityMean: null,
    dewPointMean: null,
    precipitationSum: null,
    precipitationHours: null,
    rainSum: null,
    sunshineDuration: null,
    shortwaveRadiationSum: null,
    windSpeedMean: null,
    windSpeedMax: null,
    windGustsMax: null,
    pressureMslMean: null,
    cloudCoverMean: null,
  };
}

function median(values: readonly number[]): number {
  const sortedValues = [...values].sort((a, b) => a - b);
  const midpoint = Math.floor(sortedValues.length / 2);

  if (sortedValues.length % 2 === 0) {
    return (sortedValues[midpoint - 1] + sortedValues[midpoint]) / 2;
  }

  return sortedValues[midpoint];
}

function parseNormalizedDate(date: string): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = date.split("-").map(Number);

  return { year, month, day };
}

function addDaysToNormalizedDate(date: string, days: number): string {
  const { year, month, day } = parseNormalizedDate(date);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  utcDate.setUTCDate(utcDate.getUTCDate() + days);

  return formatDateParts(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate(),
  );
}

function getDaysBetween(startDate: string, endDate: string): number {
  const start = normalizedDateToTime(startDate);
  const end = normalizedDateToTime(endDate);

  return Math.round((end - start) / 86_400_000);
}

function normalizedDateToTime(date: string): number {
  const { year, month, day } = parseNormalizedDate(date);

  return Date.UTC(year, month - 1, day);
}

function formatDateParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(
    2,
    "0",
  )}`;
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

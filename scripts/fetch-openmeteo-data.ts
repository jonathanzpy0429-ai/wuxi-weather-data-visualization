import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import {
  DEFAULT_WUXI_ARCHIVE_FILE,
  fetchWuxiHistoricalDailyWeather,
  getLastCompleteYearsRange,
} from "../src/lib/openMeteo";

interface CliOptions {
  startDate?: string;
  endDate?: string;
  output: string;
}

const options = parseArgs(process.argv.slice(2));
const range =
  options.startDate && options.endDate
    ? { startDate: options.startDate, endDate: options.endDate }
    : getLastCompleteYearsRange();

const dataset = await fetchWuxiHistoricalDailyWeather(range);
const outputPath = resolve(options.output);

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");

process.stdout.write(
  `Saved ${dataset.records.length} Wuxi daily weather records to ${outputPath}\n`,
);

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = {
    output: DEFAULT_WUXI_ARCHIVE_FILE,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];

    if (arg === "--start-date" && next) {
      options.startDate = next;
      index += 1;
      continue;
    }

    if (arg === "--end-date" && next) {
      options.endDate = next;
      index += 1;
      continue;
    }

    if (arg === "--output" && next) {
      options.output = next;
      index += 1;
      continue;
    }

    throw new Error(`Unknown or incomplete argument: ${arg}`);
  }

  if (
    (options.startDate && !options.endDate) ||
    (!options.startDate && options.endDate)
  ) {
    throw new Error("--start-date and --end-date must be provided together");
  }

  return options;
}

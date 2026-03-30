import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { campaignHarnessBalance } from "../data/gameConfig.js";
import { runCampaignSimulationSuite } from "../src/campaignHarness.js";

function parseArgs(argv) {
  const options = {
    seed: campaignHarnessBalance.defaultSeed,
    count: campaignHarnessBalance.defaultSimulationCount,
    output: campaignHarnessBalance.defaultReportOutputPath
  };

  for (const arg of argv) {
    if (arg.startsWith("--seed=")) {
      options.seed = arg.slice("--seed=".length);
    } else if (arg.startsWith("--count=")) {
      options.count = Number(arg.slice("--count=".length)) || options.count;
    } else if (arg.startsWith("--output=")) {
      options.output = arg.slice("--output=".length);
    }
  }

  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const report = runCampaignSimulationSuite({
    seed: options.seed,
    count: options.count
  });
  const resolvedOutputPath = path.resolve(process.cwd(), options.output);
  mkdirSync(path.dirname(resolvedOutputPath), { recursive: true });
  writeFileSync(resolvedOutputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  console.log("Campaign automation suite completed.");
  console.log(`Seed: ${options.seed}`);
  console.log(`Simulations: ${options.count}`);
  console.log(`Campaign clear rate: ${Math.round((report.aggregate.completeRate ?? 0) * 100)}%`);
  console.log(`Average regions cleared: ${report.aggregate.averageRegionsCleared}`);
  console.log(`Average final gold: ${report.aggregate.averageFinalGold}`);
  console.log(`Report written to: ${resolvedOutputPath}`);
}

main();

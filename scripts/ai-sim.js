import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { aiHarnessBalance } from "../data/gameConfig.js";
import { baseDefinitions } from "../data/baseDefinitions.js";
import { matchRules } from "../data/matchRules.js";
import { unitDefinitions } from "../data/unitDefinitions.js";
import { activeSkillDefinitions, resolveActiveSkillDefinition } from "../data/runUpgrades.js";
import { enemyAiProfiles } from "../data/enemyAiProfiles.js";
import { aiDecisionScenarios, aiTestPlayerLoadouts } from "../data/aiTestScenarios.js";
import { compareAiAutomationReports, runAiAutomationSuite } from "../src/aiHarness.js";

function parseArgs(argv) {
  const options = {
    seed: aiHarnessBalance.defaultSeed,
    count: aiHarnessBalance.defaultBatchCountPerMatchup,
    output: aiHarnessBalance.defaultReportOutputPath,
    baseline: null
  };

  for (const arg of argv) {
    if (arg.startsWith("--seed=")) {
      options.seed = arg.slice("--seed=".length);
    } else if (arg.startsWith("--count=")) {
      options.count = Number(arg.slice("--count=".length)) || options.count;
    } else if (arg.startsWith("--output=")) {
      options.output = arg.slice("--output=".length);
    } else if (arg.startsWith("--baseline=")) {
      options.baseline = arg.slice("--baseline=".length);
    }
  }

  return options;
}

function printProfileSummary(report) {
  console.log("");
  console.log("Profile Summary");
  console.log("---------------");

  for (const profile of enemyAiProfiles) {
    const summary = report.groupedByProfile[profile.id];
    if (!summary) {
      continue;
    }

    console.log(
      `${summary.profileName}: win ${Math.round(summary.averageEnemyWinRate * 100)}% | ` +
        `wasteful skills ${summary.averageWastefulSkills.toFixed(2)} | ` +
        `high-resource defers ${summary.averageHighResourceDefers.toFixed(2)} | ` +
        `scenario pass ${Math.round(summary.scenarioPassRate * 100)}%`
    );
  }
}

function printScenarioFailures(report) {
  const failures = report.scenarioSuite.results.filter((result) => !result.passed);
  if (!failures.length) {
    console.log("");
    console.log("Scenario checks: all passed.");
    return;
  }

  console.log("");
  console.log("Scenario Failures");
  console.log("-----------------");
  for (const failure of failures) {
    console.log(
      `${failure.profileName} | ${failure.scenarioName} | ${failure.action?.type ?? "wait"}:${failure.action?.label ?? failure.action?.id ?? "none"}`
    );
    for (const reason of failure.reasons) {
      console.log(`  - ${reason}`);
    }
  }
}

function printRegressionComparison(comparison) {
  if (!comparison) {
    return;
  }

  console.log("");
  console.log("Baseline Comparison");
  console.log("-------------------");

  for (const summary of Object.values(comparison.perProfile ?? {})) {
    console.log(
      `${summary.profileName}: win delta ${Math.round(summary.enemyWinRateDelta * 100)}% | ` +
        `waste delta ${summary.wastefulSkillsDelta.toFixed(2)} | ` +
        `scenario delta ${Math.round(summary.scenarioPassRateDelta * 100)}%`
    );
  }

  if (!comparison.regressions.length) {
    console.log("No regressions detected against the provided baseline.");
    return;
  }

  console.log("");
  console.log("Regressions");
  console.log("-----------");
  for (const regression of comparison.regressions) {
    console.log(`- ${regression}`);
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const playerUnitDefinitions = unitDefinitions.filter((definition) => definition.faction === "player");
  const enemyUnitDefinitions = unitDefinitions.filter((definition) => definition.faction === "enemy");
  const enemySkillPoolIds = activeSkillDefinitions.map((definition) => definition.id);
  const report = runAiAutomationSuite(
    {
      baseDefinitions,
      rules: matchRules,
      playerUnitDefinitions,
      enemyUnitDefinitions,
      resolveSkillDefinition: resolveActiveSkillDefinition
    },
    {
      seed: options.seed,
      count: options.count,
      loadouts: aiTestPlayerLoadouts,
      scenarios: aiDecisionScenarios,
      profileIds: enemyAiProfiles.map((profile) => profile.id),
      enemySkillPoolIds
    }
  );

  const resolvedOutputPath = path.resolve(process.cwd(), options.output);
  mkdirSync(path.dirname(resolvedOutputPath), { recursive: true });
  writeFileSync(resolvedOutputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  let comparison = null;

  if (options.baseline) {
    const baselinePath = path.resolve(process.cwd(), options.baseline);
    if (existsSync(baselinePath)) {
      const baselineReport = JSON.parse(readFileSync(baselinePath, "utf8"));
      comparison = compareAiAutomationReports(baselineReport, report);
    }
  }

  console.log("AI automation suite completed.");
  console.log(`Seed: ${options.seed}`);
  console.log(`Matchups: ${report.matchupCount} (${options.count} simulations each)`);
  console.log(`Strongest profile by win rate: ${report.strongestProfileId ?? "n/a"}`);
  console.log(`Cleanest profile by wasted-skill score: ${report.cleanestProfileId ?? "n/a"}`);
  console.log(`Report written to: ${resolvedOutputPath}`);

  printProfileSummary(report);
  printScenarioFailures(report);
  printRegressionComparison(comparison);
}

main();

import { battleReportBalance } from "../data/gameConfig.js";

let reportBridgeWarningShown = false;

function normalizeReportSegment(value, fallback = "unknown") {
  const source = String(value ?? fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return source || fallback;
}

function createBattleReportStem(context = {}) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  return [
    "the-long-march",
    timestamp,
    `region-${Number(context.regionIndex ?? 0) + 1}`,
    normalizeReportSegment(context.regionName, "region"),
    normalizeReportSegment(context.nodeType, "battle"),
    normalizeReportSegment(context.outcome, "unknown")
  ].join("-");
}

async function postReportRequest(path, payload) {
  try {
    const response = await fetch(`${battleReportBalance.reportsApiPath}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Report bridge responded with ${response.status}.`);
    }

    return await response.json().catch(() => null);
  } catch (error) {
    if (!reportBridgeWarningShown) {
      reportBridgeWarningShown = true;
      console.warn(
        "Battle report bridge is unavailable. Automatic report export will be skipped.",
        error
      );
    }
    return null;
  }
}

export async function clearSavedBattleReports() {
  if (!battleReportBalance.clearOnNewRun) {
    return null;
  }

  return postReportRequest("/reset", {
    reason: "new-run"
  });
}

export async function saveBattleReports({
  replayData = null,
  aiLogData = null,
  context = {}
} = {}) {
  if (!battleReportBalance.autoExportEnabled) {
    return null;
  }

  const outcome = replayData?.finalSummary?.outcome ?? aiLogData?.finalSummary?.outcome ?? context.outcome;
  const stem = createBattleReportStem({
    ...context,
    outcome
  });
  const writes = [];

  if (replayData) {
    writes.push(
      postReportRequest("/save", {
        filename: `${stem}-replay.json`,
        data: replayData
      })
    );
  }

  if (aiLogData) {
    writes.push(
      postReportRequest("/save", {
        filename: `${stem}-ai-log.json`,
        data: aiLogData
      })
    );
  }

  return Promise.all(writes);
}

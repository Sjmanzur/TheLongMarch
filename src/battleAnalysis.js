import { enemyAiBalance } from "../data/gameConfig.js";
import { getEnemyAiProfile } from "../data/enemyAiProfiles.js";
import { runBattleBatchSimulation } from "./aiHarness.js";

const RECENT_DECISION_LIMIT = 8;

function roundNumber(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) || 0) * factor) / factor;
}

function createBattleMetadata(config = {}) {
  return {
    enemyProfileId: config.enemyProfileId ?? null,
    enemyProfileName: getEnemyAiProfile(config.enemyProfileId)?.name ?? null,
    enemyRegionalState: config.enemyRegionalState ?? null,
    playerUnits: (config.playerUnitDefinitions ?? []).map((definition) => definition.name),
    enemyUnits: (config.enemyUnitDefinitions ?? []).map((definition) => definition.name),
    playerSkills: (config.playerSkillDefinitions ?? []).map((definition) => definition.name),
    enemySkills: (config.enemySkillDefinitions ?? []).map((definition) => definition.name)
  };
}

function buildFrame(matchState) {
  const snapshot = matchState.getSnapshot();
  const units = matchState.getUnits().map((unit) => {
    const definition = matchState.getDefinition(unit.definitionId);
    return {
      runtimeId: unit.runtimeId,
      faction: unit.faction,
      definitionId: unit.definitionId,
      slotId: definition?.slotId ?? null,
      sourceDefinitionId: definition?.sourceDefinitionId ?? definition?.baseDefinitionId ?? unit.definitionId,
      label: definition?.enemyBuildLabel ?? definition?.name ?? unit.definitionId,
      hp: roundNumber(unit.hp, 1),
      maxHp: unit.maxHp,
      x: roundNumber(unit.x, 1),
      y: roundNumber(unit.y, 1),
      statuses: Object.keys(unit.statusEffects ?? {})
    };
  });

  return {
    timeSeconds: roundNumber(matchState.getTime(), 2),
    resource: snapshot.resource,
    enemyResource: snapshot.enemyResource,
    bases: snapshot.bases.map((base) => ({
      id: base.id,
      faction: base.faction,
      hp: base.hp,
      maxHp: base.maxHp
    })),
    cooldowns: snapshot.cooldowns,
    enemyCooldowns: snapshot.enemyCooldowns,
    skillCooldowns: snapshot.skillCooldowns,
    enemySkillCooldowns: snapshot.enemySkillCooldowns,
    playerEffects: snapshot.playerEffects,
    enemyEffects: snapshot.enemyEffects,
    outcome: snapshot.outcome ?? null,
    units
  };
}

function summarizeDecisionEntry(entry) {
  const actionLabel = entry.action
    ? `${entry.action.type}:${entry.action.label ?? entry.action.id}`
    : entry.deferred
      ? "wait"
      : "none";

  return {
    timeSeconds: roundNumber(entry.timeSeconds, 2),
    action: actionLabel,
    actionId: entry.action?.id ?? null,
    sourceDefinitionId: entry.action?.sourceDefinitionId ?? null,
    slotId: entry.action?.slotId ?? null,
    succeeded: Boolean(entry.succeeded),
    context: entry.analysis?.context ?? null,
    topCandidates: (entry.analysis?.candidates ?? []).slice(0, 3).map((candidate) => ({
      ...candidate,
      label: candidate.label ?? candidate.id
    }))
  };
}

export function createBattleReplayRecorder(config = {}) {
  const frameIntervalSeconds = enemyAiBalance.replayFrameIntervalSeconds ?? 0.5;
  const metadata = createBattleMetadata(config);
  const frames = [];
  const aiDecisions = [];
  let lastRecordedTime = Number.NEGATIVE_INFINITY;
  let finalSummary = null;

  return {
    recordFrame(matchState, force = false) {
      if (!matchState) {
        return;
      }

      const currentTime = matchState.getTime();
      if (!force && currentTime - lastRecordedTime < frameIntervalSeconds) {
        return;
      }

      frames.push(buildFrame(matchState));
      lastRecordedTime = currentTime;
    },

    recordAiDecision(entry) {
      aiDecisions.push(summarizeDecisionEntry(entry));
    },

    finalize(summary = {}) {
      finalSummary = {
        ...summary
      };
    },

    getRecentDecisions() {
      return aiDecisions.slice(-RECENT_DECISION_LIMIT);
    },

    getReplayData() {
      return {
        metadata,
        finalSummary,
        frames,
        aiDecisions
      };
    },

    getAiLogData() {
      return {
        metadata,
        finalSummary,
        decisions: aiDecisions
      };
    }
  };
}

export function downloadAnalysisJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
}

export { runBattleBatchSimulation };

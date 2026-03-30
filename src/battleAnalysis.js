import { enemyAiBalance } from "../data/gameConfig.js";
import { getEnemyAiProfile } from "../data/enemyAiProfiles.js";
import { runBattleBatchSimulation } from "./aiHarness.js";

const RECENT_DECISION_LIMIT = 8;

function roundNumber(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) || 0) * factor) / factor;
}

function summarizeSkillDefinition(definition) {
  if (!definition) {
    return null;
  }

  return {
    id: definition.id,
    name: definition.name,
    type: definition.type ?? null,
    level: definition.level ?? null,
    cooldownSeconds: definition.cooldownSeconds ?? null,
    aiTags: [...(definition.aiTags ?? [])]
  };
}

function summarizeUnitDefinition(definition) {
  if (!definition) {
    return null;
  }

  return {
    id: definition.id,
    name: definition.name,
    slotId: definition.slotId ?? definition.battleSlotId ?? null,
    sourceDefinitionId: definition.sourceDefinitionId ?? definition.baseDefinitionId ?? definition.id,
    buildRole: definition.buildRole ?? null,
    combatStyle: definition.combatStyle ?? (definition.attackRange >= 80 ? "ranged" : "melee"),
    level: definition.level ?? null,
    cost: definition.cost ?? null,
    cooldown: definition.cooldown ?? null,
    maxHp: definition.maxHp ?? null,
    armor: definition.armor ?? null,
    moveSpeed: definition.moveSpeed ?? null,
    attackRange: definition.attackRange ?? null,
    attackInterval: definition.attackInterval ?? null,
    attackDamageMin: definition.attackDamageMin ?? definition.attackDamage ?? null,
    attackDamageMax: definition.attackDamageMax ?? definition.attackDamage ?? null,
    piercingDamage: definition.piercingDamage ?? null,
    criticalChance: definition.criticalChance ?? null,
    criticalDamageMultiplier: definition.criticalDamageMultiplier ?? null,
    dodgeChance: definition.dodgeChance ?? null,
    stunChance: definition.stunChance ?? null,
    stunImmune: definition.stunImmune ?? false,
    maxAttackTargets: definition.maxAttackTargets ?? 1,
    linePierceTargets: definition.linePierceTargets ?? 0,
    repeatAttackCount: definition.repeatAttackCount ?? 1,
    attackSplashRadius: definition.attackSplashRadius ?? 0,
    equipmentSummary: definition.equipmentSummary ?? "None",
    statusSummary: definition.statusSummary ?? []
  };
}

function summarizeFactionBonuses(factionBonuses = {}) {
  return Object.fromEntries(
    Object.entries(factionBonuses)
      .filter(([, value]) => value !== 0 && value !== null && value !== undefined && value !== false)
      .map(([key, value]) => [key, value])
  );
}

function createBattleMetadata(config = {}) {
  return {
    battleContext: config.battleContext ?? null,
    enemyProfileId: config.enemyProfileId ?? null,
    enemyProfileName: getEnemyAiProfile(config.enemyProfileId)?.name ?? null,
    enemyRun: config.enemyRun ?? null,
    enemyRegionalState: config.enemyRegionalState ?? null,
    matchRules: config.matchRules ?? null,
    factionBonuses: {
      player: summarizeFactionBonuses(config.factionBonuses?.player),
      enemy: summarizeFactionBonuses(config.factionBonuses?.enemy)
    },
    playerUnits: (config.playerUnitDefinitions ?? []).map((definition) => definition.name),
    enemyUnits: (config.enemyUnitDefinitions ?? []).map((definition) => definition.name),
    playerUnitDefinitions: (config.playerUnitDefinitions ?? []).map((definition) =>
      summarizeUnitDefinition(definition)
    ),
    enemyUnitDefinitions: (config.enemyUnitDefinitions ?? []).map((definition) =>
      summarizeUnitDefinition(definition)
    ),
    playerSkills: (config.playerSkillDefinitions ?? []).map((definition) => definition.name),
    enemySkills: (config.enemySkillDefinitions ?? []).map((definition) => definition.name),
    playerSkillDefinitions: (config.playerSkillDefinitions ?? []).map((definition) =>
      summarizeSkillDefinition(definition)
    ),
    enemySkillDefinitions: (config.enemySkillDefinitions ?? []).map((definition) =>
      summarizeSkillDefinition(definition)
    )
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
    noisyScore: roundNumber(entry.action?.noisyScore ?? entry.analysis?.chosenNoisyScore ?? 0, 3),
    succeeded: Boolean(entry.succeeded),
    context: entry.analysis?.context ?? null,
    topCandidates: (entry.analysis?.candidates ?? []).slice(0, 3).map((candidate) => ({
      ...candidate,
      label: candidate.label ?? candidate.id,
      score: roundNumber(candidate.score ?? 0, 3),
      noisyScore: roundNumber(candidate.noisyScore ?? candidate.score ?? 0, 3)
    }))
  };
}

function buildDecisionAggregate(aiDecisions = []) {
  const aggregate = {
    decisionCount: aiDecisions.length,
    waitCount: 0,
    spawnCount: 0,
    skillCount: 0,
    succeededCount: 0,
    failedCount: 0,
    actionBreakdown: {}
  };

  for (const entry of aiDecisions) {
    if (entry.action === "wait") {
      aggregate.waitCount += 1;
      continue;
    }

    if (entry.actionId) {
      aggregate.actionBreakdown[entry.actionId] = (aggregate.actionBreakdown[entry.actionId] ?? 0) + 1;
    }
    if (entry.action?.startsWith?.("spawn:")) {
      aggregate.spawnCount += 1;
    } else if (entry.action?.startsWith?.("skill:")) {
      aggregate.skillCount += 1;
    }
    if (entry.succeeded) {
      aggregate.succeededCount += 1;
    } else {
      aggregate.failedCount += 1;
    }
  }

  aggregate.topActions = Object.entries(aggregate.actionBreakdown)
    .map(([actionId, count]) => ({ actionId, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 8);

  return aggregate;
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
      const aggregate = buildDecisionAggregate(aiDecisions);
      return {
        metadata,
        finalSummary,
        aggregate,
        frames,
        aiDecisions
      };
    },

    getAiLogData() {
      const aggregate = buildDecisionAggregate(aiDecisions);
      return {
        metadata,
        finalSummary,
        aggregate,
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

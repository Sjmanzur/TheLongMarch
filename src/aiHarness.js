import { aiSpawnProfile } from "../data/aiProfile.js";
import { getEnemyAiProfile } from "../data/enemyAiProfiles.js";
import { aiHarnessBalance, enemyAiBalance } from "../data/gameConfig.js";
import { createMatchState } from "./game/systems/matchState.js";
import { createEconomySystem } from "./game/systems/economySystem.js";
import { createSpawnSystem } from "./game/systems/spawnSystem.js";
import { createCombatSystem } from "./game/systems/combatSystem.js";
import { createAISystem } from "./game/systems/aiSystem.js";
import { createSkillSystem } from "./game/systems/skillSystem.js";
import { buildEnemyBattleRoster } from "./enemyBattleRoster.js";
import {
  analyzeEnemyBattleAction,
  chooseEnemyEquippedActiveSkill,
  createEnemyPlanningContext,
  getPreferredEnemyBuildRole
} from "./enemyAi.js";

function roundNumber(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) || 0) * factor) / factor;
}

function hashSeed(seed) {
  const source = String(seed ?? aiHarnessBalance.defaultSeed);
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRandom(seed) {
  let state = hashSeed(seed) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let next = Math.imul(state ^ (state >>> 15), 1 | state);
    next ^= next + Math.imul(next ^ (next >>> 7), 61 | next);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function deriveSeed(seed, ...parts) {
  return [seed, ...parts].join(":");
}

function withScopedRandom(seed, callback) {
  const randomFn = createSeededRandom(seed);
  const originalRandom = Math.random;
  Math.random = randomFn;

  try {
    return callback(randomFn);
  } finally {
    Math.random = originalRandom;
  }
}

function createFakeDisplayObject(x = 0, y = 0, width = 0, height = 0, fillColor = 0, alpha = 1) {
  return {
    x,
    y,
    width,
    height,
    fillColor,
    alpha,
    scaleX: 1,
    scaleY: 1,
    depth: 0,
    visible: true,
    destroyed: false,
    children: [],
    setStrokeStyle() {
      return this;
    },
    setOrigin() {
      return this;
    },
    setDepth(value) {
      this.depth = value;
      return this;
    },
    setScale(xScale, yScale = xScale) {
      this.scaleX = xScale;
      this.scaleY = yScale;
      return this;
    },
    setFillStyle(fill, nextAlpha = this.alpha) {
      this.fillColor = fill;
      this.alpha = nextAlpha;
      return this;
    },
    setVisible(value) {
      this.visible = value;
      return this;
    },
    add(children) {
      if (Array.isArray(children)) {
        this.children.push(...children);
      } else if (children) {
        this.children.push(children);
      }
      return this;
    },
    destroy() {
      this.destroyed = true;
      this.children = [];
      return this;
    }
  };
}

function createHeadlessScene() {
  return {
    add: {
      rectangle(x, y, width, height, fillColor, alpha = 1) {
        return createFakeDisplayObject(x, y, width, height, fillColor, alpha);
      },
      circle(x, y, radius, fillColor, alpha = 1) {
        return createFakeDisplayObject(x, y, radius * 2, radius * 2, fillColor, alpha);
      },
      container(x, y) {
        return createFakeDisplayObject(x, y, 0, 0, 0, 1);
      }
    }
  };
}

function createHarnessEnemyBuildSlots(enemyDefinitions = [], enemyProfileId = null) {
  return enemyDefinitions.map((definition, index) => ({
    slotId: definition.slotId ?? `enemy-unit-slot-${index + 1}`,
    displayName: definition.displayName ?? definition.name,
    unitId: definition.id,
    buildRole:
      definition.buildRole ??
      getPreferredEnemyBuildRole(definition, enemyProfileId),
    level: 1,
    attributes: definition.effectiveAttributes ?? undefined,
    unitPassiveLevels: {},
    equipment: {}
  }));
}

function resolveEnemyBattleDefinitions(config, randomFn = Math.random) {
  const enemyDefinitions = config.enemyUnitDefinitions ?? [];
  if (enemyDefinitions.some((definition) => definition.sourceDefinitionId || definition.slotId)) {
    return enemyDefinitions;
  }

  const enemyBuildSlots = config.enemyUnitSlots?.length
    ? config.enemyUnitSlots
    : createHarnessEnemyBuildSlots(enemyDefinitions, config.enemyProfileId);

  return buildEnemyBattleRoster({
    enemyBuildSlots,
    sourceProgressionSlots: config.playerUnitSlots ?? [],
    enemyRun: config.enemyRun ?? { profileId: config.enemyProfileId ?? null },
    planningContext: createEnemyPlanningContext({
      playerDefinitions: config.playerUnitDefinitions
    }),
    enemyFactionBonuses: config.factionBonuses?.enemy ?? {},
    fallbackDefinitions: enemyDefinitions,
    randomFn
  });
}

function summarizeUnitsForFaction(matchState, faction, definitionsById) {
  const units = matchState
    .getUnits()
    .filter((unit) => unit.faction === faction && unit.hp > 0 && !unit.isDying && !unit.isRemoved);
  const rangedCount = units.filter(
    (unit) => (definitionsById.get(unit.definitionId)?.attackRange ?? 0) >= 80
  ).length;

  return {
    units,
    rangedCount,
    frontlineCount: Math.max(0, units.length - rangedCount),
    totalMissingHp: units.reduce((sum, unit) => sum + Math.max(0, unit.maxHp - unit.hp), 0)
  };
}

const PLAYER_SPARRING_PROFILES = {
  swarm: {
    riskTolerance: 0.8,
    skillAggression: 0.85,
    frontlineBias: 1.4,
    rangedBias: 0.6,
    supportBias: 0.4,
    finishBias: 1.1
  },
  bulwark: {
    riskTolerance: 0.45,
    skillAggression: 0.75,
    frontlineBias: 1.2,
    rangedBias: 0.7,
    supportBias: 0.9,
    finishBias: 0.55
  },
  skirmisher: {
    riskTolerance: 0.68,
    skillAggression: 0.9,
    frontlineBias: 0.7,
    rangedBias: 1.4,
    supportBias: 1.35,
    finishBias: 0.9
  },
  executioner: {
    riskTolerance: 0.82,
    skillAggression: 1.05,
    frontlineBias: 1,
    rangedBias: 1,
    supportBias: 1.1,
    finishBias: 1.35
  }
};

function getPlayerSparringProfile(profileId) {
  return PLAYER_SPARRING_PROFILES[profileId] ?? PLAYER_SPARRING_PROFILES.bulwark;
}

function addHarnessNoise(score, profile, randomFn = Math.random) {
  const variance = 0.35 + (profile?.riskTolerance ?? 0.5) * 0.55;
  return score + (randomFn() - 0.5) * variance;
}

function pickHarnessCandidateFromScoreBand(candidates, profile, randomFn = Math.random) {
  if (!candidates.length) {
    return null;
  }

  const scoredCandidates = candidates
    .map((candidate) => ({
      ...candidate,
      noisyScore: addHarnessNoise(candidate.score, profile, randomFn)
    }))
    .sort((left, right) => right.noisyScore - left.noisyScore);
  const bestNoisyScore = scoredCandidates[0]?.noisyScore ?? Number.NEGATIVE_INFINITY;
  const scoreBandWindow = 0.8 + (profile?.riskTolerance ?? 0.5) * 0.8;
  const scoreBand = scoredCandidates.filter(
    (candidate) => candidate.noisyScore >= bestNoisyScore - scoreBandWindow
  );
  const scoreFloor = Math.min(...scoreBand.map((candidate) => candidate.noisyScore));
  const weightedBand = scoreBand.map((candidate) => ({
    candidate,
    weight: Math.max(0.05, candidate.noisyScore - scoreFloor + 0.1)
  }));
  const totalWeight = weightedBand.reduce((sum, entry) => sum + entry.weight, 0);
  if (totalWeight <= 0) {
    return scoredCandidates[0] ?? null;
  }

  let threshold = randomFn() * totalWeight;
  for (const entry of weightedBand) {
    threshold -= entry.weight;
    if (threshold <= 0) {
      return entry.candidate;
    }
  }

  return weightedBand[weightedBand.length - 1]?.candidate ?? scoredCandidates[0] ?? null;
}

function evaluateHarnessDefinitionPower(definition) {
  const attackSpeed = 1 / Math.max(0.35, definition.attackInterval ?? 1);
  return (
    (definition.attackDamage ?? 0) +
    attackSpeed * 10 +
    (definition.maxHp ?? 0) / 8 +
    (definition.armor ?? 0) * 1.8 +
    (definition.moveSpeed ?? 0) / 18 +
    (definition.attackRange ?? 0) / 70 +
    (definition.piercingDamage ?? 0) * 1.1 +
    Math.max(0, (definition.maxAttackTargets ?? 1) - 1) * 4 +
    (definition.linePierceTargets ?? 0) * 3 +
    Math.max(0, (definition.repeatAttackCount ?? 1) - 1) * 1.8 +
    Math.round((definition.stunChance ?? 0) * 100) * 0.08 +
    Math.round((definition.dodgeChance ?? 0) * 100) * 0.08 -
    (definition.cost ?? 0) * 0.2 -
    (definition.cooldown ?? 0) * 0.6
  );
}

function choosePlayerSparringProfileId(playerDefinitions = [], skillDefinitions = []) {
  const rangedCount = playerDefinitions.filter((definition) => definition.attackRange >= 80).length;
  const frontlineCount = Math.max(0, playerDefinitions.length - rangedCount);
  const averageCost =
    playerDefinitions.length > 0
      ? playerDefinitions.reduce((sum, definition) => sum + (definition.cost ?? 0), 0) /
        playerDefinitions.length
      : 0;
  const hasBurstSkill = skillDefinitions.some((definition) =>
    (definition.aiTags ?? []).some((tag) => tag === "offense" || tag === "burst")
  );

  if (rangedCount > frontlineCount) {
    return "skirmisher";
  }
  if (averageCost <= 24) {
    return "swarm";
  }
  if (hasBurstSkill) {
    return "executioner";
  }

  return "bulwark";
}

function choosePlayerBotAction(
  matchState,
  playerDefinitions,
  enemyDefinitions,
  playerSkillDefinitions,
  playerBotProfileId,
  randomFn = Math.random
) {
  const profile = getPlayerSparringProfile(playerBotProfileId);
  const definitionMap = new Map(
    [...playerDefinitions, ...enemyDefinitions].map((definition) => [definition.id, definition])
  );
  const playerSummary = summarizeUnitsForFaction(matchState, "player", definitionMap);
  const enemySummary = summarizeUnitsForFaction(matchState, "enemy", definitionMap);
  const playerBase = matchState.getBase("player");
  const enemyBase = matchState.getBase("enemy");
  const resourceState = matchState.getResourceState("player");
  const nearestThreatDistance = enemySummary.units.length
    ? enemySummary.units.reduce(
        (nearest, unit) => Math.min(nearest, Math.abs(unit.x - playerBase.x)),
        Number.POSITIVE_INFINITY
      )
    : Number.POSITIVE_INFINITY;
  const nearestPushDistance = playerSummary.units.length
    ? playerSummary.units.reduce(
        (nearest, unit) => Math.min(nearest, Math.abs(unit.x - enemyBase.x)),
        Number.POSITIVE_INFINITY
      )
    : Number.POSITIVE_INFINITY;
  const resourceRatio = resourceState.current / Math.max(1, resourceState.max);
  const minimumAffordableUnitCost = Math.min(
    ...playerDefinitions.map((definition) => Math.max(1, definition.cost ?? 1))
  );
  const availableSkills = playerSkillDefinitions
    .filter((definition) => matchState.getSkillCooldown("player", definition.id) <= 0)
    .map((definition) => {
      let score = 0.3 * profile.skillAggression;
      if (definition.type === "resource") {
        score += resourceRatio <= 0.55 ? 4.8 : -0.4;
        score += resourceState.current < minimumAffordableUnitCost ? 2.6 : 0;
        score += enemySummary.units.length > playerSummary.units.length ? 1.6 : 0;
        score += playerSummary.units.length === 0 ? 2.1 : 0;
      } else if (definition.type === "heal-all-friendlies") {
        score += playerSummary.totalMissingHp > 0 ? playerSummary.totalMissingHp / 6 : -4;
        score += nearestThreatDistance < enemyAiBalance.reactionDistance ? 1.4 : 0;
      } else if (definition.type === "stun-all-enemies") {
        score += enemySummary.units.length > 0 ? enemySummary.units.length * 2.2 : -4;
        score += nearestThreatDistance < enemyAiBalance.criticalThreatDistance ? 4 : 0;
      } else if (definition.type === "damage-all-enemies") {
        score += enemySummary.units.length > 0 ? enemySummary.units.length * 2.5 : -4;
      } else if (definition.type === "reset-cooldowns") {
        const totalCooldown = playerDefinitions.reduce(
          (sum, unitDefinition) => sum + (matchState.getCooldown("player", unitDefinition.id) ?? 0),
          0
        );
        score += totalCooldown > 0 ? totalCooldown : -4;
      } else if (definition.type === "cooldown-haste") {
        score += playerSummary.units.length > 0 ? playerSummary.units.length * 2 : -4;
        score += nearestPushDistance < enemyAiBalance.reactionDistance ? 2 : 0;
      } else if (definition.type === "damage-boost") {
        score += playerSummary.units.length > 0 ? playerSummary.units.length * 2.5 : -4;
        score += nearestPushDistance < enemyAiBalance.reactionDistance ? 3 : 0;
        score += enemyBase.hp / Math.max(1, enemyBase.maxHp) <= enemyAiBalance.finishingHealthRatio ? 2.2 : 0;
      } else if (definition.type === "convert-enemy-units") {
        score += enemySummary.units.length > 0 ? enemySummary.units.length * 1.8 : -4;
        score += enemySummary.rangedCount * 0.8;
        score += (definition.value ?? 0) * 1.4;
      }

      return {
        type: "skill",
        id: definition.id,
        score
      };
    });

  const availableUnits = playerDefinitions
    .filter(
      (definition) =>
        matchState.getCooldown("player", definition.id) <= 0 &&
        matchState.canAfford("player", definition.cost)
    )
    .map((definition) => {
      const isRanged = definition.attackRange >= 80;
      const derivedPower = evaluateHarnessDefinitionPower(definition);
      let score = 5 + Math.max(-1.5, Math.min(4, derivedPower / 18));
      score += definition.cost <= resourceState.current * 0.5 ? 1 : -0.5;
      score += isRanged ? profile.rangedBias : profile.frontlineBias;

      if (playerSummary.frontlineCount === 0 && enemySummary.units.length > 0) {
        score += isRanged ? -1.8 : 4;
      }
      if (enemySummary.rangedCount > playerSummary.frontlineCount) {
        score += isRanged ? 0.5 : 2.8;
      }
      if (nearestThreatDistance < enemyAiBalance.threatDistance) {
        score += isRanged ? 0.4 : 4;
      }
      if (playerSummary.units.length === 0 && enemySummary.units.length === 0) {
        score += isRanged ? 0.5 + profile.supportBias * 0.35 : 2 + profile.frontlineBias * 0.6;
      }
      if (
        isRanged &&
        playerSummary.frontlineCount > 0 &&
        playerSummary.rangedCount === 0 &&
        nearestThreatDistance > enemyAiBalance.criticalThreatDistance
      ) {
        score += profile.supportBias + 1.4;
      }
      if (playerSummary.frontlineCount > enemySummary.frontlineCount + 1) {
        score += isRanged ? 2.2 : -0.4;
      }
      if (enemyBase.hp / Math.max(1, enemyBase.maxHp) <= enemyAiBalance.finishingHealthRatio) {
        score += isRanged ? 2 + profile.finishBias : 1.2 + profile.finishBias * 0.4;
      }

      return {
        type: "spawn",
        id: definition.id,
        score
      };
    });

  const best = pickHarnessCandidateFromScoreBand(
    [...availableSkills, ...availableUnits],
    profile,
    randomFn
  );
  return best && best.noisyScore >= enemyAiBalance.actionThreshold * 0.45 ? best : null;
}

function createEmptyActionCounts() {
  return {
    enemySpawn: 0,
    enemySkill: 0,
    enemyDeferred: 0,
    playerSpawn: 0,
    playerSkill: 0,
    playerDeferred: 0,
    playerSpawnById: {},
    playerSkillById: {},
    enemySpawnById: {},
    enemySkillById: {}
  };
}

function createEmptyScorecards() {
  return {
    highResourceDefers: 0,
    criticalThreatDefers: 0,
    finishingWindowDefers: 0,
    wastedSkills: 0,
    enemyDecisionCount: 0,
    enemyResourceFloatSeconds: 0
  };
}

function incrementCount(record, key) {
  record[key] = (record[key] ?? 0) + 1;
}

function isWastefulEnemySkill(entry, skillDefinitionsById) {
  const skillDefinition = skillDefinitionsById.get(entry.action?.id);
  const context = entry.analysis?.context ?? {};
  if (!skillDefinition) {
    return false;
  }

  if (skillDefinition.type === "heal-all-friendlies") {
    return (context.enemyMissingHp ?? 0) <= 0;
  }
  if (
    skillDefinition.type === "damage-all-enemies" ||
    skillDefinition.type === "stun-all-enemies"
  ) {
    return (context.playerUnitCount ?? 0) <= 0;
  }
  if (
    skillDefinition.type === "damage-boost" ||
    skillDefinition.type === "cooldown-haste"
  ) {
    return (context.enemyUnitCount ?? 0) <= 0;
  }

  return false;
}

function setFactionResource(matchState, faction, nextValue) {
  const resourceState = matchState.getResourceState(faction);
  const safeTarget = Math.max(0, Math.min(resourceState.max, Math.floor(nextValue)));
  if (safeTarget > resourceState.current) {
    matchState.addResource(faction, safeTarget - resourceState.current, "scenario");
  } else if (safeTarget < resourceState.current) {
    matchState.spendResource(faction, resourceState.current - safeTarget);
  }
}

function createSimulationRuntime(config) {
  const scene = createHeadlessScene();
  const matchState = createMatchState({
    unitDefinitions: config.unitDefinitions,
    baseDefinitions: config.baseDefinitions,
    rules: config.rules,
    factionBonuses: config.factionBonuses,
    startingBaseHp: config.startingBaseHp,
    activeSkillDefinitions: [...config.playerSkillDefinitions, ...config.enemySkillDefinitions],
    playerSkillDefinitions: config.playerSkillDefinitions,
    enemySkillDefinitions: config.enemySkillDefinitions
  });
  const economy = createEconomySystem(matchState, config.rules);
  const spawnSystem = createSpawnSystem(scene, matchState, config.rules, config.unitDefinitions);
  const skillSystem = createSkillSystem(matchState, {
    playerSkillDefinitions: config.playerSkillDefinitions,
    enemySkillDefinitions: config.enemySkillDefinitions,
    startingCooldownRatio:
      config.startingSkillCooldownRatio ?? config.rules?.startingSkillCooldownRatio ?? 0
  });
  const combatSystem = createCombatSystem(matchState, config.rules, {
    isRangedUnit: (definition) => spawnSystem.isRanged(definition),
    createProjectileVisual: (x, y, definition, faction) =>
      spawnSystem.createProjectileVisual(x, y, definition, faction)
  });

  return {
    scene,
    matchState,
    economy,
    spawnSystem,
    skillSystem,
    combatSystem
  };
}

function getActionBreakdownKey(action) {
  return action?.label ?? action?.id ?? "unknown";
}

export function runSingleBattleSimulation(config, options = {}) {
  const simulationSeed = deriveSeed(options.seed ?? aiHarnessBalance.defaultSeed, options.matchLabel ?? "battle");

  return withScopedRandom(simulationSeed, (randomFn) => {
    const enemyBattleDefinitions = resolveEnemyBattleDefinitions(config, randomFn);
    const simulationUnitDefinitions = [...config.playerUnitDefinitions, ...enemyBattleDefinitions];
    const {
      matchState,
      economy,
      spawnSystem,
      skillSystem,
      combatSystem
    } = createSimulationRuntime({
      ...config,
      unitDefinitions: simulationUnitDefinitions
    });
    const actionCounts = createEmptyActionCounts();
    const scorecards = createEmptyScorecards();
    const enemySkillDefinitionsById = new Map(
      (config.enemySkillDefinitions ?? []).map((definition) => [definition.id, definition])
    );

    const playerBotProfileId = choosePlayerSparringProfileId(
      config.playerUnitDefinitions,
      config.playerSkillDefinitions
    );

    const playerAi = createAISystem(
      matchState,
      aiSpawnProfile,
      simulationUnitDefinitions,
      (unitId) => spawnSystem.trySpawn(unitId, "player"),
      (skillId, faction) => skillSystem.tryUseSkill(skillId, faction),
      config.playerSkillDefinitions,
      config.rules,
      {
        spawnableUnitIds: config.playerUnitDefinitions.map((definition) => definition.id),
        chooseAction: () =>
          choosePlayerBotAction(
            matchState,
            config.playerUnitDefinitions,
            enemyBattleDefinitions,
            config.playerSkillDefinitions,
            playerBotProfileId,
            randomFn
          ),
        onDecision: (entry) => {
          if (entry.deferred || !entry.action || !entry.succeeded) {
            actionCounts.playerDeferred += 1;
            return;
          }
          if (entry.action.type === "spawn") {
            actionCounts.playerSpawn += 1;
            incrementCount(actionCounts.playerSpawnById, getActionBreakdownKey(entry.action));
          } else if (entry.action.type === "skill") {
            actionCounts.playerSkill += 1;
            incrementCount(actionCounts.playerSkillById, getActionBreakdownKey(entry.action));
          }
        }
      }
    );

    const enemyAi = createAISystem(
      matchState,
      aiSpawnProfile,
      simulationUnitDefinitions,
      (unitId) => spawnSystem.trySpawn(unitId, "enemy"),
      (skillId, faction) => skillSystem.tryUseSkill(skillId, faction),
      config.enemySkillDefinitions,
      config.rules,
      {
        spawnableUnitIds: enemyBattleDefinitions.map((definition) => definition.id),
        chooseAction: () =>
          analyzeEnemyBattleAction(
            matchState,
            enemyBattleDefinitions,
            config.enemySkillDefinitions,
            config.enemyProfileId,
            randomFn
          ),
        onDecision: (entry) => {
          scorecards.enemyDecisionCount += 1;
          const context = entry.analysis?.context ?? {};

          if (entry.deferred || !entry.action) {
            actionCounts.enemyDeferred += 1;
            const resourceRatio = (context.resource ?? 0) / Math.max(1, context.maxResource ?? 1);
            if (resourceRatio >= enemyAiBalance.highResourceRatio) {
              scorecards.highResourceDefers += 1;
            }
            if ((context.nearestThreatDistance ?? Number.POSITIVE_INFINITY) <= enemyAiBalance.criticalThreatDistance) {
              scorecards.criticalThreatDefers += 1;
            }
            if ((context.playerBaseHealthRatio ?? 1) <= enemyAiBalance.finishingHealthRatio) {
              scorecards.finishingWindowDefers += 1;
            }
            return;
          }

          if (entry.action.type === "spawn" && entry.succeeded) {
            actionCounts.enemySpawn += 1;
            incrementCount(actionCounts.enemySpawnById, getActionBreakdownKey(entry.action));
            return;
          }

          if (entry.action.type === "skill" && entry.succeeded) {
            actionCounts.enemySkill += 1;
            incrementCount(actionCounts.enemySkillById, getActionBreakdownKey(entry.action));
            if (isWastefulEnemySkill(entry, enemySkillDefinitionsById)) {
              scorecards.wastedSkills += 1;
            }
            return;
          }

          actionCounts.enemyDeferred += 1;
        }
      }
    );

    const deltaMs = 100;
    const deltaSeconds = deltaMs / 1000;
    const timeLimitSeconds = options.timeLimitSeconds ?? enemyAiBalance.analysisSimulationTimeLimitSeconds ?? 180;

    while (!matchState.isFinished() && matchState.getTime() < timeLimitSeconds) {
      const resourceState = matchState.getResourceState("enemy");
      scorecards.enemyResourceFloatSeconds +=
        (resourceState.current / Math.max(1, resourceState.max)) * deltaSeconds;
      economy.update(deltaSeconds);
      playerAi.update(deltaMs);
      enemyAi.update(deltaMs);
      combatSystem.update(deltaSeconds);
    }

    const snapshot = matchState.getSnapshot();
    return {
      seed: simulationSeed,
      outcome: snapshot.outcome ?? "timeout",
      durationSeconds: roundNumber(matchState.getTime(), 2),
      resourceRemaining: snapshot.resource ?? 0,
      enemyResourceRemaining: snapshot.enemyResource ?? 0,
      playerBaseHp: snapshot.bases.find((base) => base.faction === "player")?.hp ?? 0,
      enemyBaseHp: snapshot.bases.find((base) => base.faction === "enemy")?.hp ?? 0,
      rareKillGold: snapshot.battleStats?.playerRareKillGold ?? 0,
      enemyRareKillGold: snapshot.battleStats?.enemyRareKillGold ?? 0,
      battleStats: snapshot.battleStats,
      playerBotProfileId,
      actionCounts,
      scorecards: {
        ...scorecards,
        enemyResourceFloatSeconds: roundNumber(scorecards.enemyResourceFloatSeconds, 2)
      }
    };
  });
}

function averageMetric(results, selector, decimals = 2) {
  if (!results.length) {
    return 0;
  }
  return roundNumber(results.reduce((sum, result) => sum + selector(result), 0) / results.length, decimals);
}

function summarizeActionBreakdown(results, key) {
  const aggregate = {};
  for (const result of results) {
    const source = result.actionCounts?.[key] ?? {};
    for (const [actionId, count] of Object.entries(source)) {
      aggregate[actionId] = (aggregate[actionId] ?? 0) + count;
    }
  }

  const normalized = Object.entries(aggregate)
    .map(([actionId, count]) => ({
      actionId,
      actionLabel: actionId,
      averagePerBattle: roundNumber(count / Math.max(1, results.length), 2)
    }))
    .sort((left, right) => right.averagePerBattle - left.averagePerBattle);

  return normalized;
}

export function runBattleBatchSimulation(config, options = {}) {
  const count = Math.max(
    1,
    Number(options.count) || aiHarnessBalance.defaultBatchCountPerMatchup || enemyAiBalance.analysisSimulationCount || 25
  );
  const seed = options.seed ?? aiHarnessBalance.defaultSeed;
  const results = [];

  for (let index = 0; index < count; index += 1) {
    results.push(
      runSingleBattleSimulation(config, {
        seed,
        matchLabel: `battle-${index + 1}`,
        timeLimitSeconds: options.timeLimitSeconds
      })
    );
  }

  const enemyWins = results.filter((result) => result.outcome === "defeat").length;
  const playerWins = results.filter((result) => result.outcome === "victory").length;
  const timeouts = results.filter((result) => result.outcome === "timeout").length;

  return {
    seed,
    simulationCount: results.length,
    enemyProfileId: config.enemyProfileId ?? null,
    enemyProfileName: getEnemyAiProfile(config.enemyProfileId)?.name ?? null,
    playerBotProfileId: results[0]?.playerBotProfileId ?? null,
    enemyWinRate: roundNumber(enemyWins / results.length, 3),
    playerWinRate: roundNumber(playerWins / results.length, 3),
    timeoutRate: roundNumber(timeouts / results.length, 3),
    averageDurationSeconds: averageMetric(results, (result) => result.durationSeconds, 2),
    averagePlayerBaseHp: averageMetric(results, (result) => result.playerBaseHp, 1),
    averageEnemyBaseHp: averageMetric(results, (result) => result.enemyBaseHp, 1),
    averagePlayerSpawnActions: averageMetric(results, (result) => result.actionCounts.playerSpawn, 1),
    averagePlayerSkillActions: averageMetric(results, (result) => result.actionCounts.playerSkill, 1),
    averagePlayerDeferredActions: averageMetric(results, (result) => result.actionCounts.playerDeferred, 1),
    averageEnemySpawnActions: averageMetric(results, (result) => result.actionCounts.enemySpawn, 1),
    averageEnemySkillActions: averageMetric(results, (result) => result.actionCounts.enemySkill, 1),
    averageEnemyDeferredActions: averageMetric(results, (result) => result.actionCounts.enemyDeferred, 1),
    averageHighResourceDefers: averageMetric(results, (result) => result.scorecards.highResourceDefers, 2),
    averageCriticalThreatDefers: averageMetric(results, (result) => result.scorecards.criticalThreatDefers, 2),
    averageFinishingWindowDefers: averageMetric(results, (result) => result.scorecards.finishingWindowDefers, 2),
    averageWastefulSkills: averageMetric(results, (result) => result.scorecards.wastedSkills, 2),
    averageEnemyResourceFloatSeconds: averageMetric(
      results,
      (result) => result.scorecards.enemyResourceFloatSeconds,
      2
    ),
    playerSpawnBreakdown: summarizeActionBreakdown(results, "playerSpawnById"),
    playerSkillBreakdown: summarizeActionBreakdown(results, "playerSkillById"),
    enemySpawnBreakdown: summarizeActionBreakdown(results, "enemySpawnById"),
    enemySkillBreakdown: summarizeActionBreakdown(results, "enemySkillById"),
    results
  };
}

function resolveScenarioDefinitions(config, scenario) {
  const enemyBattleDefinitions = resolveEnemyBattleDefinitions(config);
  const definitionMap = new Map(
    [
      ...config.playerUnitDefinitions,
      ...config.enemyUnitDefinitions,
      ...enemyBattleDefinitions
    ].map((definition) => [
      definition.id,
      definition
    ])
  );
  const enemySkillDefinitions = (scenario.enemySkillIds ?? [])
    .map((skillId) => config.resolveSkillDefinition?.(skillId, 1))
    .filter(Boolean);

  return {
    definitionMap,
    enemySkillDefinitions,
    enemyBattleDefinitions
  };
}

function interpolateUnitX(playerBaseX, enemyBaseX, laneProgress) {
  return playerBaseX + (enemyBaseX - playerBaseX) * laneProgress;
}

function addScenarioUnits(matchState, scene, scenario, definitionMap, rules) {
  const playerBase = matchState.getBase("player");
  const enemyBase = matchState.getBase("enemy");

  for (const entry of scenario.units ?? []) {
    const definition = definitionMap.get(entry.unitId);
    if (!definition) {
      continue;
    }

    const x = interpolateUnitX(playerBase.x, enemyBase.x, entry.laneProgress ?? 0.5);
    const sprite = scene.add.rectangle(x, rules.laneY, 28, 28, definition.color);
    const unitState = matchState.createUnitState(definition, sprite);
    unitState.x = x;
    unitState.y = rules.laneY;
    unitState.hp = entry.hp !== undefined
      ? Math.max(1, Math.min(unitState.maxHp, entry.hp))
      : Math.max(1, Math.round(unitState.maxHp * (entry.hpRatio ?? 1)));
    matchState.addUnit(unitState);
  }
}

function getActionTags(action, definitionMap, skillMap) {
  if (!action) {
    return [];
  }

  if (action.type === "spawn") {
    return definitionMap.get(action.id)?.aiTags ?? [];
  }
  if (action.type === "skill") {
    return skillMap.get(action.id)?.aiTags ?? [];
  }

  return [];
}

function evaluateScenarioOutcome(action, scenario, definitionMap, skillMap, profileId) {
  const expectations = {
    ...(scenario.expectations ?? {}),
    ...(scenario.profileExpectations?.[profileId] ?? {})
  };
  const reasons = [];

  if (expectations.avoidWait && !action) {
    reasons.push("Chose to wait when the scenario expected a committed action.");
  }

  if (action && expectations.preferredActionTypes?.length) {
    if (!expectations.preferredActionTypes.includes(action.type)) {
      reasons.push(
        `Chose action type ${action.type} instead of one of ${expectations.preferredActionTypes.join(", ")}.`
      );
    }
  }

  if (action && expectations.preferredActionIds?.length) {
    const comparableIds = new Set([
      action.id,
      action.sourceDefinitionId,
      action.slotId,
      action.label
    ].filter(Boolean));
    const matchedPreferredActionId = expectations.preferredActionIds.some((expectedId) =>
      comparableIds.has(expectedId)
    );
    if (!matchedPreferredActionId) {
      reasons.push(
        `Chose ${action.label ?? action.id} instead of one of ${expectations.preferredActionIds.join(", ")}.`
      );
    }
  }

  if (action && expectations.preferredTags?.length) {
    const actionTags = getActionTags(action, definitionMap, skillMap);
    const overlapsPreferredTag = expectations.preferredTags.some((tag) => actionTags.includes(tag));
    if (!overlapsPreferredTag) {
      reasons.push(
        `Chose tags [${actionTags.join(", ") || "none"}] instead of a preferred tag in [${expectations.preferredTags.join(", ")}].`
      );
    }
  }

  return {
    passed: reasons.length === 0,
    reasons
  };
}

export function runEnemyDecisionScenario(config, scenario, options = {}) {
  const seed = deriveSeed(
    options.seed ?? aiHarnessBalance.defaultSeed,
    options.profileId ?? "profile",
    scenario.id
  );

  return withScopedRandom(seed, (randomFn) => {
    const scenarioConfig = {
      ...config,
      enemyProfileId: options.profileId
    };
    const {
      definitionMap,
      enemySkillDefinitions,
      enemyBattleDefinitions
    } = resolveScenarioDefinitions(scenarioConfig, scenario);
    const unitDefinitions = [
      ...scenarioConfig.playerUnitDefinitions,
      ...scenarioConfig.enemyUnitDefinitions,
      ...enemyBattleDefinitions
    ];
    const { scene, matchState } = createSimulationRuntime({
      baseDefinitions: scenarioConfig.baseDefinitions,
      rules: scenarioConfig.rules,
      startingSkillCooldownRatio: 0,
      unitDefinitions,
      playerUnitDefinitions: scenarioConfig.playerUnitDefinitions,
      enemyUnitDefinitions: enemyBattleDefinitions,
      playerSkillDefinitions: [],
      enemySkillDefinitions,
      factionBonuses: scenarioConfig.factionBonuses ?? { player: {}, enemy: {} },
      startingBaseHp: {
        player: scenario.playerBaseHp,
        enemy: scenario.enemyBaseHp
      },
      enemyProfileId: options.profileId
    });

    setFactionResource(matchState, "player", scenario.playerResource ?? scenarioConfig.rules.startingResource);
    setFactionResource(matchState, "enemy", scenario.enemyResource ?? scenarioConfig.rules.enemyStartingResource);
    addScenarioUnits(matchState, scene, scenario, definitionMap, scenarioConfig.rules);

    const analysis = analyzeEnemyBattleAction(
      matchState,
      enemyBattleDefinitions,
      enemySkillDefinitions,
      options.profileId,
      randomFn
    );
    const skillMap = new Map(enemySkillDefinitions.map((definition) => [definition.id, definition]));
    const evaluation = evaluateScenarioOutcome(
      analysis.action,
      scenario,
      definitionMap,
      skillMap,
      options.profileId
    );

    return {
      seed,
      profileId: options.profileId,
      profileName: getEnemyAiProfile(options.profileId)?.name ?? null,
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      passed: evaluation.passed,
      reasons: evaluation.reasons,
      action: analysis.action,
      context: analysis.context,
      topCandidates: (analysis.candidates ?? []).slice(0, 3)
    };
  });
}

export function runAiScenarioSuite(config, options = {}) {
  const profileIds = options.profileIds ?? [];
  const scenarios = options.scenarios ?? [];
  const results = [];

  for (const profileId of profileIds) {
    for (const scenario of scenarios) {
      results.push(
        runEnemyDecisionScenario(config, scenario, {
          seed: options.seed ?? aiHarnessBalance.defaultSeed,
          profileId
        })
      );
    }
  }

  const groupedByProfile = Object.fromEntries(
    profileIds.map((profileId) => {
      const profileResults = results.filter((result) => result.profileId === profileId);
      return [
        profileId,
        {
          profileName: getEnemyAiProfile(profileId)?.name ?? null,
          passRate: roundNumber(
            profileResults.filter((result) => result.passed).length / Math.max(1, profileResults.length),
            3
          ),
          failedScenarios: profileResults
            .filter((result) => !result.passed)
            .map((result) => ({
              scenarioId: result.scenarioId,
              reasons: result.reasons
            }))
        }
      ];
    })
  );

  return {
    seed: options.seed ?? aiHarnessBalance.defaultSeed,
    scenarioCount: scenarios.length,
    profileCount: profileIds.length,
    groupedByProfile,
    results
  };
}

export function runAiAutomationSuite(config, options = {}) {
  const seed = options.seed ?? aiHarnessBalance.defaultSeed;
  const countPerMatchup =
    Math.max(1, Number(options.count) || aiHarnessBalance.defaultBatchCountPerMatchup);
  const profileIds = options.profileIds ?? [];
  const loadouts = options.loadouts ?? [];
  const enemySkillPoolIds = options.enemySkillPoolIds ?? [];
  const profileSweep = [];

  for (const profileId of profileIds) {
    for (const loadout of loadouts) {
      const matchupSeed = deriveSeed(seed, profileId, loadout.id);
      const matchupRandom = createSeededRandom(matchupSeed);
      const playerSkillDefinitions = loadout.playerSkillIds
        .map((skillId) => config.resolveSkillDefinition?.(skillId, 1))
        .filter(Boolean);
      const enemySkillPoolDefinitions = enemySkillPoolIds
        .map((skillId) => config.resolveSkillDefinition?.(skillId, 1))
        .filter(Boolean);
      const planningContext = createEnemyPlanningContext({
        playerDefinitions: config.playerUnitDefinitions
      });
      const equippedEnemySkillId = chooseEnemyEquippedActiveSkill(
        { profileId },
        enemySkillPoolDefinitions,
        planningContext,
        matchupRandom
      );
      const enemySkillDefinitions = equippedEnemySkillId
        ? enemySkillPoolDefinitions.filter((definition) => definition.id === equippedEnemySkillId)
        : [];

      const summary = runBattleBatchSimulation(
        {
          baseDefinitions: config.baseDefinitions,
          rules: config.rules,
          unitDefinitions: [...config.playerUnitDefinitions, ...config.enemyUnitDefinitions],
          playerUnitDefinitions: config.playerUnitDefinitions,
          enemyUnitDefinitions: config.enemyUnitDefinitions,
          playerSkillDefinitions,
          enemySkillDefinitions,
          factionBonuses: config.factionBonuses ?? { player: {}, enemy: {} },
          startingBaseHp: config.startingBaseHp ?? {},
          enemyProfileId: profileId
        },
        {
          count: countPerMatchup,
          seed: matchupSeed
        }
      );

      profileSweep.push({
        profileId,
        profileName: getEnemyAiProfile(profileId)?.name ?? null,
        loadoutId: loadout.id,
        loadoutName: loadout.name,
        playerSkillIds: loadout.playerSkillIds,
        enemyEquippedSkillId: equippedEnemySkillId ?? null,
        summary
      });
    }
  }

  const scenarioSuite = runAiScenarioSuite(
    {
      baseDefinitions: config.baseDefinitions,
      rules: config.rules,
      playerUnitDefinitions: config.playerUnitDefinitions,
      enemyUnitDefinitions: config.enemyUnitDefinitions,
      factionBonuses: config.factionBonuses ?? { player: {}, enemy: {} },
      resolveSkillDefinition: config.resolveSkillDefinition
    },
    {
      seed: deriveSeed(seed, aiHarnessBalance.defaultScenarioSeedOffset),
      profileIds,
      scenarios: options.scenarios ?? []
    }
  );

  const groupedByProfile = Object.fromEntries(
    profileIds.map((profileId) => {
      const sweepResults = profileSweep.filter((entry) => entry.profileId === profileId);
      const scenarioResults = scenarioSuite.results.filter((entry) => entry.profileId === profileId);
      return [
        profileId,
        {
          profileName: getEnemyAiProfile(profileId)?.name ?? null,
          averageEnemyWinRate: averageMetric(
            sweepResults,
            (entry) => entry.summary.enemyWinRate,
            3
          ),
          averageHighResourceDefers: averageMetric(
            sweepResults,
            (entry) => entry.summary.averageHighResourceDefers,
            2
          ),
          averageCriticalThreatDefers: averageMetric(
            sweepResults,
            (entry) => entry.summary.averageCriticalThreatDefers,
            2
          ),
          averageWastefulSkills: averageMetric(
            sweepResults,
            (entry) => entry.summary.averageWastefulSkills,
            2
          ),
          scenarioPassRate: roundNumber(
            scenarioResults.filter((entry) => entry.passed).length /
              Math.max(1, scenarioResults.length),
            3
          )
        }
      ];
    })
  );

  const bestProfile = Object.entries(groupedByProfile)
    .sort((left, right) => right[1].averageEnemyWinRate - left[1].averageEnemyWinRate)[0] ?? null;
  const cleanestProfile = Object.entries(groupedByProfile)
    .sort((left, right) => left[1].averageWastefulSkills - right[1].averageWastefulSkills)[0] ?? null;

  return {
    generatedAt: new Date().toISOString(),
    seed,
    countPerMatchup,
    matchupCount: profileSweep.length,
    groupedByProfile,
    strongestProfileId: bestProfile?.[0] ?? null,
    cleanestProfileId: cleanestProfile?.[0] ?? null,
    profileSweep,
    scenarioSuite
  };
}

export function compareAiAutomationReports(previousReport, currentReport) {
  const profileIds = Object.keys(currentReport?.groupedByProfile ?? {});
  const perProfile = {};
  const regressions = [];

  for (const profileId of profileIds) {
    const previousSummary = previousReport?.groupedByProfile?.[profileId];
    const currentSummary = currentReport?.groupedByProfile?.[profileId];
    if (!previousSummary || !currentSummary) {
      continue;
    }

    const comparison = {
      profileName: currentSummary.profileName,
      enemyWinRateDelta: roundNumber(
        (currentSummary.averageEnemyWinRate ?? 0) - (previousSummary.averageEnemyWinRate ?? 0),
        3
      ),
      wastefulSkillsDelta: roundNumber(
        (currentSummary.averageWastefulSkills ?? 0) - (previousSummary.averageWastefulSkills ?? 0),
        2
      ),
      scenarioPassRateDelta: roundNumber(
        (currentSummary.scenarioPassRate ?? 0) - (previousSummary.scenarioPassRate ?? 0),
        3
      )
    };

    perProfile[profileId] = comparison;

    if (comparison.enemyWinRateDelta < -0.05) {
      regressions.push(
        `${comparison.profileName} enemy win rate dropped by ${Math.round(
          Math.abs(comparison.enemyWinRateDelta) * 100
        )}%.`
      );
    }
    if (comparison.wastefulSkillsDelta > 0.2) {
      regressions.push(
        `${comparison.profileName} wasteful skill usage increased by ${comparison.wastefulSkillsDelta.toFixed(2)} per matchup.`
      );
    }
    if (comparison.scenarioPassRateDelta < 0) {
      regressions.push(
        `${comparison.profileName} scenario pass rate fell by ${Math.round(
          Math.abs(comparison.scenarioPassRateDelta) * 100
        )}%.`
      );
    }
  }

  return {
    perProfile,
    regressions,
    hasRegression: regressions.length > 0
  };
}

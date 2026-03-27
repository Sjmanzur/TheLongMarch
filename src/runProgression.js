import {
  activeSkillTrees,
  passiveSkillTrees,
  STARTER_ACTIVE_SKILL_IDS,
  resolveActiveSkillDefinition,
  resolvePassiveSkillDefinition
} from "../data/runUpgrades.js";
import { createEmptyFactionBonuses } from "./factionBonuses.js";
import {
  chooseEnemyEquippedActiveSkill,
  chooseEnemyRunUpgradeChoice,
  pickEnemyCommanderProfileId,
  sanitizeEnemyCommanderProfileId
} from "./enemyAi.js";
import { playerRunBalance } from "../data/gameConfig.js";

function pickRandom(list, randomFn = Math.random) {
  return list[Math.floor(randomFn() * list.length)];
}

function shuffle(list, randomFn = Math.random) {
  const next = list.slice();
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(randomFn() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

const activeSkillTreeMap = new Map(activeSkillTrees.map((tree) => [tree.id, tree]));
const passiveSkillTreeMap = new Map(passiveSkillTrees.map((tree) => [tree.id, tree]));

// Run XP can drift in older saves when balance changes. Normalizing it on load prevents
// impossible "overfilled" states from surviving indefinitely in persistence.
function getMinimumNextLevelXp(level) {
  return (
    playerRunBalance.startingNextLevelXp +
    Math.max(0, level - playerRunBalance.startingLevel) * playerRunBalance.nextLevelXpGrowth
  );
}

function normalizeRunProgress(rawRun, fallbackRun) {
  let level = Math.max(1, Number(rawRun?.level) || fallbackRun.level);
  let xp = Math.max(0, Number(rawRun?.xp) || 0);
  let nextLevelXp = Math.max(
    getMinimumNextLevelXp(level),
    Number(rawRun?.nextLevelXp) || fallbackRun.nextLevelXp
  );

  while (xp >= nextLevelXp) {
    xp -= nextLevelXp;
    level += 1;
    nextLevelXp += playerRunBalance.nextLevelXpGrowth;
  }

  return { level, xp, nextLevelXp };
}

function sanitizeSkillLevelMap(rawMap, trees, fallback = {}) {
  const result = {};

  for (const tree of trees) {
    const fallbackLevel = Number(fallback?.[tree.id]) || 0;
    const rawLevel = Number(rawMap?.[tree.id]);
    const level = Math.max(0, Math.min(tree.levels.length, Number.isFinite(rawLevel) ? rawLevel : fallbackLevel));
    if (level > 0) {
      result[tree.id] = level;
    }
  }

  return result;
}

// Pending choices are persisted, so sanitize them against the current authored content
// to avoid dead upgrade ids after content edits.
function sanitizePendingChoices(rawChoices) {
  if (!Array.isArray(rawChoices)) {
    return [];
  }

  return rawChoices
    .map((choiceSet) => {
      if (!Array.isArray(choiceSet)) {
        return [];
      }

      return choiceSet.filter(
        (choice) => {
          if (!choice || typeof choice.upgradeId !== "string") {
            return false;
          }

          const tree =
            choice.category === "active"
              ? activeSkillTreeMap.get(choice.upgradeId)
              : choice.category === "passive"
                ? passiveSkillTreeMap.get(choice.upgradeId)
                : null;

          return Boolean(
            tree &&
              Number(choice.nextLevel) > 0 &&
              Number(choice.nextLevel) <= tree.levels.length
          );
        }
      );
    })
    .filter((choiceSet) => choiceSet.length > 0);
}

export function pickRandomStarterActiveSkill(randomFn = Math.random) {
  return pickRandom(STARTER_ACTIVE_SKILL_IDS, randomFn);
}

export function createDefaultPlayerRun(randomFn = Math.random) {
  const starterSkillId = pickRandomStarterActiveSkill(randomFn);
  return {
    level: playerRunBalance.startingLevel,
    xp: playerRunBalance.startingXp,
    nextLevelXp: playerRunBalance.startingNextLevelXp,
    activeSkillLevels: {
      [starterSkillId]: 1
    },
    passiveSkillLevels: {},
    pendingChoices: []
  };
}

export function createDefaultEnemyRun(randomFn = Math.random) {
  const starterSkillId = pickRandomStarterActiveSkill(randomFn);
  return {
    profileId: pickEnemyCommanderProfileId(randomFn),
    level: playerRunBalance.startingLevel,
    xp: playerRunBalance.startingXp,
    nextLevelXp: playerRunBalance.startingNextLevelXp,
    activeSkillLevels: {
      [starterSkillId]: 1
    },
    passiveSkillLevels: {},
    equippedActiveSkillId: starterSkillId
  };
}

// Player and enemy runs share the same authored skill trees so balance stays centralized.
export function sanitizePlayerRun(rawRun, fallbackRun) {
  const activeSkillLevels = sanitizeSkillLevelMap(rawRun?.activeSkillLevels, activeSkillTrees, fallbackRun.activeSkillLevels);
  const passiveSkillLevels = sanitizeSkillLevelMap(rawRun?.passiveSkillLevels, passiveSkillTrees, fallbackRun.passiveSkillLevels);
  const progress = normalizeRunProgress(rawRun, fallbackRun);

  return {
    level: progress.level,
    xp: progress.xp,
    nextLevelXp: progress.nextLevelXp,
    activeSkillLevels: Object.keys(activeSkillLevels).length ? activeSkillLevels : { ...fallbackRun.activeSkillLevels },
    passiveSkillLevels,
    pendingChoices: sanitizePendingChoices(rawRun?.pendingChoices)
  };
}

export function sanitizeEnemyRun(rawRun, fallbackRun) {
  const activeSkillLevels = sanitizeSkillLevelMap(rawRun?.activeSkillLevels, activeSkillTrees, fallbackRun.activeSkillLevels);
  const passiveSkillLevels = sanitizeSkillLevelMap(rawRun?.passiveSkillLevels, passiveSkillTrees, fallbackRun.passiveSkillLevels);
  const progress = normalizeRunProgress(rawRun, fallbackRun);
  const ownedActiveSkillIds = Object.keys(activeSkillLevels);
  const equippedActiveSkillId = ownedActiveSkillIds.includes(rawRun?.equippedActiveSkillId)
    ? rawRun.equippedActiveSkillId
    : ownedActiveSkillIds[0] ?? null;

  return {
    profileId: sanitizeEnemyCommanderProfileId(rawRun?.profileId, fallbackRun.profileId),
    level: progress.level,
    xp: progress.xp,
    nextLevelXp: progress.nextLevelXp,
    activeSkillLevels: Object.keys(activeSkillLevels).length ? activeSkillLevels : { ...fallbackRun.activeSkillLevels },
    passiveSkillLevels,
    equippedActiveSkillId: equippedActiveSkillId ?? fallbackRun.equippedActiveSkillId
  };
}

export function getActiveSkillLevel(runState, skillId) {
  return Number(runState?.activeSkillLevels?.[skillId]) || 0;
}

export function getPassiveSkillLevel(runState, skillId) {
  return Number(runState?.passiveSkillLevels?.[skillId]) || 0;
}

// Resolved skill lists are the runtime-friendly view used by HUD, battle boot, and AI scoring.
export function getResolvedActiveSkills(runState) {
  return activeSkillTrees
    .map((tree) => {
      const level = getActiveSkillLevel(runState, tree.id);
      return level > 0 ? resolveActiveSkillDefinition(tree.id, level) : null;
    })
    .filter(Boolean);
}

export function getResolvedPassiveSkills(runState) {
  return passiveSkillTrees
    .map((tree) => {
      const level = getPassiveSkillLevel(runState, tree.id);
      return level > 0 ? resolvePassiveSkillDefinition(tree.id, level) : null;
    })
    .filter(Boolean);
}

// Passive bonuses collapse many owned passive levels into one shared battle bonus object.
export function getPassiveBonuses(runState) {
  const bonuses = createEmptyFactionBonuses();

  for (const passive of getResolvedPassiveSkills(runState)) {
    const effect = passive.bonuses ?? {};
    bonuses.resourceTickAmountBonus += effect.resourceTickAmountBonus ?? 0;
    bonuses.resourceTickIntervalReduction += effect.resourceTickIntervalReduction ?? 0;
    bonuses.killResourceBonus += effect.killResourceBonus ?? 0;
    bonuses.activeSkillCooldownReductionPerKill += effect.activeSkillCooldownReductionPerKill ?? 0;
    bonuses.baseMaxHpBonus += effect.baseMaxHpBonus ?? 0;
    if (effect.doubleSpawnEvery) {
      bonuses.doubleSpawnEvery =
        bonuses.doubleSpawnEvery > 0
          ? Math.min(bonuses.doubleSpawnEvery, effect.doubleSpawnEvery)
          : effect.doubleSpawnEvery;
    }
  }

  return bonuses;
}

export function awardRunXp(runState, amount = playerRunBalance.xpPerVictory) {
  let level = runState.level;
  let xp = runState.xp + amount;
  let nextLevelXp = runState.nextLevelXp;
  let levelsGained = 0;

  while (xp >= nextLevelXp) {
    xp -= nextLevelXp;
    level += 1;
    nextLevelXp += playerRunBalance.nextLevelXpGrowth;
    levelsGained += 1;
  }

  return {
    runState: {
      ...runState,
      level,
      xp,
      nextLevelXp
    },
    levelsGained
  };
}

export function createUpgradeChoices(
  runState,
  count = playerRunBalance.upgradeChoiceCount,
  randomFn = Math.random,
  faction = "player"
) {
  // Choices are built from what the run does not own yet or can still level further.
  const pool = [
    ...activeSkillTrees.map((tree) => {
      const currentLevel = getActiveSkillLevel(runState, tree.id);
      if (currentLevel >= tree.levels.length) {
        return null;
      }
      const nextLevel = currentLevel + 1;
      const resolved = resolveActiveSkillDefinition(tree.id, nextLevel);
      return {
        upgradeId: tree.id,
        category: "active",
        nextLevel,
        name: tree.name,
        description: resolved.description,
        aiTags: [...(resolved.aiTags ?? [])],
        type: resolved.type
      };
    }),
    ...passiveSkillTrees.map((tree) => {
      if (Array.isArray(tree.availableTo) && !tree.availableTo.includes(faction)) {
        return null;
      }

      const currentLevel = getPassiveSkillLevel(runState, tree.id);
      if (currentLevel >= tree.levels.length) {
        return null;
      }
      const nextLevel = currentLevel + 1;
      const resolved = resolvePassiveSkillDefinition(tree.id, nextLevel);
      return {
        upgradeId: tree.id,
        category: "passive",
        nextLevel,
        name: tree.name,
        description: resolved.description,
        aiTags: [...(resolved.aiTags ?? [])],
        bonuses: { ...(resolved.bonuses ?? {}) }
      };
    })
  ].filter(Boolean);

  return shuffle(pool, randomFn).slice(0, Math.min(count, pool.length));
}

export function enqueuePlayerChoices(runState, levelsGained, randomFn = Math.random) {
  let nextRunState = {
    ...runState,
    pendingChoices: [...(runState.pendingChoices ?? [])]
  };

  for (let index = 0; index < levelsGained; index += 1) {
    const choices = createUpgradeChoices(
      nextRunState,
      playerRunBalance.upgradeChoiceCount,
      randomFn,
      "player"
    );
    if (choices.length) {
      nextRunState.pendingChoices.push(choices);
    }
  }

  return nextRunState;
}

export function applyPlayerChoice(runState, choice) {
  const activeSkillLevels = { ...(runState.activeSkillLevels ?? {}) };
  const passiveSkillLevels = { ...(runState.passiveSkillLevels ?? {}) };

  if (choice.category === "active") {
    activeSkillLevels[choice.upgradeId] = choice.nextLevel;
  } else if (choice.category === "passive") {
    passiveSkillLevels[choice.upgradeId] = choice.nextLevel;
  }

  return {
    ...runState,
    activeSkillLevels,
    passiveSkillLevels,
    pendingChoices: (runState.pendingChoices ?? []).slice(1)
  };
}

export function autoLevelEnemyRun(
  runState,
  levelsGained,
  planningContext = {},
  randomFn = Math.random
) {
  // Enemy progression uses the same authored choice pool as the player, but selection and
  // equipped-skill refresh are delegated to commander-profile scoring.
  let nextRunState = { ...runState };

  for (let index = 0; index < levelsGained; index += 1) {
    const choices = createUpgradeChoices(
      nextRunState,
      playerRunBalance.upgradeChoiceCount,
      randomFn,
      "enemy"
    );
    if (!choices.length) {
      continue;
    }

    const chosen = chooseEnemyRunUpgradeChoice(nextRunState, choices, planningContext, randomFn);
    const activeSkillLevels = { ...(nextRunState.activeSkillLevels ?? {}) };
    const passiveSkillLevels = { ...(nextRunState.passiveSkillLevels ?? {}) };

    if (chosen.category === "active") {
      activeSkillLevels[chosen.upgradeId] = chosen.nextLevel;
    } else {
      passiveSkillLevels[chosen.upgradeId] = chosen.nextLevel;
    }

    const ownedActiveSkillIds = Object.keys(activeSkillLevels);
    const ownedActiveSkillDefinitions = ownedActiveSkillIds
      .map((skillId) => resolveActiveSkillDefinition(skillId, activeSkillLevels[skillId]))
      .filter(Boolean);
    nextRunState = {
      ...nextRunState,
      activeSkillLevels,
      passiveSkillLevels,
      equippedActiveSkillId: chooseEnemyEquippedActiveSkill(
        {
          ...nextRunState,
          activeSkillLevels,
          passiveSkillLevels
        },
        ownedActiveSkillDefinitions,
        planningContext,
        randomFn
      )
    };
  }

  return nextRunState;
}

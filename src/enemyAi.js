import { getEnemyAiProfile, pickRandomEnemyAiProfileId, sanitizeEnemyAiProfileId } from "../data/enemyAiProfiles.js";
import { campUpgradeDefinitions } from "../data/campUpgrades.js";
import { resolveActiveSkillDefinition } from "../data/runUpgrades.js";
import {
  getEnemyUnitDefinition,
  getPlayerUnitBaseDefinition
} from "../data/unitDefinitions.js";
import { enemyAiBalance } from "../data/gameConfig.js";
import {
  applyCampUpgradePurchase,
  getCampBonuses,
  getCampMaxHp,
  getCampRepairCost,
  getCampUpgradePurchaseCost,
  repairCampState,
  sanitizeCampState
} from "./campState.js";
import {
  canEquipItemOnLoadout,
  createEmptyEquipmentLoadout,
  equipItemOnLoadout,
  getItemAllowedSlots
} from "./equipment.js";
import {
  createDefaultSlotAttributes,
  deriveUnitDefinition,
  isRangedDefinition
} from "./slotAttributes.js";

const AGGRESSIVE_SKILL_TAGS = ["offense", "burst", "tempo"];
const DEFENSIVE_SKILL_TAGS = ["defense", "control", "sustain"];
const COMBAT_SKILL_TAGS = [...new Set([...AGGRESSIVE_SKILL_TAGS, ...DEFENSIVE_SKILL_TAGS])];
const ENEMY_BUILD_ROLE_TAGS = {
  frontline: ["frontline"],
  "frontline-guard": ["frontline", "defense", "sustain"],
  "frontline-swarm": ["frontline", "tempo", "swarm"],
  "frontline-skirmisher": ["frontline", "mobility", "tempo"],
  "frontline-bruiser": ["frontline", "offense", "burst"],
  "ranged-support": ["ranged", "control", "defense"],
  "ranged-pressure": ["ranged", "tempo", "poke"],
  "ranged-burst": ["ranged", "burst", "antiArmor"]
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getProfile(profileId) {
  return getEnemyAiProfile(profileId);
}

function getBattlePreference(profile, key, fallback) {
  const value = profile?.battlePreferences?.[key];
  return Number.isFinite(value) ? value : fallback;
}

function getDefinitionTags(definition) {
  const tags = new Set(definition?.aiTags ?? []);
  tags.add(isRangedDefinition(definition) ? "ranged" : "frontline");
  return [...tags];
}

function getEnemyBuildRoleTags(buildRole) {
  return ENEMY_BUILD_ROLE_TAGS[buildRole] ?? [];
}

function getEnemySlotDefinition(slot) {
  return getEnemyUnitDefinition(slot?.unitId ?? null);
}

export function getPreferredEnemyBuildRole(definition, profileId) {
  const profile = getProfile(profileId);
  const roleKey = isRangedDefinition(definition) ? "ranged" : "melee";
  return (
    profile?.buildRolePreferences?.[roleKey] ??
    definition?.defaultBuildRole ??
    (isRangedDefinition(definition) ? "ranged-support" : "frontline")
  );
}

function hasAnyTag(tags = [], expectedTags = []) {
  return expectedTags.some((tag) => tags?.includes(tag));
}

function scoreTags(tags, weightMap = {}) {
  return (tags ?? []).reduce((sum, tag) => sum + (weightMap[tag] ?? 0), 0);
}

function addNoise(score, profile, randomFn = Math.random) {
  const variance = (profile?.riskTolerance ?? 0.5) * 0.8;
  return score + (randomFn() - 0.5) * variance;
}

function pickHighestScore(candidates, profile, randomFn = Math.random) {
  if (!candidates.length) {
    return null;
  }

  let best = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const candidate of candidates) {
    const score = addNoise(candidate.score, profile, randomFn);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best;
}

function pickCandidateFromScoreBand(candidates, profile, randomFn = Math.random, options = {}) {
  if (!candidates.length) {
    return {
      chosen: null,
      scoredCandidates: []
    };
  }

  const scoreBandWindow = Math.max(
    0.35,
    Number(options.scoreBandWindow) ||
      0.9 + (Number(profile?.riskTolerance) || 0.5) * 0.9
  );
  const scoredCandidates = candidates
    .map((candidate) => ({
      ...candidate,
      noisyScore: addNoise(candidate.score, profile, randomFn)
    }))
    .sort((left, right) => right.noisyScore - left.noisyScore);
  const bestNoisyScore = scoredCandidates[0]?.noisyScore ?? Number.NEGATIVE_INFINITY;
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
    return {
      chosen: scoredCandidates[0] ?? null,
      scoredCandidates
    };
  }

  let threshold = randomFn() * totalWeight;
  for (const entry of weightedBand) {
    threshold -= entry.weight;
    if (threshold <= 0) {
      return {
        chosen: entry.candidate,
        scoredCandidates
      };
    }
  }

  return {
    chosen: weightedBand[weightedBand.length - 1]?.candidate ?? scoredCandidates[0] ?? null,
    scoredCandidates
  };
}

function createDefinitionSummary(definitions = []) {
  const frontlineCount = definitions.filter((definition) => !isRangedDefinition(definition)).length;
  const rangedCount = definitions.filter((definition) => isRangedDefinition(definition)).length;

  return {
    count: definitions.length,
    frontlineCount,
    rangedCount,
    averageCost:
      definitions.length > 0
        ? definitions.reduce((sum, definition) => sum + (definition.cost ?? 0), 0) / definitions.length
        : 0
  };
}

function getOwnedActiveSkillDefinitions(runState) {
  return Object.entries(runState?.activeSkillLevels ?? {})
    .map(([skillId, level]) => resolveActiveSkillDefinition(skillId, level))
    .filter(Boolean);
}

function isEconomySkill(definition) {
  return hasAnyTag(definition?.aiTags, ["economy"]);
}

function isCombatSkill(definition) {
  return !isEconomySkill(definition) && hasAnyTag(definition?.aiTags, COMBAT_SKILL_TAGS);
}

function getCampHealthRatio(currentHp = 0, maxHp = 0) {
  return maxHp > 0 ? currentHp / Math.max(1, maxHp) : 1;
}

function getPlanningRegionTags(planningContext = {}) {
  return Array.isArray(planningContext.regionTags)
    ? planningContext.regionTags.filter((tag) => typeof tag === "string")
    : [];
}

function scorePlanningRegionAffinity(tags = [], planningContext = {}, multiplier = 0.6) {
  return hasAnyTag(tags, getPlanningRegionTags(planningContext)) ? multiplier : 0;
}

function scoreActiveSkillLoadout(
  definition,
  profile,
  planningContext = {},
  { ownedActiveDefinitions = [] } = {}
) {
  const missionStage = planningContext.missionStage ?? 1;
  const playerSummary = planningContext.playerSummary ?? {};
  const enemySummary = planningContext.enemySummary ?? {};
  const playerCampRatio = getCampHealthRatio(
    planningContext.playerCampCurrentHp,
    planningContext.playerCampMaxHp
  );
  const enemyCampRatio = getCampHealthRatio(
    planningContext.enemyCampCurrentHp,
    planningContext.enemyCampMaxHp
  );
  const ownedCombatSkillCount = ownedActiveDefinitions.filter(isCombatSkill).length;
  const ownedEconomySkillCount = ownedActiveDefinitions.filter(isEconomySkill).length;

  let score = scoreTags(definition.aiTags, profile.tagWeights);
  score += (definition.level ?? 1) * 0.8;
  score += scorePlanningRegionAffinity(definition.aiTags, planningContext, 0.8);

  if (isEconomySkill(definition) && missionStage <= enemyAiBalance.earlyEconomyStage && ownedCombatSkillCount === 0) {
    score += 2.2;
  }

  if (isEconomySkill(definition) && missionStage >= enemyAiBalance.earlyCombatSkillStage) {
    score -= enemyAiBalance.redundantEconomySkillPenalty * 0.55;
  }

  if (isEconomySkill(definition) && ownedCombatSkillCount > 0) {
    score -= enemyAiBalance.redundantEconomySkillPenalty;
  }

  if (isCombatSkill(definition) && ownedEconomySkillCount > 0) {
    score += 1.1;
  }

  if (isCombatSkill(definition) && ownedCombatSkillCount === 0) {
    score += enemyAiBalance.firstCombatSkillBonus;
  }

  if (playerSummary.count > 0 && isCombatSkill(definition)) {
    score += 1.1;
  }

  if (
    enemySummary.frontlineCount > enemySummary.rangedCount &&
    hasAnyTag(definition.aiTags, ["defense", "sustain", "tempo"])
  ) {
    score += 0.7;
  }

  if (
    enemySummary.rangedCount > 0 &&
    hasAnyTag(definition.aiTags, ["burst", "control", "tempo"])
  ) {
    score += 0.55;
  }

  if (
    playerSummary.rangedCount > playerSummary.frontlineCount &&
    hasAnyTag(definition.aiTags, DEFENSIVE_SKILL_TAGS)
  ) {
    score += 1.5;
  }

  if (playerCampRatio <= enemyAiBalance.finishingHealthRatio && hasAnyTag(definition.aiTags, AGGRESSIVE_SKILL_TAGS)) {
    score += 2.2;
  }

  if (enemyCampRatio <= enemyAiBalance.baseThreatHealthRatio && hasAnyTag(definition.aiTags, DEFENSIVE_SKILL_TAGS)) {
    score += 2;
  }

  if (definition.type === "resource") {
    score += playerSummary.count === 0 ? 1 : -0.8;
    score += (playerSummary.averageCost ?? 0) >= 24 ? 0.5 : 0;
  } else if (definition.type === "damage-all-enemies") {
    score += (playerSummary.count ?? 0) * 0.9;
    score += (playerSummary.rangedCount ?? 0) * 1.2;
  } else if (definition.type === "stun-all-enemies") {
    score += (playerSummary.frontlineCount ?? 0) * 1.1;
    score += enemyCampRatio <= enemyAiBalance.baseThreatHealthRatio ? 2.2 : 0;
  } else if (definition.type === "heal-all-friendlies") {
    score += enemyCampRatio <= enemyAiBalance.baseThreatHealthRatio ? 1.8 : 0.6;
  } else if (definition.type === "reset-cooldowns") {
    score += missionStage >= 2 ? 1.2 : 0.4;
  } else if (definition.type === "cooldown-haste") {
    score += playerCampRatio <= enemyAiBalance.finishingHealthRatio ? 1.8 : 0.7;
  } else if (definition.type === "damage-boost") {
    score += playerCampRatio <= enemyAiBalance.finishingHealthRatio ? 2.4 : 0.9;
  } else if (definition.type === "convert-enemy-units") {
    score += (playerSummary.count ?? 0) * 1.1;
    score += (playerSummary.rangedCount ?? 0) * 0.55;
    score += (definition.value ?? 0) * 0.9;
    score += enemyCampRatio <= enemyAiBalance.baseThreatHealthRatio ? 0.8 : 0;
    score += playerCampRatio <= enemyAiBalance.finishingHealthRatio ? 0.9 : 0.2;
  }

  return score;
}

export function pickEnemyCommanderProfileId(randomFn = Math.random) {
  return pickRandomEnemyAiProfileId(randomFn);
}

export function sanitizeEnemyCommanderProfileId(profileId, fallbackId) {
  return sanitizeEnemyAiProfileId(profileId, fallbackId);
}

export function createEnemyPlanningContext({
  playerDefinitions = [],
  enemyDefinitions = [],
  missionStage = 1,
  playerCampCurrentHp = 0,
  playerCampMaxHp = 0,
  playerCampBonuses = {},
  enemyCampCurrentHp = 0,
  enemyCampMaxHp = 0,
  enemyCampBonuses = {},
  playerCampBaseMaxHpBonus = 0,
  enemyCampBaseMaxHpBonus = 0,
  regionDefinitionId = null,
  regionTheme = "",
  regionTags = []
} = {}) {
  return {
    missionStage,
    playerSummary: createDefinitionSummary(playerDefinitions),
    enemySummary: createDefinitionSummary(enemyDefinitions),
    playerCampCurrentHp,
    playerCampMaxHp,
    playerCampBonuses,
    enemyCampCurrentHp,
    enemyCampMaxHp,
    enemyCampBonuses,
    playerCampBaseMaxHpBonus,
    enemyCampBaseMaxHpBonus,
    regionDefinitionId,
    regionTheme,
    regionTags: getPlanningRegionTags({ regionTags })
  };
}

export function chooseEnemyRunUpgradeChoice(
  runState,
  choices,
  planningContext = {},
  randomFn = Math.random
) {
  const profile = getProfile(runState?.profileId);
  const ownedActiveDefinitions = getOwnedActiveSkillDefinitions(runState);
  const enemySummary = planningContext.enemySummary ?? {};
  const hasCombatActive = ownedActiveDefinitions.some(isCombatSkill);
  const ownedActiveCount = Object.keys(runState?.activeSkillLevels ?? {}).length;
  const ownedPassiveCount = Object.keys(runState?.passiveSkillLevels ?? {}).length;

  // Prefer content-owned tags plus profile weights so new upgrades can enter the AI pool without new id checks.
  const scoredChoices = choices.map((choice) => {
    let score = (choice.nextLevel - 1) * 0.75;

    if (choice.category === "active") {
      score += scoreActiveSkillLoadout(
        {
          ...choice,
          level: choice.nextLevel
        },
        profile,
        planningContext,
        { ownedActiveDefinitions }
      );
      score += 0.8 * profile.skillAggression;

      if (ownedActiveCount < 2) {
        score += enemyAiBalance.newActiveUnlockBonus;
      }

      if (choice.nextLevel === 1 && isCombatSkill(choice) && !hasCombatActive) {
        score += enemyAiBalance.firstCombatSkillBonus;
      }
    } else {
      score += scoreTags(choice.aiTags, profile.tagWeights);
      score += 0.8;
      score += scorePlanningRegionAffinity(choice.aiTags, planningContext, 0.75);

      if (
        (planningContext.missionStage ?? 1) <= enemyAiBalance.earlyEconomyStage &&
        choice.aiTags?.includes("economy")
      ) {
        score += 2;
      }

      if (
        (planningContext.missionStage ?? 1) >= enemyAiBalance.lateEconomyStage &&
        choice.aiTags?.includes("economy")
      ) {
        score -= 0.5;
      }

      if (
        planningContext.playerSummary?.rangedCount > planningContext.playerSummary?.frontlineCount &&
        choice.aiTags?.some((tag) => tag === "defense" || tag === "control" || tag === "frontline")
      ) {
        score += 1.75;
      }

      if (ownedPassiveCount === 0) {
        score += choice.aiTags?.includes("economy") ? 1.5 : 0.9;
      }

      if (!hasCombatActive && choice.aiTags?.includes("economy")) {
        score -= 0.7;
      }

      if (!hasCombatActive && hasAnyTag(choice.aiTags, COMBAT_SKILL_TAGS)) {
        score += 0.8;
      }

      if (
        enemySummary.frontlineCount > enemySummary.rangedCount &&
        hasAnyTag(choice.aiTags, ["frontline", "defense", "sustain"])
      ) {
        score += 0.55;
      }

      if (
        enemySummary.rangedCount > 0 &&
        hasAnyTag(choice.aiTags, ["ranged", "burst", "control", "tempo"])
      ) {
        score += 0.45;
      }

      if (
        planningContext.playerCampCurrentHp > 0 &&
        planningContext.playerCampMaxHp > 0 &&
        planningContext.playerCampCurrentHp / planningContext.playerCampMaxHp <= enemyAiBalance.finishingHealthRatio &&
        hasAnyTag(choice.aiTags, AGGRESSIVE_SKILL_TAGS)
      ) {
        score += 1.7;
      }
    }

    return {
      choice,
      score
    };
  });

  return pickCandidateFromScoreBand(scoredChoices, profile, randomFn).chosen?.choice ?? choices[0] ?? null;
}

export function chooseEnemyEquippedActiveSkill(
  runState,
  skillDefinitions,
  planningContext = {},
  randomFn = Math.random
) {
  if (!skillDefinitions.length) {
    return null;
  }

  const profile = getProfile(runState?.profileId);
  const ownedActiveDefinitions = skillDefinitions.slice();
  const scoredSkills = skillDefinitions.map((definition) => {
    let score = scoreActiveSkillLoadout(
      definition,
      profile,
      planningContext,
      { ownedActiveDefinitions }
    );

    if (runState?.equippedActiveSkillId === definition.id) {
      score += 0.35;
    }

    return {
      skillId: definition.id,
      score
    };
  });

  return (
    pickCandidateFromScoreBand(scoredSkills, profile, randomFn).chosen?.skillId ??
    skillDefinitions[0]?.id ??
    null
  );
}

function getAttributeWeights(definition, profile, planningContext = {}, buildRole = null) {
  const roleWeights = isRangedDefinition(definition)
    ? { ...(profile.rangedAttributeWeights ?? {}) }
    : { ...(profile.meleeAttributeWeights ?? {}) };

  for (const tag of definition?.aiTags ?? []) {
    if (tag === "swarm" || tag === "tempo") {
      roleWeights.agility = (roleWeights.agility ?? 0) + 0.08;
    } else if (tag === "burst" || tag === "antiArmor") {
      if (isRangedDefinition(definition)) {
        roleWeights.dexterity = (roleWeights.dexterity ?? 0) + 0.1;
      } else {
        roleWeights.strength = (roleWeights.strength ?? 0) + 0.1;
      }
    } else if (tag === "frontline" || tag === "defense") {
      roleWeights.vitality = (roleWeights.vitality ?? 0) + 0.12;
    } else if (tag === "ranged" || tag === "poke") {
      roleWeights.dexterity = (roleWeights.dexterity ?? 0) + 0.08;
    }
  }

  if (
    !isRangedDefinition(definition) &&
    planningContext.playerSummary?.rangedCount > planningContext.playerSummary?.frontlineCount
  ) {
    roleWeights.vitality = (roleWeights.vitality ?? 0) + 0.08;
    roleWeights.agility = (roleWeights.agility ?? 0) + 0.05;
  }

  if (buildRole === "frontline-guard") {
    roleWeights.vitality = (roleWeights.vitality ?? 0) + 0.18;
    roleWeights.agility = (roleWeights.agility ?? 0) - 0.05;
  } else if (buildRole === "frontline-swarm") {
    roleWeights.agility = (roleWeights.agility ?? 0) + 0.14;
    roleWeights.strength = (roleWeights.strength ?? 0) + 0.05;
  } else if (buildRole === "frontline-skirmisher") {
    roleWeights.agility = (roleWeights.agility ?? 0) + 0.16;
    roleWeights.vitality = (roleWeights.vitality ?? 0) - 0.04;
  } else if (buildRole === "frontline-bruiser") {
    roleWeights.strength = (roleWeights.strength ?? 0) + 0.18;
    roleWeights.vitality = (roleWeights.vitality ?? 0) + 0.05;
  } else if (buildRole === "ranged-support") {
    roleWeights.dexterity = (roleWeights.dexterity ?? 0) + 0.08;
    roleWeights.vitality = (roleWeights.vitality ?? 0) + 0.08;
  } else if (buildRole === "ranged-pressure") {
    roleWeights.agility = (roleWeights.agility ?? 0) + 0.1;
    roleWeights.dexterity = (roleWeights.dexterity ?? 0) + 0.08;
  } else if (buildRole === "ranged-burst") {
    roleWeights.dexterity = (roleWeights.dexterity ?? 0) + 0.18;
    roleWeights.vitality = (roleWeights.vitality ?? 0) - 0.04;
  }

  return roleWeights;
}

function rollWeightedAttribute(weights, allowedKeys, randomFn = Math.random) {
  const filtered = allowedKeys.map((key) => ({
    key,
    weight: Math.max(0.01, Number(weights[key]) || 0.01)
  }));
  const totalWeight = filtered.reduce((sum, entry) => sum + entry.weight, 0);
  let threshold = randomFn() * totalWeight;

  for (const entry of filtered) {
    threshold -= entry.weight;
    if (threshold <= 0) {
      return entry.key;
    }
  }

  return filtered[filtered.length - 1]?.key ?? allowedKeys[0];
}

export function allocateEnemyAttributes(
  definition,
  pointBudget,
  runState,
  planningContext = {},
  randomFn = Math.random,
  buildRole = null
) {
  const attributes = createDefaultSlotAttributes();
  const profile = getProfile(runState?.profileId);
  const allowedKeys = isRangedDefinition(definition)
    ? ["agility", "dexterity", "vitality"]
    : ["strength", "agility", "vitality"];
  const weights = getAttributeWeights(definition, profile, planningContext, buildRole);

  for (let pointIndex = 0; pointIndex < pointBudget; pointIndex += 1) {
    const key = rollWeightedAttribute(weights, allowedKeys, randomFn);
    attributes[key] += 1;
  }

  return attributes;
}

export function chooseEnemyUnitPassiveChoice(
  definition,
  choices,
  runState,
  planningContext = {},
  randomFn = Math.random,
  buildRole = null
) {
  if (!choices.length) {
    return null;
  }

  const profile = getProfile(runState?.profileId);
  const scoredChoices = choices.map((choice) => {
    let score = scoreTags(choice.aiTags, profile.tagWeights);
    score += (choice.nextLevel - 1) * 0.6;
    score += choice.nextLevel === 1 ? 0.65 : 0;
    score += scorePlanningRegionAffinity(choice.aiTags, planningContext, 0.65);

    if (
      !isRangedDefinition(definition) &&
      planningContext.playerSummary?.rangedCount > planningContext.playerSummary?.frontlineCount &&
      choice.aiTags?.some((tag) => tag === "defense" || tag === "mobility" || tag === "control")
    ) {
      score += 1.5;
    }

    if (isRangedDefinition(definition) && choice.aiTags?.includes("ranged")) {
      score += 1.2;
    }

    if (
      !isRangedDefinition(definition) &&
      choice.aiTags?.some((tag) => tag === "frontline" || tag === "defense")
    ) {
      score += 0.9;
    }

    if (
      !isRangedDefinition(definition) &&
      planningContext.playerSummary?.frontlineCount > 0 &&
      hasAnyTag(choice.aiTags, ["frontline", "control", "offense"])
    ) {
      score += 0.7;
    }

    if (
      isRangedDefinition(definition) &&
      choice.aiTags?.some((tag) => tag === "burst" || tag === "tempo")
    ) {
      score += 0.8;
    }

    if (
      isRangedDefinition(definition) &&
      planningContext.playerSummary?.frontlineCount > 0 &&
      hasAnyTag(choice.aiTags, ["ranged", "burst", "control"])
    ) {
      score += 1.05;
    }

    if (
      planningContext.playerCampCurrentHp > 0 &&
      planningContext.playerCampMaxHp > 0 &&
      planningContext.playerCampCurrentHp / planningContext.playerCampMaxHp <= enemyAiBalance.finishingHealthRatio &&
      hasAnyTag(choice.aiTags, AGGRESSIVE_SKILL_TAGS)
    ) {
      score += 0.7;
    }

    if (
      buildRole &&
      hasAnyTag(choice.aiTags, getEnemyBuildRoleTags(buildRole))
    ) {
      score += 0.8;
    }

    return {
      choice,
      score
    };
  });

  return pickCandidateFromScoreBand(scoredChoices, profile, randomFn).chosen?.choice ?? choices[0] ?? null;
}

function evaluateDerivedDefinition(definition, profile, buildRole = null) {
  const statWeights = profile.equipmentStatWeights ?? {};
  const attackSpeed = 1 / Math.max(0.35, definition.attackInterval ?? 1);
  const statusSummary = definition.statusSummary ?? {};

  let score = scoreTags(getDefinitionTags(definition), profile.tagWeights);
  score += scoreTags(getEnemyBuildRoleTags(buildRole), profile.tagWeights) * 0.45;
  score += (definition.attackDamage ?? 0) * (statWeights.attackDamage ?? 0);
  score += attackSpeed * 12 * (statWeights.attackSpeed ?? 0);
  score += ((definition.maxHp ?? 0) / 10) * (statWeights.maxHp ?? 0);
  score += (definition.armor ?? 0) * (statWeights.armor ?? 0);
  score += ((definition.moveSpeed ?? 0) / 10) * (statWeights.moveSpeed ?? 0);
  score += ((definition.attackRange ?? 0) / 40) * (statWeights.range ?? 0);
  score += (definition.piercingDamage ?? 0) * (statWeights.piercingDamage ?? 0);
  score += Math.round((definition.stunChance ?? 0) * 100) * 0.12 * (statWeights.stunChance ?? 0);
  score += Math.max(0, (definition.maxAttackTargets ?? 1) - 1) * 1.6 * (statWeights.areaDamage ?? 0);
  score += (definition.attackSplashRadius ?? 0) * 0.02 * (statWeights.areaDamage ?? 0);
  score += (definition.linePierceTargets ?? 0) * 1.4 * (statWeights.areaDamage ?? 0);
  score +=
    Math.max(0, (definition.repeatAttackCount ?? 1) - 1) *
    Math.max(0, definition.repeatAttackHitChance ?? 1) *
    1.8 *
    (statWeights.areaDamage ?? 0);
  score +=
    Math.round((statusSummary.bleedChance ?? 0) * 100) *
    ((statusSummary.bleedDamagePerSecond ?? 0) * Math.max(1, statusSummary.bleedDurationSeconds ?? 0)) *
    0.012 *
    (statWeights.bleed ?? 0);
  score +=
    Math.round((statusSummary.burnChance ?? 0) * 100) *
    Math.max(0, statusSummary.burnDamagePerStep ?? 0) *
    0.08 *
    (statWeights.burn ?? 0);
  score +=
    (statusSummary.poisonThresholdHp ?? 0) *
    Math.round((statusSummary.poisonChance ?? 0) * 100) *
    0.01 *
    (statWeights.poisonThreshold ?? 0);
  score +=
    (definition.allyAttackIntervalAuraBonus ?? 0) *
    14 *
    (statWeights.allyAura ?? 0);
  score +=
    (definition.proximityAuraDamagePerSecond ?? 0) *
    2.2 *
    (statWeights.proximityAura ?? 0);
  score += Math.round((definition.dodgeChance ?? 0) * 100) * 0.12 * (statWeights.dodgeChance ?? 0);
  score -= (definition.cost ?? 0) * (statWeights.costPenalty ?? 0);
  score -= (definition.cooldown ?? 0) * 4 * (statWeights.cooldownPenalty ?? 0);

  return score;
}

function createPseudoEnemySlot(sourceSlot = {}) {
  return {
    attributes: {
      ...createDefaultSlotAttributes(),
      ...(sourceSlot.attributes ?? {})
    },
    equipment: sourceSlot.equipment ?? createEmptyEquipmentLoadout(),
    unitPassiveLevels: { ...(sourceSlot.unitPassiveLevels ?? {}) }
  };
}

function buildEquipmentPlanningContext(profile, planningContext = null) {
  if (planningContext) {
    return planningContext;
  }

  return createEnemyPlanningContext({
    playerDefinitions: (profile?.unitSlots ?? [])
      .filter((slot) => slot.isUnlocked && slot.unitId)
      .map((slot) => {
        const definition = getPlayerUnitBaseDefinition(slot.unitId);
        return definition ? deriveUnitDefinition(definition, slot) : null;
      })
      .filter(Boolean)
  });
}

function analyzeEnemyEquipmentAssignment(profile, itemDefinition, planningContext = null) {
  const profileWeights = getProfile(profile?.enemyRun?.profileId);
  const resolvedPlanningContext = buildEquipmentPlanningContext(profile, planningContext);
  const enemyDefinitions = (profile?.enemyUnitSlots ?? [])
    .map((slot) => {
      const definition = getEnemySlotDefinition(slot);
      return definition ? deriveUnitDefinition(definition, createPseudoEnemySlot(slot)) : null;
    })
    .filter(Boolean);
  const enemySummary = createDefinitionSummary(enemyDefinitions);
  const candidates = [];

  for (const slot of profile.enemyUnitSlots ?? []) {
    const baseDefinition = getEnemySlotDefinition(slot);
    if (!baseDefinition) {
      continue;
    }

    const currentDefinition = deriveUnitDefinition(baseDefinition, createPseudoEnemySlot(slot));
    const currentValue = evaluateDerivedDefinition(currentDefinition, profileWeights, slot.buildRole);
    const baseDefinitionIsRanged = isRangedDefinition(baseDefinition);

    for (const targetSlotKey of getItemAllowedSlots(itemDefinition)) {
      if (
        baseDefinitionIsRanged &&
        targetSlotKey === "offhand" &&
        itemDefinition?.slot === "weapon"
      ) {
        continue;
      }

      if (!canEquipItemOnLoadout(slot.equipment, itemDefinition, targetSlotKey)) {
        continue;
      }

      const simulatedEquip = equipItemOnLoadout(
        slot.equipment,
        {
          instanceId: "__enemy-ai-preview__",
          itemId: itemDefinition.id
        },
        targetSlotKey
      );
      const nextDefinition = deriveUnitDefinition(
        baseDefinition,
        createPseudoEnemySlot({
          ...slot,
          equipment: simulatedEquip.loadout
        })
      );
      const nextValue = evaluateDerivedDefinition(nextDefinition, profileWeights, slot.buildRole);
      const currentIsRanged = isRangedDefinition(currentDefinition);
      const nextIsRanged = isRangedDefinition(nextDefinition);
      const nextFrontlineCount =
        enemySummary.frontlineCount +
        (currentIsRanged && !nextIsRanged ? 1 : 0) -
        (!currentIsRanged && nextIsRanged ? 1 : 0);
      const nextRangedCount =
        enemySummary.rangedCount +
        (!currentIsRanged && nextIsRanged ? 1 : 0) -
        (currentIsRanged && !nextIsRanged ? 1 : 0);
      const score =
        nextValue -
        currentValue +
        scoreTags(itemDefinition.aiTags, profileWeights.tagWeights) * 0.5 +
        scorePlanningRegionAffinity(itemDefinition.aiTags, resolvedPlanningContext, 0.6) +
        (slot.equipment?.[targetSlotKey] ? 0 : enemyAiBalance.emptyEquipmentSlotBonus) +
        (!isRangedDefinition(baseDefinition) &&
        resolvedPlanningContext.playerSummary?.rangedCount > resolvedPlanningContext.playerSummary?.frontlineCount &&
        itemDefinition.aiTags?.some((tag) => tag === "defense" || tag === "frontline")
          ? 0.9
          : 0) +
        (isRangedDefinition(baseDefinition) &&
        itemDefinition.aiTags?.some((tag) => tag === "ranged" || tag === "mobility" || tag === "burst")
          ? 0.7
          : 0) +
        (nextIsRanged &&
        resolvedPlanningContext.playerSummary?.frontlineCount > 0 &&
        enemySummary.frontlineCount > 0
          ? 0.8
          : 0) +
        (!nextIsRanged &&
        resolvedPlanningContext.playerSummary?.rangedCount > resolvedPlanningContext.playerSummary?.frontlineCount
          ? 0.8
          : 0) +
        (currentIsRanged !== nextIsRanged
          ? (nextIsRanged
              ? (profileWeights.tagWeights?.ranged ?? 0) * 0.15
              : (profileWeights.tagWeights?.frontline ?? 0) * 0.15)
          : 0) -
        (nextFrontlineCount <= 0 ? 2.5 : 0) -
        (nextRangedCount <= 0 && enemySummary.frontlineCount > 0 ? 0.8 : 0);

      candidates.push({
        slotId: slot.slotId,
        targetSlotKey,
        score,
        targetWasEmpty: !slot.equipment?.[targetSlotKey]
      });
    }
  }

  return {
    profileWeights,
    best: pickHighestScore(candidates, profileWeights, () => 0.5)
  };
}

export function chooseEnemyEquipmentAssignment(
  profile,
  itemDefinition,
  planningContext = null,
  randomFn = Math.random
) {
  const { profileWeights, best } = analyzeEnemyEquipmentAssignment(profile, itemDefinition, planningContext);

  if (!best) {
    return null;
  }

  const picked = addNoise(best.score, profileWeights, randomFn);

  if (picked <= 0 && !best.targetWasEmpty) {
    return null;
  }

  return best;
}

export function chooseEnemyRewardItem(
  profile,
  itemDefinitions,
  planningContext = null,
  randomFn = Math.random
) {
  if (!itemDefinitions?.length) {
    return null;
  }

  const profileWeights = getProfile(profile?.enemyRun?.profileId);
  const resolvedPlanningContext = buildEquipmentPlanningContext(profile, planningContext);
  const candidates = itemDefinitions.map((itemDefinition) => {
    const assignment = analyzeEnemyEquipmentAssignment(
      profile,
      itemDefinition,
      resolvedPlanningContext
    ).best;
    const score =
      (assignment?.score ?? Number.NEGATIVE_INFINITY) +
      scoreTags(itemDefinition.aiTags, profileWeights.tagWeights) * 0.25 +
      scorePlanningRegionAffinity(itemDefinition.aiTags, resolvedPlanningContext, 0.35);

    return {
      itemDefinition,
      assignment,
      score
    };
  });

  const chosen = pickCandidateFromScoreBand(candidates, profileWeights, randomFn).chosen;
  return chosen?.assignment
    ? {
        itemDefinition: chosen.itemDefinition,
        assignment: chosen.assignment
      }
    : null;
}

function summarizeBattleUnits(units, faction, getDefinition) {
  const activeUnits = units.filter((unit) => unit.faction === faction && unit.hp > 0 && !unit.isDying && !unit.isRemoved);
  return {
    units: activeUnits,
    frontlineCount: activeUnits.filter((unit) => {
      const definition = getDefinition(unit.definitionId);
      return !definition || !isRangedDefinition(definition);
    }).length,
    rangedCount: activeUnits.filter((unit) => {
      const definition = getDefinition(unit.definitionId);
      return Boolean(definition && isRangedDefinition(definition));
    }).length,
    totalMissingHp: activeUnits.reduce((sum, unit) => sum + Math.max(0, unit.maxHp - unit.hp), 0)
  };
}

function getNearestDistanceToBase(units, baseX) {
  if (!units.length) {
    return Number.POSITIVE_INFINITY;
  }

  return units.reduce(
    (nearest, unit) => Math.min(nearest, Math.abs(baseX - unit.x)),
    Number.POSITIVE_INFINITY
  );
}

function createBattleContext(matchState, enemyDefinitions) {
  const allUnits = matchState.getUnits();
  const getDefinition = (definitionId) => matchState.getDefinition(definitionId);
  const enemySummary = summarizeBattleUnits(allUnits, "enemy", getDefinition);
  const playerSummary = summarizeBattleUnits(allUnits, "player", getDefinition);
  const enemyBase = matchState.getBase("enemy");
  const playerBase = matchState.getBase("player");
  const resourceState = matchState.getResourceState("enemy");
  const totalEnemyCooldown = enemyDefinitions.reduce(
    (sum, definition) => sum + (matchState.getCooldown("enemy", definition.id) ?? 0),
    0
  );

  return {
    resourceState,
    enemyBase,
    playerBase,
    enemySummary,
    playerSummary,
    totalEnemyCooldown,
    enemyBaseHealthRatio: (enemyBase.hp ?? 0) / Math.max(1, enemyBase.maxHp ?? 1),
    playerBaseHealthRatio: (playerBase.hp ?? 0) / Math.max(1, playerBase.maxHp ?? 1),
    nearestThreatDistance: getNearestDistanceToBase(playerSummary.units, enemyBase.x),
    nearestPushDistance: getNearestDistanceToBase(enemySummary.units, playerBase.x)
  };
}

function createSpawnActionMetadata(definition) {
  return {
    type: "spawn",
    id: definition.id,
    slotId: definition.slotId ?? definition.battleSlotId ?? null,
    sourceDefinitionId: definition.sourceDefinitionId ?? definition.baseDefinitionId ?? definition.id,
    label: definition.enemyBuildLabel ?? definition.name ?? definition.id
  };
}

function createSkillActionMetadata(definition) {
  return {
    type: "skill",
    id: definition.id,
    label: definition.name ?? definition.id
  };
}

function scoreSpawnAction(definition, battleContext, profile) {
  const definitionIsRanged = isRangedDefinition(definition);
  const buildRoleTags = getEnemyBuildRoleTags(definition.buildRole);
  const hasFrontlineAnchor = battleContext.enemySummary.frontlineCount > 0;
  const hasRangedSupport = battleContext.enemySummary.rangedCount > 0;
  const preferredSupportWindowUnitCount = getBattlePreference(
    profile,
    "preferredSupportWindowUnitCount",
    2
  );
  const openingSupportBias = getBattlePreference(profile, "openingSupportBias", 0);
  const unsupportedFrontlineChainPenalty = getBattlePreference(
    profile,
    "unsupportedFrontlineChainPenalty",
    0
  );
  const finishFrontlineBias = getBattlePreference(profile, "finishFrontlineBias", 0);
  const isInSupportWindow =
    battleContext.enemySummary.units.length <= preferredSupportWindowUnitCount &&
    battleContext.playerBaseHealthRatio > enemyAiBalance.finishingHealthRatio;
  const canAffordMeaningfulSupport =
    battleContext.resourceState.current >= Math.max(definition.cost, 30);
  const derivedPowerScore = clamp(
    evaluateDerivedDefinition(definition, profile, definition.buildRole) / 18,
    -2.5,
    4.5
  );

  let score = 6;
  score += scoreTags(getDefinitionTags(definition), profile.tagWeights);
  score += scoreTags(buildRoleTags, profile.tagWeights) * 0.45;
  score += derivedPowerScore;
  score += definition.cost <= battleContext.resourceState.current * 0.5 ? 1 : -0.5;
  score -= definition.cooldown * 0.4;

  const resourceRatio = battleContext.resourceState.current / Math.max(1, battleContext.resourceState.max);
  if (resourceRatio <= enemyAiBalance.lowResourceRatio) {
    score += clamp((28 - definition.cost) / 6, -2.5, 2.5) * (1.15 - profile.riskTolerance * 0.35);
  } else if (resourceRatio >= enemyAiBalance.highResourceRatio) {
    score += (definition.cost / 12) * (0.7 + profile.riskTolerance);
  }

  if (battleContext.playerSummary.units.length > battleContext.enemySummary.units.length) {
    score += definitionIsRanged ? 1.2 : 3.6;
  }

  if (battleContext.enemySummary.units.length === 0 && battleContext.playerSummary.units.length === 0) {
    score += definitionIsRanged ? 0.6 : 2.2;
  }

  if (battleContext.enemySummary.frontlineCount === 0 && battleContext.playerSummary.units.length > 0) {
    score += definitionIsRanged ? -enemyAiBalance.unsupportedRangedPenalty : 4.2;
  }

  if (battleContext.playerSummary.rangedCount > battleContext.enemySummary.frontlineCount) {
    score += definitionIsRanged ? 0.6 : 2.8;
  }

  if (battleContext.enemySummary.frontlineCount > battleContext.playerSummary.frontlineCount + 1) {
    score += definitionIsRanged ? 2.6 : -0.4;
  }

  if (
    definitionIsRanged &&
    hasFrontlineAnchor &&
    !hasRangedSupport &&
    battleContext.nearestThreatDistance > enemyAiBalance.criticalThreatDistance
  ) {
    score += enemyAiBalance.supportRangedBonus + openingSupportBias;
  }

  if (
    definitionIsRanged &&
    hasFrontlineAnchor &&
    battleContext.playerSummary.frontlineCount > 0
  ) {
    score += 1.1;
  }

  if (
    definitionIsRanged &&
    hasFrontlineAnchor &&
    !hasRangedSupport &&
    isInSupportWindow &&
    canAffordMeaningfulSupport
  ) {
    // Encourage the first mixed-board conversion once the enemy has an anchor in lane.
    score += openingSupportBias + 1.8;
  }

  if (
    !definitionIsRanged &&
    hasFrontlineAnchor &&
    !hasRangedSupport &&
    battleContext.resourceState.current >= 30
  ) {
    score -= 0.9 + unsupportedFrontlineChainPenalty;
  }

  if (
    !definitionIsRanged &&
    hasFrontlineAnchor &&
    !hasRangedSupport &&
    isInSupportWindow &&
    canAffordMeaningfulSupport
  ) {
    score -= unsupportedFrontlineChainPenalty + 0.8;
  }

  if (
    definitionIsRanged &&
    battleContext.enemySummary.rangedCount >= battleContext.enemySummary.frontlineCount + 1
  ) {
    score -= 1.3;
  }

  if (battleContext.nearestThreatDistance < enemyAiBalance.threatDistance) {
    score += definitionIsRanged ? 0.6 : 4.5;
    score += scoreTags(["defense", "control"], profile.tagWeights) * 0.35;
  }

  if (battleContext.enemyBaseHealthRatio <= enemyAiBalance.baseThreatHealthRatio) {
    score += definitionIsRanged ? -0.2 : 4.8;
    score += scoreTags(["defense", "frontline"], profile.tagWeights) * 0.25;
  }

  if (battleContext.enemySummary.units.length >= battleContext.playerSummary.units.length + 1) {
    score += definitionIsRanged ? 2.4 : 1.1;
  }

  if (battleContext.nearestPushDistance < enemyAiBalance.reactionDistance) {
    score += scoreTags(["offense", "burst"], profile.tagWeights) * 0.25;
  }

  if (battleContext.playerBaseHealthRatio <= enemyAiBalance.finishingHealthRatio) {
    score += definitionIsRanged ? 2.4 : 1.4 + finishFrontlineBias;
    score += scoreTags(["offense", "burst", "tempo"], profile.tagWeights) * 0.3;
    score += hasAnyTag(definition.aiTags, AGGRESSIVE_SKILL_TAGS) ? 1.2 : -1.1;
  }

  return score;
}

function scoreSkillAction(definition, battleContext, enemyDefinitions, matchState, profile) {
  let score = scoreTags(definition.aiTags, profile.tagWeights) * profile.skillAggression;

  if (definition.type === "resource") {
    const affordableDefinitions = enemyDefinitions.filter(
      (unitDefinition) =>
        matchState.getCooldown("enemy", unitDefinition.id) <= 0 &&
        matchState.canAfford("enemy", unitDefinition.cost)
    );
    const affordableCount = affordableDefinitions.length;
    const canAffordRangedSupport = affordableDefinitions.some((unitDefinition) =>
      isRangedDefinition(unitDefinition)
    );
    const canAffordFrontline = affordableDefinitions.some(
      (unitDefinition) => !isRangedDefinition(unitDefinition)
    );
    score +=
      battleContext.resourceState.current <= battleContext.resourceState.max * enemyAiBalance.lowResourceRatio
        ? 7
        : -2;
    score += affordableCount === 0 ? 3 : 0;
    score += battleContext.enemySummary.units.length === 0 ? 1.4 : 0;
    score += battleContext.resourceState.current >= battleContext.resourceState.max * 0.45 ? -1.5 : 0;
    score +=
      battleContext.enemySummary.frontlineCount > 0 &&
      battleContext.enemySummary.rangedCount === 0 &&
      !canAffordRangedSupport
        ? 1.4
        : 0;
    score +=
      battleContext.playerSummary.units.length > battleContext.enemySummary.units.length &&
      !canAffordFrontline
        ? 1.8
        : 0;
  } else if (definition.type === "damage-all-enemies") {
    if (battleContext.playerSummary.units.length === 0) {
      return -5;
    }
    score += battleContext.playerSummary.units.length * 3;
    score += battleContext.nearestThreatDistance < enemyAiBalance.reactionDistance ? 2.5 : 0;
    score += battleContext.playerSummary.totalMissingHp / 22;
    score += battleContext.playerSummary.rangedCount * 1.1;
  } else if (definition.type === "stun-all-enemies") {
    if (battleContext.playerSummary.units.length === 0) {
      return -5;
    }
    score += battleContext.playerSummary.units.length * 2.4;
    score += battleContext.nearestThreatDistance < enemyAiBalance.criticalThreatDistance ? 5.5 : 0;
    score += battleContext.enemyBaseHealthRatio <= enemyAiBalance.baseThreatHealthRatio ? 4.2 : 0;
    score += battleContext.playerSummary.frontlineCount * 0.8;
  } else if (definition.type === "heal-all-friendlies") {
    if (battleContext.enemySummary.totalMissingHp <= 0) {
      return -4;
    }
    score += battleContext.enemySummary.totalMissingHp / 8;
    score += battleContext.nearestThreatDistance < enemyAiBalance.threatDistance ? 2.2 : 0;
    score += battleContext.enemyBaseHealthRatio <= enemyAiBalance.baseThreatHealthRatio ? 1.6 : 0;
  } else if (definition.type === "reset-cooldowns") {
    if (battleContext.totalEnemyCooldown <= 0) {
      return -4;
    }
    score += battleContext.totalEnemyCooldown * 1.15;
    score += battleContext.nearestThreatDistance < enemyAiBalance.threatDistance ? 2.5 : 0;
    score += battleContext.enemySummary.units.length === 0 ? 2.2 : 0;
  } else if (definition.type === "cooldown-haste") {
    if (battleContext.enemySummary.units.length === 0) {
      return -3;
    }
    if (matchState.hasFactionEffect("enemy", "cooldown-haste")) {
      return -6;
    }
    score += battleContext.enemySummary.units.length * 2.2;
    score += battleContext.resourceState.current >= battleContext.resourceState.max * 0.45 ? 2 : 0;
    score += battleContext.playerBaseHealthRatio <= enemyAiBalance.finishingHealthRatio ? 2.6 : 0;
  } else if (definition.type === "damage-boost") {
    if (battleContext.enemySummary.units.length === 0) {
      return -3;
    }
    if (matchState.hasFactionEffect("enemy", "damage-boost")) {
      return -6;
    }
    score += battleContext.enemySummary.units.length * 2.8;
    score += battleContext.nearestPushDistance < enemyAiBalance.reactionDistance ? 3.5 : 0;
    score += battleContext.playerBaseHealthRatio <= enemyAiBalance.finishingHealthRatio ? 4.5 : 0;
  } else if (definition.type === "convert-enemy-units") {
    if (battleContext.playerSummary.units.length === 0) {
      return -5;
    }
    score += battleContext.playerSummary.units.length * 1.5;
    score += battleContext.playerSummary.rangedCount * 0.7;
    score += (definition.value ?? 0) * 1.8;
    score += battleContext.nearestThreatDistance < enemyAiBalance.threatDistance ? 2.4 : 0;
    score += battleContext.enemyBaseHealthRatio <= enemyAiBalance.baseThreatHealthRatio ? 1.4 : 0;
    score += battleContext.playerBaseHealthRatio <= enemyAiBalance.finishingHealthRatio ? 0.8 : 0;
  }

  return score;
}

export function analyzeEnemyBattleAction(
  matchState,
  enemyDefinitions,
  skillDefinitions,
  profileId,
  randomFn = Math.random
) {
  const profile = getProfile(profileId);
  const battleContext = createBattleContext(matchState, enemyDefinitions);
  const candidates = [];

  for (const definition of enemyDefinitions) {
    if (
      matchState.getCooldown("enemy", definition.id) > 0 ||
      !matchState.canAfford("enemy", definition.cost)
    ) {
      continue;
    }

    candidates.push({
      ...createSpawnActionMetadata(definition),
      score: scoreSpawnAction(definition, battleContext, profile)
    });
  }

  for (const definition of skillDefinitions) {
    if (matchState.getSkillCooldown("enemy", definition.id) > 0) {
      continue;
    }

    candidates.push({
      ...createSkillActionMetadata(definition),
      score: scoreSkillAction(definition, battleContext, enemyDefinitions, matchState, profile)
    });
  }

  const { chosen, scoredCandidates } = pickCandidateFromScoreBand(candidates, profile, randomFn, {
    scoreBandWindow: 1 + (profile?.riskTolerance ?? 0.5) * 0.9
  });
  const action = chosen && chosen.noisyScore >= enemyAiBalance.actionThreshold
    ? {
        type: chosen.type,
        id: chosen.id,
        slotId: chosen.slotId ?? null,
        sourceDefinitionId: chosen.sourceDefinitionId ?? null,
        label: chosen.label ?? chosen.id,
        score: chosen.score,
        noisyScore: chosen.noisyScore
      }
    : null;

  return {
    action,
    context: {
      enemyBaseHealthRatio: battleContext.enemyBaseHealthRatio,
      playerBaseHealthRatio: battleContext.playerBaseHealthRatio,
      nearestThreatDistance: battleContext.nearestThreatDistance,
      nearestPushDistance: battleContext.nearestPushDistance,
      enemyUnitCount: battleContext.enemySummary.units.length,
      playerUnitCount: battleContext.playerSummary.units.length,
      enemyMissingHp: battleContext.enemySummary.totalMissingHp,
      playerMissingHp: battleContext.playerSummary.totalMissingHp,
      resource: battleContext.resourceState.current,
      maxResource: battleContext.resourceState.max
    },
    candidates: scoredCandidates.map((candidate) => ({
      type: candidate.type,
      id: candidate.id,
      slotId: candidate.slotId ?? null,
      sourceDefinitionId: candidate.sourceDefinitionId ?? null,
      label: candidate.label ?? candidate.id,
      score: candidate.score,
      noisyScore: candidate.noisyScore
    }))
  };
}

export function chooseEnemyBattleAction(
  matchState,
  enemyDefinitions,
  skillDefinitions,
  profileId,
  randomFn = Math.random
) {
  return analyzeEnemyBattleAction(
    matchState,
    enemyDefinitions,
    skillDefinitions,
    profileId,
    randomFn
  ).action;
}

function scoreCampRepairAction(campState, repairAmount, repairMode, profile, planningContext = {}) {
  const campMaxHp = getCampMaxHp(campState, planningContext.enemyCampBaseMaxHpBonus ?? 0);
  const currentRatio = (campState.currentHp ?? 0) / Math.max(1, campMaxHp);
  const missingHp = Math.max(0, campMaxHp - (campState.currentHp ?? 0));
  let score = scoreTags(["defense", "sustain"], profile.tagWeights) * 0.35;
  score += (repairAmount / Math.max(1, campMaxHp)) * 14;
  score += (missingHp / Math.max(1, campMaxHp)) * 10;

  if (currentRatio <= enemyAiBalance.repairCriticalHealthRatio) {
    score += 9;
  } else if (currentRatio <= enemyAiBalance.repairUrgentHealthRatio) {
    score += 4.5;
  }

  if (
    planningContext.playerSummary?.rangedCount > planningContext.playerSummary?.frontlineCount
  ) {
    score += 1.4;
  }

  score -= getCampRepairCost(repairAmount, repairMode) * 0.08;
  return score;
}

function scoreCampUpgradeAction(definition, campState, profile, planningContext = {}) {
  const enemyCampBaseMaxHpBonus = planningContext.enemyCampBaseMaxHpBonus ?? 0;
  const currentBonuses = getCampBonuses(campState);
  const nextCampState = applyCampUpgradePurchase(
    sanitizeCampState(campState, enemyCampBaseMaxHpBonus),
    definition.id,
    enemyCampBaseMaxHpBonus
  );
  const nextBonuses = getCampBonuses(nextCampState);
  const upgradeCost = getCampUpgradePurchaseCost(campState, definition.id) ?? 0;
  const currentCampMaxHp = getCampMaxHp(campState, enemyCampBaseMaxHpBonus);
  const currentHpRatio = (campState.currentHp ?? 0) / Math.max(1, currentCampMaxHp);

  let score = scoreTags(definition.aiTags, profile.tagWeights);
  score += scorePlanningRegionAffinity(definition.aiTags, planningContext, 0.7);
  score += ((nextBonuses.baseMaxHpBonus ?? 0) - (currentBonuses.baseMaxHpBonus ?? 0)) / 16;
  score += ((nextBonuses.unitMaxHpBonus ?? 0) - (currentBonuses.unitMaxHpBonus ?? 0)) * 0.14;
  score += ((nextBonuses.unitMoveSpeedBonus ?? 0) - (currentBonuses.unitMoveSpeedBonus ?? 0)) * 0.12;
  score += ((nextBonuses.unitCooldownReduction ?? 0) - (currentBonuses.unitCooldownReduction ?? 0)) * 8;
  score += ((nextBonuses.unitRegenPerSecond ?? 0) - (currentBonuses.unitRegenPerSecond ?? 0)) * 6;
  score += ((nextBonuses.baseTurretDamage ?? 0) - (currentBonuses.baseTurretDamage ?? 0)) * 0.45;
  score += ((nextBonuses.betweenBattleAutoRepair ?? 0) - (currentBonuses.betweenBattleAutoRepair ?? 0)) * 0.3;

  if (currentHpRatio <= enemyAiBalance.repairUrgentHealthRatio) {
    score += definition.aiTags?.some((tag) => tag === "defense" || tag === "sustain") ? 2.5 : -1;
  }

  if (
    planningContext.playerSummary?.rangedCount > planningContext.playerSummary?.frontlineCount &&
    definition.aiTags?.some((tag) => tag === "defense" || tag === "control" || tag === "ranged")
  ) {
    score += 1.6;
  }

  score -= upgradeCost * 0.045;
  return score;
}

export function chooseEnemyCampManagement(
  { enemyRun, campState, gold },
  planningContext = {},
  randomFn = Math.random
) {
  const profile = getProfile(enemyRun?.profileId);
  const enemyCampBaseMaxHpBonus = planningContext.enemyCampBaseMaxHpBonus ?? 0;
  let nextGold = Math.max(0, Math.floor(Number(gold) || 0));
  let nextCampState = sanitizeCampState(campState, enemyCampBaseMaxHpBonus);
  const actions = [];

  for (let step = 0; step < enemyAiBalance.maxCampActionsPerBattle; step += 1) {
    const candidates = [];
    const campMaxHp = getCampMaxHp(nextCampState, enemyCampBaseMaxHpBonus);
    const missingHp = Math.max(0, campMaxHp - nextCampState.currentHp);
    const repairSingleAmount = Math.min(1, missingHp);
    const repairBundleAmount = Math.min(5, missingHp);
    const repairSingleCost = getCampRepairCost(repairSingleAmount, "single");
    const repairBundleCost = getCampRepairCost(repairBundleAmount, "bundle");
    const fullRepairCost = getCampRepairCost(missingHp, "full");

    if (repairSingleAmount > 0 && repairSingleCost <= nextGold) {
      candidates.push({
        type: "repair",
        repairMode: "single",
        repairAmount: repairSingleAmount,
        cost: repairSingleCost,
        score: scoreCampRepairAction(nextCampState, repairSingleAmount, "single", profile, planningContext)
      });
    }

    if (repairBundleAmount > repairSingleAmount && repairBundleCost <= nextGold) {
      candidates.push({
        type: "repair",
        repairMode: "bundle",
        repairAmount: repairBundleAmount,
        cost: repairBundleCost,
        score: scoreCampRepairAction(nextCampState, repairBundleAmount, "bundle", profile, planningContext)
      });
    }

    if (missingHp > 0 && fullRepairCost <= nextGold) {
      candidates.push({
        type: "repair",
        repairMode: "full",
        repairAmount: missingHp,
        cost: fullRepairCost,
        score: scoreCampRepairAction(nextCampState, missingHp, "full", profile, planningContext) + 1.1
      });
    }

    for (const definition of campUpgradeDefinitions) {
      const upgradeCost = getCampUpgradePurchaseCost(nextCampState, definition.id);
      if (upgradeCost === null || upgradeCost > nextGold) {
        continue;
      }

      candidates.push({
        type: "upgrade",
        upgradeId: definition.id,
        cost: upgradeCost,
        score: scoreCampUpgradeAction(definition, nextCampState, profile, planningContext)
      });
    }

    const chosen = pickCandidateFromScoreBand(candidates, profile, randomFn).chosen;
    if (!chosen || chosen.score < enemyAiBalance.campActionThreshold) {
      break;
    }

    if (chosen.type === "repair") {
      nextGold -= chosen.cost;
      nextCampState = repairCampState(nextCampState, chosen.repairAmount, enemyCampBaseMaxHpBonus);
      actions.push({
        type: "repair",
        repairMode: chosen.repairMode,
        repairAmount: chosen.repairAmount,
        cost: chosen.cost
      });
    } else if (chosen.type === "upgrade") {
      nextGold -= chosen.cost;
      nextCampState = applyCampUpgradePurchase(
        nextCampState,
        chosen.upgradeId,
        enemyCampBaseMaxHpBonus
      );
      actions.push({
        type: "upgrade",
        upgradeId: chosen.upgradeId,
        cost: chosen.cost
      });
    }
  }

  return {
    gold: nextGold,
    campState: nextCampState,
    actions
  };
}

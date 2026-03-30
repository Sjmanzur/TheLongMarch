export const defaultEnemyAiProfileId = "bulwark";

export const enemyAiProfiles = [
  {
    id: "swarm",
    name: "Swarm Captain",
    description: "Floods the lane with cheaper pressure, fast tempo, and aggressive timing.",
    skillAggression: 1.15,
    riskTolerance: 0.8,
    regionalPlanning: {
      runLevelOffset: 0,
      startingGoldMultiplier: 0.95,
      rewardDraftBonus: 1,
      campPlanningPassBonus: 0
    },
    buildRolePreferences: {
      melee: "frontline-swarm",
      ranged: "ranged-pressure"
    },
    battlePreferences: {
      openingSupportBias: 1.35,
      unsupportedFrontlineChainPenalty: 0.7,
      preferredSupportWindowUnitCount: 3,
      finishFrontlineBias: 0.75
    },
    tagWeights: {
      economy: 2.5,
      tempo: 3.5,
      offense: 2.6,
      burst: 1.9,
      defense: 0.5,
      sustain: 0.5,
      control: 1,
      swarm: 3.4,
      frontline: 1.9,
      ranged: 2.1,
      poke: 2.4,
      mobility: 2,
      antiArmor: 1.5
    },
    meleeAttributeWeights: {
      strength: 0.34,
      agility: 0.26,
      vitality: 0.4
    },
    rangedAttributeWeights: {
      agility: 0.26,
      dexterity: 0.5,
      vitality: 0.24
    },
    equipmentStatWeights: {
      attackDamage: 1.2,
      attackSpeed: 0.95,
      maxHp: 0.7,
      armor: 0.45,
      moveSpeed: 0.85,
      range: 0.7,
      piercingDamage: 0.7,
      stunChance: 0.45,
      areaDamage: 0.7,
      bleed: 0.7,
      burn: 0.4,
      poisonThreshold: 0.45,
      allyAura: 0.75,
      proximityAura: 0.65,
      dodgeChance: 0.5,
      costPenalty: 0.18,
      cooldownPenalty: 0.7
    }
  },
  {
    id: "bulwark",
    name: "Bulwark Marshal",
    description: "Prefers sturdy lines, defensive skills, and safer long-run growth.",
    skillAggression: 0.95,
    riskTolerance: 0.45,
    regionalPlanning: {
      runLevelOffset: 0,
      startingGoldMultiplier: 1.1,
      rewardDraftBonus: 0,
      campPlanningPassBonus: 1
    },
    buildRolePreferences: {
      melee: "frontline-guard",
      ranged: "ranged-support"
    },
    battlePreferences: {
      openingSupportBias: 0.45,
      unsupportedFrontlineChainPenalty: 0.2,
      preferredSupportWindowUnitCount: 2,
      finishFrontlineBias: 0.6
    },
    tagWeights: {
      economy: 1.5,
      tempo: 1,
      offense: 0.8,
      burst: 0.5,
      defense: 3.8,
      sustain: 2.8,
      control: 2.2,
      swarm: 0.5,
      frontline: 3.2,
      ranged: 1,
      mobility: 0.2,
      antiArmor: 0.8
    },
    meleeAttributeWeights: {
      strength: 0.28,
      agility: 0.12,
      vitality: 0.6
    },
    rangedAttributeWeights: {
      agility: 0.12,
      dexterity: 0.34,
      vitality: 0.54
    },
    equipmentStatWeights: {
      attackDamage: 0.9,
      attackSpeed: 0.7,
      maxHp: 1,
      armor: 1.2,
      moveSpeed: 0.35,
      range: 0.3,
      piercingDamage: 0.45,
      stunChance: 0.75,
      areaDamage: 0.55,
      bleed: 0.35,
      burn: 0.25,
      poisonThreshold: 0.35,
      allyAura: 0.65,
      proximityAura: 0.9,
      dodgeChance: 0.45,
      costPenalty: 0.12,
      cooldownPenalty: 0.45
    }
  },
  {
    id: "skirmisher",
    name: "Skirmisher Lord",
    description: "Leans into ranged pressure, mobility, and tempo swings.",
    skillAggression: 1,
    riskTolerance: 0.7,
    regionalPlanning: {
      runLevelOffset: 0,
      startingGoldMultiplier: 1,
      rewardDraftBonus: 1,
      campPlanningPassBonus: 0
    },
    buildRolePreferences: {
      melee: "frontline-skirmisher",
      ranged: "ranged-pressure"
    },
    battlePreferences: {
      openingSupportBias: 1.6,
      unsupportedFrontlineChainPenalty: 0.65,
      preferredSupportWindowUnitCount: 3,
      finishFrontlineBias: 0.4
    },
    tagWeights: {
      economy: 1.5,
      tempo: 2.8,
      offense: 1.8,
      burst: 1.8,
      defense: 0.8,
      sustain: 1,
      control: 1.6,
      swarm: 1,
      frontline: 0.8,
      ranged: 3.6,
      mobility: 2.8,
      antiArmor: 1.2
    },
    meleeAttributeWeights: {
      strength: 0.26,
      agility: 0.48,
      vitality: 0.26
    },
    rangedAttributeWeights: {
      agility: 0.36,
      dexterity: 0.46,
      vitality: 0.18
    },
    equipmentStatWeights: {
      attackDamage: 0.95,
      attackSpeed: 1.2,
      maxHp: 0.45,
      armor: 0.45,
      moveSpeed: 0.85,
      range: 0.8,
      piercingDamage: 0.75,
      stunChance: 0.45,
      areaDamage: 0.55,
      bleed: 0.6,
      burn: 0.5,
      poisonThreshold: 0.55,
      allyAura: 0.55,
      proximityAura: 0.35,
      dodgeChance: 0.6,
      costPenalty: 0.16,
      cooldownPenalty: 0.6
    }
  },
  {
    id: "executioner",
    name: "Executioner Duke",
    description: "Builds for damage spikes, armor-breaking, and decisive pushes.",
    skillAggression: 1.2,
    riskTolerance: 0.8,
    regionalPlanning: {
      runLevelOffset: 1,
      startingGoldMultiplier: 1.05,
      rewardDraftBonus: 1,
      campPlanningPassBonus: 0
    },
    buildRolePreferences: {
      melee: "frontline-bruiser",
      ranged: "ranged-burst"
    },
    battlePreferences: {
      openingSupportBias: 3.25,
      unsupportedFrontlineChainPenalty: 1.7,
      preferredSupportWindowUnitCount: 3,
      finishFrontlineBias: 1.6
    },
    tagWeights: {
      economy: 0.8,
      tempo: 1.8,
      offense: 3.2,
      burst: 3.8,
      defense: 0.8,
      sustain: 0.5,
      control: 1,
      swarm: 0.8,
      frontline: 1.5,
      ranged: 1.5,
      mobility: 1.2,
      antiArmor: 3
    },
    meleeAttributeWeights: {
      strength: 0.48,
      agility: 0.24,
      vitality: 0.28
    },
    rangedAttributeWeights: {
      agility: 0.18,
      dexterity: 0.58,
      vitality: 0.24
    },
    equipmentStatWeights: {
      attackDamage: 1.25,
      attackSpeed: 0.95,
      maxHp: 0.45,
      armor: 0.4,
      moveSpeed: 0.45,
      range: 0.6,
      piercingDamage: 1.25,
      stunChance: 0.35,
      areaDamage: 1.1,
      bleed: 0.85,
      burn: 0.45,
      poisonThreshold: 0.8,
      allyAura: 0.35,
      proximityAura: 0.4,
      dodgeChance: 0.2,
      costPenalty: 0.09,
      cooldownPenalty: 0.5
    }
  }
];

const enemyAiProfileMap = new Map(enemyAiProfiles.map((profile) => [profile.id, profile]));

export function getEnemyAiProfile(profileId) {
  return enemyAiProfileMap.get(profileId) ?? enemyAiProfileMap.get(defaultEnemyAiProfileId) ?? null;
}

export function pickRandomEnemyAiProfileId(randomFn = Math.random) {
  const profiles = enemyAiProfiles.slice();
  return profiles[Math.floor(randomFn() * profiles.length)]?.id ?? defaultEnemyAiProfileId;
}

export function sanitizeEnemyAiProfileId(profileId, fallbackId = defaultEnemyAiProfileId) {
  return enemyAiProfileMap.has(profileId) ? profileId : fallbackId;
}

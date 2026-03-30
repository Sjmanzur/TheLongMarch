// Generic balance lives here when a value is not owned by a specific content tree.
// Keep "how strong/often/how expensive" tuning here so data readers can stay centralized
// and UI/controller code does not grow duplicate constants.
export const battleBalance = {
  playerStartingResource: 40,
  playerMaxResource: 100,
  playerResourceTickAmount: 10,
  playerResourceTickAmountPerStageStep: 2,
  playerResourceTickIntervalSeconds: 5,
  enemyStartingResource: 40,
  enemyMaxResource: 100,
  enemyResourceTickAmount: 10,
  enemyResourceTickAmountPerStageStep: 2,
  enemyResourceTickIntervalSeconds: 5,
  resourceTickStageStep: 2,
  startingSkillCooldownRatio: 1,
  offhandWeaponEffectivenessMultiplier: 0.5,
  baseDamageVariance: 2,
  damageVarianceFromAttackRatio: 0.12,
  damageVariancePerPowerStat: 0.18,
  damageStabilityPerPrecisionStat: 0.08,
  baseCriticalChance: 0.04,
  criticalChancePerPrecisionStat: 0.008,
  baseCriticalDamageMultiplier: 1.5,
  criticalDamagePerPowerStat: 0.01,
  unitKillRewardEquipmentValueDivisor: 24,
  unitKillRewardPerRank: 0.75,
  aiDecisionIntervalMs: 900,
  laneY: 280,
  unitCollisionRange: 18,
  baseHitRange: 42,
  baseMaxHp: 300,
  victoryText: "Victory - the enemy camp has fallen.",
  defeatText: "Defeat - your camp was overrun."
};

export const campBalance = {
  unitSlotCount: 5,
  skillSlotCount: 4,
  defaultUnlockedUnitSlots: 2,
  defaultUnlockedSkillSlots: 1,
  marketOfferCount: 5,
  unitSlotUnlockCosts: [50, 250, 500],
  skillSlotUnlockCosts: [50, 200, 700]
};

export const campUpgradeBalance = {
  maxUpgradeLevel: 5,
  repairOptions: {
    single: {
      hpAmount: 1,
      goldCost: 5
    },
    bundle: {
      hpAmount: 5,
      goldCost: 20
    },
    full: {
      hpPerGold: 6
    }
  }
};

export const economyBalance = {
  itemSellPriceFactor: 0.6,
  victoryGold: {
    baseMissionGold: 8,
    missionGoldPerStage: 4,
    speedBonusFloorSeconds: 35,
    speedBonusCeilingSeconds: 150,
    speedGoldBase: 6,
    speedGoldPerStage: 2,
    sparedResourceGoldDivisor: 10,
    rareKillGoldChance: 0.05,
    rareKillGoldAmount: 5
  }
};

export const playerRunBalance = {
  startingLevel: 1,
  startingXp: 0,
  startingNextLevelXp: 1,
  xpPerVictory: 1,
  nextLevelXpGrowth: 1,
  campHpPerLevelGain: 25,
  upgradeChoiceCount: 3,
  upgradeChoiceGoldReward: 30
};

export const unitSlotBalance = {
  startingRank: 1,
  startingXp: 0,
  startingNextRankXp: 3,
  xpPerVictory: 3,
  nextRankXpGrowth: 3,
  attributePointsPerRank: 1,
  passiveChoiceEveryRanks: 3,
  passiveChoiceCount: 3,
  passiveChoiceAttributePointReward: 1
};

export const campaignBalance = {
  regionCount: 4,
  minNodesPerRegion: 25,
  maxNodesPerRegion: 38,
  mapColumnCount: 10,
  internalStepCount: 8,
  minLaneCount: 5,
  maxLaneCount: 5,
  minNodesPerStep: 3,
  maxNodesPerStep: 5,
  minConnectionsPerStep: 1,
  maxConnectionsPerStep: 3,
  trainingAttributePointBaseCost: 18,
  trainingAttributePointCostPerRegion: 4,
  eventBattleBonusGold: 8,
  ownedItemOfferPenaltyMultiplier: 0.8,
  regionCompletionReward: {
    goldBase: 24,
    goldPerRegion: 12,
    playerRunXpBase: 3,
    playerRunXpPerRegion: 0,
    unitSlotXpBase: 2,
    unitSlotXpPerRegion: 0,
    healCampToFull: true
  }
};

// Browser battle logs can be persisted into the local workspace through the Vite
// bridge when the project is run locally. In other environments the client helper
// degrades quietly so gameplay does not depend on filesystem access.
export const battleReportBalance = {
  reportsApiPath: "/__battle-reports",
  autoExportEnabled: true,
  clearOnNewRun: true
};

// Enemy commanders now rebuild their hidden force when a new region starts.
// These knobs seed that fresh regional doctrine without letting the enemy read
// impossible information or snowball infinitely across the whole run.
export const enemyRegionalBalance = {
  stateVersion: 1,
  startingGoldBase: 8,
  startingGoldPerRegion: 10,
  startingGoldPerPlayerLevel: 3,
  startingGoldPerUnlockedUnitSlot: 4,
  startingGoldPerUnlockedSkillSlot: 3,
  rewardDraftBase: 1,
  rewardDraftPerRegion: 1,
  rewardDraftPerThreePlayerLevels: 1,
  campPlanningPassBase: 1,
  campPlanningPassPerRegion: 1,
  maxRunLevelLead: 1
};

export const enemyAiBalance = {
  lowResourceRatio: 0.35,
  highResourceRatio: 0.75,
  criticalThreatDistance: 180,
  threatDistance: 190,
  reactionDistance: 220,
  actionThreshold: 1,
  retryDecisionIntervalMs: 280,
  failedActionRetryIntervalMs: 220,
  baseThreatHealthRatio: 0.45,
  finishingHealthRatio: 0.35,
  earlyCombatSkillStage: 3,
  newActiveUnlockBonus: 1.2,
  firstCombatSkillBonus: 3.2,
  redundantEconomySkillPenalty: 2.4,
  supportRangedBonus: 2.6,
  unsupportedRangedPenalty: 2,
  emptyEquipmentSlotBonus: 1.1,
  replayFrameIntervalSeconds: 0.5,
  analysisSimulationCount: 25,
  analysisSimulationTimeLimitSeconds: 180,
  earlyEconomyStage: 2,
  lateEconomyStage: 4,
  campActionThreshold: 2.4,
  maxCampActionsPerBattle: 2,
  repairUrgentHealthRatio: 0.45,
  repairCriticalHealthRatio: 0.2
};

export const aiHarnessBalance = {
  defaultSeed: 1337,
  defaultBatchCountPerMatchup: 30,
  defaultScenarioSeedOffset: 100000,
  defaultReportOutputPath: "reports/ai-sim-report.json"
};

export const campaignHarnessBalance = {
  defaultSeed: 1337,
  defaultSimulationCount: 20,
  defaultReportOutputPath: "reports/campaign-sim-report.json",
  maxBattlesPerRun: 24,
  maxNodeActionsPerRun: 80,
  maxMarketBuysPerVisit: 2,
  maxCampActionsPerVisit: 2
};

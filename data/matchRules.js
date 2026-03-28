import { battleBalance } from "./gameConfig.js";

export const matchRules = {
  startingResource: battleBalance.playerStartingResource,
  maxResource: battleBalance.playerMaxResource,
  resourceTickAmount: battleBalance.playerResourceTickAmount,
  resourceTickIntervalSeconds: battleBalance.playerResourceTickIntervalSeconds,
  enemyStartingResource: battleBalance.enemyStartingResource,
  enemyMaxResource: battleBalance.enemyMaxResource,
  enemyResourceTickAmount: battleBalance.enemyResourceTickAmount,
  enemyResourceTickIntervalSeconds: battleBalance.enemyResourceTickIntervalSeconds,
  startingSkillCooldownRatio: battleBalance.startingSkillCooldownRatio,
  aiDecisionIntervalMs: battleBalance.aiDecisionIntervalMs,
  laneY: battleBalance.laneY,
  unitCollisionRange: battleBalance.unitCollisionRange,
  baseHitRange: battleBalance.baseHitRange,
  victoryText: battleBalance.victoryText,
  defeatText: battleBalance.defeatText
};

function clampMissionStage(missionStage = 1) {
  return Math.max(1, Number(missionStage) || 1);
}

function getResourceTickStageTier(missionStage = 1) {
  const stageStep = Math.max(1, Number(battleBalance.resourceTickStageStep) || 1);
  return Math.max(0, Math.floor((clampMissionStage(missionStage) - 1) / stageStep));
}

export function createMatchRulesForMissionStage(missionStage = 1) {
  const stageTier = getResourceTickStageTier(missionStage);
  return {
    ...matchRules,
    resourceTickAmount:
      matchRules.resourceTickAmount +
      stageTier * Math.max(0, Number(battleBalance.playerResourceTickAmountPerStageStep) || 0),
    enemyResourceTickAmount:
      matchRules.enemyResourceTickAmount +
      stageTier * Math.max(0, Number(battleBalance.enemyResourceTickAmountPerStageStep) || 0)
  };
}

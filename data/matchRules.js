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

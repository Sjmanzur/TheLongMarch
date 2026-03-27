import { campBalance, economyBalance } from "./gameConfig.js";

export const DEFAULT_UNIT_SLOT_COUNT = campBalance.unitSlotCount;
export const DEFAULT_SKILL_SLOT_COUNT = campBalance.skillSlotCount;
export const DEFAULT_UNLOCKED_UNIT_SLOTS = campBalance.defaultUnlockedUnitSlots;
export const DEFAULT_UNLOCKED_SKILL_SLOTS = campBalance.defaultUnlockedSkillSlots;
export const MARKET_OFFER_COUNT = campBalance.marketOfferCount;

export const UNIT_SLOT_UNLOCK_COSTS = campBalance.unitSlotUnlockCosts;
export const SKILL_SLOT_UNLOCK_COSTS = campBalance.skillSlotUnlockCosts;

export const RARE_KILL_GOLD_CHANCE = economyBalance.victoryGold.rareKillGoldChance;
export const RARE_KILL_GOLD_AMOUNT = economyBalance.victoryGold.rareKillGoldAmount;
export const ITEM_SELL_PRICE_FACTOR = economyBalance.itemSellPriceFactor;

const BASE_MISSION_GOLD = economyBalance.victoryGold.baseMissionGold;
const MISSION_GOLD_PER_STAGE = economyBalance.victoryGold.missionGoldPerStage;
const KILL_GOLD_DIVISOR = economyBalance.victoryGold.killGoldDivisor;
const SPARED_RESOURCE_GOLD_DIVISOR = economyBalance.victoryGold.sparedResourceGoldDivisor;

function clampStage(stage) {
  return Math.max(1, Number(stage) || 1);
}

function getNextUnlockCost(costs, unlockedCount, defaultUnlockedCount) {
  const nextIndex = Math.max(0, unlockedCount - defaultUnlockedCount);
  return costs[nextIndex] ?? null;
}

export function computeMissionBaseGold(missionStage) {
  const stage = clampStage(missionStage);
  return BASE_MISSION_GOLD + stage * MISSION_GOLD_PER_STAGE;
}

export function computeVictoryGoldBreakdown({
  missionStage = 1,
  enemyUnitsKilled = 0,
  sparedResources = 0,
  rareKillGold = 0
} = {}) {
  const stageGold = computeMissionBaseGold(missionStage);
  const killGold = Math.max(0, Math.floor((Number(enemyUnitsKilled) || 0) / KILL_GOLD_DIVISOR));
  const thriftGold = Math.max(0, Math.floor((Number(sparedResources) || 0) / SPARED_RESOURCE_GOLD_DIVISOR));
  const bountyGold = Math.max(0, Number(rareKillGold) || 0);

  return {
    missionStage: clampStage(missionStage),
    stageGold,
    killGold,
    thriftGold,
    bountyGold,
    total: stageGold + killGold + thriftGold + bountyGold
  };
}

export function rollRareKillGold(randomFn = Math.random) {
  return randomFn() < RARE_KILL_GOLD_CHANCE ? RARE_KILL_GOLD_AMOUNT : 0;
}

export function getNextUnitSlotUnlockCost(unlockedCount) {
  return getNextUnlockCost(
    UNIT_SLOT_UNLOCK_COSTS,
    unlockedCount,
    DEFAULT_UNLOCKED_UNIT_SLOTS
  );
}

export function getNextSkillSlotUnlockCost(unlockedCount) {
  return getNextUnlockCost(
    SKILL_SLOT_UNLOCK_COSTS,
    unlockedCount,
    DEFAULT_UNLOCKED_SKILL_SLOTS
  );
}

export function getItemSellPrice(marketPrice) {
  const price = Math.max(1, Number(marketPrice) || 0);
  return Math.max(1, Math.floor(price * ITEM_SELL_PRICE_FACTOR));
}

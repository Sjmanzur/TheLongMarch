import { battleBalance, campUpgradeBalance } from "../data/gameConfig.js";
import { campUpgradeDefinitions, getCampUpgradeDefinition, resolveCampUpgradeDefinition } from "../data/campUpgrades.js";
import { createEmptyFactionBonuses, mergeFactionBonuses } from "./factionBonuses.js";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getRepairOptionConfig(repairMode = "single") {
  return campUpgradeBalance.repairOptions?.[repairMode] ?? campUpgradeBalance.repairOptions.single;
}

export function createDefaultCampUpgradeLevels() {
  return Object.fromEntries(campUpgradeDefinitions.map((definition) => [definition.id, 0]));
}

export function sanitizeCampUpgradeLevels(rawLevels) {
  const defaults = createDefaultCampUpgradeLevels();

  return Object.fromEntries(
    campUpgradeDefinitions.map((definition) => [
      definition.id,
      clamp(Number(rawLevels?.[definition.id]) || defaults[definition.id], 0, definition.levels.length)
    ])
  );
}

export function createDefaultCampState(extraBaseMaxHpBonus = 0) {
  const upgradeLevels = createDefaultCampUpgradeLevels();
  const currentHp = getCampMaxHp({ upgradeLevels }, extraBaseMaxHpBonus);
  return {
    currentHp,
    upgradeLevels
  };
}

export function getResolvedCampUpgrades(campState) {
  const upgradeLevels = sanitizeCampUpgradeLevels(campState?.upgradeLevels);

  return campUpgradeDefinitions
    .map((definition) => {
      const level = upgradeLevels[definition.id] ?? 0;
      return level > 0 ? resolveCampUpgradeDefinition(definition.id, level) : null;
    })
    .filter(Boolean);
}

export function getCampBonuses(campState) {
  return getResolvedCampUpgrades(campState).reduce(
    (bonuses, definition) => mergeFactionBonuses(bonuses, definition.bonuses ?? {}),
    createEmptyFactionBonuses()
  );
}

export function getCampMaxHp(campState, extraBaseMaxHpBonus = 0) {
  return battleBalance.baseMaxHp + (getCampBonuses(campState).baseMaxHpBonus ?? 0) + Math.max(0, Number(extraBaseMaxHpBonus) || 0);
}

export function sanitizeCampState(rawState, extraBaseMaxHpBonus = 0) {
  const upgradeLevels = sanitizeCampUpgradeLevels(rawState?.upgradeLevels);
  const maxHp = getCampMaxHp({ upgradeLevels }, extraBaseMaxHpBonus);

  return {
    currentHp:
      rawState?.currentHp === undefined || rawState?.currentHp === null
        ? maxHp
        : clamp(Math.round(Number(rawState.currentHp) || 0), 0, maxHp),
    upgradeLevels
  };
}

export function getCampUpgradeLevel(campState, upgradeId) {
  return sanitizeCampUpgradeLevels(campState?.upgradeLevels)[upgradeId] ?? 0;
}

export function getCampUpgradePurchaseCost(campState, upgradeId) {
  const definition = getCampUpgradeDefinition(upgradeId);
  if (!definition) {
    return null;
  }

  const currentLevel = getCampUpgradeLevel(campState, upgradeId);
  if (currentLevel >= definition.levels.length) {
    return null;
  }

  return definition.levels[currentLevel].cost ?? null;
}

export function applyCampUpgradePurchase(campState, upgradeId, extraBaseMaxHpBonus = 0) {
  const definition = getCampUpgradeDefinition(upgradeId);
  if (!definition) {
    return campState;
  }

  const nextLevels = sanitizeCampUpgradeLevels(campState?.upgradeLevels);
  const currentLevel = nextLevels[upgradeId] ?? 0;
  if (currentLevel >= definition.levels.length) {
    return campState;
  }

  const previousMaxHp = getCampMaxHp({ upgradeLevels: nextLevels }, extraBaseMaxHpBonus);
  nextLevels[upgradeId] = currentLevel + 1;
  const nextMaxHp = getCampMaxHp({ upgradeLevels: nextLevels }, extraBaseMaxHpBonus);
  const maxHpGain = Math.max(0, nextMaxHp - previousMaxHp);

  return {
    currentHp: clamp((campState?.currentHp ?? previousMaxHp) + maxHpGain, 0, nextMaxHp),
    upgradeLevels: nextLevels
  };
}

export function getCampMissingHp(campState, extraBaseMaxHpBonus = 0) {
  return Math.max(0, getCampMaxHp(campState, extraBaseMaxHpBonus) - (campState?.currentHp ?? 0));
}

export function getCampRepairCost(hpAmount, repairMode = "single") {
  const safeAmount = Math.max(0, Math.ceil(Number(hpAmount) || 0));
  if (safeAmount <= 0) {
    return 0;
  }

  const repairConfig = getRepairOptionConfig(repairMode);
  if (repairMode === "full") {
    return Math.ceil(safeAmount / Math.max(1, repairConfig.hpPerGold ?? 1));
  }

  const configuredHpAmount = Math.max(1, repairConfig.hpAmount ?? safeAmount);
  const configuredGoldCost = Math.max(1, repairConfig.goldCost ?? 1);
  return Math.ceil(safeAmount / configuredHpAmount) * configuredGoldCost;
}

export function getCampRepairAmountForGold(goldAmount) {
  const safeGold = Math.max(0, Math.floor(Number(goldAmount) || 0));
  return safeGold * Math.max(1, campUpgradeBalance.repairOptions?.bundle?.hpAmount ?? 1);
}

export function getCampRepairQuote(campState, repairMode = "single", extraBaseMaxHpBonus = 0) {
  const missingHp = getCampMissingHp(campState, extraBaseMaxHpBonus);
  if (missingHp <= 0) {
    return {
      repairMode,
      hpAmount: 0,
      goldCost: 0,
      missingHp: 0
    };
  }

  const repairConfig = getRepairOptionConfig(repairMode);
  const hpAmount =
    repairMode === "full"
      ? missingHp
      : Math.min(missingHp, Math.max(1, repairConfig.hpAmount ?? 1));

  return {
    repairMode,
    hpAmount,
    goldCost: getCampRepairCost(hpAmount, repairMode),
    missingHp
  };
}

export function repairCampState(campState, hpAmount, extraBaseMaxHpBonus = 0) {
  const maxHp = getCampMaxHp(campState, extraBaseMaxHpBonus);
  return {
    ...sanitizeCampState(campState, extraBaseMaxHpBonus),
    currentHp: clamp((campState?.currentHp ?? maxHp) + Math.max(0, Math.ceil(Number(hpAmount) || 0)), 0, maxHp)
  };
}

export function applyBetweenBattleAutoRepair(campState, extraBaseMaxHpBonus = 0) {
  const autoRepair = getCampBonuses(campState).betweenBattleAutoRepair ?? 0;
  if (autoRepair <= 0) {
    return sanitizeCampState(campState, extraBaseMaxHpBonus);
  }

  return repairCampState(campState, autoRepair, extraBaseMaxHpBonus);
}

import {
  enemyUnitDefinitions,
  getEnemySharedBaseDefinitionId,
  getEnemyUnitDefinition,
  getPlayerUnitBaseDefinition,
  migrateLegacyPlayerUnitBaseId,
  playerUnitBaseDefinitions
} from "../data/unitDefinitions.js";
import {
  computeVictoryGoldBreakdown,
  DEFAULT_SKILL_SLOT_COUNT,
  DEFAULT_UNIT_SLOT_COUNT,
  DEFAULT_UNLOCKED_SKILL_SLOTS,
  DEFAULT_UNLOCKED_UNIT_SLOTS,
  getNextSkillSlotUnlockCost,
  getNextUnitSlotUnlockCost,
  MARKET_OFFER_COUNT
} from "../data/campEconomy.js";
import {
  campaignBalance,
  enemyRegionalBalance,
  playerRunBalance,
  unitSlotBalance
} from "../data/gameConfig.js";
import { getCampaignRegionDefinition } from "../data/campaignRegionDefinitions.js";
import { getEnemyAiProfile } from "../data/enemyAiProfiles.js";
import {
  clearPendingCampaignNode as clearPendingCampaignNodeInState,
  completePendingCampaignNode as completePendingCampaignNodeInState,
  createDefaultCampaignState,
  getCampaignCurrentRegion,
  getCampaignCurrentCommanderProfileId,
  getCampaignMissionStage,
  sanitizeCampaignState,
  selectCampaignNode as selectCampaignNodeInState,
  setCampaignPendingNodeMode as setCampaignPendingNodeModeInState
} from "./campaignState.js";
import {
  canEquipItemOnLoadout,
  EQUIPMENT_SLOT_KEYS,
  createEmptyEquipmentLoadout,
  createItemInstance,
  getItemDefinitionFromInstance,
  equipItemOnLoadout,
  getItemDefinition,
  getItemAllowedSlots,
  getItemMarketPrice,
  getItemOfferChance,
  getRewardPoolItems,
  getItemSellPrice,
  getStarterEquipmentIdsForUnit,
  sanitizeEquipmentLoadout,
  sanitizeInventory,
  unequipItemFromLoadout
} from "./equipment.js";
import {
  allocateEnemyAttributes,
  chooseEnemyCampManagement,
  chooseEnemyUnitPassiveChoice,
  chooseEnemyRewardItem,
  chooseEnemyEquippedActiveSkill,
  createEnemyPlanningContext,
  getPreferredEnemyBuildRole
} from "./enemyAi.js";
import {
  applyBetweenBattleAutoRepair,
  applyCampUpgradePurchase,
  createDefaultCampState,
  getCampBonuses,
  getCampMaxHp,
  getCampRepairCost,
  getCampRepairQuote,
  getCampUpgradePurchaseCost,
  repairCampState,
  sanitizeCampState
} from "./campState.js";
import {
  createDefaultSlotAttributes,
  deriveUnitDefinition,
  sanitizeSlotAttributes
} from "./slotAttributes.js";
import {
  applyPlayerChoice,
  autoLevelEnemyRun,
  awardRunXp,
  createDefaultEnemyRun,
  createDefaultPlayerRun,
  enqueuePlayerChoices,
  getPassiveBonuses,
  getResolvedActiveSkills,
  sanitizeEnemyRun,
  sanitizePlayerRun
} from "./runProgression.js";
import {
  createUnitPassiveChoices,
  applyUnitPassiveChoice,
  enqueueUnitPassiveChoices,
  sanitizeUnitPassiveChoiceSets,
  sanitizeUnitPassiveLevels
} from "./unitPassiveProgression.js";

const STORAGE_KEY = "the-long-march-codex-profile-v1";
const ENEMY_UNIT_SLOT_COUNT = 2;
const ENEMY_REGIONAL_STATE_VERSION = enemyRegionalBalance.stateVersion ?? 1;

function getRunBaseMaxHpBonus(runState) {
  return getPassiveBonuses(runState).baseMaxHpBonus ?? 0;
}

function pickRandom(list, randomFn = Math.random) {
  return list[Math.floor(randomFn() * list.length)];
}

function steadyDecisionRandom() {
  return 0.5;
}

function getCampaignItemOfferContext(campaignState) {
  const currentRegion = getCampaignCurrentRegion(campaignState);
  return {
    regionIndex: Math.max(0, Number(campaignState?.currentRegionIndex) || 0),
    regionDefinitionId: currentRegion?.regionDefinitionId ?? null
  };
}

function collectOwnedPlayerItemIds(profile) {
  const ownedItemIds = new Set();

  for (const itemInstance of profile?.inventoryItems ?? []) {
    if (typeof itemInstance?.itemId === "string") {
      ownedItemIds.add(itemInstance.itemId);
    }
  }

  for (const slot of profile?.unitSlots ?? []) {
    for (const itemInstance of Object.values(slot?.equipment ?? {})) {
      if (typeof itemInstance?.itemId === "string") {
        ownedItemIds.add(itemInstance.itemId);
      }
    }
  }

  return ownedItemIds;
}

function createItemOfferContext(profile, overrides = {}) {
  return {
    ...getCampaignItemOfferContext(profile?.campaignState),
    ownedItemIds: collectOwnedPlayerItemIds(profile),
    ...overrides
  };
}

function getEffectiveItemOfferChance(itemDefinition, offerContext = {}) {
  let weight = getItemOfferChance(itemDefinition);
  if (offerContext?.ownedItemIds?.has?.(itemDefinition?.id)) {
    weight *= campaignBalance.ownedItemOfferPenaltyMultiplier ?? 0.8;
  }

  return Math.max(0, weight);
}

function rollWeightedItemId(itemDefinitions, randomFn = Math.random, offerContext = {}) {
  if (!itemDefinitions.length) {
    return null;
  }

  const totalWeight = itemDefinitions.reduce(
    (sum, itemDefinition) => sum + getEffectiveItemOfferChance(itemDefinition, offerContext),
    0
  );
  if (totalWeight <= 0) {
    return null;
  }

  let threshold = randomFn() * totalWeight;

  for (const itemDefinition of itemDefinitions) {
    threshold -= getEffectiveItemOfferChance(itemDefinition, offerContext);
    if (threshold <= 0) {
      return itemDefinition.id;
    }
  }

  return itemDefinitions[itemDefinitions.length - 1]?.id ?? null;
}

function parseItemInstanceIndex(instanceId) {
  const match = /^item-(\d+)$/.exec(instanceId ?? "");
  return match ? Number(match[1]) : 0;
}

function createEquippedLoadoutForUnit(unitDefinitionId, faction, nextItemState) {
  let loadout = createEmptyEquipmentLoadout();

  for (const starterItemId of getStarterEquipmentIdsForUnit(unitDefinitionId, faction)) {
    const itemInstance = createItemInstance(starterItemId, nextItemState.value);
    nextItemState.value += 1;
    loadout = equipItemOnLoadout(loadout, itemInstance).loadout;
  }

  return loadout;
}

function fillMissingStarterEquipment(loadout, unitDefinitionId, faction, nextItemState) {
  let nextLoadout = sanitizeEquipmentLoadout(loadout);

  // Save repair should restore missing starter gear without throwing away valid equipped items.
  for (const starterItemId of getStarterEquipmentIdsForUnit(unitDefinitionId, faction)) {
    const starterDefinition = getItemDefinition(starterItemId);
    const targetSlotKey = getItemAllowedSlots(starterDefinition).find(
      (slotKey) => !nextLoadout[slotKey]
    );
    if (!starterDefinition || !targetSlotKey) {
      continue;
    }

    const itemInstance = createItemInstance(starterItemId, nextItemState.value);
    nextItemState.value += 1;
    nextLoadout = equipItemOnLoadout(nextLoadout, itemInstance, targetSlotKey).loadout;
  }

  return nextLoadout;
}

function getPlayerUnitDefinition(unitDefinitionId) {
  return getPlayerUnitBaseDefinition(unitDefinitionId);
}

function getPlayerSlotDefinitionId(slot) {
  return slot?.unitBaseDefinitionId ?? slot?.unitDefinitionId ?? null;
}

function getEnemySlotDefinitionId(slot) {
  const rawId = slot?.unitDefinitionId ?? slot?.unitBaseDefinitionId ?? null;
  return getEnemyUnitDefinition(rawId)?.id ?? null;
}

function getEnemySlotBaseDefinitionId(slot) {
  const baseId = getEnemySharedBaseDefinitionId(
    slot?.unitBaseDefinitionId ?? slot?.unitDefinitionId ?? null
  );
  return getPlayerUnitDefinition(baseId) ? baseId : null;
}

function createDefaultUnitSlots(playerUnitBases, nextItemState) {
  return Array.from({ length: DEFAULT_UNIT_SLOT_COUNT }, (_, index) => {
    const isUnlocked = index < DEFAULT_UNLOCKED_UNIT_SLOTS;
    const unitDefinitionId = isUnlocked ? playerUnitBases[index]?.id ?? null : null;

    return {
      slotId: `unit-slot-${index + 1}`,
      displayName: `Unit ${index + 1}`,
      isUnlocked,
      unitBaseDefinitionId: unitDefinitionId,
      unitDefinitionId,
      level: unitSlotBalance.startingRank,
      xp: unitSlotBalance.startingXp,
      nextLevelXp: unitSlotBalance.startingNextRankXp,
      unspentAttributePoints: 0,
      attributes: createDefaultSlotAttributes(),
      unitPassiveLevels: {},
      pendingPassiveChoices: [],
      equipment: unitDefinitionId
        ? createEquippedLoadoutForUnit(unitDefinitionId, "player", nextItemState)
        : createEmptyEquipmentLoadout()
    };
  });
}

function getEnemyRegionalOwner(campaignState, enemyRun) {
  const currentRegion = getCampaignCurrentRegion(campaignState);
  return {
    regionRunId: currentRegion?.regionRunId ?? null,
    commanderProfileId:
      getCampaignCurrentCommanderProfileId(campaignState) ?? enemyRun?.profileId ?? null
  };
}

function getCurrentCampaignRegionDefinition(campaignState) {
  const currentRegion = getCampaignCurrentRegion(campaignState);
  return currentRegion ? getCampaignRegionDefinition(currentRegion.regionDefinitionId) : null;
}

function summarizeEnemyRegionalBuildSlots(enemyUnitSlots = []) {
  return enemyUnitSlots.map((slot) => ({
    slotId: slot.slotId,
    unitBaseDefinitionId: getEnemySlotBaseDefinitionId(slot),
    unitDefinitionId: getEnemySlotDefinitionId(slot),
    mirroredPlayerSlotId: slot.mirroredPlayerSlotId ?? null,
    buildRole: slot.buildRole ?? null,
    level: Math.max(unitSlotBalance.startingRank, Number(slot.level) || unitSlotBalance.startingRank),
    equipmentItemIds: EQUIPMENT_SLOT_KEYS.map((slotKey) => slot.equipment?.[slotKey]?.itemId ?? null).filter(Boolean),
    passiveLevels: { ...(slot.unitPassiveLevels ?? {}) }
  }));
}

function sanitizeEnemyRegionalBuildSlotSummary(rawSlot) {
  if (!rawSlot || typeof rawSlot !== "object") {
    return null;
  }

  const definition = getEnemyUnitDefinition(
    rawSlot.unitDefinitionId ?? rawSlot.unitBaseDefinitionId ?? null
  );

  return {
    ...rawSlot,
    unitBaseDefinitionId:
      definition?.sharedBaseDefinitionId ??
      getEnemySharedBaseDefinitionId(rawSlot.unitBaseDefinitionId ?? rawSlot.unitDefinitionId ?? null),
    unitDefinitionId: definition?.id ?? null
  };
}

function summarizeEnemyRegionalCurrentState(profile) {
  return {
    gold: Math.max(0, Number(profile?.enemyGold) || 0),
    runLevel: Math.max(playerRunBalance.startingLevel, Number(profile?.enemyRun?.level) || playerRunBalance.startingLevel),
    equippedActiveSkillId: profile?.enemyRun?.equippedActiveSkillId ?? null,
    activeSkillLevels: { ...(profile?.enemyRun?.activeSkillLevels ?? {}) },
    passiveSkillLevels: { ...(profile?.enemyRun?.passiveSkillLevels ?? {}) },
    campCurrentHp: Math.max(0, Number(profile?.enemyCampState?.currentHp) || 0),
    campUpgradeLevels: { ...(profile?.enemyCampState?.upgradeLevels ?? {}) },
    buildSlots: summarizeEnemyRegionalBuildSlots(profile?.enemyUnitSlots ?? [])
  };
}

function sanitizeEnemyRegionalState(rawState) {
  if (!rawState || typeof rawState !== "object") {
    return null;
  }

  return {
    version: ENEMY_REGIONAL_STATE_VERSION,
    currentRegionRunId:
      typeof rawState.currentRegionRunId === "string" ? rawState.currentRegionRunId : null,
    currentRegionDefinitionId:
      typeof rawState.currentRegionDefinitionId === "string"
        ? rawState.currentRegionDefinitionId
        : null,
    commanderProfileId:
      typeof rawState.commanderProfileId === "string" ? rawState.commanderProfileId : null,
    respecCount: Math.max(0, Number(rawState.respecCount) || 0),
    currentPlan:
      rawState.currentPlan && typeof rawState.currentPlan === "object"
        ? {
            ...rawState.currentPlan,
            buildPlan: Array.isArray(rawState.currentPlan.buildPlan)
              ? rawState.currentPlan.buildPlan
                  .map((entry) => sanitizeEnemyRegionalBuildSlotSummary(entry))
                  .filter(Boolean)
              : [],
            rewardAssignments: Array.isArray(rawState.currentPlan.rewardAssignments)
              ? rawState.currentPlan.rewardAssignments
              : [],
            campActions: Array.isArray(rawState.currentPlan.campActions)
              ? rawState.currentPlan.campActions
              : [],
            notes: Array.isArray(rawState.currentPlan.notes) ? rawState.currentPlan.notes : []
          }
        : null,
    lastTransition:
      rawState.lastTransition && typeof rawState.lastTransition === "object"
        ? { ...rawState.lastTransition }
        : null,
    currentState:
      rawState.currentState && typeof rawState.currentState === "object"
        ? {
            ...rawState.currentState,
            buildSlots: Array.isArray(rawState.currentState.buildSlots)
              ? rawState.currentState.buildSlots
                  .map((entry) => sanitizeEnemyRegionalBuildSlotSummary(entry))
                  .filter(Boolean)
              : []
          }
        : null
  };
}

function createEnemyRegionalStateFromProfile(profile, overrides = {}) {
  const currentRegion = getCampaignCurrentRegion(profile?.campaignState);
  const owner = getEnemyRegionalOwner(profile?.campaignState, profile?.enemyRun);
  const previousState = sanitizeEnemyRegionalState(profile?.enemyRegionalState);

  return {
    version: ENEMY_REGIONAL_STATE_VERSION,
    currentRegionRunId: owner.regionRunId,
    currentRegionDefinitionId: currentRegion?.regionDefinitionId ?? null,
    commanderProfileId: owner.commanderProfileId,
    respecCount:
      overrides.incrementRespecCount === true
        ? (previousState?.respecCount ?? 0) + 1
        : Math.max(0, Number(overrides.respecCount) || previousState?.respecCount || 0),
    currentPlan:
      overrides.currentPlan ?? previousState?.currentPlan ?? null,
    lastTransition:
      overrides.lastTransition ?? previousState?.lastTransition ?? null,
    currentState: summarizeEnemyRegionalCurrentState(profile)
  };
}

function refreshEnemyRegionalAuditState(profile, overrides = {}) {
  return {
    ...profile,
    enemyRegionalState: createEnemyRegionalStateFromProfile(profile, overrides)
  };
}

function getEnemyRegionalStateMatchesOwner(enemyRegionalState, owner) {
  return (
    enemyRegionalState?.currentRegionRunId === owner.regionRunId &&
    enemyRegionalState?.commanderProfileId === owner.commanderProfileId
  );
}

function doEnemySlotsMatchOwner(enemyUnitSlots = [], owner) {
  return (
    (enemyUnitSlots?.length ?? 0) > 0 &&
    (enemyUnitSlots ?? []).every(
    (slot) =>
      slot?.regionRunId === owner.regionRunId &&
      slot?.commanderProfileId === owner.commanderProfileId
    )
  );
}

function getEnemyMirroredPlayerSlots(unitSlots = []) {
  return unitSlots.filter((slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot));
}

function sanitizeEnemyBuildRole(rawBuildRole, definition, commanderProfileId) {
  if (typeof rawBuildRole === "string" && rawBuildRole.trim()) {
    return rawBuildRole.trim();
  }

  return getPreferredEnemyBuildRole(definition, commanderProfileId);
}

function addSlotAttributes(left, right) {
  const safeLeft = sanitizeSlotAttributes(left);
  const safeRight = sanitizeSlotAttributes(right);
  return Object.fromEntries(
    Object.keys(createDefaultSlotAttributes()).map((attributeKey) => [
      attributeKey,
      (safeLeft[attributeKey] ?? 0) + (safeRight[attributeKey] ?? 0)
    ])
  );
}

function createDefaultEnemyUnitSlots(nextItemState, campaignState, enemyRun, playerSlots = []) {
  const owner = getEnemyRegionalOwner(campaignState, enemyRun);
  const mirroredPlayerSlots = getEnemyMirroredPlayerSlots(playerSlots);
  return Array.from({ length: ENEMY_UNIT_SLOT_COUNT }, (_, index) => {
    const definition = enemyUnitDefinitions[index] ?? null;
    const unitDefinitionId = definition?.id ?? null;
    const unitBaseDefinitionId = definition?.sharedBaseDefinitionId ?? null;
    const mirroredPlayerSlot = mirroredPlayerSlots[index % Math.max(1, mirroredPlayerSlots.length)] ?? null;

    return {
      slotId: `enemy-unit-slot-${index + 1}`,
      displayName: `Enemy ${index + 1}`,
      unitBaseDefinitionId,
      unitDefinitionId,
      regionRunId: owner.regionRunId,
      commanderProfileId: owner.commanderProfileId,
      mirroredPlayerSlotId: mirroredPlayerSlot?.slotId ?? null,
      buildRole: definition
        ? getPreferredEnemyBuildRole(definition, owner.commanderProfileId)
        : null,
      level: unitSlotBalance.startingRank,
      attributes: createDefaultSlotAttributes(),
      unitPassiveLevels: {},
      equipment: unitBaseDefinitionId
        ? createEquippedLoadoutForUnit(unitBaseDefinitionId, "enemy", nextItemState)
        : createEmptyEquipmentLoadout()
    };
  });
}

function createDefaultSkillSlots(starterSkillId) {
  return Array.from({ length: DEFAULT_SKILL_SLOT_COUNT }, (_, index) => ({
    slotId: `skill-slot-${index + 1}`,
    isUnlocked: index < DEFAULT_UNLOCKED_SKILL_SLOTS,
    equippedSkillId: index < DEFAULT_UNLOCKED_SKILL_SLOTS ? starterSkillId ?? null : null
  }));
}

function sanitizeItemChoiceSets(rawChoiceSets, offerContext = {}) {
  const validIds = new Set(getRewardPoolItems(offerContext).map((item) => item.id));
  if (!Array.isArray(rawChoiceSets)) {
    return [];
  }

  return rawChoiceSets
    .map((choiceSet) => {
      if (!Array.isArray(choiceSet)) {
        return [];
      }

      return choiceSet.filter((itemId) => typeof itemId === "string" && validIds.has(itemId));
    })
    .filter((choiceSet) => choiceSet.length > 0);
}

function sanitizeRewardSummary(rawSummary) {
  if (!rawSummary || typeof rawSummary !== "object") {
    return null;
  }

  const missionStage = Math.max(1, Number(rawSummary.missionStage) || 1);
  const stageGold = Math.max(0, Number(rawSummary.stageGold) || 0);
  const killGold = Math.max(0, Number(rawSummary.killGold) || 0);
  const thriftGold = Math.max(0, Number(rawSummary.thriftGold) || 0);
  const bountyGold = Math.max(0, Number(rawSummary.bountyGold) || 0);
  const regionCompletionBonus = rawSummary.regionCompletionBonus
    ? {
        gold: Math.max(0, Number(rawSummary.regionCompletionBonus.gold) || 0),
        playerRunXp: Math.max(0, Number(rawSummary.regionCompletionBonus.playerRunXp) || 0),
        unitSlotXp: Math.max(0, Number(rawSummary.regionCompletionBonus.unitSlotXp) || 0),
        healCampToFull: rawSummary.regionCompletionBonus.healCampToFull !== false,
        label:
          typeof rawSummary.regionCompletionBonus.label === "string"
            ? rawSummary.regionCompletionBonus.label
            : "Region Reward"
      }
    : null;

  return {
    missionStage,
    stageGold,
    killGold,
    thriftGold,
    bountyGold,
    regionCompletionBonus,
    total:
      stageGold +
      killGold +
      thriftGold +
      bountyGold +
      (regionCompletionBonus?.gold ?? 0)
  };
}

function sanitizePendingRewardSummaries(rawSummaries, pendingChoiceCount) {
  const sanitized = Array.isArray(rawSummaries)
    ? rawSummaries.map((summary) => sanitizeRewardSummary(summary))
    : [];

  return Array.from({ length: pendingChoiceCount }, (_, index) => sanitized[index] ?? null);
}

function createItemChoiceSet(randomFn = Math.random, count = 3, offerContext = {}) {
  return fillUniqueItemIds([], count, randomFn, [], offerContext);
}

function fillUniqueItemIds(
  rawItemIds,
  count,
  randomFn = Math.random,
  blockedIds = [],
  offerContext = {}
) {
  const rewardPoolItems = getRewardPoolItems(offerContext);
  const rewardPoolIds = rewardPoolItems.map((item) => item.id);
  const validIds = new Set(rewardPoolIds);
  const unique = [];
  const seen = new Set(blockedIds.filter(Boolean));

  for (const itemId of rawItemIds ?? []) {
    if (typeof itemId !== "string" || !validIds.has(itemId) || seen.has(itemId)) {
      continue;
    }

    unique.push(itemId);
    seen.add(itemId);
    if (unique.length >= count) {
      return unique;
    }
  }

  const remainingItems = rewardPoolItems.filter((itemDefinition) => !seen.has(itemDefinition.id));

  while (unique.length < count && remainingItems.length) {
    const nextItemId = rollWeightedItemId(remainingItems, randomFn, offerContext);
    const nextIndex = remainingItems.findIndex((itemDefinition) => itemDefinition.id === nextItemId);
    if (nextIndex === -1) {
      break;
    }

    const [nextItemDefinition] = remainingItems.splice(nextIndex, 1);
    unique.push(nextItemDefinition.id);
    seen.add(nextItemDefinition.id);
  }

  return unique;
}

function createMarketOfferSet(randomFn = Math.random, offerContext = {}) {
  return fillUniqueItemIds([], MARKET_OFFER_COUNT, randomFn, [], offerContext);
}

function sanitizeCurrentOfferItemIds(rawItemIds, offerContext = {}) {
  const validIds = new Set(getRewardPoolItems(offerContext).map((item) => item.id));
  const unique = [];
  const seen = new Set();

  for (const itemId of rawItemIds ?? []) {
    if (
      typeof itemId !== "string" ||
      !validIds.has(itemId) ||
      seen.has(itemId) ||
      unique.length >= MARKET_OFFER_COUNT
    ) {
      continue;
    }

    unique.push(itemId);
    seen.add(itemId);
  }

  return unique;
}

function sanitizeMarketOfferItemIds(rawItemIds, randomFn = Math.random, offerContext = {}) {
  return sanitizeCurrentOfferItemIds(rawItemIds, offerContext);
}

function createRegionCompletionReward(region, regionDefinition) {
  if (!region || !regionDefinition) {
    return null;
  }

  const rewardConfig = campaignBalance.regionCompletionReward ?? {};
  const regionIndex = Math.max(0, Number(region.regionIndex) || 0);
  const rewardMultiplier = Number(region.rewardMultiplier ?? regionDefinition.rewardMultiplier) || 1;

  return {
    label: `${region.name} Cleared`,
    gold: Math.max(
      0,
      Math.round(
        ((rewardConfig.goldBase ?? 0) + regionIndex * (rewardConfig.goldPerRegion ?? 0)) *
          rewardMultiplier
      )
    ),
    playerRunXp: Math.max(
      0,
      Math.round(
        ((rewardConfig.playerRunXpBase ?? 0) + regionIndex * (rewardConfig.playerRunXpPerRegion ?? 0)) *
          rewardMultiplier
      )
    ),
    unitSlotXp: Math.max(
      0,
      Math.round(
        ((rewardConfig.unitSlotXpBase ?? 0) + regionIndex * (rewardConfig.unitSlotXpPerRegion ?? 0)) *
          rewardMultiplier
      )
    ),
    healCampToFull: rewardConfig.healCampToFull !== false
  };
}

export function getPendingRegionCompletionReward(profile) {
  const currentRegion = getCampaignCurrentRegion(profile?.campaignState);
  const regionDefinition = getCurrentCampaignRegionDefinition(profile?.campaignState);
  return createRegionCompletionReward(currentRegion, regionDefinition);
}

function equipmentLoadoutsMatch(leftLoadout, rightLoadout) {
  return EQUIPMENT_SLOT_KEYS.every(
    (slotKey) => (leftLoadout?.[slotKey]?.itemId ?? null) === (rightLoadout?.[slotKey]?.itemId ?? null)
  );
}

function hasRunStateProgress(runState) {
  if ((runState?.level ?? 0) > playerRunBalance.startingLevel) {
    return true;
  }

  if ((runState?.xp ?? 0) > playerRunBalance.startingXp) {
    return true;
  }

  if (Object.keys(runState?.passiveSkillLevels ?? {}).length > 0) {
    return true;
  }

  const activeLevels = Object.values(runState?.activeSkillLevels ?? {});
  if (activeLevels.length > 1 || activeLevels.some((level) => Number(level) > 1)) {
    return true;
  }

  return false;
}

function detectActiveRun(profile, fallback) {
  if (typeof profile?.hasActiveRun === "boolean") {
    return profile.hasActiveRun;
  }

  if ((profile?.wins ?? 0) > 0 || (profile?.losses ?? 0) > 0 || (profile?.gold ?? 0) > 0) {
    return true;
  }

  if ((profile?.enemyGold ?? 0) > 0) {
    return true;
  }

  if ((profile?.pendingItemChoices?.length ?? 0) > 0 || (profile?.pendingRewardSummaries?.length ?? 0) > 0) {
    return true;
  }

  if ((profile?.playerRun?.pendingChoices?.length ?? 0) > 0) {
    return true;
  }

  if (hasRunStateProgress(profile?.playerRun)) {
    return true;
  }

  if (hasRunStateProgress(profile?.enemyRun)) {
    return true;
  }

  if (
    (profile?.skillSlots ?? []).some((slot, index) => {
      const fallbackSlot = fallback?.skillSlots?.[index];
      return (
        slot?.isUnlocked !== fallbackSlot?.isUnlocked ||
        (slot?.isUnlocked && index >= DEFAULT_UNLOCKED_SKILL_SLOTS) ||
        (index >= DEFAULT_UNLOCKED_SKILL_SLOTS && (slot?.equippedSkillId ?? null) !== null)
      );
    })
  ) {
    return true;
  }

  if (
    (profile?.unitSlots ?? []).some((slot, index) => {
      const fallbackSlot = fallback?.unitSlots?.[index];
      return (
        slot?.isUnlocked !== fallbackSlot?.isUnlocked ||
        (slot?.unitDefinitionId ?? null) !== (fallbackSlot?.unitDefinitionId ?? null) ||
        (slot?.level ?? unitSlotBalance.startingRank) !==
          (fallbackSlot?.level ?? unitSlotBalance.startingRank) ||
        (slot?.xp ?? unitSlotBalance.startingXp) !== (fallbackSlot?.xp ?? unitSlotBalance.startingXp) ||
        (slot?.unspentAttributePoints ?? 0) !== (fallbackSlot?.unspentAttributePoints ?? 0) ||
        Object.keys(slot?.unitPassiveLevels ?? {}).length > 0 ||
        (slot?.pendingPassiveChoices?.length ?? 0) > 0 ||
        !equipmentLoadoutsMatch(slot?.equipment, fallbackSlot?.equipment) ||
        Object.entries(createDefaultSlotAttributes()).some(
          ([attributeKey, defaultValue]) =>
            (Number(slot?.attributes?.[attributeKey]) || 0) !==
            (Number(fallbackSlot?.attributes?.[attributeKey]) || defaultValue)
        )
      );
    })
  ) {
    return true;
  }

  if ((profile?.inventoryItems?.length ?? 0) > 0) {
    return true;
  }

  if ((profile?.campaignState?.globalNodeProgress ?? 0) > 0) {
    return true;
  }

  if ((profile?.campaignState?.pendingNode?.nodeId ?? null) !== null) {
    return true;
  }

  if ((profile?.campaignState?.currentRegionIndex ?? 0) > 0) {
    return true;
  }

  const playerCampState = sanitizeCampState(
    profile?.playerCampState,
    getRunBaseMaxHpBonus(profile?.playerRun)
  );
  const fallbackPlayerCampState = sanitizeCampState(
    fallback?.playerCampState,
    getRunBaseMaxHpBonus(fallback?.playerRun)
  );
  const enemyCampState = sanitizeCampState(
    profile?.enemyCampState,
    getRunBaseMaxHpBonus(profile?.enemyRun)
  );
  const fallbackEnemyCampState = sanitizeCampState(
    fallback?.enemyCampState,
    getRunBaseMaxHpBonus(fallback?.enemyRun)
  );

  if (playerCampState.currentHp !== fallbackPlayerCampState.currentHp) {
    return true;
  }

  if (
    Object.keys(playerCampState.upgradeLevels).some(
      (upgradeId) =>
        (playerCampState.upgradeLevels[upgradeId] ?? 0) !==
        (fallbackPlayerCampState.upgradeLevels[upgradeId] ?? 0)
    )
  ) {
    return true;
  }

  if (
    Object.keys(enemyCampState.upgradeLevels).some(
      (upgradeId) =>
        (enemyCampState.upgradeLevels[upgradeId] ?? 0) !==
        (fallbackEnemyCampState.upgradeLevels[upgradeId] ?? 0)
    )
  ) {
    return true;
  }

  return false;
}

function getMinimumUnitSlotNextLevelXp(level) {
  return (
    unitSlotBalance.startingNextRankXp +
    Math.max(0, level - unitSlotBalance.startingRank) * unitSlotBalance.nextRankXpGrowth
  );
}

function normalizeUnitSlotProgress(source, fallbackLevel, fallbackNextLevelXp) {
  let level = Math.max(unitSlotBalance.startingRank, Number(source?.level) || fallbackLevel);
  let xp = Math.max(0, Number(source?.xp) || 0);
  let nextLevelXp = Math.max(
    getMinimumUnitSlotNextLevelXp(level),
    Number(source?.nextLevelXp) || fallbackNextLevelXp
  );

  while (xp >= nextLevelXp) {
    xp -= nextLevelXp;
    level += 1;
    nextLevelXp += unitSlotBalance.nextRankXpGrowth;
  }

  return { level, xp, nextLevelXp };
}

function getEarnedAttributePointsForRank(level) {
  return (
    Math.max(0, level - unitSlotBalance.startingRank) * (unitSlotBalance.attributePointsPerRank ?? 1)
  );
}

function getPassiveChoiceCountForRank(level) {
  return Math.floor(
    Math.max(0, level - unitSlotBalance.startingRank) /
      Math.max(1, unitSlotBalance.passiveChoiceEveryRanks ?? 1)
  );
}

function createUnlockedSlotCatchupState(profile, grantedUnitId, nextItemState, randomFn = Math.random) {
  const existingUnlockedSlots = (profile.unitSlots ?? []).filter(
    (slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot)
  );
  const catchupLevel =
    existingUnlockedSlots.length > 0
      ? existingUnlockedSlots.reduce(
          (lowest, slot) =>
            Math.min(lowest, Math.max(unitSlotBalance.startingRank, Number(slot.level) || unitSlotBalance.startingRank)),
          Number.POSITIVE_INFINITY
        )
      : unitSlotBalance.startingRank;
  const sanitizedCatchupLevel = Number.isFinite(catchupLevel)
    ? catchupLevel
    : unitSlotBalance.startingRank;
  const grantedDefinition = getPlayerUnitDefinition(grantedUnitId);
  let nextSlot = {
    level: sanitizedCatchupLevel,
    xp: unitSlotBalance.startingXp,
    nextLevelXp: getMinimumUnitSlotNextLevelXp(sanitizedCatchupLevel),
    unspentAttributePoints: getEarnedAttributePointsForRank(sanitizedCatchupLevel),
    attributes: createDefaultSlotAttributes(),
    unitPassiveLevels: {},
    pendingPassiveChoices: [],
    equipment: createEquippedLoadoutForUnit(grantedUnitId, "player", nextItemState)
  };

  const passiveChoiceCount = getPassiveChoiceCountForRank(sanitizedCatchupLevel);
  if (grantedDefinition && passiveChoiceCount > 0) {
    nextSlot = enqueueUnitPassiveChoices(nextSlot, grantedDefinition, passiveChoiceCount, randomFn);
  }

  return nextSlot;
}

function sanitizeUnitSlots(rawSlots, playerUnitBases, nextItemState = { value: 1 }) {
  const validIds = new Set(playerUnitBases.map((unit) => unit.id));
  const fallback = createDefaultUnitSlots(playerUnitBases, nextItemState);

  return fallback.map((defaultSlot, index) => {
    const source = rawSlots?.[index] ?? {};
    const isUnlocked = typeof source.isUnlocked === "boolean" ? source.isUnlocked : defaultSlot.isUnlocked;
    const rawBaseId =
      typeof source.unitBaseDefinitionId === "string"
        ? source.unitBaseDefinitionId
        : typeof source.unitDefinitionId === "string"
          ? migrateLegacyPlayerUnitBaseId(source.unitDefinitionId)
          : typeof source.equippedUnitId === "string"
            ? migrateLegacyPlayerUnitBaseId(source.equippedUnitId)
            : defaultSlot.unitDefinitionId;
    const migratedId = validIds.has(rawBaseId) ? rawBaseId : defaultSlot.unitDefinitionId;
    const fallbackAssignedId =
      isUnlocked && !migratedId
        ? playerUnitBases[index % playerUnitBases.length]?.id ?? null
        : migratedId;
    const isMigratedFromEmptyUnlock = Boolean(isUnlocked && !migratedId && fallbackAssignedId);
    const progress = isMigratedFromEmptyUnlock
      ? {
          level: unitSlotBalance.startingRank,
          xp: unitSlotBalance.startingXp,
          nextLevelXp: defaultSlot.nextLevelXp
        }
      : normalizeUnitSlotProgress(source, defaultSlot.level, defaultSlot.nextLevelXp);
    const hasExplicitPointData =
      typeof source.unspentAttributePoints === "number" || typeof source.attributes === "object";
    const definition = getPlayerUnitDefinition(fallbackAssignedId);
    const hasPersistedEquipment = Boolean(source.equipment && typeof source.equipment === "object");
    const baseEquipment =
      hasPersistedEquipment && definition
        ? sanitizeEquipmentLoadout(source.equipment)
        : fallbackAssignedId
          ? defaultSlot.equipment
          : createEmptyEquipmentLoadout();
    const equipment = definition
      ? hasPersistedEquipment
        ? baseEquipment
        : fillMissingStarterEquipment(baseEquipment, fallbackAssignedId, "player", nextItemState)
      : createEmptyEquipmentLoadout();

    return {
      slotId: defaultSlot.slotId,
      displayName:
        typeof source.displayName === "string" && source.displayName.trim()
          ? source.displayName.trim()
          : defaultSlot.displayName,
      isUnlocked,
      unitBaseDefinitionId: isUnlocked ? fallbackAssignedId : null,
      unitDefinitionId: isUnlocked ? fallbackAssignedId : null,
      level: progress.level,
      xp: progress.xp,
      nextLevelXp: progress.nextLevelXp,
      unspentAttributePoints: isMigratedFromEmptyUnlock
        ? 0
        : hasExplicitPointData
          ? Math.max(0, Number(source.unspentAttributePoints) || 0)
          : Math.max(0, progress.level - 1),
      attributes: isMigratedFromEmptyUnlock
        ? createDefaultSlotAttributes()
        : sanitizeSlotAttributes(source.attributes),
      unitPassiveLevels: isMigratedFromEmptyUnlock
        ? {}
        : sanitizeUnitPassiveLevels(source.unitPassiveLevels, definition),
      pendingPassiveChoices: isMigratedFromEmptyUnlock
        ? []
        : sanitizeUnitPassiveChoiceSets(source.pendingPassiveChoices, definition),
      equipment
    };
  });
}

function sanitizeEnemyUnitSlots(
  rawSlots,
  nextItemState,
  campaignState,
  enemyRun,
  playerSlots,
  randomFn = steadyDecisionRandom
) {
  const owner = getEnemyRegionalOwner(campaignState, enemyRun);
  const mirroredPlayerSlots = getEnemyMirroredPlayerSlots(playerSlots);
  const fallback = createDefaultEnemyUnitSlots(
    nextItemState,
    campaignState,
    enemyRun,
    playerSlots
  );

  return fallback.map((defaultSlot, index) => {
    const source = rawSlots?.[index] ?? {};
    const definition =
      getEnemyUnitDefinition(source.unitDefinitionId ?? source.unitBaseDefinitionId) ??
      getEnemyUnitDefinition(defaultSlot.unitDefinitionId);
    const unitDefinitionId = definition?.id ?? defaultSlot.unitDefinitionId;
    const unitBaseDefinitionId =
      definition?.sharedBaseDefinitionId ?? defaultSlot.unitBaseDefinitionId;
    const isCurrentRegionalOwner =
      source?.regionRunId === owner.regionRunId &&
      source?.commanderProfileId === owner.commanderProfileId;
    const mirroredPlayerSlot =
      mirroredPlayerSlots[index % Math.max(1, mirroredPlayerSlots.length)] ?? null;
    const equipment =
      definition
        ? fillMissingStarterEquipment(
            source.equipment && definition && isCurrentRegionalOwner
              ? sanitizeEquipmentLoadout(source.equipment)
              : defaultSlot.equipment,
            unitBaseDefinitionId,
            "enemy",
            nextItemState
          )
        : createEmptyEquipmentLoadout();

    return {
      slotId: defaultSlot.slotId,
      displayName:
        typeof source.displayName === "string" && source.displayName.trim()
          ? source.displayName.trim()
          : defaultSlot.displayName,
      unitBaseDefinitionId,
      unitDefinitionId,
      regionRunId: owner.regionRunId,
      commanderProfileId: owner.commanderProfileId,
      mirroredPlayerSlotId: mirroredPlayerSlot?.slotId ?? null,
      buildRole: definition
        ? sanitizeEnemyBuildRole(
            isCurrentRegionalOwner ? source.buildRole : null,
            definition,
            owner.commanderProfileId
          )
        : null,
      level: isCurrentRegionalOwner
        ? Math.max(unitSlotBalance.startingRank, Number(source.level) || unitSlotBalance.startingRank)
        : unitSlotBalance.startingRank,
      attributes:
        isCurrentRegionalOwner && definition
          ? sanitizeSlotAttributes(source.attributes)
          : createDefaultSlotAttributes(),
      unitPassiveLevels:
        isCurrentRegionalOwner && definition
          ? sanitizeUnitPassiveLevels(source.unitPassiveLevels, deriveUnitDefinition(definition, {
              attributes: sanitizeSlotAttributes(source.attributes),
              equipment,
              unitPassiveLevels: source.unitPassiveLevels
            }))
          : {},
      equipment
    };
  });
}

function syncEnemyUnitSlotProgress(slot, definition, sourceSlot, enemyRun, planningContext, randomFn) {
  if (!definition || !sourceSlot) {
    return slot;
  }

  const targetLevel = Math.max(unitSlotBalance.startingRank, Number(sourceSlot.level) || unitSlotBalance.startingRank);
  let nextSlot = {
    ...slot,
    mirroredPlayerSlotId: sourceSlot.slotId
  };

  while ((nextSlot.level ?? unitSlotBalance.startingRank) < targetLevel) {
    const nextLevel = (nextSlot.level ?? unitSlotBalance.startingRank) + 1;
    const attributeGains = allocateEnemyAttributes(
      definition,
      unitSlotBalance.attributePointsPerRank,
      enemyRun,
      planningContext,
      randomFn,
      nextSlot.buildRole
    );
    nextSlot = {
      ...nextSlot,
      level: nextLevel,
      attributes: addSlotAttributes(nextSlot.attributes, attributeGains)
    };

    const crossedPassiveThreshold =
      Math.floor((nextLevel - 1) / unitSlotBalance.passiveChoiceEveryRanks) >
      Math.floor(((nextLevel - 1) - 1) / unitSlotBalance.passiveChoiceEveryRanks);
    if (!crossedPassiveThreshold) {
      continue;
    }

    const derivedDefinition = deriveUnitDefinition(definition, nextSlot);
    const choices = createUnitPassiveChoices(
      { unitPassiveLevels: nextSlot.unitPassiveLevels },
      derivedDefinition,
      unitSlotBalance.passiveChoiceCount,
      randomFn
    );
    if (!choices.length) {
      continue;
    }

    const chosen = chooseEnemyUnitPassiveChoice(
      derivedDefinition,
      choices,
      enemyRun,
      planningContext,
      randomFn,
      nextSlot.buildRole
    );
    if (!chosen) {
      continue;
    }

    nextSlot = {
      ...nextSlot,
      unitPassiveLevels: {
        ...(nextSlot.unitPassiveLevels ?? {}),
        [chosen.upgradeId]: chosen.nextLevel
      }
    };
  }

  return nextSlot;
}

function sanitizeSkillSlots(rawSlots, fallback, ownedSkillIds) {
  const validIds = new Set(ownedSkillIds);
  const fallbackStarterId = Object.keys(fallback.playerRun.activeSkillLevels)[0] ?? null;
  const fallbackSlots = createDefaultSkillSlots(fallbackStarterId);
  const seen = new Set();

  return fallbackSlots.map((defaultSlot, index) => {
    const source = rawSlots?.[index] ?? {};
    const isUnlocked = typeof source.isUnlocked === "boolean" ? source.isUnlocked : defaultSlot.isUnlocked;
    const equippedSkillId =
      isUnlocked &&
      typeof source.equippedSkillId === "string" &&
      validIds.has(source.equippedSkillId) &&
      !seen.has(source.equippedSkillId)
        ? source.equippedSkillId
        : isUnlocked &&
            defaultSlot.equippedSkillId &&
            validIds.has(defaultSlot.equippedSkillId) &&
            !seen.has(defaultSlot.equippedSkillId)
          ? defaultSlot.equippedSkillId
          : null;

    if (equippedSkillId) {
      seen.add(equippedSkillId);
    }

    return {
      slotId: defaultSlot.slotId,
      isUnlocked,
      equippedSkillId: isUnlocked ? equippedSkillId : null
    };
  });
}

function findInventoryItem(profile, instanceId) {
  return profile.inventoryItems.find((item) => item.instanceId === instanceId) ?? null;
}

function findUnitSlot(profile, slotId) {
  return profile.unitSlots.find((slot) => slot.slotId === slotId) ?? null;
}

function syncEnemyRunToCampaign(enemyRun, campaignState) {
  const commanderProfileId = getCampaignCurrentCommanderProfileId(campaignState);
  return commanderProfileId
    ? {
        ...enemyRun,
        profileId: commanderProfileId
      }
    : enemyRun;
}

function createEnemyPlanningContextFromProfile(
  profile,
  missionStage = getProfileMissionStage(profile),
  options = {}
) {
  const currentRegion = getCampaignCurrentRegion(profile.campaignState);
  const regionDefinition = getCurrentCampaignRegionDefinition(profile.campaignState);
  const playerDefinitions = (profile.unitSlots ?? [])
    .filter((slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot))
    .map((slot) => {
      const definition = getPlayerUnitDefinition(getPlayerSlotDefinitionId(slot));
      return definition ? deriveUnitDefinition(definition, slot) : null;
    })
    .filter(Boolean);
  const includeEnemyDefinitions = options.includeEnemyDefinitions !== false;
  const enemyDefinitions = includeEnemyDefinitions
    ? (profile.enemyUnitSlots ?? [])
        .map((slot) => {
          const definition = getEnemyUnitDefinition(getEnemySlotDefinitionId(slot));
          return definition ? deriveUnitDefinition(definition, slot) : null;
        })
        .filter(Boolean)
    : [];

  const enemyCampMaxHp = getCampMaxHp(
    profile.enemyCampState,
    getRunBaseMaxHpBonus(profile.enemyRun)
  );

  return createEnemyPlanningContext({
    playerDefinitions,
    enemyDefinitions,
    missionStage,
    playerCampCurrentHp: profile.playerCampState?.currentHp ?? 0,
    playerCampMaxHp: getCampMaxHp(profile.playerCampState, getRunBaseMaxHpBonus(profile.playerRun)),
    playerCampBonuses: getCampBonuses(profile.playerCampState),
    enemyCampCurrentHp: enemyCampMaxHp,
    enemyCampMaxHp,
    enemyCampBonuses: getCampBonuses(profile.enemyCampState),
    playerCampBaseMaxHpBonus: getRunBaseMaxHpBonus(profile.playerRun),
    enemyCampBaseMaxHpBonus: getRunBaseMaxHpBonus(profile.enemyRun),
    regionDefinitionId: currentRegion?.regionDefinitionId ?? null,
    regionTheme: currentRegion?.theme ?? regionDefinition?.theme ?? "",
    regionTags: regionDefinition?.strategyTags ?? []
  });
}

function refreshEnemyEquippedSkill(profile, randomFn = steadyDecisionRandom) {
  const planningContext = createEnemyPlanningContextFromProfile(profile);
  const equippedActiveSkillId = chooseEnemyEquippedActiveSkill(
    profile.enemyRun,
    getResolvedActiveSkills(profile.enemyRun),
    planningContext,
    randomFn
  );
  const currentPlan = profile.enemyRegionalState?.currentPlan
    ? {
        ...profile.enemyRegionalState.currentPlan,
        activeSkillIds: Object.keys(profile.enemyRun?.activeSkillLevels ?? {}),
        passiveSkillIds: Object.keys(profile.enemyRun?.passiveSkillLevels ?? {}),
        equippedActiveSkillId
      }
    : undefined;

  return refreshEnemyRegionalAuditState({
    ...profile,
    enemyRun: {
      ...profile.enemyRun,
      equippedActiveSkillId
    }
  }, currentPlan ? { currentPlan } : {});
}

function applyBaseMaxHpBonusDelta(campState, previousBonus, nextBonus) {
  const previousState = sanitizeCampState(campState, previousBonus);
  const nextState = sanitizeCampState(previousState, nextBonus);
  const bonusDelta = Math.max(0, Number(nextBonus) - Number(previousBonus));
  return bonusDelta > 0 ? repairCampState(nextState, bonusDelta, nextBonus) : nextState;
}

function getPlayerCampHpGainFromLevels(levelsGained = 0) {
  return (
    Math.max(0, Number(levelsGained) || 0) *
    Math.max(0, Number(playerRunBalance.campHpPerLevelGain) || 0)
  );
}

function applyPlayerCampLevelGain(campState, playerRunState, levelsGained = 0) {
  const hpGain = getPlayerCampHpGainFromLevels(levelsGained);
  const baseMaxHpBonus = getRunBaseMaxHpBonus(playerRunState);
  if (hpGain <= 0) {
    return sanitizeCampState(campState, baseMaxHpBonus);
  }

  return repairCampState(campState, hpGain, baseMaxHpBonus);
}

function healPlayerCampToFull(campState, playerRunState) {
  const baseMaxHpBonus = getRunBaseMaxHpBonus(playerRunState);
  const nextCampState = sanitizeCampState(campState, baseMaxHpBonus);

  return {
    ...nextCampState,
    currentHp: getCampMaxHp(nextCampState, baseMaxHpBonus)
  };
}

function applyCampRepair(profile, faction, repairTarget = "single") {
  const campKey = faction === "enemy" ? "enemyCampState" : "playerCampState";
  const goldKey = faction === "enemy" ? "enemyGold" : "gold";
  const runState = faction === "enemy" ? profile.enemyRun : profile.playerRun;
  const baseMaxHpBonus = getRunBaseMaxHpBonus(runState);
  const safeCampState = sanitizeCampState(profile[campKey], baseMaxHpBonus);
  const repairQuote =
    typeof repairTarget === "string"
      ? getCampRepairQuote(safeCampState, repairTarget, baseMaxHpBonus)
      : {
          hpAmount: Math.max(
            0,
            Math.min(
              Math.ceil(Number(repairTarget) || 0),
              Math.max(0, getCampMaxHp(safeCampState, baseMaxHpBonus) - safeCampState.currentHp)
            )
          ),
          goldCost: getCampRepairCost(repairTarget, "full")
        };
  const repairAmount = repairQuote.hpAmount ?? 0;
  const repairCost = repairQuote.goldCost ?? 0;

  if (repairAmount <= 0 || repairCost <= 0 || (profile[goldKey] ?? 0) < repairCost) {
    return profile;
  }

  return {
    ...profile,
    [goldKey]: Math.max(0, (profile[goldKey] ?? 0) - repairCost),
    [campKey]: repairCampState(safeCampState, repairAmount, baseMaxHpBonus)
  };
}

function applyCampUpgrade(profile, faction, upgradeId) {
  const campKey = faction === "enemy" ? "enemyCampState" : "playerCampState";
  const goldKey = faction === "enemy" ? "enemyGold" : "gold";
  const runState = faction === "enemy" ? profile.enemyRun : profile.playerRun;
  const baseMaxHpBonus = getRunBaseMaxHpBonus(runState);
  const safeCampState = sanitizeCampState(profile[campKey], baseMaxHpBonus);
  const upgradeCost = getCampUpgradePurchaseCost(safeCampState, upgradeId);

  if (upgradeCost === null || (profile[goldKey] ?? 0) < upgradeCost) {
    return profile;
  }

  return {
    ...profile,
    [goldKey]: Math.max(0, (profile[goldKey] ?? 0) - upgradeCost),
    [campKey]: applyCampUpgradePurchase(safeCampState, upgradeId, baseMaxHpBonus)
  };
}

function createEnemyRegionalPlayerSnapshot(profile) {
  const unlockedUnitSlots = (profile.unitSlots ?? []).filter(
    (slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot)
  );
  const unlockedSkillCount = (profile.skillSlots ?? []).filter((slot) => slot.isUnlocked).length;

  return {
    playerRunLevel: Math.max(
      playerRunBalance.startingLevel,
      Number(profile.playerRun?.level) || playerRunBalance.startingLevel
    ),
    unlockedUnitCount: unlockedUnitSlots.length,
    unlockedSkillCount,
    highestUnitLevel: unlockedUnitSlots.reduce(
      (highest, slot) => Math.max(highest, Number(slot.level) || unitSlotBalance.startingRank),
      unitSlotBalance.startingRank
    ),
    averageUnitLevel:
      unlockedUnitSlots.length > 0
        ? unlockedUnitSlots.reduce(
            (sum, slot) => sum + (Number(slot.level) || unitSlotBalance.startingRank),
            0
          ) / unlockedUnitSlots.length
        : unitSlotBalance.startingRank
  };
}

// The opening battle should begin from true shared-base parity. The enemy can
// still seed hidden regional gold immediately, but it should not pre-spend that
// setup on reward drafts or camp planning until the first battle is resolved.
function isFreshRunOpeningBattle(profile) {
  const campaignState = profile?.campaignState;
  const currentRegion = getCampaignCurrentRegion(campaignState);
  const activeNodeId = campaignState?.pendingNode?.nodeId ?? campaignState?.currentNodeId ?? null;

  return Boolean(
    currentRegion &&
      (campaignState?.currentRegionIndex ?? 0) === 0 &&
      (campaignState?.globalNodeProgress ?? 0) === 0 &&
      (campaignState?.history?.length ?? 0) === 0 &&
      activeNodeId === currentRegion.entryNodeId
  );
}

// Regional respec planning is intentionally coarse and fair: it only looks at
// current region data plus visible player progression, then seeds a fresh
// commander doctrine for the new region without peeking at future nodes.
function createEnemyRegionalCommanderPlan(profile, owner) {
  const currentRegion = getCampaignCurrentRegion(profile.campaignState);
  const regionDefinition = getCurrentCampaignRegionDefinition(profile.campaignState);
  const commanderProfile = getEnemyAiProfile(owner.commanderProfileId);
  const regionPlanning = regionDefinition?.enemyPlanning ?? {};
  const commanderPlanning = commanderProfile?.regionalPlanning ?? {};
  const playerSnapshot = createEnemyRegionalPlayerSnapshot(profile);
  const regionIndex = currentRegion?.regionIndex ?? profile.campaignState?.currentRegionIndex ?? 0;
  const isOpeningBattleParity = isFreshRunOpeningBattle(profile);
  const maxRunLevelLead = Math.max(0, Number(enemyRegionalBalance.maxRunLevelLead) || 0);
  const baseTargetRunLevel = Math.max(
    playerRunBalance.startingLevel,
    playerSnapshot.playerRunLevel,
    playerRunBalance.startingLevel + regionIndex
  );
  const requestedRunLevel =
    baseTargetRunLevel +
    Math.trunc(Number(regionPlanning.runLevelOffset) || 0) +
    Math.trunc(Number(commanderPlanning.runLevelOffset) || 0);
  const targetRunLevel = Math.max(
    playerRunBalance.startingLevel,
    Math.min(baseTargetRunLevel + maxRunLevelLead, requestedRunLevel)
  );
  const baseStartingGold =
    (enemyRegionalBalance.startingGoldBase ?? 0) +
    regionIndex * (enemyRegionalBalance.startingGoldPerRegion ?? 0) +
    playerSnapshot.playerRunLevel * (enemyRegionalBalance.startingGoldPerPlayerLevel ?? 0) +
    playerSnapshot.unlockedUnitCount * (enemyRegionalBalance.startingGoldPerUnlockedUnitSlot ?? 0) +
    playerSnapshot.unlockedSkillCount * (enemyRegionalBalance.startingGoldPerUnlockedSkillSlot ?? 0);
  const startingGold = Math.max(
    0,
    Math.round(
      (baseStartingGold + (Number(regionPlanning.startingGoldFlat) || 0)) *
        (Number(regionPlanning.startingGoldMultiplier) || 1) *
        (Number(commanderPlanning.startingGoldMultiplier) || 1)
    )
  );
  const rewardDraftCount = Math.max(
    0,
    Math.floor(enemyRegionalBalance.rewardDraftBase ?? 0) +
      regionIndex * Math.floor(enemyRegionalBalance.rewardDraftPerRegion ?? 0) +
      Math.floor(
        Math.max(0, playerSnapshot.playerRunLevel - 1) /
          Math.max(1, enemyRegionalBalance.rewardDraftPerThreePlayerLevels ?? 1)
        ) +
      Math.trunc(Number(regionPlanning.rewardDraftBonus) || 0) +
      Math.trunc(Number(commanderPlanning.rewardDraftBonus) || 0)
  );
  const campPlanningPasses = Math.max(
    1,
    Math.floor(enemyRegionalBalance.campPlanningPassBase ?? 1) +
      regionIndex * Math.floor(enemyRegionalBalance.campPlanningPassPerRegion ?? 0) +
      Math.trunc(Number(regionPlanning.campPlanningPassBonus) || 0) +
      Math.trunc(Number(commanderPlanning.campPlanningPassBonus) || 0)
  );
  const setupRewardDraftCount = isOpeningBattleParity ? 0 : rewardDraftCount;
  const setupCampPlanningPasses = isOpeningBattleParity ? 0 : campPlanningPasses;
  const mirroredPlayerSlots = getEnemyMirroredPlayerSlots(profile.unitSlots);
  const buildPlan = enemyUnitDefinitions.map((definition, index) => ({
    slotId: `enemy-unit-slot-${index + 1}`,
    unitBaseDefinitionId: definition.sharedBaseDefinitionId ?? null,
    unitDefinitionId: definition.id,
    mirroredPlayerSlotId:
      mirroredPlayerSlots[index % Math.max(1, mirroredPlayerSlots.length)]?.slotId ?? null,
    buildRole: getPreferredEnemyBuildRole(definition, owner.commanderProfileId)
  }));

  return {
    regionRunId: owner.regionRunId,
    regionDefinitionId: currentRegion?.regionDefinitionId ?? null,
    regionName: currentRegion?.name ?? regionDefinition?.name ?? "Unknown Region",
    regionTheme: currentRegion?.theme ?? regionDefinition?.theme ?? "",
    regionTags: regionDefinition?.strategyTags ?? [],
    commanderProfileId: owner.commanderProfileId,
    commanderName: commanderProfile?.name ?? owner.commanderProfileId ?? "Unknown Commander",
    missionStage: getProfileMissionStage(profile),
    playerSnapshot,
    targetRunLevel,
    startingGold,
    rewardDraftCount: setupRewardDraftCount,
    campPlanningPasses: setupCampPlanningPasses,
    buildPlan,
    notes: [
      "Fresh regional respec seeded only from current region rules and visible player progress.",
      `Doctrine: ${commanderProfile?.description ?? "No commander notes."}`,
      isOpeningBattleParity
        ? "Opening-battle parity active: keep starter gear only until the first battle is resolved."
        : `Plan target: run level ${targetRunLevel}, gold ${startingGold}, reward drafts ${setupRewardDraftCount}.`
    ]
  };
}

function createEnemyRunForRegionalPlan(plan, profile, randomFn = steadyDecisionRandom) {
  let nextRun = {
    ...createDefaultEnemyRun(randomFn),
    profileId: plan.commanderProfileId,
    equippedActiveSkillId: null
  };

  const planningContext = createEnemyPlanningContextFromProfile(
    {
      ...profile,
      enemyRun: nextRun,
      enemyUnitSlots: [],
      enemyCampState: createDefaultCampState(getRunBaseMaxHpBonus(nextRun))
    },
    plan.missionStage,
    { includeEnemyDefinitions: false }
  );

  while ((nextRun.level ?? playerRunBalance.startingLevel) < plan.targetRunLevel) {
    const xpNeeded = Math.max(0, (nextRun.nextLevelXp ?? 0) - (nextRun.xp ?? 0));
    const levelResult = awardRunXp(nextRun, xpNeeded);
    nextRun = levelResult.runState;
    if (levelResult.levelsGained > 0) {
      nextRun = autoLevelEnemyRun(nextRun, levelResult.levelsGained, planningContext, randomFn);
    }
  }

  return {
    ...nextRun,
    equippedActiveSkillId: chooseEnemyEquippedActiveSkill(
      nextRun,
      getResolvedActiveSkills(nextRun),
      planningContext,
      randomFn
    )
  };
}

function syncEnemyRegionalBuildSlots(profile, randomFn = steadyDecisionRandom) {
  const owner = getEnemyRegionalOwner(profile.campaignState, profile.enemyRun);
  const planningContext = createEnemyPlanningContextFromProfile(
    profile,
    getProfileMissionStage(profile),
    { includeEnemyDefinitions: false }
  );
  const mirroredPlayerSlots = getEnemyMirroredPlayerSlots(profile.unitSlots);

  return {
    ...profile,
    enemyUnitSlots: (profile.enemyUnitSlots ?? []).map((slot, index) => {
      const definition = getEnemyUnitDefinition(getEnemySlotDefinitionId(slot));
      if (!definition) {
        return slot;
      }

      const sourceSlot =
        mirroredPlayerSlots.find((entry) => entry.slotId === slot.mirroredPlayerSlotId) ??
        mirroredPlayerSlots[index % Math.max(1, mirroredPlayerSlots.length)] ??
        null;
      const rebasedSlot =
        slot.regionRunId === owner.regionRunId && slot.commanderProfileId === owner.commanderProfileId
          ? {
              ...slot,
              unitBaseDefinitionId: definition.sharedBaseDefinitionId ?? slot.unitBaseDefinitionId ?? null,
              unitDefinitionId: definition.id,
              mirroredPlayerSlotId: sourceSlot?.slotId ?? null,
              buildRole: sanitizeEnemyBuildRole(
                slot.buildRole,
                definition,
                owner.commanderProfileId
              )
            }
          : {
              ...slot,
              unitBaseDefinitionId: definition.sharedBaseDefinitionId ?? null,
              unitDefinitionId: definition.id,
              regionRunId: owner.regionRunId,
              commanderProfileId: owner.commanderProfileId,
              mirroredPlayerSlotId: sourceSlot?.slotId ?? null,
              buildRole: getPreferredEnemyBuildRole(definition, owner.commanderProfileId),
              level: unitSlotBalance.startingRank,
              attributes: createDefaultSlotAttributes(),
              unitPassiveLevels: {}
            };
      return syncEnemyUnitSlotProgress(
        rebasedSlot,
        definition,
        sourceSlot,
        profile.enemyRun,
        planningContext,
        randomFn
      );
    })
  };
}

function applyEnemyCampManagementPass(profile, planningContext, randomFn = Math.random) {
  const result = chooseEnemyCampManagement(
    {
      enemyRun: profile.enemyRun,
      campState: profile.enemyCampState,
      gold: profile.enemyGold ?? 0
    },
    planningContext,
    randomFn
  );

  if (!result) {
    return {
      profile: refreshEnemyRegionalAuditState(profile),
      actions: []
    };
  }

  const nextProfile = refreshEnemyRegionalAuditState({
    ...profile,
    enemyGold: result.gold,
    enemyCampState: result.campState
  });

  return {
    profile: nextProfile,
    actions: result.actions ?? []
  };
}

function manageEnemyCamp(profile, planningContext, randomFn = Math.random) {
  return applyEnemyCampManagementPass(profile, planningContext, randomFn).profile;
}

function applyEnemyRewardDraft(profile, planningContext = null, randomFn = Math.random) {
  const rewardChoices = createItemChoiceSet(
    randomFn,
    3,
    getCampaignItemOfferContext(profile.campaignState)
  )
    .map((itemId) => getItemDefinition(itemId))
    .filter(Boolean);
  if (!rewardChoices.length) {
    return {
      profile: refreshEnemyRegionalAuditState(profile),
      assignment: null
    };
  }

  const resolvedPlanningContext = planningContext ?? createEnemyPlanningContextFromProfile(profile);
  const chosenReward = chooseEnemyRewardItem(
    profile,
    rewardChoices,
    resolvedPlanningContext,
    randomFn
  );
  if (!chosenReward?.itemDefinition || !chosenReward.assignment) {
    return {
      profile: refreshEnemyRegionalAuditState(profile),
      assignment: null
    };
  }

  const itemInstance = createItemInstance(chosenReward.itemDefinition.id, profile.nextItemInstanceId);

  const nextProfile = refreshEnemyRegionalAuditState({
    ...profile,
    nextItemInstanceId: profile.nextItemInstanceId + 1,
    enemyUnitSlots: profile.enemyUnitSlots.map((slot) => {
      if (slot.slotId !== chosenReward.assignment.slotId) {
        return slot;
      }

      return {
        ...slot,
        equipment: equipItemOnLoadout(
          slot.equipment,
          itemInstance,
          chosenReward.assignment.targetSlotKey
        ).loadout
      };
    })
  });

  return {
    profile: nextProfile,
    assignment: {
      itemId: chosenReward.itemDefinition.id,
      itemName: chosenReward.itemDefinition.name,
      slotId: chosenReward.assignment.slotId,
      targetSlotKey: chosenReward.assignment.targetSlotKey
    }
  };
}

function autoEquipEnemyReward(profile, randomFn = Math.random) {
  return applyEnemyRewardDraft(profile, null, randomFn).profile;
}

// A region change rebuilds the enemy from scratch for the new commander:
// fresh run upgrades, fresh camp plan, fresh hidden gold, and fresh slot builds.
function applyEnemyRegionalCommanderRespec(profile, randomFn = steadyDecisionRandom) {
  const owner = getEnemyRegionalOwner(profile.campaignState, profile.enemyRun);
  const previousRegionalState = sanitizeEnemyRegionalState(profile.enemyRegionalState);
  const nextPlan = createEnemyRegionalCommanderPlan(profile, owner);
  const nextEnemyRun = createEnemyRunForRegionalPlan(nextPlan, profile, randomFn);
  const nextItemState = { value: profile.nextItemInstanceId };
  const freshBuildSlots = createDefaultEnemyUnitSlots(
    nextItemState,
    profile.campaignState,
    nextEnemyRun,
    profile.unitSlots
  ).map((slot) => {
    const plannedSlot = nextPlan.buildPlan.find((entry) => entry.slotId === slot.slotId);
    return plannedSlot
      ? {
          ...slot,
          unitBaseDefinitionId: plannedSlot.unitBaseDefinitionId ?? slot.unitBaseDefinitionId,
          unitDefinitionId: plannedSlot.unitDefinitionId ?? slot.unitDefinitionId,
          mirroredPlayerSlotId: plannedSlot.mirroredPlayerSlotId,
          buildRole: plannedSlot.buildRole
        }
      : slot;
  });
  let nextProfile = {
    ...profile,
    enemyGold: nextPlan.startingGold,
    enemyRun: nextEnemyRun,
    enemyCampState: createDefaultCampState(getRunBaseMaxHpBonus(nextEnemyRun)),
    enemyUnitSlots: freshBuildSlots,
    nextItemInstanceId: nextItemState.value
  };

  nextProfile = syncEnemyRegionalBuildSlots(nextProfile, randomFn);

  const rewardAssignments = [];
  for (let index = 0; index < nextPlan.rewardDraftCount; index += 1) {
    const rewardResult = applyEnemyRewardDraft(
      nextProfile,
      createEnemyPlanningContextFromProfile(nextProfile, nextPlan.missionStage),
      randomFn
    );
    nextProfile = rewardResult.profile;
    if (rewardResult.assignment) {
      rewardAssignments.push(rewardResult.assignment);
    }
  }

  const campActions = [];
  for (let passIndex = 0; passIndex < nextPlan.campPlanningPasses; passIndex += 1) {
    const campResult = applyEnemyCampManagementPass(
      nextProfile,
      createEnemyPlanningContextFromProfile(nextProfile, nextPlan.missionStage),
      randomFn
    );
    nextProfile = campResult.profile;
    if (!campResult.actions.length) {
      break;
    }
    campActions.push(...campResult.actions);
  }

  nextProfile = refreshEnemyEquippedSkill(nextProfile, randomFn);

  const currentPlan = {
    ...nextPlan,
    activeSkillIds: Object.keys(nextProfile.enemyRun?.activeSkillLevels ?? {}),
    passiveSkillIds: Object.keys(nextProfile.enemyRun?.passiveSkillLevels ?? {}),
    equippedActiveSkillId: nextProfile.enemyRun?.equippedActiveSkillId ?? null,
    rewardAssignments,
    campActions,
    remainingGoldAfterSetup: Math.max(0, Number(nextProfile.enemyGold) || 0),
    buildPlan: summarizeEnemyRegionalBuildSlots(nextProfile.enemyUnitSlots)
  };
  const lastTransition = {
    fromRegionRunId: previousRegionalState?.currentRegionRunId ?? null,
    fromCommanderProfileId: previousRegionalState?.commanderProfileId ?? null,
    toRegionRunId: owner.regionRunId,
    toCommanderProfileId: owner.commanderProfileId,
    missionStage: nextPlan.missionStage,
    regionDefinitionId: nextPlan.regionDefinitionId
  };

  return refreshEnemyRegionalAuditState(
    {
      ...nextProfile,
      enemyRegionalState: previousRegionalState
    },
    {
      currentPlan,
      lastTransition,
      incrementRespecCount: true
    }
  );
}

function syncEnemyRegionalBuildState(profile, randomFn = steadyDecisionRandom) {
  const normalizedProfile = {
    ...profile,
    enemyRun: syncEnemyRunToCampaign(profile.enemyRun, profile.campaignState),
    enemyRegionalState: sanitizeEnemyRegionalState(profile.enemyRegionalState)
  };
  const owner = getEnemyRegionalOwner(normalizedProfile.campaignState, normalizedProfile.enemyRun);
  const stateMatchesOwner = getEnemyRegionalStateMatchesOwner(
    normalizedProfile.enemyRegionalState,
    owner
  );
  const topLevelMatchesOwner =
    normalizedProfile.enemyRun?.profileId === owner.commanderProfileId &&
    doEnemySlotsMatchOwner(normalizedProfile.enemyUnitSlots, owner);

  if (!stateMatchesOwner && !topLevelMatchesOwner) {
    return applyEnemyRegionalCommanderRespec(normalizedProfile, randomFn);
  }

  const nextProfile = syncEnemyRegionalBuildSlots(normalizedProfile, randomFn);
  return refreshEnemyRegionalAuditState(nextProfile);
}

export function createDefaultProfile(playerUnitBases, _playerSkills) {
  const nextItemState = { value: 1 };
  const playerRun = createDefaultPlayerRun();
  const campaignState = createDefaultCampaignState();
  const enemyRun = syncEnemyRunToCampaign(createDefaultEnemyRun(), campaignState);
  const playerCampState = createDefaultCampState(getRunBaseMaxHpBonus(playerRun));
  const enemyCampState = createDefaultCampState(getRunBaseMaxHpBonus(enemyRun));
  const unitSlots = createDefaultUnitSlots(playerUnitBases, nextItemState);
  const profile = {
    hasActiveRun: false,
    wins: 0,
    losses: 0,
    gold: 0,
    enemyGold: 0,
    playerRun,
    enemyRun,
    campaignState,
    playerCampState,
    enemyCampState,
    unitSlots,
    enemyRegionalState: null,
    enemyUnitSlots: [],
    skillSlots: createDefaultSkillSlots(Object.keys(playerRun.activeSkillLevels)[0] ?? null),
    inventoryItems: [],
    marketOfferItemIds: [],
    pendingItemChoices: [],
    pendingRewardSummaries: [],
    nextItemInstanceId: nextItemState.value
  };

  return applyEnemyRegionalCommanderRespec(profile, steadyDecisionRandom);
}

export function loadProfile(playerUnitBases, playerSkills) {
  const fallback = createDefaultProfile(playerUnitBases, playerSkills);

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw);
    const legacyOwnedSkillIds = Array.isArray(parsed.skillSlots)
      ? parsed.skillSlots
          .map((slot) => (typeof slot?.equippedSkillId === "string" ? slot.equippedSkillId : null))
          .filter(Boolean)
      : [];
    const playerRunFallback =
      legacyOwnedSkillIds.length > 0
        ? {
            ...fallback.playerRun,
            activeSkillLevels: Object.fromEntries(legacyOwnedSkillIds.map((skillId) => [skillId, 1]))
          }
        : fallback.playerRun;
    const playerRun = sanitizePlayerRun(parsed.playerRun, playerRunFallback);
    const campaignState = sanitizeCampaignState(parsed.campaignState);
    const enemyRun = syncEnemyRunToCampaign(
      sanitizeEnemyRun(parsed.enemyRun, fallback.enemyRun),
      campaignState
    );
    const scanInstances = [
      ...(sanitizeInventory(parsed.inventoryItems) ?? []),
      ...(Array.isArray(parsed.unitSlots)
        ? parsed.unitSlots.flatMap((slot) => Object.values(slot?.equipment ?? {}).filter(Boolean))
        : []),
      ...(Array.isArray(parsed.enemyUnitSlots)
        ? parsed.enemyUnitSlots.flatMap((slot) => Object.values(slot?.equipment ?? {}).filter(Boolean))
        : [])
    ];
    const maxItemIndex = scanInstances.reduce((highest, entry) => {
      const index = parseItemInstanceIndex(entry?.instanceId);
      return Math.max(highest, index);
    }, 0);
    const nextItemState = {
      value: Math.max(1, Number(parsed.nextItemInstanceId) || 0, maxItemIndex + 1)
    };

    const pendingItemChoices = sanitizeItemChoiceSets(
      parsed.pendingItemChoices,
      getCampaignItemOfferContext(campaignState)
    );
    const playerCampState = sanitizeCampState(
      parsed.playerCampState ?? parsed.playerCamp,
      getRunBaseMaxHpBonus(playerRun)
    );
    const enemyCampState = sanitizeCampState(
      {
        ...(parsed.enemyCampState ?? parsed.enemyCamp),
        currentHp: undefined
      },
      getRunBaseMaxHpBonus(enemyRun)
    );

    const unitSlots = sanitizeUnitSlots(parsed.unitSlots, playerUnitBases, nextItemState);
    const partialProfile = {
      wins: Math.max(0, Number(parsed.wins) || 0),
      losses: Math.max(0, Number(parsed.losses) || 0),
      gold: Math.max(0, Number(parsed.gold) || 0),
      enemyGold: Math.max(0, Number(parsed.enemyGold) || 0),
      playerRun,
      enemyRun,
      campaignState,
      playerCampState,
      enemyCampState,
      unitSlots,
      enemyRegionalState: sanitizeEnemyRegionalState(parsed.enemyRegionalState),
      enemyUnitSlots: sanitizeEnemyUnitSlots(
        parsed.enemyUnitSlots,
        nextItemState,
        campaignState,
        enemyRun,
        unitSlots,
        steadyDecisionRandom
      ),
      skillSlots: sanitizeSkillSlots(parsed.skillSlots, fallback, Object.keys(playerRun.activeSkillLevels)),
      inventoryItems: sanitizeInventory(parsed.inventoryItems),
      marketOfferItemIds: [],
      pendingItemChoices,
      pendingRewardSummaries: sanitizePendingRewardSummaries(
        parsed.pendingRewardSummaries,
        pendingItemChoices.length
      ),
      nextItemInstanceId: nextItemState.value
    };
    const sanitizedProfile = {
      ...partialProfile,
      marketOfferItemIds: sanitizeMarketOfferItemIds(
        parsed.marketOfferItemIds,
        steadyDecisionRandom,
        createItemOfferContext(partialProfile)
      )
    };
    const normalizedProfile = refreshEnemyEquippedSkill(
      syncEnemyRegionalBuildState(sanitizedProfile, steadyDecisionRandom),
      steadyDecisionRandom
    );

    return {
      ...normalizedProfile,
      hasActiveRun: detectActiveRun(normalizedProfile, fallback)
    };
  } catch {
    return fallback;
  }
}

export function saveProfile(profile) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore persistence failures so the prototype stays playable.
  }
}

export function resetProfile(playerUnitBases, playerSkills) {
  const profile = createDefaultProfile(playerUnitBases, playerSkills);
  saveProfile(profile);
  return profile;
}

export function setRunActive(profile, isActive) {
  return {
    ...profile,
    hasActiveRun: Boolean(isActive)
  };
}

export function getProfileMissionStage(profile) {
  return profile?.campaignState ? getCampaignMissionStage(profile.campaignState) : (profile?.wins ?? 0) + 1;
}

export function selectCampaignNode(profile, nodeId) {
  return {
    ...profile,
    campaignState: selectCampaignNodeInState(profile.campaignState, nodeId)
  };
}

export function clearPendingCampaignNode(profile) {
  return {
    ...profile,
    campaignState: clearPendingCampaignNodeInState(profile.campaignState)
  };
}

export function setCampaignPendingNodeMode(profile, mode = "service", note = "") {
  return {
    ...profile,
    campaignState: setCampaignPendingNodeModeInState(profile.campaignState, mode, note)
  };
}

export function completePendingCampaignNode(profile, historyEntry = {}, randomFn = Math.random) {
  const nextCampaignState = completePendingCampaignNodeInState(profile.campaignState, historyEntry);
  const nextCommanderId = getCampaignCurrentCommanderProfileId(nextCampaignState);
  let nextProfile = {
    ...profile,
    campaignState: nextCampaignState,
    enemyRun: nextCommanderId
      ? {
          ...profile.enemyRun,
          profileId: nextCommanderId
        }
      : profile.enemyRun
  };
  nextProfile = refreshEnemyEquippedSkill(syncEnemyRegionalBuildState(nextProfile, randomFn), randomFn);

  return nextProfile;
}

export function awardUnitSlotXp(
  profile,
  activeSlotIds,
  amount = unitSlotBalance.xpPerVictory,
  randomFn = Math.random
) {
  const slotIds = new Set(activeSlotIds);
  const nextProfile = {
    ...profile,
    unitSlots: profile.unitSlots.map((slot) => {
      if (!slotIds.has(slot.slotId)) {
        return slot;
      }

      let level = slot.level;
      const previousLevel = slot.level;
      let xp = slot.xp + amount;
      let nextLevelXp = slot.nextLevelXp;
      let unspentAttributePoints = slot.unspentAttributePoints ?? 0;

      while (xp >= nextLevelXp) {
        xp -= nextLevelXp;
        level += 1;
        nextLevelXp += unitSlotBalance.nextRankXpGrowth;
        unspentAttributePoints += unitSlotBalance.attributePointsPerRank;
      }

      const definition = getPlayerUnitDefinition(getPlayerSlotDefinitionId(slot));
      const passiveChoiceCount =
        Math.floor((level - 1) / unitSlotBalance.passiveChoiceEveryRanks) -
        Math.floor((previousLevel - 1) / unitSlotBalance.passiveChoiceEveryRanks);
      let nextSlot = {
        ...slot,
        level,
        xp,
        nextLevelXp,
        unspentAttributePoints
      };

      if (definition && passiveChoiceCount > 0) {
        nextSlot = enqueueUnitPassiveChoices(nextSlot, definition, passiveChoiceCount, randomFn);
      }

      return nextSlot;
    })
  };

  return syncEnemyRegionalBuildState(nextProfile, randomFn);
}

export function awardPlayerVictoryProgress(
  profile,
  battleSummary = {},
  missionStage = getProfileMissionStage(profile),
  randomFn = Math.random,
  options = {}
) {
  const enemyPlanningContext = createEnemyPlanningContextFromProfile(profile, missionStage);
  let rewardSummary = computeVictoryGoldBreakdown({
    missionStage,
    enemyUnitsKilled: battleSummary.enemyUnitsKilled,
    sparedResources: battleSummary.resourceRemaining,
    rareKillGold: battleSummary.rareKillGold
  });
  const enemyRewardSummary = computeVictoryGoldBreakdown({
    missionStage,
    enemyUnitsKilled: battleSummary.playerUnitsLost,
    sparedResources: battleSummary.enemyResourceRemaining,
    rareKillGold: battleSummary.enemyRareKillGold
  });
  const playerResult = awardRunXp(profile.playerRun, playerRunBalance.xpPerVictory);
  let playerRun = playerResult.runState;
  let totalPlayerLevelsGained = playerResult.levelsGained;
  if (playerResult.levelsGained > 0) {
    playerRun = enqueuePlayerChoices(playerRun, playerResult.levelsGained, randomFn);
  }
  const regionCompletionBonus = options.regionCompletionReward ?? null;
  if (regionCompletionBonus?.playerRunXp > 0) {
    const regionXpResult = awardRunXp(playerRun, regionCompletionBonus.playerRunXp);
    playerRun = regionXpResult.runState;
    totalPlayerLevelsGained += regionXpResult.levelsGained;
    if (regionXpResult.levelsGained > 0) {
      playerRun = enqueuePlayerChoices(playerRun, regionXpResult.levelsGained, randomFn);
    }
  }
  if (regionCompletionBonus) {
    rewardSummary = sanitizeRewardSummary({
      ...rewardSummary,
      regionCompletionBonus
    });
  }

  const previousEnemyBaseMaxHpBonus = getRunBaseMaxHpBonus(profile.enemyRun);
  const enemyResult = awardRunXp(profile.enemyRun, playerRunBalance.xpPerVictory);
  let enemyRun = {
    ...enemyResult.runState,
    equippedActiveSkillId: null
  };
  if (enemyResult.levelsGained > 0) {
    enemyRun = autoLevelEnemyRun(enemyRun, enemyResult.levelsGained, enemyPlanningContext, randomFn);
  }

  const playerCampBaseMaxHpBonus = getRunBaseMaxHpBonus(playerRun);
  const enemyCampBaseMaxHpBonus = getRunBaseMaxHpBonus(enemyRun);
  const playerCampState = applyBetweenBattleAutoRepair(
    sanitizeCampState(
      {
        ...profile.playerCampState,
        currentHp: battleSummary.playerCampHp ?? profile.playerCampState?.currentHp
      },
      playerCampBaseMaxHpBonus
    ),
    playerCampBaseMaxHpBonus
  );
  const leveledPlayerCampState = applyPlayerCampLevelGain(
    playerCampState,
    playerRun,
    totalPlayerLevelsGained
  );
  const enemyCampState = sanitizeCampState(
    applyBaseMaxHpBonusDelta(
      {
        ...profile.enemyCampState,
        currentHp: undefined
      },
      previousEnemyBaseMaxHpBonus,
      enemyCampBaseMaxHpBonus
    ),
    enemyCampBaseMaxHpBonus
  );
  const nextPlayerCampState =
    regionCompletionBonus?.healCampToFull
      ? healPlayerCampToFull(leveledPlayerCampState, playerRun)
      : leveledPlayerCampState;

  let nextProfile = {
    ...profile,
    gold: (profile.gold ?? 0) + rewardSummary.total,
    enemyGold: (profile.enemyGold ?? 0) + enemyRewardSummary.total,
    playerRun,
    enemyRun,
    playerCampState: nextPlayerCampState,
    enemyCampState,
    pendingItemChoices: [
      ...(profile.pendingItemChoices ?? []),
      createItemChoiceSet(randomFn, 3, createItemOfferContext(profile))
    ],
    pendingRewardSummaries: [...(profile.pendingRewardSummaries ?? []), rewardSummary]
  };
  if (regionCompletionBonus?.unitSlotXp > 0) {
    const targetSlotIds = nextProfile.unitSlots
      .filter((slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot))
      .map((slot) => slot.slotId);
    if (targetSlotIds.length > 0) {
      nextProfile = awardUnitSlotXp(nextProfile, targetSlotIds, regionCompletionBonus.unitSlotXp, randomFn);
    }
  }
  nextProfile = syncEnemyRegionalBuildState(nextProfile, randomFn);
  nextProfile = autoEquipEnemyReward(nextProfile, randomFn);
  nextProfile = manageEnemyCamp(
    nextProfile,
    createEnemyPlanningContextFromProfile(nextProfile, missionStage),
    randomFn
  );
  nextProfile = refreshEnemyEquippedSkill(nextProfile, randomFn);

  return {
    profile: nextProfile,
    rewardSummary
  };
}

export function applyPlayerRunChoice(profile, choice) {
  const previousBaseMaxHpBonus = getRunBaseMaxHpBonus(profile.playerRun);
  const playerRun = applyPlayerChoice(profile.playerRun, choice);
  const nextBaseMaxHpBonus = getRunBaseMaxHpBonus(playerRun);

  return {
    ...profile,
    playerRun,
    playerCampState: applyBaseMaxHpBonusDelta(
      profile.playerCampState,
      previousBaseMaxHpBonus,
      nextBaseMaxHpBonus
    )
  };
}

export function applyUnitPassiveChoiceToProfile(profile, slotId, choice) {
  return {
    ...profile,
    unitSlots: profile.unitSlots.map((slot) => {
      if (slot.slotId !== slotId || !getPlayerSlotDefinitionId(slot)) {
        return slot;
      }

      const definition = getPlayerUnitDefinition(getPlayerSlotDefinitionId(slot));
      return definition ? applyUnitPassiveChoice(slot, definition, choice) : slot;
    })
  };
}

export function claimPlayerRunGoldChoice(profile, amount = playerRunBalance.upgradeChoiceGoldReward) {
  if (!profile.playerRun.pendingChoices?.[0]?.length) {
    return profile;
  }

  return {
    ...profile,
    gold: (profile.gold ?? 0) + Math.max(0, Number(amount) || 0),
    playerRun: {
      ...profile.playerRun,
      pendingChoices: (profile.playerRun.pendingChoices ?? []).slice(1)
    }
  };
}

export function claimUnitPassiveAttributeChoice(
  profile,
  slotId,
  amount = unitSlotBalance.passiveChoiceAttributePointReward
) {
  return {
    ...profile,
    unitSlots: profile.unitSlots.map((slot) => {
      if (slot.slotId !== slotId || (slot.pendingPassiveChoices?.[0]?.length ?? 0) <= 0) {
        return slot;
      }

      return {
        ...slot,
        unspentAttributePoints: (slot.unspentAttributePoints ?? 0) + Math.max(0, Number(amount) || 0),
        pendingPassiveChoices: (slot.pendingPassiveChoices ?? []).slice(1)
      };
    })
  };
}

export function claimPendingItemChoice(profile, itemId) {
  if (!(profile.pendingItemChoices?.[0] ?? []).includes(itemId)) {
    return profile;
  }

  const nextItem = createItemInstance(itemId, profile.nextItemInstanceId);
  return {
    ...profile,
    inventoryItems: [...profile.inventoryItems, nextItem],
    pendingItemChoices: (profile.pendingItemChoices ?? []).slice(1),
    pendingRewardSummaries: (profile.pendingRewardSummaries ?? []).slice(1),
    nextItemInstanceId: profile.nextItemInstanceId + 1
  };
}

export function restockMarketOffers(profile, randomFn = Math.random) {
  return {
    ...profile,
    marketOfferItemIds: createMarketOfferSet(randomFn, createItemOfferContext(profile))
  };
}

export function buyMarketItem(profile, itemId, randomFn = Math.random) {
  const itemDefinition = getItemDefinition(itemId);
  const marketPrice = getItemMarketPrice(itemDefinition);
  if (
    !itemDefinition ||
    !(profile.marketOfferItemIds ?? []).includes(itemId) ||
    marketPrice <= 0 ||
    (profile.gold ?? 0) < marketPrice
  ) {
    return profile;
  }

  const nextItem = createItemInstance(itemId, profile.nextItemInstanceId);
  const remainingOffers = (profile.marketOfferItemIds ?? []).filter((entryId) => entryId !== itemId);

  return {
    ...profile,
    gold: profile.gold - marketPrice,
    inventoryItems: [...profile.inventoryItems, nextItem],
    marketOfferItemIds: remainingOffers,
    nextItemInstanceId: profile.nextItemInstanceId + 1
  };
}

export function buyPlayerCampUpgrade(profile, upgradeId) {
  return applyCampUpgrade(profile, "player", upgradeId);
}

export function repairPlayerCamp(profile, hpAmount) {
  return applyCampRepair(profile, "player", hpAmount);
}

export function buyTrainingAttributePoint(profile, slotId, attributeKey, goldCost) {
  const slot = findUnitSlot(profile, slotId);
  const numericCost = Math.max(0, Math.ceil(Number(goldCost) || 0));
  if (
    !slot ||
    !slot.isUnlocked ||
    !getPlayerSlotDefinitionId(slot) ||
    !(attributeKey in createDefaultSlotAttributes()) ||
    numericCost <= 0 ||
    (profile.gold ?? 0) < numericCost
  ) {
    return profile;
  }

  const nextAttributes = sanitizeSlotAttributes(slot.attributes);
  nextAttributes[attributeKey] += 1;

  return {
    ...profile,
    gold: (profile.gold ?? 0) - numericCost,
    unitSlots: profile.unitSlots.map((entry) =>
      entry.slotId === slotId
        ? {
            ...entry,
            attributes: nextAttributes
          }
        : entry
    )
  };
}

export function applyCampaignEffectsWithResult(profile, effects = {}, randomFn = Math.random) {
  let nextProfile = profile;
  let playerLevelsGained = 0;
  const numericGoldDelta = Math.trunc(Number(effects.goldDelta) || 0);
  const result = {
    goldDelta: numericGoldDelta,
    campHpDelta: 0,
    playerRunXp: 0,
    unitSlotXp: 0,
    awardedItems: []
  };
  if (numericGoldDelta !== 0) {
    nextProfile = {
      ...nextProfile,
      gold: Math.max(0, (nextProfile.gold ?? 0) + numericGoldDelta)
    };
  }

  const playerRunXp = Math.max(0, Number(effects.playerRunXp) || 0);
  result.playerRunXp = playerRunXp;
  if (playerRunXp > 0) {
    const playerResult = awardRunXp(nextProfile.playerRun, playerRunXp);
    let playerRun = playerResult.runState;
    playerLevelsGained += playerResult.levelsGained;
    if (playerResult.levelsGained > 0) {
      playerRun = enqueuePlayerChoices(playerRun, playerResult.levelsGained, randomFn);
    }
    nextProfile = {
      ...nextProfile,
      playerRun
    };
  }

  const campHpDelta = Math.trunc(Number(effects.campHpDelta) || 0);
  result.campHpDelta = campHpDelta;
  if (campHpDelta !== 0) {
    const baseMaxHpBonus = getRunBaseMaxHpBonus(nextProfile.playerRun);
    const campState = sanitizeCampState(nextProfile.playerCampState, baseMaxHpBonus);
    const maxHp = getCampMaxHp(campState, baseMaxHpBonus);
    const minHp = campHpDelta < 0 ? 1 : 0;
    nextProfile = {
      ...nextProfile,
      playerCampState: {
        ...campState,
        currentHp: Math.max(minHp, Math.min(maxHp, campState.currentHp + campHpDelta))
      }
    };
  }

  const unitSlotXp = Math.max(0, Number(effects.unitSlotXp) || 0);
  result.unitSlotXp = unitSlotXp;
  if (unitSlotXp > 0) {
    const targetSlotIds =
      effects.unitSlotTarget === "all-unlocked"
        ? nextProfile.unitSlots
            .filter((slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot))
            .map((slot) => slot.slotId)
        : typeof effects.unitSlotTarget === "string"
          ? [effects.unitSlotTarget]
          : [];
    if (targetSlotIds.length > 0) {
      nextProfile = awardUnitSlotXp(nextProfile, targetSlotIds, unitSlotXp, randomFn);
    }
  }

  const randomItemCount = Math.max(0, Math.floor(Number(effects.randomItemCount) || 0));
  if (randomItemCount > 0) {
    const itemIds = createItemChoiceSet(randomFn, randomItemCount, createItemOfferContext(nextProfile));
    result.awardedItems = itemIds
      .map((itemId) => getItemDefinition(itemId)?.name ?? itemId)
      .filter(Boolean);
    let nextItemInstanceId = nextProfile.nextItemInstanceId;
    const nextItems = itemIds.map((itemId) => {
      const itemInstance = createItemInstance(itemId, nextItemInstanceId);
      nextItemInstanceId += 1;
      return itemInstance;
    });
    nextProfile = {
      ...nextProfile,
      inventoryItems: [...nextProfile.inventoryItems, ...nextItems],
      nextItemInstanceId
    };
  }

  if (playerLevelsGained > 0) {
    nextProfile = {
      ...nextProfile,
      playerCampState: applyPlayerCampLevelGain(
        nextProfile.playerCampState,
        nextProfile.playerRun,
        playerLevelsGained
      )
    };
  }

  return {
    profile: syncEnemyRegionalBuildState(nextProfile, randomFn),
    result
  };
}

export function applyCampaignEffects(profile, effects = {}, randomFn = Math.random) {
  return applyCampaignEffectsWithResult(profile, effects, randomFn).profile;
}

export function sellInventoryItem(profile, instanceId) {
  const itemInstance = findInventoryItem(profile, instanceId);
  const itemDefinition = getItemDefinitionFromInstance(itemInstance);
  const sellPrice = getItemSellPrice(itemDefinition);
  if (!itemInstance || !itemDefinition || sellPrice <= 0) {
    return profile;
  }

  return {
    ...profile,
    gold: (profile.gold ?? 0) + sellPrice,
    inventoryItems: profile.inventoryItems.filter((entry) => entry.instanceId !== instanceId)
  };
}

export function unlockUnitSlot(profile, slotId, randomFn = Math.random) {
  const nextLockedSlot = profile.unitSlots.find((slot) => !slot.isUnlocked) ?? null;
  const unlockedCount = profile.unitSlots.filter((slot) => slot.isUnlocked).length;
  const unlockCost = getNextUnitSlotUnlockCost(unlockedCount);
  if (!nextLockedSlot || nextLockedSlot.slotId !== slotId || unlockCost === null) {
    return profile;
  }

  if ((profile.gold ?? 0) < unlockCost) {
    return profile;
  }

  const grantedUnit = pickRandom(playerUnitBaseDefinitions, randomFn) ?? null;
  if (!grantedUnit) {
    return profile;
  }

  const nextItemState = { value: profile.nextItemInstanceId };
  const catchupSlotState = createUnlockedSlotCatchupState(
    profile,
    grantedUnit.id,
    nextItemState,
    randomFn
  );

  const nextProfile = {
    ...profile,
    gold: profile.gold - unlockCost,
    nextItemInstanceId: nextItemState.value,
    unitSlots: profile.unitSlots.map((slot) =>
      slot.slotId === slotId
        ? {
            ...slot,
            isUnlocked: true,
            unitBaseDefinitionId: grantedUnit.id,
            unitDefinitionId: grantedUnit.id,
            ...catchupSlotState
          }
        : slot
    )
  };

  return syncEnemyRegionalBuildState(nextProfile, randomFn);
}

export function unlockSkillSlot(profile, slotId) {
  const nextLockedSlot = profile.skillSlots.find((slot) => !slot.isUnlocked) ?? null;
  const unlockedCount = profile.skillSlots.filter((slot) => slot.isUnlocked).length;
  const unlockCost = getNextSkillSlotUnlockCost(unlockedCount);
  if (!nextLockedSlot || nextLockedSlot.slotId !== slotId || unlockCost === null) {
    return profile;
  }

  if ((profile.gold ?? 0) < unlockCost) {
    return profile;
  }

  return {
    ...profile,
    gold: profile.gold - unlockCost,
    skillSlots: profile.skillSlots.map((slot) =>
      slot.slotId === slotId
        ? {
            ...slot,
            isUnlocked: true
          }
        : slot
    )
  };
}

export function equipInventoryItemToUnit(profile, slotId, instanceId, equipmentSlotKey = null) {
  const slot = findUnitSlot(profile, slotId);
  const itemInstance = findInventoryItem(profile, instanceId);
  const itemDefinition = getItemDefinition(itemInstance?.itemId);
  if (
    !slot ||
    !itemInstance ||
    !itemDefinition ||
    !canEquipItemOnLoadout(slot.equipment, itemDefinition, equipmentSlotKey)
  ) {
    return profile;
  }

  const { loadout, returnedItems } = equipItemOnLoadout(
    slot.equipment,
    itemInstance,
    equipmentSlotKey
  );
  const nextInventory = profile.inventoryItems
    .filter((entry) => entry.instanceId !== instanceId)
    .concat(returnedItems);

  return {
    ...profile,
    inventoryItems: nextInventory,
    unitSlots: profile.unitSlots.map((entry) =>
      entry.slotId === slotId
        ? {
            ...entry,
            equipment: loadout
          }
        : entry
    )
  };
}

export function moveEquippedUnitItem(profile, slotId, fromSlotKey, targetSlotKey = null) {
  const slot = findUnitSlot(profile, slotId);
  const itemInstance = slot?.equipment?.[fromSlotKey] ?? null;
  const itemDefinition = getItemDefinitionFromInstance(itemInstance);
  if (!slot || !itemInstance || !itemDefinition) {
    return profile;
  }

  if (targetSlotKey === fromSlotKey) {
    return profile;
  }

  const { loadout: unequippedLoadout } = unequipItemFromLoadout(slot.equipment, fromSlotKey);
  if (!targetSlotKey) {
    return {
      ...profile,
      inventoryItems: [...profile.inventoryItems, itemInstance],
      unitSlots: profile.unitSlots.map((entry) =>
        entry.slotId === slotId
          ? {
              ...entry,
              equipment: unequippedLoadout
            }
          : entry
      )
    };
  }

  if (!canEquipItemOnLoadout(unequippedLoadout, itemDefinition, targetSlotKey)) {
    return profile;
  }

  const { loadout, returnedItems } = equipItemOnLoadout(
    unequippedLoadout,
    itemInstance,
    targetSlotKey
  );

  return {
    ...profile,
    inventoryItems: [...profile.inventoryItems, ...returnedItems],
    unitSlots: profile.unitSlots.map((entry) =>
      entry.slotId === slotId
        ? {
            ...entry,
            equipment: loadout
          }
        : entry
    )
  };
}

export function unequipUnitItemToInventory(profile, slotId, equipmentSlotKey) {
  const slot = findUnitSlot(profile, slotId);
  if (!slot) {
    return profile;
  }

  const { loadout, itemInstance } = unequipItemFromLoadout(slot.equipment, equipmentSlotKey);
  if (!itemInstance) {
    return profile;
  }

  return {
    ...profile,
    inventoryItems: [...profile.inventoryItems, itemInstance],
    unitSlots: profile.unitSlots.map((entry) =>
      entry.slotId === slotId
        ? {
            ...entry,
            equipment: loadout
          }
        : entry
    )
  };
}

export function debugLevelUpPlayer(profile, randomFn = Math.random) {
  const xpToNextLevel = Math.max(0, profile.playerRun.nextLevelXp - profile.playerRun.xp);
  const playerResult = awardRunXp(profile.playerRun, xpToNextLevel);
  let playerRun = playerResult.runState;
  if (playerResult.levelsGained > 0) {
    playerRun = enqueuePlayerChoices(playerRun, playerResult.levelsGained, randomFn);
  }

  return {
    ...profile,
    playerRun,
    playerCampState: applyPlayerCampLevelGain(
      profile.playerCampState,
      playerRun,
      playerResult.levelsGained
    )
  };
}

export function debugLevelUpUnits(profile, randomFn = Math.random) {
  const nextProfile = {
    ...profile,
    unitSlots: profile.unitSlots.map((slot) => {
      if (!slot.isUnlocked || !getPlayerSlotDefinitionId(slot)) {
        return slot;
      }

      const definition = getPlayerUnitDefinition(getPlayerSlotDefinitionId(slot));
      if (!definition) {
        return slot;
      }

      const nextLevel = slot.level + 1;
      let nextSlot = {
        ...slot,
        level: nextLevel,
        xp: unitSlotBalance.startingXp,
        nextLevelXp: slot.nextLevelXp + unitSlotBalance.nextRankXpGrowth,
        unspentAttributePoints:
          (slot.unspentAttributePoints ?? 0) + unitSlotBalance.attributePointsPerRank
      };

      const passiveChoiceCount =
        Math.floor((nextLevel - 1) / unitSlotBalance.passiveChoiceEveryRanks) -
        Math.floor((slot.level - 1) / unitSlotBalance.passiveChoiceEveryRanks);
      if (passiveChoiceCount > 0) {
        nextSlot = enqueueUnitPassiveChoices(nextSlot, definition, passiveChoiceCount, randomFn);
      }

      return nextSlot;
    })
  };

  return syncEnemyRegionalBuildState(nextProfile, randomFn);
}

export function spendUnitAttributePoint(profile, slotId, attributeKey) {
  return {
    ...profile,
    unitSlots: profile.unitSlots.map((slot) => {
      if (slot.slotId !== slotId || !slot.isUnlocked || !getPlayerSlotDefinitionId(slot)) {
        return slot;
      }

      if ((slot.unspentAttributePoints ?? 0) <= 0) {
        return slot;
      }

      if (!(attributeKey in createDefaultSlotAttributes())) {
        return slot;
      }

      const nextAttributes = sanitizeSlotAttributes(slot.attributes);
      nextAttributes[attributeKey] += 1;

      return {
        ...slot,
        unspentAttributePoints: slot.unspentAttributePoints - 1,
        attributes: nextAttributes
      };
    })
  };
}

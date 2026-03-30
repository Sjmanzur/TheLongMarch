import { baseDefinitions } from "../data/baseDefinitions.js";
import {
  campaignHarnessBalance,
  playerRunBalance,
  unitSlotBalance
} from "../data/gameConfig.js";
import { createMatchRulesForMissionStage } from "../data/matchRules.js";
import { getNextSkillSlotUnlockCost, getNextUnitSlotUnlockCost } from "../data/campEconomy.js";
import { getCampaignEventDefinition, getCampaignRandomOutcomeDefinition } from "../data/campaignEventDefinitions.js";
import { campUpgradeDefinitions, resolveCampUpgradeDefinition } from "../data/campUpgrades.js";
import { getPlayerUnitBaseDefinition, playerUnitBaseDefinitions } from "../data/unitDefinitions.js";
import {
  applyCampaignEffectsWithResult,
  applyPlayerRunChoice,
  applyUnitPassiveChoiceToProfile,
  awardPlayerVictoryProgress,
  awardUnitSlotXp,
  buyMarketItem,
  buyPlayerCampUpgrade,
  buyTrainingAttributePoint,
  claimPendingItemChoice,
  claimPlayerRunGoldChoice,
  claimUnitPassiveAttributeChoice,
  completePendingCampaignNode,
  createDefaultProfile,
  equipInventoryItemToUnit,
  getPendingRegionCompletionReward,
  getProfileMissionStage,
  repairPlayerCamp,
  restockMarketOffers,
  selectCampaignNode,
  sellInventoryItem,
  setCampaignPendingNodeMode,
  setRunActive
} from "./appProfile.js";
import { runSingleBattleSimulation, createSeededRandom } from "./aiHarness.js";
import { getCampaignCurrentNode, getCampaignCurrentRegion, getCampaignPendingNode, getCampaignReachableNodes } from "./campaignState.js";
import { getCampBonuses, getCampMaxHp, getCampRepairQuote, getCampUpgradePurchaseCost } from "./campState.js";
import {
  canEquipItemOnLoadout,
  equipItemOnLoadout,
  getItemAllowedSlots,
  getItemDefinition,
  getItemDefinitionFromInstance,
  getItemMarketPrice,
  getItemOfferChance,
  getItemSellPrice
} from "./equipment.js";
import { applyFactionBonusesToDefinition, mergeFactionBonuses } from "./factionBonuses.js";
import { getPassiveBonuses, getResolvedActiveSkills, getResolvedPassiveSkills } from "./runProgression.js";
import { deriveUnitDefinition } from "./slotAttributes.js";

function roundNumber(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) || 0) * factor) / factor;
}

function deriveSeed(seed, ...parts) {
  return [seed, ...parts].join(":");
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function averageMetric(results, selector, decimals = 2) {
  if (!results.length) {
    return 0;
  }

  return roundNumber(results.reduce((sum, result) => sum + selector(result), 0) / results.length, decimals);
}

function createCountMap() {
  return Object.create(null);
}

function incrementCount(record, key, amount = 1) {
  if (!key) {
    return;
  }

  record[key] = (record[key] ?? 0) + amount;
}

function mergeCountMaps(target, source) {
  for (const [key, value] of Object.entries(source ?? {})) {
    incrementCount(target, key, value);
  }
  return target;
}

function pickBestScoredEntry(entries, randomFn = Math.random, scoreBand = 0.45) {
  if (!entries.length) {
    return null;
  }

  const scoredEntries = entries
    .map((entry) => ({
      ...entry,
      noisyScore: entry.score + (randomFn() - 0.5) * 0.18
    }))
    .sort((left, right) => right.noisyScore - left.noisyScore);
  const bestScore = scoredEntries[0]?.noisyScore ?? Number.NEGATIVE_INFINITY;
  const viableEntries = scoredEntries.filter((entry) => entry.noisyScore >= bestScore - scoreBand);
  const totalWeight = viableEntries.reduce(
    (sum, entry) => sum + Math.max(0.05, entry.noisyScore - (bestScore - scoreBand) + 0.05),
    0
  );
  if (totalWeight <= 0) {
    return scoredEntries[0] ?? null;
  }

  let threshold = randomFn() * totalWeight;
  for (const entry of viableEntries) {
    threshold -= Math.max(0.05, entry.noisyScore - (bestScore - scoreBand) + 0.05);
    if (threshold <= 0) {
      return entry;
    }
  }

  return viableEntries[viableEntries.length - 1] ?? scoredEntries[0] ?? null;
}

function getPlayerSlotDefinitionId(slot) {
  return slot?.unitId ?? null;
}

function getFactionRunState(profile, faction) {
  return faction === "enemy" ? profile.enemyRun : profile.playerRun;
}

function getFactionCampState(profile, faction) {
  return faction === "enemy" ? profile.enemyCampState : profile.playerCampState;
}

function getFactionBonusesForProfile(profile, faction) {
  return mergeFactionBonuses(
    getPassiveBonuses(getFactionRunState(profile, faction)),
    getCampBonuses(getFactionCampState(profile, faction))
  );
}

function getCampMaxHpForProfile(profile, faction) {
  const runState = getFactionRunState(profile, faction);
  return getCampMaxHp(
    getFactionCampState(profile, faction),
    getPassiveBonuses(runState).baseMaxHpBonus ?? 0
  );
}

function evaluateDefinitionPower(definition) {
  const attackSpeed = 1 / Math.max(0.35, definition.attackInterval ?? 1);
  const averageDamage =
    ((definition.attackDamageMin ?? definition.attackDamage ?? 0) +
      (definition.attackDamageMax ?? definition.attackDamage ?? 0)) /
    2;

  return (
    averageDamage +
    attackSpeed * 10 +
    (definition.maxHp ?? 0) / 8 +
    (definition.armor ?? 0) * 1.8 +
    (definition.moveSpeed ?? 0) / 18 +
    (definition.attackRange ?? 0) / 70 +
    (definition.piercingDamage ?? 0) * 1.1 +
    Math.round((definition.criticalChance ?? 0) * 100) * 0.18 +
    ((definition.criticalDamageMultiplier ?? 1.5) - 1.5) * 6 +
    Math.round((definition.dodgeChance ?? 0) * 100) * 0.08 +
    Math.round((definition.stunChance ?? 0) * 100) * 0.08 +
    Math.max(0, (definition.maxAttackTargets ?? 1) - 1) * 4 +
    (definition.linePierceTargets ?? 0) * 3 +
    Math.max(0, (definition.repeatAttackCount ?? 1) - 1) * 1.8 -
    (definition.cost ?? 0) * 0.2 -
    (definition.cooldown ?? 0) * 0.6
  );
}

function createBattleLoadoutFromProfile(profile) {
  const currentRegion = getCampaignCurrentRegion(profile.campaignState);
  const activeCampaignNode = getCampaignPendingNode(profile.campaignState) ?? getCampaignCurrentNode(profile.campaignState);
  const missionStage = getProfileMissionStage(profile);
  const activeUnitSlots = profile.unitSlots.filter((slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot));
  const playerFactionBonuses = getFactionBonusesForProfile(profile, "player");
  const enemyFactionBonuses = getFactionBonusesForProfile(profile, "enemy");
  const playerOwnedActiveSkills = getResolvedActiveSkills(profile.playerRun);
  const playerActiveSkillMap = Object.fromEntries(playerOwnedActiveSkills.map((skill) => [skill.id, skill]));
  const playerSkillSlots = profile.skillSlots.map((slot) => ({
    ...slot,
    definition: slot.equippedSkillId ? playerActiveSkillMap[slot.equippedSkillId] ?? null : null
  }));
  const enemyOwnedActiveSkills = getResolvedActiveSkills(profile.enemyRun);
  const enemyPassiveDefinitions = getResolvedPassiveSkills(profile.enemyRun);
  const enemySkillDefinitions = profile.enemyRun.equippedActiveSkillId
    ? enemyOwnedActiveSkills.filter((skill) => skill.id === profile.enemyRun.equippedActiveSkillId)
    : [];

  return {
    activeUnitSlotIds: activeUnitSlots.map((slot) => slot.slotId),
    enemyProfileId: profile.enemyRun?.profileId ?? null,
    enemyUnitSlots: profile.enemyUnitSlots.map((slot) => ({
      ...slot
    })),
    playerUnitSlots: activeUnitSlots.map((slot) => ({
      ...slot
    })),
    enemySkillDefinitions,
    enemyPassiveDefinitions,
    playerUnitDefinitions: activeUnitSlots
      .map((slot) => {
        const definition = getPlayerUnitBaseDefinition(getPlayerSlotDefinitionId(slot));
        return definition
          ? {
              ...applyFactionBonusesToDefinition(deriveUnitDefinition(definition, slot), playerFactionBonuses),
              name: slot.displayName,
              slotId: slot.slotId,
              sourceDefinitionId: definition.id
            }
          : null;
      })
      .filter(Boolean),
    playerSkillDefinitions: playerSkillSlots
      .filter((slot) => slot.isUnlocked && slot.definition)
      .map((slot) => slot.definition),
    startingBaseHp: {
      player: profile.playerCampState?.currentHp ?? getCampMaxHpForProfile(profile, "player"),
      enemy: getCampMaxHpForProfile(profile, "enemy")
    },
    rules: createMatchRulesForMissionStage(missionStage),
    factionBonuses: {
      player: playerFactionBonuses,
      enemy: enemyFactionBonuses
    },
    battleContext: {
      missionStage,
      regionIndex: currentRegion?.regionIndex ?? 0,
      regionName: currentRegion?.name ?? "Unknown Region",
      nodeId: activeCampaignNode?.nodeId ?? null,
      nodeType: activeCampaignNode?.nodeType ?? "battle"
    }
  };
}

function getUnlockedPlayerSlots(profile) {
  return profile.unitSlots.filter((slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot));
}

function getDerivedPlayerDefinition(slot, profile) {
  const definition = getPlayerUnitBaseDefinition(getPlayerSlotDefinitionId(slot));
  if (!definition) {
    return null;
  }

  return applyFactionBonusesToDefinition(
    deriveUnitDefinition(definition, slot),
    getFactionBonusesForProfile(profile, "player")
  );
}

function findBestItemAssignment(profile, itemDefinition) {
  if (!itemDefinition) {
    return null;
  }

  const candidateInstance = {
    instanceId: "sim-item",
    itemId: itemDefinition.id
  };
  let bestAssignment = null;

  for (const slot of getUnlockedPlayerSlots(profile)) {
    const baseDefinition = getPlayerUnitBaseDefinition(getPlayerSlotDefinitionId(slot));
    if (!baseDefinition) {
      continue;
    }

    const beforeDefinition = getDerivedPlayerDefinition(slot, profile);
    const beforeScore = beforeDefinition ? evaluateDefinitionPower(beforeDefinition) : 0;
    for (const targetSlotKey of getItemAllowedSlots(itemDefinition)) {
      if (!canEquipItemOnLoadout(slot.equipment, itemDefinition, targetSlotKey)) {
        continue;
      }

      const hadItemInTarget = Boolean(slot.equipment?.[targetSlotKey]);
      const nextLoadout = equipItemOnLoadout(slot.equipment, candidateInstance, targetSlotKey).loadout;
      const afterDefinition = applyFactionBonusesToDefinition(
        deriveUnitDefinition(baseDefinition, {
          ...slot,
          equipment: nextLoadout
        }),
        getFactionBonusesForProfile(profile, "player")
      );
      const afterScore = evaluateDefinitionPower(afterDefinition);
      const powerDelta = afterScore - beforeScore + (hadItemInTarget ? 0 : 0.45);
      if (!bestAssignment || powerDelta > bestAssignment.powerDelta) {
        bestAssignment = {
          slotId: slot.slotId,
          targetSlotKey,
          powerDelta: roundNumber(powerDelta, 3),
          itemId: itemDefinition.id,
          itemName: itemDefinition.name
        };
      }
    }
  }

  return bestAssignment;
}

function autoEquipInventory(profile) {
  let nextProfile = profile;
  const maxPasses = Math.max(4, (profile.inventoryItems?.length ?? 0) * 2);

  for (let passIndex = 0; passIndex < maxPasses; passIndex += 1) {
    const bestUpgrade = (nextProfile.inventoryItems ?? [])
      .map((itemInstance) => {
        const itemDefinition = getItemDefinitionFromInstance(itemInstance);
        const assignment = findBestItemAssignment(nextProfile, itemDefinition);
        return assignment
          ? {
              itemInstance,
              assignment
            }
          : null;
      })
      .filter(Boolean)
      .sort((left, right) => right.assignment.powerDelta - left.assignment.powerDelta)[0];

    if (!bestUpgrade || bestUpgrade.assignment.powerDelta <= 0.35) {
      break;
    }

    nextProfile = equipInventoryItemToUnit(
      nextProfile,
      bestUpgrade.assignment.slotId,
      bestUpgrade.itemInstance.instanceId,
      bestUpgrade.assignment.targetSlotKey
    );
  }

  return nextProfile;
}

function ensureItemStats(itemStats, itemId) {
  if (!itemStats[itemId]) {
    itemStats[itemId] = {
      itemId,
      itemName: getItemDefinition(itemId)?.name ?? itemId,
      rewardOfferedByRegion: [0, 0, 0, 0],
      rewardClaimedByRegion: [0, 0, 0, 0],
      marketSeenByRegion: [0, 0, 0, 0],
      marketBoughtByRegion: [0, 0, 0, 0],
      rareSightings: 0
    };
  }

  return itemStats[itemId];
}

function recordItemOccurrence(itemStats, itemId, regionIndex, field, count = 1) {
  const entry = ensureItemStats(itemStats, itemId);
  const index = clamp(Number(regionIndex) || 0, 0, 3);
  entry[field][index] += count;
  const itemDefinition = getItemDefinition(itemId);
  if ((getItemOfferChance(itemDefinition, { regionIndex: index }) ?? 0) <= 1) {
    entry.rareSightings += count;
  }
}

function scorePlayerRunChoice(profile, choice) {
  if (!choice) {
    return Number.NEGATIVE_INFINITY;
  }

  if (choice.category === "active") {
    if (choice.type === "resource") {
      return 3.4;
    }
    if (choice.type === "damage-all-enemies") {
      return 4 + (choice.nextLevel ?? 1) * 0.8;
    }
    if (choice.type === "stun-all-enemies") {
      return 4.4 + (choice.nextLevel ?? 1) * 0.7;
    }
    if (choice.type === "heal-all-friendlies") {
      const campHealthRatio =
        (profile.playerCampState?.currentHp ?? 0) / Math.max(1, getCampMaxHpForProfile(profile, "player"));
      return 3.6 + (1 - campHealthRatio) * 2.4;
    }
    if (choice.type === "reset-cooldowns") {
      return 5.1;
    }
    if (choice.type === "cooldown-haste") {
      return 4.8 + (choice.nextLevel ?? 1) * 0.5;
    }
    if (choice.type === "damage-boost") {
      return 5 + (choice.nextLevel ?? 1) * 0.6;
    }
    if (choice.type === "convert-enemy-units") {
      return 5.4 + (choice.nextLevel ?? 1) * 0.8;
    }
    return 3.2;
  }

  const bonuses = choice.bonuses ?? {};
  return (
    (bonuses.resourceTickAmountBonus ?? 0) * 1.8 +
    (bonuses.resourceTickIntervalReduction ?? 0) * 12 +
    (bonuses.killResourceBonus ?? 0) * 0.9 +
    (bonuses.activeSkillCooldownReductionPerKill ?? 0) * 2.6 +
    (bonuses.baseMaxHpBonus ?? 0) * 0.08 +
    ((bonuses.doubleSpawnEvery ?? 0) > 0 ? 4.2 : 0)
  );
}

function scoreUnitPassiveChoice(choice) {
  if (!choice) {
    return Number.NEGATIVE_INFINITY;
  }

  const tagWeights = {
    burst: 1.8,
    control: 1.7,
    ranged: 1.2,
    frontline: 1.2,
    offense: 1.5,
    defense: 1.3,
    sustain: 1.3,
    mobility: 1.1,
    tempo: 1.4
  };

  return (choice.aiTags ?? []).reduce((sum, tag) => sum + (tagWeights[tag] ?? 0.6), 0) + (choice.nextLevel ?? 1) * 0.35;
}

function settlePendingProgress(profile, runReport, randomFn = Math.random) {
  let nextProfile = autoEquipInventory(profile);
  let progressChanged = true;
  let guard = 0;

  while (progressChanged && guard < 24) {
    progressChanged = false;
    guard += 1;

    const currentRegionIndex = getCampaignCurrentRegion(nextProfile.campaignState)?.regionIndex ?? 0;
    const pendingItemChoices = nextProfile.pendingItemChoices?.[0] ?? [];
    if (pendingItemChoices.length) {
      for (const itemId of pendingItemChoices) {
        recordItemOccurrence(runReport.itemStats, itemId, currentRegionIndex, "rewardOfferedByRegion");
      }

      const chosenItemId =
        pendingItemChoices
          .map((itemId) => {
            const itemDefinition = getItemDefinition(itemId);
            const assignment = findBestItemAssignment(nextProfile, itemDefinition);
            return {
              itemId,
              score:
                (assignment?.powerDelta ?? 0) * 6 +
                (getItemMarketPrice(itemDefinition) ?? 0) * 0.03
            };
          })
          .sort((left, right) => right.score - left.score)[0]?.itemId ?? pendingItemChoices[0];
      recordItemOccurrence(runReport.itemStats, chosenItemId, currentRegionIndex, "rewardClaimedByRegion");
      incrementCount(runReport.claimedItemCounts, chosenItemId);
      nextProfile = autoEquipInventory(claimPendingItemChoice(nextProfile, chosenItemId));
      progressChanged = true;
      continue;
    }

    const pendingChoices = nextProfile.playerRun.pendingChoices?.[0] ?? [];
    if (pendingChoices.length) {
      const nextUnitUnlockCost = getNextUnitSlotUnlockCost(getUnlockedPlayerSlots(nextProfile).length);
      const nextSkillUnlockCost = getNextSkillSlotUnlockCost(
        nextProfile.skillSlots.filter((slot) => slot.isUnlocked).length
      );
      const bestChoice = pendingChoices
        .map((choice) => ({
          choice,
          score: scorePlayerRunChoice(nextProfile, choice)
        }))
        .sort((left, right) => right.score - left.score)[0] ?? null;
      const shouldTakeGold =
        !bestChoice ||
        (bestChoice.score < 4 &&
          ((nextUnitUnlockCost !== null && (nextUnitUnlockCost - (nextProfile.gold ?? 0)) <= 12) ||
            (nextSkillUnlockCost !== null && (nextSkillUnlockCost - (nextProfile.gold ?? 0)) <= 10)));

      nextProfile = shouldTakeGold
        ? claimPlayerRunGoldChoice(nextProfile, playerRunBalance.upgradeChoiceGoldReward)
        : applyPlayerRunChoice(nextProfile, bestChoice.choice);
      progressChanged = true;
      continue;
    }

    const pendingPassiveSlot = nextProfile.unitSlots.find(
      (slot) => (slot.pendingPassiveChoices?.[0]?.length ?? 0) > 0
    );
    if (pendingPassiveSlot) {
      const passiveChoices = pendingPassiveSlot.pendingPassiveChoices?.[0] ?? [];
      const bestPassiveChoice = passiveChoices
        .map((choice) => ({
          choice,
          score: scoreUnitPassiveChoice(choice)
        }))
        .sort((left, right) => right.score - left.score)[0] ?? null;
      const shouldTakeAttributePoint = !bestPassiveChoice || bestPassiveChoice.score < 2.7;
      nextProfile = shouldTakeAttributePoint
        ? claimUnitPassiveAttributeChoice(
            nextProfile,
            pendingPassiveSlot.slotId,
            unitSlotBalance.passiveChoiceAttributePointReward
          )
        : applyUnitPassiveChoiceToProfile(nextProfile, pendingPassiveSlot.slotId, bestPassiveChoice.choice);
      progressChanged = true;
    }
  }

  return autoEquipInventory(nextProfile);
}

function chooseTrainingPurchase(profile, goldCost) {
  if ((profile.gold ?? 0) < goldCost) {
    return null;
  }

  const candidate = getUnlockedPlayerSlots(profile)
    .map((slot) => {
      const definition = getDerivedPlayerDefinition(slot, profile);
      const priorities = definition?.combatStyle === "ranged"
        ? ["dexterity", "agility", "vitality", "strength"]
        : ["strength", "vitality", "agility", "dexterity"];
      const currentAttributes = slot.attributes ?? {};
      const bestAttributeKey = priorities.slice().sort(
        (left, right) => (currentAttributes[left] ?? 0) - (currentAttributes[right] ?? 0)
      )[0];
      const attributeScore = priorities.indexOf(bestAttributeKey);
      return {
        slotId: slot.slotId,
        attributeKey: bestAttributeKey,
        score: 5 - attributeScore + Math.max(0, 4 - (slot.level ?? 1)) * 0.35
      };
    })
    .sort((left, right) => right.score - left.score)[0];

  return candidate ?? null;
}

function scoreCampUpgradePurchase(definition) {
  const bonuses = definition?.bonuses ?? {};
  return (
    (bonuses.baseTurretDamage ?? 0) * 0.7 +
    (bonuses.baseTurretRange ?? 0) * 0.02 +
    (bonuses.baseMaxHpBonus ?? 0) * 0.11 +
    (bonuses.unitCooldownReduction ?? 0) * 13 +
    (bonuses.unitMaxHpBonus ?? 0) * 0.3 +
    (bonuses.unitMoveSpeedBonus ?? 0) * 0.2 +
    (bonuses.unitRegenPerSecond ?? 0) * 5 +
    (bonuses.betweenBattleAutoRepair ?? 0) * 1.2
  );
}

function maybeBuyBestCampUpgrade(profile, runReport) {
  const purchases = campUpgradeDefinitions
    .map((definition) => {
      const nextLevel = (profile.playerCampState?.upgradeLevels?.[definition.id] ?? 0) + 1;
      const cost = getCampUpgradePurchaseCost(profile.playerCampState, definition.id);
      if (cost === null || (profile.gold ?? 0) < cost) {
        return null;
      }

      const resolved = resolveCampUpgradeDefinition(definition.id, nextLevel);
      return {
        upgradeId: definition.id,
        cost,
        score: scoreCampUpgradePurchase(resolved) / Math.max(1, cost)
      };
    })
    .filter(Boolean)
    .sort((left, right) => right.score - left.score);
  const bestPurchase = purchases[0] ?? null;
  if (!bestPurchase || bestPurchase.score < 0.11) {
    return profile;
  }

  incrementCount(runReport.campUpgradeCounts, bestPurchase.upgradeId);
  runReport.campUpgradeBuys += 1;
  return buyPlayerCampUpgrade(profile, bestPurchase.upgradeId);
}

function scoreEventEffects(effects = {}) {
  const goldDelta = Math.trunc(Number(effects.goldDelta) || 0);
  const campHpDelta = Math.trunc(Number(effects.campHpDelta) || 0);
  const playerRunXp = Math.max(0, Number(effects.playerRunXp) || 0);
  const unitSlotXp = Math.max(0, Number(effects.unitSlotXp) || 0);
  const randomItemCount = Math.max(0, Number(effects.randomItemCount) || 0);
  return (
    goldDelta * 0.16 +
    campHpDelta * 0.55 +
    playerRunXp * 7 +
    unitSlotXp * 3 +
    randomItemCount * 11
  );
}

function getEventChoiceGoldRequirement(choice) {
  const possibleGoldCosts = [choice?.successEffects?.goldDelta, choice?.failureEffects?.goldDelta]
    .map((value) => Math.trunc(Number(value) || 0))
    .filter((value) => value < 0)
    .map((value) => Math.abs(value));

  return possibleGoldCosts.length ? Math.max(...possibleGoldCosts) : 0;
}

function chooseEventChoice(profile, eventDefinition, randomFn = Math.random) {
  const affordableChoices = (eventDefinition?.choices ?? []).filter(
    (choice) => (profile.gold ?? 0) >= getEventChoiceGoldRequirement(choice)
  );
  const candidates = affordableChoices.map((choice) => {
    const successChance = clamp(Number(choice.successChance) || 0, 0, 1);
    const successScore = scoreEventEffects(choice.successEffects);
    const failureScore = scoreEventEffects(choice.failureEffects);
    const battlePenalty = choice.failureTriggersBattle ? 8 : 0;
    return {
      choice,
      score:
        successChance * successScore +
        (1 - successChance) * (failureScore - battlePenalty)
    };
  });

  return pickBestScoredEntry(candidates, randomFn, 0.35)?.choice ?? null;
}

function chooseNextCampaignNode(profile, randomFn = Math.random) {
  const reachableNodes = getCampaignReachableNodes(profile.campaignState) ?? [];
  const missingCampHp = getCampMaxHpForProfile(profile, "player") - (profile.playerCampState?.currentHp ?? 0);
  const affordableCampUpgrade = campUpgradeDefinitions.some(
    (definition) =>
      getCampUpgradePurchaseCost(profile.playerCampState, definition.id) !== null &&
      (profile.gold ?? 0) >= (getCampUpgradePurchaseCost(profile.playerCampState, definition.id) ?? Number.POSITIVE_INFINITY)
  );
  const choices = reachableNodes.map((node) => {
    const trainingCost = Math.max(0, Number(node.payload?.goldCost) || 0);
    let score = 0;
    if (node.nodeType === "battle") {
      score = 6.6 + Math.min(3, (profile.gold ?? 0) / 30);
    } else if (node.nodeType === "market") {
      score = (profile.gold ?? 0) >= 12 ? 5.2 : 2.8;
    } else if (node.nodeType === "training") {
      score = (profile.gold ?? 0) >= trainingCost ? 4.8 : 2.2;
    } else if (node.nodeType === "engineers-guild") {
      score = missingCampHp > 0 || affordableCampUpgrade ? 5.4 : 2.6;
    } else if (node.nodeType === "event") {
      score = 4.6;
    } else if (node.nodeType === "random-event") {
      score = 4.1;
    }

    if (node.nodeId === getCampaignCurrentRegion(profile.campaignState)?.exitNodeId) {
      score += 1.6;
    }

    return {
      node,
      score
    };
  });

  return pickBestScoredEntry(choices, randomFn, 0.5)?.node ?? reachableNodes[0] ?? null;
}

function resolveBattleNode(profile, runReport, randomFn = Math.random) {
  const battleLoadout = createBattleLoadoutFromProfile(profile);
  const simulation = runSingleBattleSimulation(
    {
      baseDefinitions,
      rules: battleLoadout.rules,
      playerUnitSlots: battleLoadout.playerUnitSlots,
      playerUnitDefinitions: battleLoadout.playerUnitDefinitions,
      enemyUnitSlots: battleLoadout.enemyUnitSlots,
      playerSkillDefinitions: battleLoadout.playerSkillDefinitions,
      enemySkillDefinitions: battleLoadout.enemySkillDefinitions,
      factionBonuses: battleLoadout.factionBonuses,
      startingBaseHp: battleLoadout.startingBaseHp,
      enemyProfileId: battleLoadout.enemyProfileId
    },
    {
      seed: deriveSeed(runReport.seed, "battle", runReport.battlesPlayed + 1)
    }
  );

  runReport.battlesPlayed += 1;
  runReport.totalBattleDurationSeconds += simulation.durationSeconds;
  const pendingCampaignNode = getCampaignPendingNode(profile.campaignState);
  runReport.battleSummaries.push({
    nodeId: pendingCampaignNode?.nodeId ?? null,
    missionStage: getProfileMissionStage(profile),
    regionIndex: getCampaignCurrentRegion(profile.campaignState)?.regionIndex ?? 0,
    enemyProfileId: battleLoadout.enemyProfileId,
    enemySkillIds: battleLoadout.enemySkillDefinitions.map((definition) => definition.id),
    playerSkillIds: battleLoadout.playerSkillDefinitions.map((definition) => definition.id),
    playerBotProfileId: simulation.playerBotProfileId ?? null,
    outcome: simulation.outcome,
    durationSeconds: simulation.durationSeconds,
    playerBaseHp: simulation.playerBaseHp,
    enemyBaseHp: simulation.enemyBaseHp,
    resourceRemaining: simulation.resourceRemaining,
    enemyResourceRemaining: simulation.enemyResourceRemaining,
    rareKillGold: simulation.rareKillGold
  });

  if (simulation.outcome !== "victory") {
    runReport.battlesLost += 1;
    return {
      profile: {
        ...profile,
        losses: (profile.losses ?? 0) + 1
      },
      outcome: "defeat"
    };
  }

  const currentRegion = getCampaignCurrentRegion(profile.campaignState);
  const regionCompletionReward =
    pendingCampaignNode?.nodeId === currentRegion?.exitNodeId
      ? getPendingRegionCompletionReward(profile)
      : null;
  const missionStage = getProfileMissionStage(profile);
  const activeUnitSlotIds = battleLoadout.activeUnitSlotIds;
  let nextProfile = awardUnitSlotXp(profile, activeUnitSlotIds, unitSlotBalance.xpPerVictory, randomFn);
  const victoryProgress = awardPlayerVictoryProgress(
    nextProfile,
    {
      durationSeconds: simulation.durationSeconds,
      resourceRemaining: simulation.resourceRemaining,
      enemyResourceRemaining: simulation.enemyResourceRemaining,
      rareKillGold: simulation.rareKillGold,
      enemyRareKillGold: simulation.enemyRareKillGold,
      playerCampHp: simulation.playerBaseHp,
      enemyCampHp: simulation.enemyBaseHp
    },
    missionStage,
    randomFn,
    {
      regionCompletionReward
    }
  );
  nextProfile = completePendingCampaignNode(
    {
      ...victoryProgress.profile,
      wins: victoryProgress.profile.wins + 1
    },
    {
      result: "victory",
      notes: [pendingCampaignNode?.nodeType === "event" ? "Event battle" : "Battle"]
    },
    randomFn
  );

  runReport.battlesWon += 1;
  if (regionCompletionReward) {
    runReport.regionsCleared += 1;
  }
  return {
    profile: settlePendingProgress(nextProfile, runReport, randomFn),
    outcome: "victory"
  };
}

function resolveMarketNode(profile, runReport, randomFn = Math.random) {
  let nextProfile = restockMarketOffers(profile, randomFn);
  const regionIndex = getCampaignCurrentRegion(nextProfile.campaignState)?.regionIndex ?? 0;
  for (const itemId of nextProfile.marketOfferItemIds ?? []) {
    recordItemOccurrence(runReport.itemStats, itemId, regionIndex, "marketSeenByRegion");
  }

  for (let buyIndex = 0; buyIndex < campaignHarnessBalance.maxMarketBuysPerVisit; buyIndex += 1) {
    const bestPurchase = (nextProfile.marketOfferItemIds ?? [])
      .map((itemId) => {
        const itemDefinition = getItemDefinition(itemId);
        if (!itemDefinition) {
          return null;
        }

        const price = getItemMarketPrice(itemDefinition);
        if (price <= 0 || (nextProfile.gold ?? 0) < price) {
          return null;
        }

        const assignment = findBestItemAssignment(nextProfile, itemDefinition);
        return {
          itemId,
          score:
            (assignment?.powerDelta ?? 0) * 5 +
            Math.max(0, 1.2 - price / Math.max(1, (nextProfile.gold ?? 1)))
        };
      })
      .filter(Boolean)
      .sort((left, right) => right.score - left.score)[0];

    if (!bestPurchase || bestPurchase.score < 1.1) {
      break;
    }

    nextProfile = autoEquipInventory(buyMarketItem(nextProfile, bestPurchase.itemId, randomFn));
    recordItemOccurrence(runReport.itemStats, bestPurchase.itemId, regionIndex, "marketBoughtByRegion");
    incrementCount(runReport.marketBuyCounts, bestPurchase.itemId);
    runReport.marketBuys += 1;
  }

  for (const itemInstance of [...(nextProfile.inventoryItems ?? [])]) {
    const itemDefinition = getItemDefinitionFromInstance(itemInstance);
    const assignment = findBestItemAssignment(nextProfile, itemDefinition);
    if ((assignment?.powerDelta ?? 0) > 0.35) {
      continue;
    }
    if ((getItemSellPrice(itemDefinition) ?? 0) <= 0) {
      continue;
    }

    nextProfile = sellInventoryItem(nextProfile, itemInstance.instanceId);
  }

  return settlePendingProgress(
    completePendingCampaignNode(nextProfile, { result: "completed", notes: ["Market"] }, randomFn),
    runReport,
    randomFn
  );
}

function resolveTrainingNode(profile, runReport, randomFn = Math.random) {
  const pendingNode = getCampaignPendingNode(profile.campaignState);
  const trainingCost = Math.max(0, Number(pendingNode?.payload?.goldCost) || 0);
  const trainingPurchase = chooseTrainingPurchase(profile, trainingCost);
  let nextProfile = profile;

  if (trainingPurchase) {
    nextProfile = buyTrainingAttributePoint(
      nextProfile,
      trainingPurchase.slotId,
      trainingPurchase.attributeKey,
      trainingCost
    );
    runReport.trainingBuys += 1;
    incrementCount(runReport.trainingAttributeCounts, trainingPurchase.attributeKey);
  }

  return settlePendingProgress(
    completePendingCampaignNode(
      nextProfile,
      {
        result: "completed",
        notes: trainingPurchase ? ["Training"] : ["Training skipped"]
      },
      randomFn
    ),
    runReport,
    randomFn
  );
}

function resolveEngineersNode(profile, runReport, randomFn = Math.random) {
  let nextProfile = profile;
  const missingHp = getCampMaxHpForProfile(nextProfile, "player") - (nextProfile.playerCampState?.currentHp ?? 0);

  if (missingHp > 0) {
    const repairMode = missingHp >= 10 ? "full" : missingHp >= 5 ? "bundle" : "single";
    const repairQuote = getCampRepairQuote(
      nextProfile.playerCampState,
      repairMode,
      getPassiveBonuses(nextProfile.playerRun).baseMaxHpBonus ?? 0
    );
    if (repairQuote.goldCost > 0 && (nextProfile.gold ?? 0) >= repairQuote.goldCost) {
      nextProfile = repairPlayerCamp(nextProfile, repairMode);
      runReport.repairGoldSpent += repairQuote.goldCost;
      runReport.repairActions += 1;
    }
  }

  for (let actionIndex = 0; actionIndex < campaignHarnessBalance.maxCampActionsPerVisit; actionIndex += 1) {
    const updatedProfile = maybeBuyBestCampUpgrade(nextProfile, runReport);
    if (updatedProfile === nextProfile) {
      break;
    }
    nextProfile = updatedProfile;
  }

  return settlePendingProgress(
    completePendingCampaignNode(nextProfile, { result: "completed", notes: ["Engineers"] }, randomFn),
    runReport,
    randomFn
  );
}

function resolveEventNode(profile, runReport, randomFn = Math.random) {
  const pendingNode = getCampaignPendingNode(profile.campaignState);
  const eventDefinition = getCampaignEventDefinition(pendingNode?.payload?.eventId);
  const choice = chooseEventChoice(profile, eventDefinition, randomFn);
  if (!eventDefinition || !choice) {
    return {
      profile: settlePendingProgress(
        completePendingCampaignNode(profile, { result: "completed", notes: ["Event skipped"] }, randomFn),
        runReport,
        randomFn
      ),
      outcome: "resolved"
    };
  }

  const wasSuccessful = randomFn() <= clamp(Number(choice.successChance) || 0, 0, 1);
  const appliedEffects = wasSuccessful ? choice.successEffects : choice.failureEffects;
  let nextProfile = applyCampaignEffectsWithResult(profile, appliedEffects, randomFn).profile;
  runReport.eventsResolved += 1;
  incrementCount(runReport.eventChoiceCounts, `${eventDefinition.id}:${choice.id}:${wasSuccessful ? "success" : "failure"}`);
  nextProfile = settlePendingProgress(nextProfile, runReport, randomFn);

  if (!wasSuccessful && choice.failureTriggersBattle) {
    nextProfile = setCampaignPendingNodeMode(
      nextProfile,
      "battle",
      `${eventDefinition.name}: ${choice.label}`
    );
    return resolveBattleNode(nextProfile, runReport, randomFn);
  }

  return {
    profile: settlePendingProgress(
      completePendingCampaignNode(
        nextProfile,
        {
          result: wasSuccessful ? "success" : "failure",
          notes: [eventDefinition.name, choice.label]
        },
        randomFn
      ),
      runReport,
      randomFn
    ),
    outcome: "resolved"
  };
}

function resolveRandomEventNode(profile, runReport, randomFn = Math.random) {
  const pendingNode = getCampaignPendingNode(profile.campaignState);
  const outcomeDefinition = getCampaignRandomOutcomeDefinition(pendingNode?.payload?.outcomeId);
  const nextProfile = outcomeDefinition
    ? applyCampaignEffectsWithResult(profile, outcomeDefinition.effects, randomFn).profile
    : profile;
  runReport.randomEventsResolved += 1;
  if (outcomeDefinition) {
    incrementCount(runReport.randomOutcomeCounts, outcomeDefinition.id);
  }

  return settlePendingProgress(
    completePendingCampaignNode(
      nextProfile,
      {
        result: "completed",
        notes: [outcomeDefinition?.name ?? "Random Event"]
      },
      randomFn
    ),
    runReport,
    randomFn
  );
}

function createEmptyRunReport(seed) {
  return {
    seed,
    outcome: "timeout",
    nodeCounts: createCountMap(),
    claimedItemCounts: createCountMap(),
    marketBuyCounts: createCountMap(),
    trainingAttributeCounts: createCountMap(),
    campUpgradeCounts: createCountMap(),
    eventChoiceCounts: createCountMap(),
    randomOutcomeCounts: createCountMap(),
    itemStats: {},
    battleSummaries: [],
    battlesPlayed: 0,
    battlesWon: 0,
    battlesLost: 0,
    totalBattleDurationSeconds: 0,
    regionsCleared: 0,
    marketBuys: 0,
    trainingBuys: 0,
    campUpgradeBuys: 0,
    repairActions: 0,
    repairGoldSpent: 0,
    eventsResolved: 0,
    randomEventsResolved: 0
  };
}

export function runCampaignSimulation(options = {}) {
  const seed = options.seed ?? campaignHarnessBalance.defaultSeed;
  const randomFn = createSeededRandom(seed);
  let profile = setRunActive(createDefaultProfile(playerUnitBaseDefinitions, []), true);
  const runReport = createEmptyRunReport(seed);
  let totalActions = 0;

  profile = settlePendingProgress(profile, runReport, randomFn);

  while (
    totalActions < campaignHarnessBalance.maxNodeActionsPerRun &&
    runReport.battlesPlayed < campaignHarnessBalance.maxBattlesPerRun
  ) {
    const pendingNode = getCampaignPendingNode(profile.campaignState);
    if (!pendingNode) {
      const nextNode = chooseNextCampaignNode(profile, randomFn);
      if (!nextNode) {
        runReport.outcome = "campaign-complete";
        break;
      }
      profile = selectCampaignNode(profile, nextNode.nodeId);
      continue;
    }

    totalActions += 1;
    incrementCount(runReport.nodeCounts, pendingNode.nodeType);

    if (pendingNode.nodeType === "battle" || pendingNode.mode === "battle") {
      const result = resolveBattleNode(profile, runReport, randomFn);
      profile = result.profile;
      if (result.outcome === "defeat") {
        runReport.outcome = "defeat";
        break;
      }
      continue;
    }

    if (pendingNode.nodeType === "market") {
      profile = resolveMarketNode(profile, runReport, randomFn);
      continue;
    }

    if (pendingNode.nodeType === "training") {
      profile = resolveTrainingNode(profile, runReport, randomFn);
      continue;
    }

    if (pendingNode.nodeType === "engineers-guild") {
      profile = resolveEngineersNode(profile, runReport, randomFn);
      continue;
    }

    if (pendingNode.nodeType === "event") {
      const result = resolveEventNode(profile, runReport, randomFn);
      profile = result.profile;
      if (result.outcome === "defeat") {
        runReport.outcome = "defeat";
        break;
      }
      continue;
    }

    if (pendingNode.nodeType === "random-event") {
      profile = resolveRandomEventNode(profile, runReport, randomFn);
      continue;
    }

    profile = completePendingCampaignNode(profile, { result: "completed", notes: ["Unhandled node"] }, randomFn);
  }

  if (
    runReport.outcome === "timeout" &&
    !getCampaignPendingNode(profile.campaignState) &&
    !(getCampaignReachableNodes(profile.campaignState)?.length ?? 0)
  ) {
    runReport.outcome = "campaign-complete";
  }

  const currentRegion = getCampaignCurrentRegion(profile.campaignState);
  runReport.finalSummary = {
    gold: profile.gold ?? 0,
    wins: profile.wins ?? 0,
    losses: profile.losses ?? 0,
    playerLevel: profile.playerRun?.level ?? 1,
    enemyLevel: profile.enemyRun?.level ?? 1,
    currentRegionId: currentRegion?.regionDefinitionId ?? null,
    currentRegionIndex: currentRegion?.regionIndex ?? 0,
    currentCommanderProfileId: profile.enemyRun?.profileId ?? null,
    campHp: profile.playerCampState?.currentHp ?? 0,
    campMaxHp: getCampMaxHpForProfile(profile, "player"),
    inventoryCount: profile.inventoryItems?.length ?? 0
  };
  runReport.averageBattleDurationSeconds = runReport.battlesPlayed
    ? roundNumber(runReport.totalBattleDurationSeconds / runReport.battlesPlayed, 2)
    : 0;

  return runReport;
}

function mergeItemStats(targetStats, sourceStats = {}) {
  for (const [itemId, source] of Object.entries(sourceStats)) {
    const target = ensureItemStats(targetStats, itemId);
    for (const field of [
      "rewardOfferedByRegion",
      "rewardClaimedByRegion",
      "marketSeenByRegion",
      "marketBoughtByRegion"
    ]) {
      source[field]?.forEach((value, index) => {
        target[field][index] += value ?? 0;
      });
    }
    target.rareSightings += source.rareSightings ?? 0;
  }
}

export function runCampaignSimulationSuite(options = {}) {
  const simulationCount = Math.max(1, Number(options.count) || campaignHarnessBalance.defaultSimulationCount);
  const seed = options.seed ?? campaignHarnessBalance.defaultSeed;
  const results = [];

  for (let index = 0; index < simulationCount; index += 1) {
    results.push(runCampaignSimulation({ seed: deriveSeed(seed, "campaign", index + 1) }));
  }

  const aggregate = {
    generatedAt: new Date().toISOString(),
    seed,
    simulationCount,
    completeRate: roundNumber(
      results.filter((result) => result.outcome === "campaign-complete").length / simulationCount,
      3
    ),
    defeatRate: roundNumber(results.filter((result) => result.outcome === "defeat").length / simulationCount, 3),
    averageBattlesPlayed: averageMetric(results, (result) => result.battlesPlayed, 2),
    averageBattleDurationSeconds: averageMetric(results, (result) => result.averageBattleDurationSeconds, 2),
    averageRegionsCleared: averageMetric(results, (result) => result.regionsCleared, 2),
    averageFinalGold: averageMetric(results, (result) => result.finalSummary?.gold ?? 0, 1),
    averageFinalCampHp: averageMetric(results, (result) => result.finalSummary?.campHp ?? 0, 1),
    averageFinalPlayerLevel: averageMetric(results, (result) => result.finalSummary?.playerLevel ?? 0, 2),
    averageMarketBuys: averageMetric(results, (result) => result.marketBuys, 2),
    averageTrainingBuys: averageMetric(results, (result) => result.trainingBuys, 2),
    averageCampUpgradeBuys: averageMetric(results, (result) => result.campUpgradeBuys, 2),
    averageRepairGoldSpent: averageMetric(results, (result) => result.repairGoldSpent, 2),
    nodeCounts: createCountMap(),
    claimedItemCounts: createCountMap(),
    marketBuyCounts: createCountMap(),
    campUpgradeCounts: createCountMap(),
    eventChoiceCounts: createCountMap(),
    randomOutcomeCounts: createCountMap(),
    itemStats: {}
  };

  for (const result of results) {
    mergeCountMaps(aggregate.nodeCounts, result.nodeCounts);
    mergeCountMaps(aggregate.claimedItemCounts, result.claimedItemCounts);
    mergeCountMaps(aggregate.marketBuyCounts, result.marketBuyCounts);
    mergeCountMaps(aggregate.campUpgradeCounts, result.campUpgradeCounts);
    mergeCountMaps(aggregate.eventChoiceCounts, result.eventChoiceCounts);
    mergeCountMaps(aggregate.randomOutcomeCounts, result.randomOutcomeCounts);
    mergeItemStats(aggregate.itemStats, result.itemStats);
  }

  aggregate.topClaimedItems = Object.entries(aggregate.claimedItemCounts)
    .map(([itemId, count]) => ({ itemId, itemName: getItemDefinition(itemId)?.name ?? itemId, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 12);
  aggregate.topMarketBuys = Object.entries(aggregate.marketBuyCounts)
    .map(([itemId, count]) => ({ itemId, itemName: getItemDefinition(itemId)?.name ?? itemId, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 12);
  aggregate.rareItemSightings = Object.values(aggregate.itemStats)
    .filter((entry) => (entry.rareSightings ?? 0) > 0)
    .sort((left, right) => right.rareSightings - left.rareSightings)
    .slice(0, 20);

  return {
    aggregate,
    results
  };
}

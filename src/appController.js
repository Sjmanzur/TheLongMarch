import { getPlayerUnitBaseDefinition, playerUnitBaseDefinitions } from "../data/unitDefinitions.js";
import { bootstrapGame } from "./game/bootstrap.js";
import {
  applyUnitPassiveChoiceToProfile,
  applyPlayerRunChoice,
  applyCampaignEffectsWithResult,
  awardUnitSlotXp,
  awardPlayerVictoryProgress,
  buyPlayerCampUpgrade,
  buyTrainingAttributePoint,
  buyMarketItem,
  claimPlayerRunGoldChoice,
  claimPendingItemChoice,
  claimUnitPassiveAttributeChoice,
  completePendingCampaignNode,
  debugLevelUpPlayer,
  debugLevelUpUnits,
  equipInventoryItemToUnit,
  getProfileMissionStage,
  getPendingRegionCompletionReward,
  loadProfile,
  moveEquippedUnitItem,
  repairPlayerCamp,
  resetProfile,
  restockMarketOffers,
  selectCampaignNode,
  sellInventoryItem,
  saveProfile,
  setCampaignPendingNodeMode,
  setRunActive,
  spendUnitAttributePoint,
  unlockSkillSlot,
  unlockUnitSlot,
  unequipUnitItemToInventory
} from "./appProfile.js";
import { clearSavedBattleReports } from "./battleReportClient.js";
import {
  canEquipItemOnLoadout,
  EQUIPMENT_SLOT_KEYS,
  describeItemModifiers,
  getEquipmentEntries,
  getItemDefinition,
  getItemAllowedSlots,
  getItemDefinitionFromInstance,
  getItemMarketPrice,
  getItemSellPrice,
  unequipItemFromLoadout
} from "./equipment.js";
import {
  getNextSkillSlotUnlockCost,
  getNextUnitSlotUnlockCost
} from "../data/campEconomy.js";
import { campaignBalance, playerRunBalance, unitSlotBalance } from "../data/gameConfig.js";
import { createMatchRulesForMissionStage } from "../data/matchRules.js";
import { campUpgradeDefinitions, resolveCampUpgradeDefinition } from "../data/campUpgrades.js";
import {
  getCampBonuses,
  getCampMaxHp,
  getCampRepairQuote,
  getCampUpgradePurchaseCost
} from "./campState.js";
import { applyFactionBonusesToDefinition, mergeFactionBonuses } from "./factionBonuses.js";
import {
  SLOT_ATTRIBUTE_DEFINITIONS,
  createDefaultSlotAttributes,
  deriveUnitDefinition,
  describeRole
} from "./slotAttributes.js";
import { getResolvedUnitPassives } from "./unitPassiveProgression.js";
import {
  getPassiveBonuses,
  getResolvedActiveSkills,
  getResolvedPassiveSkills
} from "./runProgression.js";
import { createItemVisualMarkup, createSkillVisualMarkup } from "./contentVisuals.js";
import { activeSkillDefinitions, resolveActiveSkillDefinition } from "../data/runUpgrades.js";
import {
  getCampaignCurrentNode,
  getCampaignCurrentRegion,
  getCampaignNodeState,
  getCampaignPendingNode,
  getCampaignReachableNodes
} from "./campaignState.js";
import { getCampaignNodeDefinition } from "../data/campaignNodeDefinitions.js";
import {
  campaignEventDefinitions,
  campaignRandomOutcomeDefinitions,
  getCampaignEventDefinition,
  getCampaignRandomOutcomeDefinition
} from "../data/campaignEventDefinitions.js";
import { getEnemyAiProfile } from "../data/enemyAiProfiles.js";

const PLAYER_UNIT_BASES = playerUnitBaseDefinitions.slice();
const PLAYER_SKILLS = activeSkillDefinitions.slice();
const UNIT_SHEET_EQUIPMENT_ORDER = ["head", "torso", "arms", "weapon", "offhand", "amulet", "legs"];

function formatSeconds(value) {
  return `${value.toFixed(1)}s`;
}

function formatChance(value) {
  return `${Math.round((value ?? 0) * 100)}%`;
}

function formatDamageRange(definition) {
  if (!definition) {
    return "0";
  }

  const minimumDamage = Math.max(0, Number(definition.attackDamageMin ?? definition.attackDamage) || 0);
  const maximumDamage = Math.max(minimumDamage, Number(definition.attackDamageMax ?? definition.attackDamage) || 0);
  return minimumDamage === maximumDamage ? `${minimumDamage}` : `${minimumDamage}-${maximumDamage}`;
}

function pickRandomEntry(list) {
  if (!Array.isArray(list) || !list.length) {
    return null;
  }

  return list[Math.floor(Math.random() * list.length)] ?? null;
}

function isTextInputTarget(target) {
  if (!target) {
    return false;
  }

  const tagName = target.tagName?.toLowerCase();
  return (
    target.isContentEditable ||
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select"
  );
}

function getUnitDefinition(unitId) {
  return getPlayerUnitBaseDefinition(unitId);
}

function getPlayerSlotDefinitionId(slot) {
  return slot?.unitId ?? null;
}

function getSkillDefinition(skillId, skillLevels = {}) {
  const level = Number(skillLevels?.[skillId]) || 0;
  if (level <= 0) {
    return null;
  }

  return resolveActiveSkillDefinition(skillId, level);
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

function getDerivedUnitDefinition(slot, factionBonuses = null) {
  const definition = getUnitDefinition(getPlayerSlotDefinitionId(slot));
  if (!definition) {
    return null;
  }

  return applyFactionBonusesToDefinition(deriveUnitDefinition(definition, slot), factionBonuses ?? {});
}

function buildBattleLoadout(profile) {
  const currentRegion = getCampaignCurrentRegion(profile.campaignState);
  const activeCampaignNode = getCampaignPendingNode(profile.campaignState) ?? getCampaignCurrentNode(profile.campaignState);
  const missionStage = getProfileMissionStage(profile);
  const activeUnitSlots = profile.unitSlots.filter(
    (slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot)
  );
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
    enemyRun: {
      ...profile.enemyRun
    },
    enemyRegionalState: profile.enemyRegionalState
      ? {
          ...profile.enemyRegionalState
        }
      : null,
    playerUnitSlots: activeUnitSlots.map((slot) => ({
      ...slot
    })),
    playerUnitSlotMeta: profile.unitSlots.map((slot) => ({
      ...slot
    })),
    enemyUnitSlots: profile.enemyUnitSlots.map((slot) => ({
      ...slot
    })),
    playerSkillDefinitions: playerSkillSlots
      .filter((slot) => slot.isUnlocked && slot.definition)
      .map((slot) => slot.definition),
    playerSkillSlots,
    enemySkillDefinitions,
    enemyPassiveDefinitions,
    startingBaseHp: {
      player: profile.playerCampState?.currentHp ?? getCampMaxHpForProfile(profile, "player"),
      enemy: getCampMaxHpForProfile(profile, "enemy")
    },
    matchRules: createMatchRulesForMissionStage(missionStage),
    battleReportContext: {
      missionStage,
      regionIndex: currentRegion?.regionIndex ?? profile.campaignState?.currentRegionIndex ?? 0,
      regionName: currentRegion?.name ?? "Unknown Region",
      nodeId: activeCampaignNode?.nodeId ?? null,
      nodeType: activeCampaignNode?.nodeType ?? "battle",
      commanderProfileId: profile.enemyRun?.profileId ?? null,
      commanderName: getEnemyAiProfile(profile.enemyRun?.profileId)?.name ?? null,
      playerRunLevel: profile.playerRun?.level ?? null,
      enemyRunLevel: profile.enemyRun?.level ?? null,
      playerGold: profile.gold ?? 0,
      enemyGold: profile.enemyGold ?? 0
    },
    factionBonuses: {
      player: playerFactionBonuses,
      enemy: enemyFactionBonuses
    }
  };
}

function describeCampUpgradeBonuses(resolvedDefinition) {
  if (!resolvedDefinition) {
    return [];
  }

  const bonuses = resolvedDefinition.bonuses ?? {};
  const lines = [];

  if (bonuses.baseTurretDamage) {
    lines.push(
      `Camp shots: ${bonuses.baseTurretDamage} dmg, ${formatSeconds(bonuses.baseTurretInterval ?? 0)} cadence, ${bonuses.baseTurretRange ?? 0} range`
    );
  }
  if (bonuses.baseMaxHpBonus) {
    lines.push(`Camp Max HP: +${bonuses.baseMaxHpBonus}`);
  }
  if (bonuses.unitCooldownReduction) {
    lines.push(`Unit Cooldowns: -${bonuses.unitCooldownReduction.toFixed(1)}s`);
  }
  if (bonuses.unitMaxHpBonus) {
    lines.push(`Unit Max HP: +${bonuses.unitMaxHpBonus}`);
  }
  if (bonuses.unitMoveSpeedBonus) {
    lines.push(`Unit Speed: +${bonuses.unitMoveSpeedBonus}`);
  }
  if (bonuses.unitRegenPerSecond) {
    lines.push(`Unit Regen: ${bonuses.unitRegenPerSecond.toFixed(2)} HP/s`);
  }
  if (bonuses.betweenBattleAutoRepair) {
    lines.push(`Auto Repair: ${bonuses.betweenBattleAutoRepair} HP between battles`);
  }

  return lines;
}

function createCampUpgradeBonusMarkup(lines, emptyCopy) {
  if (!lines.length) {
    return `<div class="camp-upgrade-bonus-list"><span>${emptyCopy}</span></div>`;
  }

  return `
    <div class="camp-upgrade-bonus-list">
      ${lines.map((line) => `<span>${line}</span>`).join("")}
    </div>
  `;
}

const EQUIPMENT_SLOT_LABELS = {
  head: "Head Gear",
  torso: "Torso Gear",
  legs: "Legs Gear",
  weapon: "Weapon",
  offhand: "Off Hand",
  arms: "Arms Gear",
  amulet: "Amulet"
};

function formatEquipmentSlotLabel(slotKey) {
  return EQUIPMENT_SLOT_LABELS[slotKey] ?? slotKey;
}

function formatAllowedItemSlots(itemDefinition) {
  return getItemAllowedSlots(itemDefinition)
    .map((slotKey) => formatEquipmentSlotLabel(slotKey))
    .join(" / ");
}

function createItemTooltipMarkup(itemDefinition) {
  const modifierLines = describeItemModifiers(itemDefinition);
  return `
    <span class="item-hover-tooltip" role="tooltip">
      <span class="status-label">${formatAllowedItemSlots(itemDefinition)}</span>
      <strong>${itemDefinition.name}</strong>
      <span class="item-hover-copy">${itemDefinition.description}</span>
      <span class="item-hover-modifiers">
        ${modifierLines.map((line) => `<span>${line}</span>`).join("")}
      </span>
    </span>
  `;
}

function createSkillTooltipMarkup(skillDefinition) {
  if (!skillDefinition) {
    return "";
  }

  return `
    <span class="item-hover-tooltip" role="tooltip">
      <span class="status-label">Active Skill</span>
      <strong>${skillDefinition.name}</strong>
      <span class="item-hover-copy">${skillDefinition.description}</span>
      <span class="item-hover-modifiers">
        <span>Level ${skillDefinition.level} / ${skillDefinition.maxLevel}</span>
        <span>Cooldown ${skillDefinition.cooldownSeconds}s</span>
      </span>
    </span>
  `;
}

function createCampSkillIconMarkup(skillDefinition) {
  return `
    <span class="camp-skill-icon-frame">
      ${createSkillVisualMarkup(skillDefinition)}
      ${createSkillTooltipMarkup(skillDefinition)}
    </span>
  `;
}

function createItemIconMarkup(itemDefinition) {
  return `
    <span class="item-icon-visual">
      ${createItemVisualMarkup(itemDefinition)}
    </span>
    ${createItemTooltipMarkup(itemDefinition)}
  `;
}

function createItemCardMarkup(itemDefinition) {
  const modifierLines = describeItemModifiers(itemDefinition);
  return `
    <div class="item-choice-head">
      <span class="item-choice-icon">
        <span class="item-icon-visual">
          ${createItemVisualMarkup(itemDefinition)}
        </span>
      </span>
      <div class="item-choice-copy">
        <span class="status-label">${formatAllowedItemSlots(itemDefinition)}</span>
        <strong>${itemDefinition.name}</strong>
      </div>
    </div>
    <p>${itemDefinition.description}</p>
    <div class="item-modifier-list">
      ${modifierLines.map((line) => `<span>${line}</span>`).join("")}
    </div>
  `;
}

function formatGold(value) {
  return `${Math.max(0, Math.floor(Number(value) || 0))} Gold`;
}

function formatPercent(value) {
  return `${Math.round((Number(value) || 0) * 100)}%`;
}

function describeDerivedStatusSummary(definition) {
  const statusSummary = definition?.statusSummary ?? {};
  const lines = [];

  if ((statusSummary.bleedChance ?? 0) > 0) {
    lines.push(
      `Bleed ${formatPercent(statusSummary.bleedChance)} for ${statusSummary.bleedDurationSeconds ?? 0}s at ${statusSummary.bleedDamagePerSecond ?? 0}/s`
    );
  }

  if ((statusSummary.burnChance ?? 0) > 0) {
    lines.push(
      `Burn ${formatPercent(statusSummary.burnChance)} for ${statusSummary.burnDurationSeconds ?? 0}s at ${statusSummary.burnDamagePerStep ?? 0} per ${statusSummary.burnDistanceStep ?? 0} moved`
    );
  }

  if ((statusSummary.poisonChance ?? 0) > 0) {
    lines.push(
      `Poison ${formatPercent(statusSummary.poisonChance)} at ${statusSummary.poisonThresholdHp ?? 0} HP`
    );
  }

  return lines;
}

function describeDerivedAuraSummary(definition) {
  const lines = [];

  if ((definition?.allyAttackIntervalAuraBonus ?? 0) > 0) {
    lines.push(`Nearby allies attack ${definition.allyAttackIntervalAuraBonus.toFixed(2)}s faster`);
  }

  if ((definition?.proximityAuraDamagePerSecond ?? 0) > 0) {
    lines.push(`Adjacent enemies take ${definition.proximityAuraDamagePerSecond.toFixed(2)} damage per second`);
  }

  return lines;
}

function getAttributeLabel(attributeKey) {
  return SLOT_ATTRIBUTE_DEFINITIONS.find((entry) => entry.key === attributeKey)?.label ?? attributeKey;
}

function getAttributeDefinition(attributeKey) {
  return SLOT_ATTRIBUTE_DEFINITIONS.find((entry) => entry.key === attributeKey) ?? null;
}

function createAttributeTooltipMarkup(attributeKey) {
  const definition = getAttributeDefinition(attributeKey);
  if (!definition) {
    return "";
  }
  const effectLines = Array.isArray(definition.effectLines) ? definition.effectLines : [];

  return `
    <span class="attribute-help" tabindex="0" aria-label="${definition.description}">
      ?
      <span class="item-hover-tooltip" role="tooltip">
        <strong>${definition.label}</strong>
        <span class="item-hover-copy">${definition.description}</span>
        ${
          effectLines.length
            ? `<span class="item-hover-modifiers">${effectLines.map((line) => `<span>${line}</span>`).join("")}</span>`
            : ""
        }
      </span>
    </span>
  `;
}

function getEventChoiceGoldRequirement(choice) {
  const possibleGoldCosts = [choice?.successEffects?.goldDelta, choice?.failureEffects?.goldDelta]
    .map((value) => Math.trunc(Number(value) || 0))
    .filter((value) => value < 0)
    .map((value) => Math.abs(value));

  return possibleGoldCosts.length ? Math.max(...possibleGoldCosts) : 0;
}

function getCampaignNodeActionLabel(node, pendingMode = null) {
  if (!node) {
    return "Choose Next Node";
  }

  if (pendingMode === "battle") {
    return "Start Battle";
  }

  return getCampaignNodeDefinition(node.nodeType)?.actionLabel ?? "Advance";
}

function describeCampaignNode(node) {
  if (!node) {
    return "Choose one of the reachable nodes to decide the next stretch of the march.";
  }

  const definition = getCampaignNodeDefinition(node.nodeType);
  const baseCopy = definition?.description ?? "Advance the march.";
  if (node.nodeType === "training") {
    return `${baseCopy} Current drill cost: ${node.payload?.goldCost ?? 0} gold for one targeted attribute point.`;
  }
  if (node.nodeType === "event") {
    const eventDefinition = getCampaignEventDefinition(node.payload?.eventId);
    return eventDefinition?.description ?? baseCopy;
  }
  if (node.nodeType === "random-event") {
    const outcomeDefinition = getCampaignRandomOutcomeDefinition(node.payload?.outcomeId);
    return outcomeDefinition?.description ?? baseCopy;
  }
  return baseCopy;
}

function describeCampaignEffects(effects = {}) {
  const lines = [];
  const goldDelta = Math.trunc(Number(effects.goldDelta) || 0);
  const campHpDelta = Math.trunc(Number(effects.campHpDelta) || 0);
  const runXp = Math.max(0, Number(effects.playerRunXp) || 0);
  const unitXp = Math.max(0, Number(effects.unitSlotXp) || 0);
  const itemCount = Math.max(0, Math.floor(Number(effects.randomItemCount) || 0));

  if (goldDelta > 0) {
    lines.push(`+${goldDelta} Gold`);
  } else if (goldDelta < 0) {
    lines.push(`${goldDelta} Gold`);
  }
  if (campHpDelta > 0) {
    lines.push(`+${campHpDelta} Camp HP`);
  } else if (campHpDelta < 0) {
    lines.push(`${campHpDelta} Camp HP`);
  }
  if (runXp > 0) {
    lines.push(`+${runXp} Run XP`);
  }
  if (unitXp > 0) {
    lines.push(`+${unitXp} Unit XP`);
  }
  if (itemCount > 0) {
    lines.push(`+${itemCount} Item${itemCount === 1 ? "" : "s"}`);
  }

  return lines;
}

function describeResolvedCampaignEffects(result = {}) {
  const lines = describeCampaignEffects(result);
  const awardedItems = Array.isArray(result.awardedItems) ? result.awardedItems : [];
  if (awardedItems.length === 1) {
    lines.push(`Item gained: ${awardedItems[0]}`);
  } else if (awardedItems.length > 1) {
    lines.push(`Items gained: ${awardedItems.join(", ")}`);
  }
  return lines;
}

function createCampaignOutcomeBodyHtml(intro, effectLines = []) {
  return `
    <p>${intro}</p>
    ${
      effectLines.length
        ? `<div class="campaign-effect-list campaign-effect-list--panel">${effectLines
            .map((line) => `<span>${line}</span>`)
            .join("")}</div>`
        : ""
    }
  `;
}

function createVictoryGoldSummaryMarkup(summary) {
  if (!summary) {
    return "";
  }

  const regionCompletionBonus = summary.regionCompletionBonus ?? null;

  return `
    <div class="reward-gold-summary">
      <div class="reward-gold-summary-head">
        <span class="status-label">Victory Gold</span>
        <strong>${summary.total}</strong>
      </div>
      <div class="reward-gold-breakdown">
        <span>Stage ${summary.missionStage}: +${summary.stageGold}</span>
        <span>Battle Pace${summary.battleDurationSeconds ? ` (${formatSeconds(summary.battleDurationSeconds)})` : ""}: +${summary.speedGold}</span>
        <span>Spared Supply: +${summary.thriftGold}</span>
        <span>Rare Bounty: +${summary.bountyGold}</span>
        ${
          regionCompletionBonus
            ? `<span>${regionCompletionBonus.label}: +${regionCompletionBonus.gold} Gold, +${regionCompletionBonus.playerRunXp} Run XP, +${regionCompletionBonus.unitSlotXp} Unit XP${regionCompletionBonus.healCampToFull ? ", Full Camp Heal" : ""}</span>`
            : ""
        }
      </div>
    </div>
  `;
}

function createMarketItemCardMarkup(itemDefinition) {
  return `
    <div class="market-item-mini-card">
      <span class="item-market-icon">
        ${createItemIconMarkup(itemDefinition)}
      </span>
      <span class="market-item-value">${formatGold(getItemMarketPrice(itemDefinition))}</span>
    </div>
  `;
}

function createMenuCard(title, copy) {
  const card = document.createElement("section");
  card.className = "screen-card";
  card.innerHTML = `
    <header class="screen-header">
      <h1>${title}</h1>
      <p>${copy}</p>
    </header>
    <div class="screen-content"></div>
  `;
  return card;
}

function setCampaignConnectionHighlight(mapGrid, nodeButtonMap, nodeId = null) {
  const overlay = mapGrid?.querySelector(".campaign-map-connections");
  const paths = [...(overlay?.querySelectorAll("path") ?? [])];
  if (!overlay || !paths.length) {
    return;
  }

  const connectedNodeIds = new Set();
  for (const path of paths) {
    const isConnected =
      Boolean(nodeId) &&
      (path.dataset.fromNodeId === nodeId || path.dataset.toNodeId === nodeId);
    path.classList.toggle("is-highlighted", isConnected);
    path.classList.toggle("is-muted", Boolean(nodeId) && !isConnected);
    if (isConnected) {
      connectedNodeIds.add(path.dataset.fromNodeId);
      connectedNodeIds.add(path.dataset.toNodeId);
    }
  }

  if (!nodeButtonMap) {
    return;
  }

  for (const [buttonNodeId, button] of nodeButtonMap.entries()) {
    button.classList.toggle("is-connection-source", Boolean(nodeId) && buttonNodeId === nodeId);
    button.classList.toggle(
      "is-connection-related",
      Boolean(nodeId) && buttonNodeId !== nodeId && connectedNodeIds.has(buttonNodeId)
    );
  }
}

function drawCampaignConnections(mapGrid, region, nodeButtonMap, highlightedNodeId = null) {
  if (!mapGrid || !region || !nodeButtonMap?.size) {
    return;
  }

  const existingOverlay = mapGrid.querySelector(".campaign-map-connections");
  existingOverlay?.remove();

  const svgNamespace = "http://www.w3.org/2000/svg";
  const overlay = document.createElementNS(svgNamespace, "svg");
  overlay.classList.add("campaign-map-connections");
  const gridRect = mapGrid.getBoundingClientRect();
  const overlayWidth = Math.max(Math.ceil(gridRect.width), Math.ceil(mapGrid.scrollWidth || 0));
  const overlayHeight = Math.max(Math.ceil(gridRect.height), Math.ceil(mapGrid.scrollHeight || 0));
  overlay.setAttribute("viewBox", `0 0 ${overlayWidth} ${overlayHeight}`);
  overlay.setAttribute("width", `${overlayWidth}`);
  overlay.setAttribute("height", `${overlayHeight}`);
  overlay.setAttribute("preserveAspectRatio", "none");
  const nodeLookup = new Map((region.nodes ?? []).map((node) => [node.nodeId, node]));
  const centerLane = Math.max(0, (Number(region.maxLaneCount) || 1) - 1) / 2;

  for (const connection of region.connections ?? []) {
    const fromNode = nodeButtonMap.get(connection.fromNodeId);
    const toNode = nodeButtonMap.get(connection.toNodeId);
    if (!fromNode || !toNode) {
      continue;
    }

    const fromRect = fromNode.getBoundingClientRect();
    const toRect = toNode.getBoundingClientRect();
    const startX = fromRect.left - gridRect.left + mapGrid.scrollLeft + fromRect.width / 2;
    const startY = fromRect.top - gridRect.top + mapGrid.scrollTop + fromRect.height / 2;
    const endX = toRect.left - gridRect.left + mapGrid.scrollLeft + toRect.width / 2;
    const endY = toRect.top - gridRect.top + mapGrid.scrollTop + toRect.height / 2;
    const controlOffset = Math.max(24, Math.abs(endX - startX) * 0.32);
    const connectionPath = document.createElementNS(svgNamespace, "path");
    const fromNodeDefinition = nodeLookup.get(connection.fromNodeId);
    const toNodeDefinition = nodeLookup.get(connection.toNodeId);
    const fromLane =
      fromNodeDefinition?.payload?.isEntry || fromNodeDefinition?.payload?.isExit
        ? centerLane
        : Number(fromNodeDefinition?.lane);
    const toLane =
      toNodeDefinition?.payload?.isEntry || toNodeDefinition?.payload?.isExit
        ? centerLane
        : Number(toNodeDefinition?.lane);
    const laneShift = Math.max(
      0,
      Math.min(2, Math.abs((Number(toLane) || 0) - (Number(fromLane) || 0)))
    );

    connectionPath.setAttribute(
      "d",
      `M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`
    );
    connectionPath.dataset.fromNodeId = connection.fromNodeId;
    connectionPath.dataset.toNodeId = connection.toNodeId;
    if (fromNode.classList.contains("is-pending") || toNode.classList.contains("is-pending")) {
      connectionPath.classList.add("is-pending-path");
    } else if (fromNode.classList.contains("is-visible") || toNode.classList.contains("is-visible")) {
      connectionPath.classList.add("is-visible-path");
    } else if (
      fromNode.classList.contains("is-completed") &&
      toNode.classList.contains("is-completed")
    ) {
      connectionPath.classList.add("is-completed-path");
    } else {
      connectionPath.classList.add("is-future-path");
    }
    connectionPath.classList.add("is-lane-shift", `is-lane-shift-${laneShift}`);
    overlay.append(connectionPath);
  }

  mapGrid.prepend(overlay);
  setCampaignConnectionHighlight(mapGrid, nodeButtonMap, highlightedNodeId);
}

function createUnitDetailMarkup(slot, factionBonuses = null) {
  const definition = getDerivedUnitDefinition(slot, factionBonuses);
  if (!definition) {
    return `
      <span class="status-label">Selected Slot</span>
      <h2>${slot.displayName}</h2>
      <p>This slot is not assigned to a unit yet.</p>
    `;
  }

  const attributes = {
    ...createDefaultSlotAttributes(),
    ...(slot.attributes ?? {})
  };

  const attributeRows = SLOT_ATTRIBUTE_DEFINITIONS.map(
    ({ key, label }) => `
      <div class="attribute-row">
        <div class="attribute-copy compact">
          <strong>${label}</strong>
          ${createAttributeTooltipMarkup(key)}
        </div>
        <div class="attribute-actions">
          <span class="attribute-value">${attributes[key]}</span>
          ${
            slot.unspentAttributePoints > 0
              ? `<button class="attribute-add-button" type="button" data-attribute-add="${key}">+</button>`
              : `<span class="attribute-add-placeholder" aria-hidden="true"></span>`
          }
        </div>
      </div>
    `
  ).join("");

  const extendedRows = [
    `<div class="unit-stat-row"><span>Max HP</span><strong>${definition.maxHp}</strong></div>`,
    `<div class="unit-stat-row"><span>Speed</span><strong>${definition.moveSpeed}</strong></div>`,
    `<div class="unit-stat-row"><span>${definition.attackRange >= 80 ? "Ranged Damage" : "Melee Damage"}</span><strong>${formatDamageRange(definition)}</strong></div>`,
    `<div class="unit-stat-row"><span>Attack Speed</span><strong>${formatSeconds(definition.attackInterval)}</strong></div>`,
    definition.attackRange >= 80
      ? `<div class="unit-stat-row"><span>Range</span><strong>${definition.attackRange}</strong></div>`
      : "",
    `<div class="unit-stat-row"><span>Armor</span><strong>${definition.armor ?? 0}</strong></div>`,
    `<div class="unit-stat-row"><span>Pierce</span><strong>${definition.piercingDamage ?? 0}</strong></div>`,
    `<div class="unit-stat-row"><span>Crit Chance</span><strong>${formatPercent(definition.criticalChance ?? 0)}</strong></div>`,
    `<div class="unit-stat-row"><span>Crit Damage</span><strong>x${Number(definition.criticalDamageMultiplier ?? 1).toFixed(2)}</strong></div>`,
    `<div class="unit-stat-row"><span>Dodge</span><strong>${formatPercent(definition.dodgeChance ?? 0)}</strong></div>`,
    `<div class="unit-stat-row"><span>Stun</span><strong>${formatPercent(definition.stunChance ?? 0)}</strong></div>`,
    (definition.maxAttackTargets ?? 1) > 1
      ? `<div class="unit-stat-row"><span>Targets</span><strong>${definition.maxAttackTargets}</strong></div>`
      : "",
    `<div class="unit-stat-row"><span>Cost</span><strong>${definition.cost}</strong></div>`,
    `<div class="unit-stat-row"><span>Cooldown</span><strong>${formatSeconds(definition.cooldown)}</strong></div>`
  ]
    .filter(Boolean)
    .join("");
  const statusLines = describeDerivedStatusSummary(definition);
  const auraLines = describeDerivedAuraSummary(definition);

  return `
    <div class="unit-sheet-inline-meta">
      <span class="unit-sheet-inline-meta-copy">Points available: <strong>${slot.unspentAttributePoints ?? 0}</strong></span>
      ${
        (slot.pendingPassiveChoices?.length ?? 0) > 0
          ? `<small class="camp-pending-passive-copy">Passive choice ready</small>`
          : ""
      }
    </div>
    <div class="camp-detail-body unit-sheet-detail-stack">
      <div class="unit-sheet-summary-grid">
        <div class="attribute-points-summary unit-sheet-summary-card">
          <span>Role</span>
          <strong>${describeRole(definition)}</strong>
        </div>
        <div class="attribute-points-summary unit-sheet-summary-card">
          <span>Rank</span>
          <strong>${slot.level}</strong>
        </div>
        <div class="attribute-points-summary unit-sheet-summary-card">
          <span>XP</span>
          <strong>${slot.xp} / ${slot.nextLevelXp}</strong>
        </div>
      </div>
      <section class="unit-sheet-detail-group">
        <span class="status-label">Attributes</span>
        <div class="attribute-list unit-sheet-attribute-list">${attributeRows}</div>
      </section>
      <section class="unit-sheet-detail-group">
        <span class="status-label">Unit Info</span>
        <div class="unit-stat-grid compact-detail-grid compact-camp-grid unit-sheet-stat-grid unit-sheet-info-grid">${extendedRows}</div>
        ${
          statusLines.length || auraLines.length
            ? `
              <div class="camp-detail-copy">
                ${statusLines.length ? `<p><strong>Statuses:</strong> ${statusLines.join(" | ")}</p>` : ""}
                ${auraLines.length ? `<p><strong>Auras:</strong> ${auraLines.join(" | ")}</p>` : ""}
              </div>
            `
            : ""
        }
      </section>
    </div>
  `;
}

function createUnitPassiveMarkup(slot, factionBonuses = null) {
  const definition = getDerivedUnitDefinition(slot, factionBonuses);
  if (!definition) {
    return `<div class="camp-passive-empty">No unit data is available for this slot.</div>`;
  }

  const resolvedPassives = getResolvedUnitPassives(
    slot,
    getUnitDefinition(getPlayerSlotDefinitionId(slot)) ?? definition
  );
  if (!resolvedPassives.length) {
    return `<div class="camp-passive-empty">No unit passives unlocked yet.</div>`;
  }

  return `
    <div class="camp-passive-list compact">
      ${resolvedPassives
        .map(
          (passive) => `
            <div class="camp-passive-item">
              <strong>${passive.name}</strong>
              <span>Lv ${passive.level}</span>
              <p>${passive.description}</p>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

export function createAppController(root) {
  let profile = loadProfile(PLAYER_UNIT_BASES, PLAYER_SKILLS);
  let battleRuntime = null;
  let currentMode = "menu";
  let pendingCampDialog = null;
  let campManagementModalOpen = false;
  let inventoryModalOpen = false;
  let marketModalOpen = false;
  let trainingModalOpen = false;
  let eventModalOpen = false;
  let randomEventModalOpen = false;
  let campDebugModalOpen = false;
  let debugNodeLaunchContext = null;
  let unitSheetSlotId = null;
  let pendingUnitPassiveSlotId = null;
  let lastVictoryRewardSummary = null;
  let configNotice = "";
  const handleGlobalKeydown = (event) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      currentMode !== "camp" ||
      event.key?.toLowerCase() !== "h" ||
      isTextInputTarget(event.target)
    ) {
      return;
    }

    event.preventDefault();
    campDebugModalOpen = !campDebugModalOpen;
    if (!campDebugModalOpen) {
      clearDebugNodeLaunchContext();
    }
    renderCamp();
  };

  window.addEventListener("keydown", handleGlobalKeydown);

  function persistProfile() {
    saveProfile(profile);
  }

  function clearTransientUiState({ clearRewardSummary = true } = {}) {
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    campDebugModalOpen = false;
    debugNodeLaunchContext = null;
    unitSheetSlotId = null;
    pendingUnitPassiveSlotId = null;
    pendingCampDialog = null;
    if (clearRewardSummary) {
      lastVictoryRewardSummary = null;
    }
  }

  function ensureRunActive() {
    if (profile.hasActiveRun) {
      return;
    }

    profile = setRunActive(profile, true);
    persistProfile();
  }

  function startNewRun() {
    clearSavedBattleReports();
    profile = setRunActive(resetProfile(PLAYER_UNIT_BASES, PLAYER_SKILLS), true);
    persistProfile();
    clearTransientUiState();
    renderCamp();
  }

  function resetRunToMainMenu() {
    profile = resetProfile(PLAYER_UNIT_BASES, PLAYER_SKILLS);
    clearTransientUiState();
    renderMainMenu();
  }

  function stopBattle() {
    if (battleRuntime) {
      battleRuntime.destroy();
      battleRuntime = null;
    }
  }

  function setMode(mode) {
    currentMode = mode;
    root.classList.remove("mode-menu", "mode-camp", "mode-battle");
    root.classList.add(`mode-${mode}`);
  }

  function isDebugNodeLaunch(type = null) {
    return Boolean(
      debugNodeLaunchContext &&
        (type === null || debugNodeLaunchContext.type === type)
    );
  }

  function closeCampDebugModal() {
    campDebugModalOpen = false;
  }

  function clearDebugNodeLaunchContext() {
    debugNodeLaunchContext = null;
  }

  function getPendingCampaignNodeMode() {
    return profile.campaignState?.pendingNode?.mode ?? null;
  }

  function closeCampaignNodeModals() {
    campManagementModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    clearDebugNodeLaunchContext();
  }

  function getDebugTrainingCost() {
    return (
      campaignBalance.trainingAttributePointBaseCost +
      Math.max(0, Number(profile.campaignState?.currentRegionIndex) || 0) *
        campaignBalance.trainingAttributePointCostPerRegion
    );
  }

  function getActiveTrainingCost() {
    if (isDebugNodeLaunch("training")) {
      return Math.max(
        0,
        Number(debugNodeLaunchContext?.goldCost) || getDebugTrainingCost()
      );
    }

    const pendingNode = getCampaignPendingNode(profile.campaignState);
    return Math.max(0, Number(pendingNode?.payload?.goldCost) || 0);
  }

  function getActiveEventDefinition() {
    if (isDebugNodeLaunch("event")) {
      return getCampaignEventDefinition(debugNodeLaunchContext?.eventId);
    }

    const pendingNode = getCampaignPendingNode(profile.campaignState);
    return getCampaignEventDefinition(pendingNode?.payload?.eventId);
  }

  function getActiveRandomOutcomeDefinition() {
    if (isDebugNodeLaunch("random-event")) {
      return getCampaignRandomOutcomeDefinition(debugNodeLaunchContext?.outcomeId);
    }

    const pendingNode = getCampaignPendingNode(profile.campaignState);
    return getCampaignRandomOutcomeDefinition(pendingNode?.payload?.outcomeId);
  }

  function openCampDebugAction(type, payload = {}) {
    campDebugModalOpen = false;
    debugNodeLaunchContext = {
      type,
      ...payload
    };

    if (type === "battle") {
      clearDebugNodeLaunchContext();
      renderBattle(buildBattleLoadout(profile));
      return;
    }

    if (type === "market") {
      openMarketModal();
      return;
    }

    if (type === "engineers-guild") {
      openCampManagementModal();
      return;
    }

    if (type === "training") {
      openTrainingModal();
      return;
    }

    if (type === "event") {
      openEventModal();
      return;
    }

    if (type === "random-event") {
      resolveRandomCampaignOutcome(getActiveRandomOutcomeDefinition());
    }
  }

  function completeCurrentCampaignNode(historyEntry = {}) {
    profile = completePendingCampaignNode(profile, historyEntry);
    persistProfile();
    closeCampaignNodeModals();
  }

  function getUnitSheetDetailMarkup(slotId) {
    const slot = profile.unitSlots.find((entry) => entry.slotId === slotId);
    if (!slot) {
      return `
        <span class="status-label">Unit Sheet</span>
        <h2>No Selection</h2>
        <p>Select an unlocked unit slot to inspect its current data.</p>
      `;
    }

    return createUnitDetailMarkup(slot, getFactionBonusesForProfile(profile, "player"));
  }

  function openCampDialog(dialog) {
    pendingCampDialog = dialog;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeCampDialog() {
    pendingCampDialog = null;
    renderCamp();
  }

  function openCampManagementModal() {
    campManagementModalOpen = true;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeCampManagementModal() {
    campManagementModalOpen = false;
    if (isDebugNodeLaunch("engineers-guild")) {
      clearDebugNodeLaunchContext();
    }
    renderCamp();
  }

  function openInventoryModal() {
    inventoryModalOpen = true;
    campManagementModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeInventoryModal() {
    inventoryModalOpen = false;
    renderCamp();
  }

  function openMarketModal() {
    if (!marketModalOpen) {
      profile = restockMarketOffers(profile);
      persistProfile();
    }
    marketModalOpen = true;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeMarketModal() {
    marketModalOpen = false;
    if (isDebugNodeLaunch("market")) {
      clearDebugNodeLaunchContext();
    }
    renderCamp();
  }

  function openUnitSheetModal(slotId) {
    unitSheetSlotId = slotId;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    renderCamp();
  }

  function closeUnitSheetModal() {
    unitSheetSlotId = null;
    renderCamp();
  }

  function openUnitPassiveDialog(slotId) {
    pendingUnitPassiveSlotId = slotId;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeUnitPassiveDialog() {
    pendingUnitPassiveSlotId = null;
    renderCamp();
  }

  function openTrainingModal() {
    trainingModalOpen = true;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeTrainingModal() {
    trainingModalOpen = false;
    if (isDebugNodeLaunch("training")) {
      clearDebugNodeLaunchContext();
    }
    renderCamp();
  }

  function openEventModal() {
    eventModalOpen = true;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    randomEventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeEventModal() {
    eventModalOpen = false;
    if (isDebugNodeLaunch("event")) {
      clearDebugNodeLaunchContext();
    }
    renderCamp();
  }

  function openRandomEventModal() {
    randomEventModalOpen = true;
    campManagementModalOpen = false;
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    unitSheetSlotId = null;
    renderCamp();
  }

  function closeRandomEventModal() {
    randomEventModalOpen = false;
    if (isDebugNodeLaunch("random-event")) {
      clearDebugNodeLaunchContext();
    }
    renderCamp();
  }

  function startPendingCampaignBattle() {
    const pendingNode = getCampaignPendingNode(profile.campaignState);
    if (!pendingNode || (pendingNode.nodeType !== "battle" && getPendingCampaignNodeMode() !== "battle")) {
      return;
    }

    const unlockedUnitSlots = profile.unitSlots.filter(
      (slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot)
    );
    if (!unlockedUnitSlots.length) {
      openCampDialog({
        title: "Battle Cannot Start",
        body: "At least one unlocked unit slot must remain assigned before marching out.",
        confirmLabel: "Return",
        onConfirm: () => closeCampDialog(),
        onCancel: null
      });
      return;
    }

    const hasEmptyUnlockedSkillSlot = profile.skillSlots.some(
      (slot) => slot.isUnlocked && !slot.equippedSkillId
    );
    if (hasEmptyUnlockedSkillSlot) {
      openCampDialog({
        title: "Empty Skill Slot",
        body: "One of your unlocked skill slots is empty. You can continue to battle, but that slot will remain unused.",
        confirmLabel: "Continue Anyway",
        cancelLabel: "Stay In Camp",
        onConfirm: () => renderBattle(buildBattleLoadout(profile)),
        onCancel: () => closeCampDialog()
      });
      return;
    }

    renderBattle(buildBattleLoadout(profile));
  }

  function openPendingCampaignNodeAction() {
    clearDebugNodeLaunchContext();
    const pendingNode = getCampaignPendingNode(profile.campaignState);
    if (!pendingNode) {
      return;
    }

    if (pendingNode.nodeType === "battle" || getPendingCampaignNodeMode() === "battle") {
      startPendingCampaignBattle();
      return;
    }

    if (pendingNode.nodeType === "market") {
      openMarketModal();
      return;
    }

    if (pendingNode.nodeType === "engineers-guild") {
      openCampManagementModal();
      return;
    }

    if (pendingNode.nodeType === "training") {
      openTrainingModal();
      return;
    }

    if (pendingNode.nodeType === "event") {
      openEventModal();
      return;
    }

    if (pendingNode.nodeType === "random-event") {
      resolveRandomCampaignOutcome(
        getCampaignRandomOutcomeDefinition(pendingNode?.payload?.outcomeId)
      );
    }
  }

  function resolveCampaignEventChoice(eventDefinition, choice) {
    if (!eventDefinition || !choice) {
      return;
    }

    if ((profile.gold ?? 0) < getEventChoiceGoldRequirement(choice)) {
      return;
    }

    const isDebugEvent = isDebugNodeLaunch("event");
    const wasSuccessful = Math.random() <= Math.max(0, Math.min(1, Number(choice.successChance) || 0));
    const appliedEffects = wasSuccessful ? choice.successEffects : choice.failureEffects;
    const eventResolution = applyCampaignEffectsWithResult(profile, appliedEffects);
    profile = eventResolution.profile;
    persistProfile();

    if (!wasSuccessful && choice.failureTriggersBattle) {
      if (!isDebugEvent) {
        profile = setCampaignPendingNodeMode(
          profile,
          "battle",
          `${eventDefinition.name}: ${choice.label}`
        );
        persistProfile();
      }
      closeCampaignNodeModals();
      eventModalOpen = false;
      renderBattle(buildBattleLoadout(profile));
      return;
    }

    if (!isDebugEvent) {
      profile = completePendingCampaignNode(profile, {
        result: wasSuccessful ? "success" : "failure",
        notes: [eventDefinition.name, choice.label]
      });
      persistProfile();
    }

    eventModalOpen = false;
    if (isDebugEvent) {
      clearDebugNodeLaunchContext();
    }
    openCampDialog({
      title: eventDefinition.name,
      bodyHtml: createCampaignOutcomeBodyHtml(
        wasSuccessful
          ? `${choice.label} succeeded. The column regroups and advances.`
          : `${choice.label} failed, but the march survives the setback.`,
        describeResolvedCampaignEffects(eventResolution.result)
      ),
      confirmLabel: "Continue",
      onConfirm: () => closeCampDialog(),
      onCancel: null
    });
  }

  function resolveRandomCampaignOutcome(outcomeDefinition) {
    if (!outcomeDefinition) {
      return;
    }

    const isDebugOutcome = isDebugNodeLaunch("random-event");
    const outcomeResolution = applyCampaignEffectsWithResult(profile, outcomeDefinition.effects);
    profile = outcomeResolution.profile;
    if (!isDebugOutcome) {
      profile = completePendingCampaignNode(profile, {
        result: "completed",
        notes: [outcomeDefinition.name]
      });
    }
    persistProfile();
    randomEventModalOpen = false;
    if (isDebugOutcome) {
      clearDebugNodeLaunchContext();
    }
    openCampDialog({
      title: outcomeDefinition.name,
      bodyHtml: createCampaignOutcomeBodyHtml(
        outcomeDefinition.description,
        describeResolvedCampaignEffects(outcomeResolution.result)
      ),
      confirmLabel: "Continue",
      onConfirm: () => closeCampDialog(),
      onCancel: null
    });
  }

  function handleBattleResolved(outcome, activeUnitSlotIds, battleSummary = {}) {
    if (outcome === "victory") {
      const pendingCampaignNode = getCampaignPendingNode(profile.campaignState);
      const currentRegion = getCampaignCurrentRegion(profile.campaignState);
      const regionCompletionReward =
        pendingCampaignNode?.nodeId === currentRegion?.exitNodeId
          ? getPendingRegionCompletionReward(profile)
          : null;
      const missionStage = getProfileMissionStage(profile);
      profile = awardUnitSlotXp(profile, activeUnitSlotIds, unitSlotBalance.xpPerVictory);
      const victoryProgress = awardPlayerVictoryProgress(
        profile,
        battleSummary,
        missionStage,
        Math.random,
        {
          regionCompletionReward
        }
      );
      profile = completePendingCampaignNode(
        {
          ...victoryProgress.profile,
          wins: victoryProgress.profile.wins + 1
        },
        {
          result: "victory",
          notes: [getCampaignPendingNode(profile.campaignState)?.nodeType === "event" ? "Event battle" : "Battle"]
        }
      );
      lastVictoryRewardSummary = victoryProgress.rewardSummary;
    } else if (outcome === "defeat") {
      profile = {
        ...profile,
        losses: profile.losses + 1
      };
      lastVictoryRewardSummary = null;
    }

    persistProfile();
  }

  function bindCampDetailInteractions(detailsPanel, slotId) {
    if (!slotId) {
      return;
    }

    for (const addButton of detailsPanel.querySelectorAll("[data-attribute-add]")) {
      addButton.addEventListener("click", () => {
        profile = spendUnitAttributePoint(
          profile,
          slotId,
          addButton.dataset.attributeAdd
        );
        persistProfile();
        renderCamp();
      });
    }
  }

  function renderMainMenu() {
    stopBattle();
    setMode("menu");
    root.innerHTML = "";
    clearTransientUiState();

    const screen = document.createElement("div");
    screen.className = "app-screen";

    const card = createMenuCard(
      "The Long March Codex",
      "Marshal your camp, ready your skills, and march into the next battle."
    );
    const content = card.querySelector(".screen-content");

    const actions = document.createElement("div");
    actions.className = "screen-actions";

    const primaryButton = document.createElement("button");
    primaryButton.className = "menu-button";
    primaryButton.type = "button";
    primaryButton.textContent = profile.hasActiveRun ? "Continue Run" : "Play";
    primaryButton.addEventListener("click", () => renderCamp());

    actions.append(primaryButton);

    if (profile.hasActiveRun) {
      const newRunButton = document.createElement("button");
      newRunButton.className = "menu-button secondary";
      newRunButton.type = "button";
      newRunButton.textContent = "New Run";
      newRunButton.addEventListener("click", () => startNewRun());
      actions.append(newRunButton);
    }

    const configButton = document.createElement("button");
    configButton.className = "menu-button secondary";
    configButton.type = "button";
    configButton.textContent = "Configuration";
    configButton.addEventListener("click", () => renderConfiguration());

    actions.append(configButton);
    content.append(actions);
    screen.append(card);
    root.append(screen);
  }

  function renderConfiguration() {
    stopBattle();
    setMode("menu");
    root.innerHTML = "";
    clearTransientUiState();

    const screen = document.createElement("div");
    screen.className = "app-screen";

    const card = createMenuCard(
      "Configuration",
      "Use this screen for prototype-level settings and progression maintenance."
    );
    const content = card.querySelector(".screen-content");

    const section = document.createElement("section");
    section.className = "camp-section";
    section.innerHTML = `
      <h3>Progress</h3>
      <p>Resetting progress restores player and enemy progression, campaign route state, gold, market stock, slot unlocks, inventory, ranks, unlocked skills, and skill assignments to their defaults.</p>
    `;

    const actions = document.createElement("div");
    actions.className = "screen-actions";

    const resetButton = document.createElement("button");
    resetButton.className = "menu-button danger";
    resetButton.type = "button";
    resetButton.textContent = "Reset Progress";
      resetButton.addEventListener("click", () => {
        profile = resetProfile(PLAYER_UNIT_BASES, PLAYER_SKILLS);
        inventoryModalOpen = false;
        marketModalOpen = false;
        unitSheetSlotId = null;
        pendingUnitPassiveSlotId = null;
        lastVictoryRewardSummary = null;
        configNotice = "Progress reset to default camp state.";
        renderConfiguration();
      });

    const backButton = document.createElement("button");
    backButton.className = "menu-button secondary";
    backButton.type = "button";
    backButton.textContent = "Back To Main Menu";
    backButton.addEventListener("click", () => {
      configNotice = "";
      renderMainMenu();
    });

    actions.append(resetButton, backButton);
    content.append(section, actions);

    if (configNotice) {
      const notice = document.createElement("div");
      notice.className = "camp-warning";
      notice.textContent = configNotice;
      content.append(notice);
    }

    screen.append(card);
    root.append(screen);

  }

  function renderCamp() {
    stopBattle();
    setMode("camp");
    root.innerHTML = "";
    ensureRunActive();

    if (
      pendingUnitPassiveSlotId &&
      !profile.unitSlots.some(
        (slot) => slot.slotId === pendingUnitPassiveSlotId && (slot.pendingPassiveChoices?.length ?? 0) > 0
      )
    ) {
      pendingUnitPassiveSlotId = null;
    }

    if (
      unitSheetSlotId &&
      !profile.unitSlots.some(
        (slot) => slot.slotId === unitSheetSlotId && slot.isUnlocked && getPlayerSlotDefinitionId(slot)
      )
    ) {
      unitSheetSlotId = null;
    }

    const activePendingNode = getCampaignPendingNode(profile.campaignState);
    const activeCampModalType = debugNodeLaunchContext?.type ?? activePendingNode?.nodeType ?? null;
    if (campManagementModalOpen && activeCampModalType !== "engineers-guild") {
      campManagementModalOpen = false;
    }
    if (marketModalOpen && activeCampModalType !== "market") {
      marketModalOpen = false;
    }
    if (trainingModalOpen && activeCampModalType !== "training") {
      trainingModalOpen = false;
    }
    if (eventModalOpen && activeCampModalType !== "event") {
      eventModalOpen = false;
    }
    if (randomEventModalOpen && activeCampModalType !== "random-event") {
      randomEventModalOpen = false;
    }

    const screen = document.createElement("div");
    screen.className = "app-screen camp-screen";

    const card = document.createElement("section");
    card.className = "screen-card camp-screen-redesign";
    card.innerHTML = `
      <header class="screen-header">
        <h1>Camp</h1>
        <p>Review your standing force, assign one active skill, and prepare the next march.</p>
      </header>
      <div class="screen-content"></div>
    `;

    const content = card.querySelector(".screen-content");
    const campaignState = profile.campaignState;
    const currentRegion = getCampaignCurrentRegion(campaignState);
    const currentNode = getCampaignCurrentNode(campaignState);
    const pendingNode = getCampaignPendingNode(campaignState);
    const reachableNodes = getCampaignReachableNodes(campaignState);
    const pendingNodeDefinition = pendingNode ? getCampaignNodeDefinition(pendingNode.nodeType) : null;
    const currentCommander = getEnemyAiProfile(profile.enemyRun.profileId);
    const unlockedUnitCount = profile.unitSlots.filter((slot) => slot.isUnlocked).length;
    const unlockedSkillCount = profile.skillSlots.filter((slot) => slot.isUnlocked).length;
    const nextUnitUnlockableSlot = profile.unitSlots.find((slot) => !slot.isUnlocked) ?? null;
    const nextSkillUnlockableSlot = profile.skillSlots.find((slot) => !slot.isUnlocked) ?? null;
    const nextUnitUnlockCost = getNextUnitSlotUnlockCost(unlockedUnitCount);
    const nextSkillUnlockCost = getNextSkillSlotUnlockCost(unlockedSkillCount);
    const playerCampMaxHp = getCampMaxHpForProfile(profile, "player");
    const playerCampCurrentHp = Math.max(
      0,
      Math.min(playerCampMaxHp, profile.playerCampState?.currentHp ?? playerCampMaxHp)
    );

    const summary = document.createElement("div");
    summary.className = "camp-summary";
    summary.innerHTML = `
      <div class="camp-counter"><span class="status-label">Player Level</span><strong>${profile.playerRun.level}</strong></div>
      <div class="camp-counter"><span class="status-label">XP To Level</span><strong>${profile.playerRun.xp} / ${profile.playerRun.nextLevelXp}</strong></div>
      <div class="camp-counter"><span class="status-label">Gold</span><strong>${profile.gold}</strong></div>
      <div class="camp-counter"><span class="status-label">Camp HP</span><strong>${playerCampCurrentHp} / ${playerCampMaxHp}</strong></div>
    `;

    const actionColumn = document.createElement("div");
    actionColumn.className = "camp-action-column";

    const primaryNodeButton = document.createElement("button");
    primaryNodeButton.className = "menu-button";
    primaryNodeButton.type = "button";
    primaryNodeButton.textContent = pendingNode
      ? getCampaignNodeActionLabel(pendingNode, getPendingCampaignNodeMode())
      : reachableNodes.length
        ? "Choose Next Node"
        : "Campaign Complete";
    primaryNodeButton.disabled = !pendingNode;
    primaryNodeButton.addEventListener("click", () => openPendingCampaignNodeAction());
    actionColumn.append(primaryNodeButton);

    const backButton = document.createElement("button");
    backButton.className = "menu-button secondary";
    backButton.type = "button";
    backButton.textContent = "Back To Main Menu";
    backButton.addEventListener("click", () => renderMainMenu());

    const inventoryButton = document.createElement("button");
    inventoryButton.className = "menu-button secondary";
    inventoryButton.type = "button";
    inventoryButton.textContent = "Inventory";
    inventoryButton.addEventListener("click", () => openInventoryModal());

    actionColumn.append(inventoryButton, backButton);
    summary.append(actionColumn);

    const stage = document.createElement("div");
    stage.className = "camp-stage camp-stage--mission-only";

    const missionPanel = document.createElement("section");
    missionPanel.className = "camp-panel mission-selection-panel";
    missionPanel.innerHTML = `
      <div class="campaign-panel-head">
        <div>
          <span class="status-label">Current Region</span>
          <h2>${currentRegion?.name ?? "Campaign Route"}</h2>
          <p>${currentRegion?.theme ?? "Choose the next road from camp."}</p>
        </div>
        <div class="campaign-panel-context">
          <span class="status-label">Enemy Commander</span>
          <strong>${currentCommander?.name ?? "Unknown"}</strong>
        </div>
      </div>
      <div class="campaign-map-grid"></div>
      <div class="campaign-selected-panel"></div>
    `;

    const mapGrid = missionPanel.querySelector(".campaign-map-grid");
    mapGrid.style.setProperty("--campaign-columns", `${currentRegion?.mapColumnCount ?? 10}`);
    mapGrid.style.setProperty("--campaign-lanes", `${currentRegion?.maxLaneCount ?? 5}`);
    const nodeButtonMap = new Map();
    for (const node of currentRegion?.nodes ?? []) {
      const nodeDefinition = getCampaignNodeDefinition(node.nodeType);
      const nodeState = getCampaignNodeState(campaignState, node.nodeId);
      const nodeButton = document.createElement("button");
      const isEntryOrExit =
        node.nodeId === currentRegion?.entryNodeId || node.nodeId === currentRegion?.exitNodeId;
      const nodeLaneCenter = isEntryOrExit
        ? Math.max(0, (Number(currentRegion?.maxLaneCount) || 1) - 1) / 2
        : node.lane;
      nodeButton.type = "button";
      nodeButton.className = `campaign-node-button is-${nodeState} is-${node.nodeType} ${isEntryOrExit ? "is-entry-or-exit" : ""}`;
      nodeButton.dataset.nodeId = node.nodeId;
      nodeButton.dataset.laneCenter = `${nodeLaneCenter}`;
      nodeButton.style.gridColumn = `${node.depth + 1}`;
      nodeButton.style.gridRow = `${node.lane + 1}`;
      nodeButton.innerHTML = `<span class="campaign-node-label">${nodeDefinition?.shortLabel ?? node.nodeType}</span>`;
      nodeButton.title = `${nodeDefinition?.name ?? node.nodeType}: ${describeCampaignNode(node)}`;

      const isSelectable = nodeState === "visible" || nodeState === "pending";
      nodeButton.classList.toggle("is-selectable", isSelectable);
      nodeButton.setAttribute("aria-disabled", isSelectable ? "false" : "true");
      nodeButton.addEventListener("click", () => {
        if (!isSelectable) {
          return;
        }
        profile = selectCampaignNode(profile, node.nodeId);
        persistProfile();
        closeCampaignNodeModals();
        renderCamp();
      });
      const restoreConnectionPreview = () =>
        setCampaignConnectionHighlight(
          mapGrid,
          nodeButtonMap,
          pendingNode?.nodeId ?? currentNode?.nodeId ?? null
        );
      nodeButton.addEventListener("mouseenter", () =>
        setCampaignConnectionHighlight(mapGrid, nodeButtonMap, node.nodeId)
      );
      nodeButton.addEventListener("mouseleave", restoreConnectionPreview);
      nodeButton.addEventListener("focus", () =>
        setCampaignConnectionHighlight(mapGrid, nodeButtonMap, node.nodeId)
      );
      nodeButton.addEventListener("blur", restoreConnectionPreview);
      mapGrid.append(nodeButton);
      nodeButtonMap.set(node.nodeId, nodeButton);
    }

    const selectedPanel = missionPanel.querySelector(".campaign-selected-panel");
    if (pendingNode) {
      selectedPanel.innerHTML = `
        <div class="campaign-selected-copy">
          <span class="status-label">${pendingNodeDefinition?.name ?? pendingNode.nodeType}</span>
          <p>${describeCampaignNode(pendingNode)}</p>
        </div>
      `;
    } else {
      selectedPanel.innerHTML = `
        <div class="campaign-selected-copy">
          <span class="status-label">Current Position</span>
          <p>${describeCampaignNode(currentNode)}</p>
        </div>
      `;
    }

    stage.append(missionPanel);

    const skillsStrip = document.createElement("section");
    skillsStrip.className = "active-skills-strip camp-section";
    skillsStrip.innerHTML = `<h3>Available Skills</h3>`;

    const skillStrip = document.createElement("div");
    skillStrip.className = "available-skill-strip compact-skill-strip";

    for (const skill of getResolvedActiveSkills(profile.playerRun)) {
      const skillCard = document.createElement("button");
      skillCard.className = "available-skill-card skill-icon-card";
      skillCard.type = "button";
      skillCard.draggable = true;
      skillCard.innerHTML = `
        ${createCampSkillIconMarkup(skill)}
        <span class="skill-card-level">Lv ${skill.level}</span>
      `;
      skillCard.addEventListener("dragstart", (event) => {
        event.dataTransfer?.setData("text/plain", skill.id);
        event.dataTransfer.effectAllowed = "move";
        skillCard.classList.add("is-dragging");
      });
      skillCard.addEventListener("dragend", () => {
        skillCard.classList.remove("is-dragging");
      });
      skillStrip.append(skillCard);
    }

    skillsStrip.append(skillStrip);

    const passiveSection = document.createElement("section");
    passiveSection.className = "camp-section passive-skill-section";
    passiveSection.innerHTML = `<h3>Passive Skills Unlocked This Run</h3>`;

    const passiveList = document.createElement("div");
    passiveList.className = "passive-skill-list";
    const passiveSkills = getResolvedPassiveSkills(profile.playerRun);
    if (passiveSkills.length === 0) {
      const emptyCopy = document.createElement("div");
      emptyCopy.className = "passive-skill-empty";
      emptyCopy.textContent = "No passive skills unlocked yet this run.";
      passiveList.append(emptyCopy);
    } else {
      for (const passive of passiveSkills) {
        const item = document.createElement("article");
        item.className = "passive-skill-card";
        item.innerHTML = `
          <strong>${passive.name}</strong>
          <span>Level ${passive.level}</span>
          <p>${passive.description}</p>
        `;
        passiveList.append(item);
      }
    }
    passiveSection.append(passiveList);

    const lowerBand = document.createElement("div");
    lowerBand.className = "camp-lower-band";

    const unitBand = document.createElement("section");
    unitBand.className = "unit-slot-band camp-section";
    unitBand.innerHTML = `<h3>Unit Slots</h3>`;

    const unitGrid = document.createElement("div");
    unitGrid.className = "unit-slot-grid";
    for (const slot of profile.unitSlots) {
      const button = document.createElement("button");
      button.className = "camp-unit-slot";
      button.type = "button";
      const isUnlockableLockedSlot =
        !slot.isUnlocked &&
        nextUnitUnlockableSlot?.slotId === slot.slotId &&
        nextUnitUnlockCost !== null;
      const isFutureRecruitSlot = slot.isUnlocked && !getPlayerSlotDefinitionId(slot);
      if (!slot.isUnlocked) {
        button.classList.add("is-locked");
        if (isUnlockableLockedSlot) {
          button.classList.add("is-unlockable");
        }
      }
      button.innerHTML = slot.isUnlocked
        ? isFutureRecruitSlot
          ? `
              <strong>${slot.displayName}</strong>
              <span>Unassigned Unit Slot</span>
            `
          : `
              ${
                (slot.pendingPassiveChoices?.length ?? 0) > 0
                  ? `<span class="slot-levelup-badge">!</span>`
                  : slot.unspentAttributePoints > 0
                    ? `<span class="slot-levelup-badge">+${slot.unspentAttributePoints}</span>`
                  : ""
              }
              <strong>${slot.displayName}</strong>
            `
        : isUnlockableLockedSlot
          ? `
              <strong>Locked Unit Slot</strong>
              <span>Unlock for ${nextUnitUnlockCost} Gold</span>
              <span class="camp-unit-slot-actions">
                <span class="camp-slot-action-button" data-unlock-unit-slot="${slot.slotId}">Unlock</span>
              </span>
            `
          : `
              <strong>Locked Unit Slot</strong>
              <span>Unlock a previous slot first.</span>
            `;
      button.addEventListener("click", () => {
        if (!slot.isUnlocked) {
          return;
        }
        if ((slot.pendingPassiveChoices?.length ?? 0) > 0) {
          openUnitPassiveDialog(slot.slotId);
          return;
        }
        pendingUnitPassiveSlotId = null;
        openUnitSheetModal(slot.slotId);
      });
      button
        .querySelector("[data-unlock-unit-slot]")
        ?.addEventListener("click", (event) => {
          event.stopPropagation();
          const nextProfile = unlockUnitSlot(profile, slot.slotId);
          if (nextProfile === profile && nextUnitUnlockCost !== null && profile.gold < nextUnitUnlockCost) {
            openCampDialog({
              title: "Not Enough Gold",
              body: `You need ${nextUnitUnlockCost - profile.gold} more gold to unlock this unit slot.`,
              confirmLabel: "Return",
              onConfirm: () => closeCampDialog(),
              onCancel: null
            });
            return;
          }

          profile = nextProfile;
          persistProfile();
          renderCamp();
        });
      unitGrid.append(button);
    }
    unitBand.append(unitGrid);

    const skillPanel = document.createElement("section");
    skillPanel.className = "equipped-skill-panel camp-section";
    skillPanel.innerHTML = `<h3>Equipped Skills</h3>`;

    const skillGrid = document.createElement("div");
    skillGrid.className = "skill-slot-grid";

    for (const slot of profile.skillSlots) {
      const skillDefinition = getSkillDefinition(
        slot.equippedSkillId,
        profile.playerRun.activeSkillLevels
      );
      const slotCard = document.createElement("div");
      slotCard.className = "camp-skill-slot";
      const isUnlockableSkillSlot =
        !slot.isUnlocked &&
        nextSkillUnlockableSlot?.slotId === slot.slotId &&
        nextSkillUnlockCost !== null;
      if (!slot.isUnlocked) {
        slotCard.classList.add("is-locked");
        if (isUnlockableSkillSlot) {
          slotCard.classList.add("is-unlockable");
        }
      }
      if (slot.equippedSkillId) {
        slotCard.classList.add("has-skill");
      }

      slotCard.innerHTML = slot.isUnlocked
        ? skillDefinition
          ? `
              <button class="camp-equipped-skill-button" type="button">
                ${createCampSkillIconMarkup(skillDefinition)}
              </button>
            `
          : `
              <div class="camp-empty-skill-slot">
                <span>Drop Skill Here</span>
              </div>
            `
        : `
            <div class="camp-empty-skill-slot">
              <span>${isUnlockableSkillSlot ? `Unlock for ${nextSkillUnlockCost} Gold` : "Locked Skill Slot"}</span>
              ${
                isUnlockableSkillSlot
                  ? `<button class="camp-slot-action-button" type="button" data-unlock-skill-slot="${slot.slotId}">Unlock</button>`
                  : ""
              }
            </div>
          `;

      if (slot.isUnlocked) {
        slotCard.addEventListener("dragover", (event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          slotCard.classList.add("is-drop-target");
        });
        slotCard.addEventListener("dragleave", () => {
          slotCard.classList.remove("is-drop-target");
        });
        slotCard.addEventListener("drop", (event) => {
          event.preventDefault();
          slotCard.classList.remove("is-drop-target");
          const skillId = event.dataTransfer?.getData("text/plain");
          if (!getSkillDefinition(skillId, profile.playerRun.activeSkillLevels)) {
            return;
          }

          profile = {
            ...profile,
            skillSlots: profile.skillSlots.map((entry) => {
              if (!entry.isUnlocked) {
                return entry;
              }
              if (entry.slotId === slot.slotId) {
                return {
                  ...entry,
                  equippedSkillId: skillId
                };
              }
              if (entry.equippedSkillId === skillId) {
                return {
                  ...entry,
                  equippedSkillId: null
                };
              }
              return entry;
            })
          };
          persistProfile();
          pendingUnitPassiveSlotId = null;
          inventoryModalOpen = false;
          unitSheetSlotId = null;
          renderCamp();
        });
      }

      if (slot.isUnlocked && skillDefinition) {
        const button = slotCard.querySelector(".camp-equipped-skill-button");
        button?.setAttribute("aria-label", skillDefinition.name);
      }

      slotCard
        .querySelector("[data-unlock-skill-slot]")
        ?.addEventListener("click", (event) => {
          event.stopPropagation();
          const nextProfile = unlockSkillSlot(profile, slot.slotId);
          if (nextProfile === profile && nextSkillUnlockCost !== null && profile.gold < nextSkillUnlockCost) {
            openCampDialog({
              title: "Not Enough Gold",
              body: `You need ${nextSkillUnlockCost - profile.gold} more gold to unlock this active skill slot.`,
              confirmLabel: "Return",
              onConfirm: () => closeCampDialog(),
              onCancel: null
            });
            return;
          }

          profile = nextProfile;
          persistProfile();
          renderCamp();
        });

      skillGrid.append(slotCard);
    }

    skillPanel.append(skillGrid);
    lowerBand.append(unitBand, skillPanel);

    content.append(summary, stage, skillsStrip, passiveSection, lowerBand);

    const pendingItemChoices = profile.pendingItemChoices?.[0] ?? null;
    const pendingRewardSummary =
      profile.pendingRewardSummaries?.[0] ?? lastVictoryRewardSummary;
    const pendingChoices = profile.playerRun.pendingChoices?.[0] ?? null;
    if (pendingCampDialog) {
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel">
          <h3>${pendingCampDialog.title}</h3>
          ${
            pendingCampDialog.bodyHtml
              ? `<div class="camp-dialog-copy">${pendingCampDialog.bodyHtml}</div>`
              : `<p>${pendingCampDialog.body}</p>`
          }
          <div class="camp-dialog-actions"></div>
        </div>
      `;

      const actionRoot = dialog.querySelector(".camp-dialog-actions");
      const confirmButton = document.createElement("button");
      confirmButton.className = "menu-button";
      confirmButton.type = "button";
      confirmButton.textContent = pendingCampDialog.confirmLabel ?? "Continue";
      confirmButton.addEventListener("click", () => {
        const action = pendingCampDialog.onConfirm;
        pendingCampDialog = null;
        action?.();
      });
      actionRoot.append(confirmButton);

      if (pendingCampDialog.onCancel) {
        const cancelButton = document.createElement("button");
        cancelButton.className = "menu-button secondary";
        cancelButton.type = "button";
        cancelButton.textContent = pendingCampDialog.cancelLabel ?? "Cancel";
        cancelButton.addEventListener("click", () => {
          const action = pendingCampDialog.onCancel;
          pendingCampDialog = null;
          action?.();
        });
        actionRoot.append(cancelButton);
      }

      card.append(dialog);
    } else if (pendingItemChoices?.length) {
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog reward-dialog">
          <span class="status-label">Battle Reward</span>
          <h3>Choose One Item</h3>
          <p>Your warband recovered new gear from the field. Pick 1 item to keep.</p>
          ${createVictoryGoldSummaryMarkup(pendingRewardSummary)}
          <div class="level-up-choice-grid item-choice-grid"></div>
        </div>
      `;

      const grid = dialog.querySelector(".item-choice-grid");
      for (const itemId of pendingItemChoices) {
        const itemDefinition = getItemDefinition(itemId);
        if (!itemDefinition) {
          continue;
        }

        const choiceCard = document.createElement("button");
        choiceCard.className = "level-up-choice-card item-choice-card";
        choiceCard.type = "button";
        choiceCard.innerHTML = createItemCardMarkup(itemDefinition);
        choiceCard.addEventListener("click", () => {
          profile = claimPendingItemChoice(profile, itemDefinition.id);
          persistProfile();
          lastVictoryRewardSummary = null;
          inventoryModalOpen = false;
          marketModalOpen = false;
          unitSheetSlotId = null;
          renderCamp();
        });
        grid.append(choiceCard);
      }

      card.append(dialog);
    } else if (pendingChoices?.length) {
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog">
          <span class="status-label">Player Leveled Up</span>
          <h3>Choose One Upgrade</h3>
          <p>Select one skill to add or improve for this run.</p>
          <div class="level-up-choice-grid"></div>
          <div class="camp-dialog-actions camp-dialog-actions--minor"></div>
        </div>
      `;

      const grid = dialog.querySelector(".level-up-choice-grid");
      const actions = dialog.querySelector(".camp-dialog-actions--minor");
      for (const choice of pendingChoices) {
        const card = document.createElement("button");
        card.className = "level-up-choice-card";
        card.type = "button";
        card.innerHTML = `
          <span class="status-label">${choice.category === "active" ? "Active Skill" : "Passive Skill"}</span>
          <strong>${choice.name}</strong>
          <span class="level-up-choice-level">Level ${choice.nextLevel}</span>
          <p>${choice.description}</p>
        `;
        card.addEventListener("click", () => {
          profile = applyPlayerRunChoice(profile, choice);
          persistProfile();
          renderCamp();
        });
        grid.append(card);
      }

      const goldButton = document.createElement("button");
      goldButton.className = "camp-slot-action-button compact";
      goldButton.type = "button";
      goldButton.textContent = `Take ${playerRunBalance.upgradeChoiceGoldReward} Gold`;
      goldButton.addEventListener("click", () => {
        profile = claimPlayerRunGoldChoice(profile, playerRunBalance.upgradeChoiceGoldReward);
        persistProfile();
        renderCamp();
      });
      actions.append(goldButton);

      card.append(dialog);
    } else if (pendingUnitPassiveSlotId) {
      const slot = profile.unitSlots.find((entry) => entry.slotId === pendingUnitPassiveSlotId);
      const passiveChoices = slot?.pendingPassiveChoices?.[0] ?? [];
      if (slot && passiveChoices.length) {
        const dialog = document.createElement("div");
        dialog.className = "camp-dialog";
        dialog.innerHTML = `
          <div class="camp-dialog-panel level-up-dialog">
            <span class="status-label">Unit Passive Ready</span>
            <h3>${slot.displayName}: Choose One Passive</h3>
            <p>This unit reached a new passive threshold. Pick 1 passive ability for it now.</p>
            <div class="level-up-choice-grid"></div>
            <div class="camp-dialog-actions camp-dialog-actions--minor"></div>
          </div>
        `;

        const grid = dialog.querySelector(".level-up-choice-grid");
        const actions = dialog.querySelector(".camp-dialog-actions--minor");
        for (const choice of passiveChoices) {
          const choiceCard = document.createElement("button");
          choiceCard.className = "level-up-choice-card";
          choiceCard.type = "button";
          choiceCard.innerHTML = `
            <span class="status-label">Unit Passive</span>
            <strong>${choice.name}</strong>
            <span class="level-up-choice-level">Level ${choice.nextLevel}</span>
            <p>${choice.description}</p>
          `;
          choiceCard.addEventListener("click", () => {
            profile = applyUnitPassiveChoiceToProfile(profile, slot.slotId, choice);
            persistProfile();
            const refreshedSlot = profile.unitSlots.find((entry) => entry.slotId === slot.slotId);
            pendingUnitPassiveSlotId =
              refreshedSlot && (refreshedSlot.pendingPassiveChoices?.length ?? 0) > 0 ? slot.slotId : null;
            renderCamp();
          });
          grid.append(choiceCard);
        }

        const attributeButton = document.createElement("button");
        attributeButton.className = "camp-slot-action-button compact";
        attributeButton.type = "button";
        attributeButton.textContent = `Take +${unitSlotBalance.passiveChoiceAttributePointReward} Attribute Point`;
        attributeButton.addEventListener("click", () => {
          profile = claimUnitPassiveAttributeChoice(
            profile,
            slot.slotId,
            unitSlotBalance.passiveChoiceAttributePointReward
          );
          persistProfile();
          const refreshedSlot = profile.unitSlots.find((entry) => entry.slotId === slot.slotId);
          pendingUnitPassiveSlotId =
            refreshedSlot && (refreshedSlot.pendingPassiveChoices?.length ?? 0) > 0
              ? slot.slotId
              : null;
          renderCamp();
        });
        actions.append(attributeButton);

        card.append(dialog);
      }
    } else if (trainingModalOpen) {
      const isTrainingNodeOpen = getCampaignPendingNode(profile.campaignState)?.nodeType === "training";
      const isDebugTraining = isDebugNodeLaunch("training");
      const trainingCost = getActiveTrainingCost();
      const unlockedTrainingSlots = profile.unitSlots.filter(
        (slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot)
      );
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog training-dialog">
          <span class="status-label">Training</span>
          <h3>Drill One Unit</h3>
          <p>Spend gold to push one specific attribute point into one unit slot.</p>
          <div class="market-gold-strip training-gold-strip">
            <div class="market-gold-strip-entry">
              <span>Training Cost</span>
              <strong>${trainingCost} Gold</strong>
            </div>
            <div class="market-gold-strip-entry">
              <span>Your Gold</span>
              <strong>${profile.gold ?? 0}</strong>
            </div>
          </div>
          <div class="training-offer-list"></div>
          <div class="camp-dialog-actions">
            <button class="menu-button secondary" type="button" data-complete-training>${isTrainingNodeOpen ? "Continue March" : "Close"}</button>
          </div>
        </div>
      `;

      const trainingList = dialog.querySelector(".training-offer-list");
      if (!unlockedTrainingSlots.length) {
        const empty = document.createElement("div");
        empty.className = "passive-skill-empty";
        empty.textContent = "No unlocked unit slots can be trained right now.";
        trainingList.append(empty);
      } else {
        for (const slot of unlockedTrainingSlots) {
          const derivedDefinition = getDerivedUnitDefinition(
            slot,
            getFactionBonusesForProfile(profile, "player")
          );
          const trainingCard = document.createElement("article");
          trainingCard.className = "training-offer-card";
          trainingCard.innerHTML = `
            <div class="market-section-head">
              <h4>${slot.displayName}</h4>
              <span>${derivedDefinition ? describeRole(derivedDefinition) : "Unit"}</span>
            </div>
            <div class="training-button-row"></div>
          `;
          const buttonRow = trainingCard.querySelector(".training-button-row");
          for (const attribute of SLOT_ATTRIBUTE_DEFINITIONS) {
            const missingGold = Math.max(0, trainingCost - (profile.gold ?? 0));
            const canAffordTraining = missingGold <= 0;
            const button = document.createElement("button");
            button.className = `camp-slot-action-button ${canAffordTraining ? "" : "is-disabled"}`;
            button.type = "button";
            button.textContent = `+1 ${attribute.label}`;
            button.disabled = !canAffordTraining;
            if (!canAffordTraining) {
              button.title = `Need ${missingGold} more gold.`;
            }
            button.addEventListener("click", () => {
              profile = buyTrainingAttributePoint(profile, slot.slotId, attribute.key, trainingCost);
              if (!isDebugTraining) {
                profile = completePendingCampaignNode(profile, {
                  result: "success",
                  notes: [`${slot.displayName}: +1 ${attribute.label}`]
                });
              }
              persistProfile();
              trainingModalOpen = false;
              if (isDebugTraining) {
                clearDebugNodeLaunchContext();
              }
              openCampDialog({
                title: "Training Complete",
                body: `${slot.displayName} gained +1 ${attribute.label}.`,
                confirmLabel: "Continue",
                onConfirm: () => closeCampDialog(),
                onCancel: null
              });
            });
            buttonRow.append(button);
          }
          trainingList.append(trainingCard);
        }
      }

      dialog.querySelector("[data-complete-training]")?.addEventListener("click", () => {
        if (isTrainingNodeOpen) {
          completeCurrentCampaignNode({
            result: "skipped",
            notes: ["Training skipped"]
          });
          renderCamp();
          return;
        }

        closeTrainingModal();
      });

      card.append(dialog);
    } else if (eventModalOpen) {
      const isEventNodeOpen = getCampaignPendingNode(profile.campaignState)?.nodeType === "event";
      const eventDefinition = getActiveEventDefinition();
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog event-dialog">
          <div class="event-dialog-head">
            <div>
              <span class="status-label">Event</span>
              <h3>${eventDefinition?.name ?? "Unexpected Event"}</h3>
              <p>${eventDefinition?.description ?? "A turn in the march demands a choice."}</p>
            </div>
            <div class="market-gold-strip event-resource-strip">
              <div class="market-gold-strip-entry">
                <span>Gold</span>
                <strong>${profile.gold}</strong>
              </div>
              <div class="market-gold-strip-entry">
                <span>Level</span>
                <strong>${profile.playerRun.level}</strong>
              </div>
              <div class="market-gold-strip-entry">
                <span>XP</span>
                <strong>${profile.playerRun.xp} / ${profile.playerRun.nextLevelXp}</strong>
              </div>
            </div>
          </div>
          <div class="event-choice-list"></div>
        </div>
      `;

      const eventChoiceList = dialog.querySelector(".event-choice-list");
      if (!eventDefinition?.choices?.length) {
        const empty = document.createElement("div");
        empty.className = "passive-skill-empty";
        empty.textContent = "This event has no valid choices right now.";
        eventChoiceList.append(empty);
        const actionRoot = document.createElement("div");
        actionRoot.className = "camp-dialog-actions";
        actionRoot.innerHTML = `<button class="menu-button secondary" type="button" data-complete-empty-event>${isEventNodeOpen ? "Continue March" : "Close"}</button>`;
        actionRoot
          .querySelector("[data-complete-empty-event]")
          ?.addEventListener("click", () => {
            if (isEventNodeOpen) {
              completeCurrentCampaignNode({
                result: "completed",
                notes: ["Empty event"]
              });
              renderCamp();
              return;
            }

            closeEventModal();
          });
        dialog.querySelector(".camp-dialog-panel")?.append(actionRoot);
      } else {
        for (const choice of eventDefinition.choices) {
          const requiredGold = getEventChoiceGoldRequirement(choice);
          const isAffordable = profile.gold >= requiredGold;
          const choiceCard = document.createElement("article");
          choiceCard.className = "event-choice-card";
          const successLines = describeCampaignEffects(choice.successEffects);
          const failureLines = describeCampaignEffects(choice.failureEffects);
          choiceCard.innerHTML = `
            <div class="market-section-head">
              <h4>${choice.label}</h4>
              <span>${formatPercent(choice.successChance)}</span>
            </div>
            <p>${choice.description}</p>
            <div class="event-choice-outcome-grid">
              <div class="event-choice-outcome">
                <span class="status-label">Success</span>
                <div class="campaign-effect-list">
                  ${
                    successLines.length
                      ? successLines.map((line) => `<span>${line}</span>`).join("")
                      : "<span>No direct reward.</span>"
                  }
                </div>
              </div>
              <div class="event-choice-outcome">
                <span class="status-label">Failure</span>
                <div class="campaign-effect-list">
                  ${
                    failureLines.length
                      ? failureLines.map((line) => `<span>${line}</span>`).join("")
                      : "<span>No added penalty.</span>"
                  }
                  ${choice.failureTriggersBattle ? `<span>Triggers battle</span>` : ""}
                </div>
              </div>
            </div>
            ${
              requiredGold > 0
                ? `<div class="campaign-effect-list"><span>Needs ${requiredGold} Gold</span></div>`
                : ""
            }
            <button class="menu-button ${isAffordable ? "" : "secondary"}" type="button" ${isAffordable ? "" : "disabled"}>
              ${isAffordable ? "Choose" : `Need ${requiredGold} Gold`}
            </button>
          `;
          choiceCard.querySelector(".menu-button")?.addEventListener("click", () => {
            resolveCampaignEventChoice(eventDefinition, choice);
          });
          eventChoiceList.append(choiceCard);
        }
      }
      card.append(dialog);
    } else if (randomEventModalOpen) {
      const outcomeDefinition = getActiveRandomOutcomeDefinition();
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog event-dialog">
          <div class="event-dialog-head">
            <div>
              <span class="status-label">Event</span>
              <h3>${outcomeDefinition?.name ?? "Unexpected Turn"}</h3>
              <p>${outcomeDefinition?.description ?? "Fortune turns without warning on the march."}</p>
            </div>
            <div class="market-gold-strip event-resource-strip">
              <div class="market-gold-strip-entry">
                <span>Gold</span>
                <strong>${profile.gold}</strong>
              </div>
              <div class="market-gold-strip-entry">
                <span>Level</span>
                <strong>${profile.playerRun.level}</strong>
              </div>
              <div class="market-gold-strip-entry">
                <span>XP</span>
                <strong>${profile.playerRun.xp} / ${profile.playerRun.nextLevelXp}</strong>
              </div>
            </div>
          </div>
          <div class="campaign-effect-list campaign-effect-list--panel">
            ${
              describeCampaignEffects(outcomeDefinition?.effects).length
                ? describeCampaignEffects(outcomeDefinition?.effects)
                    .map((line) => `<span>${line}</span>`)
                    .join("")
                : "<span>No immediate effect.</span>"
            }
          </div>
          <div class="camp-dialog-actions">
            <button class="menu-button secondary" type="button" data-close-random-event>Close</button>
            <button class="menu-button" type="button" data-resolve-random-event>Take Outcome</button>
          </div>
        </div>
      `;

      dialog
        .querySelector("[data-close-random-event]")
        ?.addEventListener("click", () => closeRandomEventModal());
      dialog
        .querySelector("[data-resolve-random-event]")
        ?.addEventListener("click", () => resolveRandomCampaignOutcome(outcomeDefinition));
      card.append(dialog);
    } else if (campDebugModalOpen) {
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog camp-debug-dialog">
          <span class="status-label">Camp Debug</span>
          <h3>Manual Node And Progression Tools</h3>
          <p>Open services, trigger authored outcomes, or push progression without consuming the selected route.</p>
          <div class="camp-debug-grid">
            <button class="menu-button" type="button" data-debug-launch-battle>Launch Battle</button>
            <button class="menu-button secondary" type="button" data-debug-open-market>Open Market</button>
            <button class="menu-button secondary" type="button" data-debug-open-camp-works>Open Camp Works</button>
            <button class="menu-button secondary" type="button" data-debug-open-training>Open Training</button>
            <button class="menu-button secondary" type="button" data-debug-open-event>Launch Event</button>
            <button class="menu-button secondary" type="button" data-debug-open-random>Trigger Random Event</button>
            <button class="menu-button secondary" type="button" data-debug-level-player>Level Up Player</button>
            <button class="menu-button secondary" type="button" data-debug-level-units>Level Up Units</button>
          </div>
          <div class="camp-dialog-actions">
            <button class="menu-button secondary" type="button" data-close-camp-debug>Close</button>
          </div>
        </div>
      `;

      dialog
        .querySelector("[data-debug-launch-battle]")
        ?.addEventListener("click", () => openCampDebugAction("battle"));
      dialog
        .querySelector("[data-debug-open-market]")
        ?.addEventListener("click", () => openCampDebugAction("market"));
      dialog
        .querySelector("[data-debug-open-camp-works]")
        ?.addEventListener("click", () => openCampDebugAction("engineers-guild"));
      dialog
        .querySelector("[data-debug-open-training]")
        ?.addEventListener("click", () =>
          openCampDebugAction("training", { goldCost: getDebugTrainingCost() })
        );
      dialog
        .querySelector("[data-debug-open-event]")
        ?.addEventListener("click", () => {
          const eventDefinition = pickRandomEntry(campaignEventDefinitions);
          if (eventDefinition) {
            openCampDebugAction("event", { eventId: eventDefinition.id });
          }
        });
      dialog
        .querySelector("[data-debug-open-random]")
        ?.addEventListener("click", () => {
          const outcomeDefinition = pickRandomEntry(campaignRandomOutcomeDefinitions);
          if (outcomeDefinition) {
            openCampDebugAction("random-event", { outcomeId: outcomeDefinition.id });
          }
        });
      dialog
        .querySelector("[data-debug-level-player]")
        ?.addEventListener("click", () => {
          campDebugModalOpen = false;
          profile = debugLevelUpPlayer(profile);
          persistProfile();
          renderCamp();
        });
      dialog
        .querySelector("[data-debug-level-units]")
        ?.addEventListener("click", () => {
          campDebugModalOpen = false;
          profile = debugLevelUpUnits(profile);
          persistProfile();
          renderCamp();
        });
      dialog
        .querySelector("[data-close-camp-debug]")
        ?.addEventListener("click", () => {
          closeCampDebugModal();
          renderCamp();
        });

      card.append(dialog);
    } else if (unitSheetSlotId) {
      const slot = profile.unitSlots.find((entry) => entry.slotId === unitSheetSlotId);
      if (slot?.isUnlocked) {
        const dialog = document.createElement("div");
        dialog.className = "camp-dialog";
        const playerFactionBonuses = getFactionBonusesForProfile(profile, "player");
        const derivedSlotDefinition = getDerivedUnitDefinition(slot, playerFactionBonuses);
        dialog.innerHTML = `
          <div class="camp-dialog-panel level-up-dialog equipment-dialog unit-sheet-dialog">
            <span class="status-label">Unit Sheet</span>
            <div class="unit-sheet-dialog-head">
              <div class="unit-sheet-dialog-title-copy">
                <h3>${slot.displayName}</h3>
                <p>${
                  derivedSlotDefinition
                    ? `${describeRole(derivedSlotDefinition)} | Rank ${slot.level} | ${slot.xp} / ${slot.nextLevelXp} XP`
                    : "Inspect this unit, spend attribute points, and manage its equipment."
                }</p>
              </div>
            </div>
            <div class="unit-sheet-layout">
              <section class="equipment-modal-section unit-sheet-detail-section">
                <div class="market-section-head">
                  <h4>Rank And Details</h4>
                  <span>${slot.unspentAttributePoints ?? 0} point${(slot.unspentAttributePoints ?? 0) === 1 ? "" : "s"} ready</span>
                </div>
                <div class="camp-panel unit-sheet-detail-panel"></div>
              </section>
              <section class="equipment-modal-section unit-sheet-equipment-section">
                <div class="market-section-head">
                  <h4>Equipment Slots</h4>
                  <span>Drag to equip</span>
                </div>
                <p class="unit-sheet-section-copy">Drop an item onto its matching slot, or drag equipped gear back into inventory to unequip it. Darkened slots cannot accept what you are dragging.</p>
                <div class="equipment-slot-rows"></div>
              </section>
              <section class="equipment-modal-section unit-sheet-passive-section">
                <div class="market-section-head">
                  <h4>Passive Skills</h4>
                  <span>Always active</span>
                </div>
                <div class="camp-panel unit-sheet-passive-panel"></div>
              </section>
              <section class="equipment-modal-section unit-sheet-inventory-section">
                <div class="market-section-head">
                  <h4>Available Items</h4>
                  <span>Unequipped inventory</span>
                </div>
                <div class="camp-panel unit-sheet-inventory-panel">
                  <div class="equipment-inventory-grid"></div>
                </div>
              </section>
            </div>
            <div class="camp-dialog-actions">
              <button class="menu-button secondary" type="button" data-close-equipment>Close</button>
            </div>
          </div>
        `;

        const detailRoot = dialog.querySelector(".unit-sheet-detail-panel");
        const passiveRoot = dialog.querySelector(".unit-sheet-passive-panel");
        const slotRowsRoot = dialog.querySelector(".equipment-slot-rows");
        const inventoryGrid = dialog.querySelector(".equipment-inventory-grid");
        detailRoot.innerHTML = getUnitSheetDetailMarkup(slot.slotId);
        passiveRoot.innerHTML = createUnitPassiveMarkup(slot, playerFactionBonuses);
        bindCampDetailInteractions(detailRoot, slot.slotId);
        const weaponDefinition = getItemDefinitionFromInstance(slot.equipment?.weapon);
        const slotCards = new Map();
        let draggedItemSource = null;

        const getDraggedItemDefinition = () => draggedItemSource?.itemDefinition ?? null;
        const canUnequipDraggedSource = () => draggedItemSource?.kind === "equipment";
        const getDragPreviewLoadout = () =>
          draggedItemSource?.kind === "equipment"
            ? unequipItemFromLoadout(slot.equipment, draggedItemSource.fromSlotKey).loadout
            : slot.equipment;
        const canDropDraggedItemOnSlot = (slotKey) => {
          const draggedDefinition = getDraggedItemDefinition();
          if (!draggedDefinition || !getItemAllowedSlots(draggedDefinition).includes(slotKey)) {
            return false;
          }
          if (draggedItemSource?.kind === "equipment" && draggedItemSource.fromSlotKey === slotKey) {
            return false;
          }

          return canEquipItemOnLoadout(getDragPreviewLoadout(), draggedDefinition, slotKey);
        };

        const clearDragState = () => {
          draggedItemSource = null;
          for (const card of slotCards.values()) {
            card.classList.remove("is-valid-drop", "is-invalid-drop", "is-blocked-drop", "is-hovered-drop");
          }
          inventoryGrid.classList.remove("is-dragging-item", "is-valid-drop", "is-hovered-drop");
        };

        const applyDragState = () => {
          const itemDefinition = getDraggedItemDefinition();
          if (!itemDefinition) {
            clearDragState();
            return;
          }

          inventoryGrid.classList.add("is-dragging-item");
          inventoryGrid.classList.toggle("is-valid-drop", canUnequipDraggedSource());
          const allowedSlots = new Set(getItemAllowedSlots(itemDefinition));
          for (const [slotKey, card] of slotCards.entries()) {
            const isMatchingSlot = allowedSlots.has(slotKey);
            const canDrop = isMatchingSlot && canDropDraggedItemOnSlot(slotKey);
            card.classList.toggle("is-valid-drop", canDrop);
            card.classList.toggle("is-blocked-drop", isMatchingSlot && !canDrop);
            card.classList.toggle("is-invalid-drop", !isMatchingSlot);
          }
        };

        const equipmentEntryMap = new Map(
          getEquipmentEntries(slot.equipment).map((entry) => [entry.key, entry])
        );

        for (const slotKey of UNIT_SHEET_EQUIPMENT_ORDER) {
          const entry = equipmentEntryMap.get(slotKey);
          if (!entry) {
            continue;
          }

          const rowCard = document.createElement("div");
          rowCard.className = `equipment-slot-row equipment-slot-row--${entry.key}`;
          rowCard.dataset.equipmentSlot = entry.key;
          rowCard.draggable = Boolean(entry.itemInstance);
          const isOffhandBlocked =
            entry.key === "offhand" && weaponDefinition?.handedness === "two-handed";
          rowCard.innerHTML = `
            <div class="equipment-slot-header">
              <span class="status-label">${entry.label}</span>
              ${
                entry.itemInstance
                  ? `<button class="camp-slot-action-button compact" type="button" data-unequip-slot="${entry.key}">Unequip</button>`
                  : `<span class="equipment-slot-note">${isOffhandBlocked ? "Blocked" : ""}</span>`
              }
            </div>
            <div class="equipment-slot-body">
              <div class="equipment-slot-icon ${entry.definition ? "has-item" : "is-empty"}">
                ${
                  entry.definition
                    ? createItemIconMarkup(entry.definition)
                    : `<span class="equipment-slot-empty-copy">${entry.label}</span>`
                }
              </div>
              <div class="equipment-slot-copy">
                <strong>${entry.definition?.name ?? "Empty Slot"}</strong>
                <span>${
                  entry.definition
                    ? entry.key === "weapon"
                      ? `${entry.definition.weaponStyle === "ranged" ? "Ranged" : "Melee"} weapon`
                      : "Equipped"
                    : isOffhandBlocked
                      ? "Needs one-handed weapon"
                      : "Drop matching item"
                }</span>
              </div>
            </div>
          `;
          rowCard
            .querySelector("[data-unequip-slot]")
            ?.addEventListener("click", () => {
              profile = unequipUnitItemToInventory(profile, slot.slotId, entry.key);
              persistProfile();
              renderCamp();
            });
          rowCard.addEventListener("dragstart", (event) => {
            if (!entry.itemInstance || !entry.definition) {
              event.preventDefault();
              return;
            }

            draggedItemSource = {
              kind: "equipment",
              fromSlotKey: entry.key,
              instanceId: entry.itemInstance.instanceId,
              itemDefinition: entry.definition
            };
            event.dataTransfer?.setData("text/plain", `equipment:${entry.key}:${entry.itemInstance.instanceId}`);
            event.dataTransfer.effectAllowed = "move";
            rowCard.classList.add("is-dragging");
            applyDragState();
          });
          rowCard.addEventListener("dragend", () => {
            rowCard.classList.remove("is-dragging");
            clearDragState();
          });
          rowCard.addEventListener("dragover", (event) => {
            if (!getDraggedItemDefinition() || !canDropDraggedItemOnSlot(entry.key)) {
              return;
            }

            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            rowCard.classList.add("is-hovered-drop");
          });
          rowCard.addEventListener("dragleave", () => {
            rowCard.classList.remove("is-hovered-drop");
          });
          rowCard.addEventListener("drop", (event) => {
            event.preventDefault();
            rowCard.classList.remove("is-hovered-drop");
            const activeDragSource = draggedItemSource;
            clearDragState();
            if (!activeDragSource) {
              return;
            }

            if (activeDragSource.kind === "inventory") {
              if (!canEquipItemOnLoadout(slot.equipment, activeDragSource.itemDefinition, entry.key)) {
                return;
              }
              profile = equipInventoryItemToUnit(
                profile,
                slot.slotId,
                activeDragSource.instanceId,
                entry.key
              );
            } else {
              const simulatedLoadout = unequipItemFromLoadout(
                slot.equipment,
                activeDragSource.fromSlotKey
              ).loadout;
              if (!canEquipItemOnLoadout(simulatedLoadout, activeDragSource.itemDefinition, entry.key)) {
                return;
              }
              profile = moveEquippedUnitItem(
                profile,
                slot.slotId,
                activeDragSource.fromSlotKey,
                entry.key
              );
            }
            persistProfile();
            renderCamp();
          });
          slotCards.set(entry.key, rowCard);
          slotRowsRoot.append(rowCard);
        }

        inventoryGrid.addEventListener("dragover", (event) => {
          if (!canUnequipDraggedSource()) {
            return;
          }

          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          inventoryGrid.classList.add("is-hovered-drop");
        });
        inventoryGrid.addEventListener("dragleave", () => {
          inventoryGrid.classList.remove("is-hovered-drop");
        });
        inventoryGrid.addEventListener("drop", (event) => {
          event.preventDefault();
          inventoryGrid.classList.remove("is-hovered-drop");
          const activeDragSource = draggedItemSource;
          clearDragState();
          if (!activeDragSource || activeDragSource.kind !== "equipment") {
            return;
          }

          profile = moveEquippedUnitItem(profile, slot.slotId, activeDragSource.fromSlotKey, null);
          persistProfile();
          renderCamp();
        });

        const inventoryItems = profile.inventoryItems.filter((itemInstance) => {
          const itemDefinition = getItemDefinitionFromInstance(itemInstance);
          return (
            itemDefinition &&
            getItemAllowedSlots(itemDefinition).some((slotKey) => EQUIPMENT_SLOT_KEYS.includes(slotKey))
          );
        });

        if (!inventoryItems.length) {
          const empty = document.createElement("div");
          empty.className = "passive-skill-empty";
          empty.textContent = "No unequipped items are available right now.";
          inventoryGrid.append(empty);
        } else {
          for (const itemInstance of inventoryItems) {
            const itemDefinition = getItemDefinitionFromInstance(itemInstance);
            if (!itemDefinition) {
              continue;
            }

            const cardButton = document.createElement("div");
            cardButton.className = "equipment-item-button";
            cardButton.draggable = true;
            cardButton.tabIndex = 0;
            cardButton.setAttribute("aria-label", itemDefinition.name);
            cardButton.innerHTML = createItemIconMarkup(itemDefinition);
            cardButton.addEventListener("dragstart", (event) => {
              draggedItemSource = {
                kind: "inventory",
                instanceId: itemInstance.instanceId,
                itemDefinition
              };
              event.dataTransfer?.setData("text/plain", `inventory:${itemInstance.instanceId}`);
              event.dataTransfer.effectAllowed = "move";
              cardButton.classList.add("is-dragging");
              applyDragState();
            });
            cardButton.addEventListener("dragend", () => {
              cardButton.classList.remove("is-dragging");
              clearDragState();
            });
            inventoryGrid.append(cardButton);
          }
        }

        dialog
          .querySelector("[data-close-equipment]")
          ?.addEventListener("click", () => closeUnitSheetModal());

        card.append(dialog);
      }
    } else if (campManagementModalOpen) {
      const isEngineerNodeOpen = getCampaignPendingNode(profile.campaignState)?.nodeType === "engineers-guild";
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      const playerCampState = profile.playerCampState ?? {};
      const playerCampBaseMaxHpBonus = getPassiveBonuses(profile.playerRun).baseMaxHpBonus ?? 0;
      const playerCampMaxHp = getCampMaxHpForProfile(profile, "player");
      const playerCampCurrentHp = Math.max(
        0,
        Math.min(playerCampMaxHp, playerCampState.currentHp ?? playerCampMaxHp)
      );
      const playerMissingHp = Math.max(0, playerCampMaxHp - playerCampCurrentHp);
      const normalizedPlayerCampState = {
        ...playerCampState,
        currentHp: playerCampCurrentHp
      };
      const repairSingle = getCampRepairQuote(
        normalizedPlayerCampState,
        "single",
        playerCampBaseMaxHpBonus
      );
      const repairFive = getCampRepairQuote(
        normalizedPlayerCampState,
        "bundle",
        playerCampBaseMaxHpBonus
      );
      const repairFull = getCampRepairQuote(
        normalizedPlayerCampState,
        "full",
        playerCampBaseMaxHpBonus
      );
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog camp-management-dialog">
          <div class="camp-management-head">
            <div>
              <span class="status-label">Camp Works</span>
              <h3>Repair And Upgrade Your Camp</h3>
              <p>Patch the palisades or invest gold in permanent camp improvements.</p>
            </div>
            <div class="camp-management-gold">
              <span class="status-label">Gold</span>
              <strong>${formatGold(profile.gold)}</strong>
            </div>
          </div>
          <section class="camp-management-section">
            <div class="camp-management-strip compact">
              <span>Camp HP</span>
              <strong>${playerCampCurrentHp} / ${playerCampMaxHp}</strong>
              <span class="camp-management-strip-copy">${playerMissingHp} damaged</span>
            </div>
            <div class="camp-repair-actions">
              <button class="menu-button secondary" type="button" data-repair-camp-single ${repairSingle.hpAmount <= 0 || profile.gold < repairSingle.goldCost ? "disabled" : ""}>
                Repair ${repairSingle.hpAmount || 0} HP (${repairSingle.goldCost} Gold)
              </button>
              <button class="menu-button secondary" type="button" data-repair-camp-five ${repairFive.hpAmount <= 0 || profile.gold < repairFive.goldCost ? "disabled" : ""}>
                Repair ${repairFive.hpAmount || 0} HP (${repairFive.goldCost} Gold)
              </button>
              <button class="menu-button secondary" type="button" data-repair-camp-full ${repairFull.hpAmount <= 0 || profile.gold < repairFull.goldCost ? "disabled" : ""}>
                Full Repair (${repairFull.goldCost} Gold)
              </button>
            </div>
            <div class="camp-upgrade-grid player-upgrade-grid"></div>
          </section>
          <div class="camp-dialog-actions">
            <button class="menu-button ${isEngineerNodeOpen ? "" : "secondary"}" type="button" data-complete-camp-management>
              ${isEngineerNodeOpen ? "Continue March" : "Close"}
            </button>
          </div>
        </div>
      `;

      const playerGrid = dialog.querySelector(".player-upgrade-grid");
      const appendUpgradeCards = (target, campState, goldAmount) => {
        for (const upgradeDefinition of campUpgradeDefinitions) {
          const currentLevel = campState?.upgradeLevels?.[upgradeDefinition.id] ?? 0;
          const currentUpgrade =
            currentLevel > 0 ? resolveCampUpgradeDefinition(upgradeDefinition.id, currentLevel) : null;
          const nextUpgrade =
            currentLevel < upgradeDefinition.levels.length
              ? resolveCampUpgradeDefinition(upgradeDefinition.id, currentLevel + 1)
              : null;
          const purchaseCost = getCampUpgradePurchaseCost(campState, upgradeDefinition.id);
          const card = document.createElement("article");
          card.className = "camp-upgrade-card";
          card.innerHTML = `
            <div class="market-section-head">
              <h4>${upgradeDefinition.name}</h4>
              <span>Lv ${currentLevel} / ${upgradeDefinition.levels.length}</span>
            </div>
            <p>${upgradeDefinition.description}</p>
            <div class="camp-upgrade-state">
              <span class="status-label">Current</span>
              ${createCampUpgradeBonusMarkup(
                describeCampUpgradeBonuses(currentUpgrade),
                "Not upgraded yet."
              )}
            </div>
            <div class="camp-upgrade-state">
              <span class="status-label">${nextUpgrade ? "Next Level" : "Maxed"}</span>
              ${
                nextUpgrade
                  ? createCampUpgradeBonusMarkup(
                      describeCampUpgradeBonuses(nextUpgrade),
                      "No further upgrade."
                    )
                  : `<div class="camp-upgrade-bonus-list"><span>No further upgrade available.</span></div>`
              }
            </div>
            ${
              `<button class="menu-button ${purchaseCost !== null && goldAmount >= purchaseCost ? "" : "secondary"} camp-upgrade-button" type="button" data-buy-camp-upgrade="${upgradeDefinition.id}" ${purchaseCost === null || goldAmount < purchaseCost ? "disabled" : ""}>
                ${purchaseCost === null ? "Max Level" : `Upgrade (${purchaseCost} Gold)`}
              </button>`
            }
          `;

          if (purchaseCost !== null) {
            card.querySelector("[data-buy-camp-upgrade]")?.addEventListener("click", () => {
              profile = buyPlayerCampUpgrade(profile, upgradeDefinition.id);
              persistProfile();
              renderCamp();
            });
          }

          target.append(card);
        }
      };

      appendUpgradeCards(playerGrid, playerCampState, profile.gold ?? 0);

      dialog.querySelector("[data-repair-camp-single]")?.addEventListener("click", () => {
        profile = repairPlayerCamp(profile, "single");
        persistProfile();
        renderCamp();
      });
      dialog.querySelector("[data-repair-camp-five]")?.addEventListener("click", () => {
        profile = repairPlayerCamp(profile, "bundle");
        persistProfile();
        renderCamp();
      });
      dialog.querySelector("[data-repair-camp-full]")?.addEventListener("click", () => {
        profile = repairPlayerCamp(profile, "full");
        persistProfile();
        renderCamp();
      });
      dialog
        .querySelector("[data-complete-camp-management]")
        ?.addEventListener("click", () => {
          if (isEngineerNodeOpen) {
            completeCurrentCampaignNode({
              result: "completed",
              notes: ["Engineers Guild"]
            });
            renderCamp();
            return;
          }

          closeCampManagementModal();
        });

      card.append(dialog);
    } else if (inventoryModalOpen) {
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog equipment-dialog">
          <span class="status-label">Inventory</span>
          <h3>Unequipped Items</h3>
          <p>Hover an item to inspect it. Open a unit sheet to drag items onto matching slots.</p>
          <div class="equipment-inventory-grid"></div>
          <div class="camp-dialog-actions">
            <button class="menu-button secondary" type="button" data-close-inventory>Close</button>
          </div>
        </div>
      `;

      const inventoryGrid = dialog.querySelector(".equipment-inventory-grid");
      if (!profile.inventoryItems.length) {
        const empty = document.createElement("div");
        empty.className = "passive-skill-empty";
        empty.textContent = "Your run inventory is currently empty.";
        inventoryGrid.append(empty);
      } else {
        for (const itemInstance of profile.inventoryItems) {
          const itemDefinition = getItemDefinitionFromInstance(itemInstance);
          if (!itemDefinition) {
            continue;
          }

          const itemCard = document.createElement("article");
          itemCard.className = "equipment-item-button is-static";
          itemCard.innerHTML = createItemIconMarkup(itemDefinition);
          inventoryGrid.append(itemCard);
        }
      }

      dialog
        .querySelector("[data-close-inventory]")
        ?.addEventListener("click", () => closeInventoryModal());

      card.append(dialog);
    } else if (marketModalOpen) {
      const isMarketNodeOpen = getCampaignPendingNode(profile.campaignState)?.nodeType === "market";
      const dialog = document.createElement("div");
      dialog.className = "camp-dialog";
      dialog.innerHTML = `
        <div class="camp-dialog-panel level-up-dialog market-dialog">
          <span class="status-label">Market</span>
          <h3>Camp Market</h3>
          <p>Spend persistent gold on fresh equipment, or sell unused gear from your inventory for a fraction of its market price.</p>
          <div class="market-gold-strip">
            <span>Current Gold</span>
            <strong>${profile.gold}</strong>
          </div>
          <div class="market-modal-layout">
            <section class="market-modal-section">
              <div class="market-section-head">
                <h4>For Sale</h4>
                <span>${profile.marketOfferItemIds.length} offers</span>
              </div>
              <div class="market-offer-grid"></div>
            </section>
            <section class="market-modal-section">
              <div class="market-section-head">
                <h4>Sell From Inventory</h4>
                <span>${profile.inventoryItems.length} item${profile.inventoryItems.length === 1 ? "" : "s"}</span>
              </div>
              <div class="market-sell-grid"></div>
            </section>
          </div>
          <div class="camp-dialog-actions">
            <button class="menu-button ${isMarketNodeOpen ? "" : "secondary"}" type="button" data-complete-market>
              ${isMarketNodeOpen ? "Continue March" : "Close"}
            </button>
          </div>
        </div>
      `;

      const offerGrid = dialog.querySelector(".market-offer-grid");
      const sellGrid = dialog.querySelector(".market-sell-grid");

      if (!profile.marketOfferItemIds.length) {
        const empty = document.createElement("div");
        empty.className = "passive-skill-empty";
        empty.textContent = "No wares are available right now.";
        offerGrid.append(empty);
      } else {
        for (const itemId of profile.marketOfferItemIds) {
          const itemDefinition = getItemDefinition(itemId);
          if (!itemDefinition) {
            continue;
          }

          const marketPrice = getItemMarketPrice(itemDefinition);
          const offerCard = document.createElement("article");
          offerCard.className = "market-item-card market-item-card--compact";
          offerCard.innerHTML = `
            ${createMarketItemCardMarkup(itemDefinition)}
            <button class="menu-button ${profile.gold < marketPrice ? "secondary" : ""} market-card-button" type="button" data-buy-item="${itemId}" ${profile.gold < marketPrice ? "disabled" : ""}>
              Buy
            </button>
          `;
          offerCard
            .querySelector("[data-buy-item]")
            ?.addEventListener("click", (event) => {
              event.preventDefault();
              event.stopPropagation();
              profile = buyMarketItem(profile, itemId);
              persistProfile();
              renderCamp();
            });
          offerGrid.append(offerCard);
        }
      }

      if (!profile.inventoryItems.length) {
        const empty = document.createElement("div");
        empty.className = "passive-skill-empty";
        empty.textContent = "You have no unequipped items to sell.";
        sellGrid.append(empty);
      } else {
        for (const itemInstance of profile.inventoryItems) {
          const itemDefinition = getItemDefinitionFromInstance(itemInstance);
          if (!itemDefinition) {
            continue;
          }

          const sellPrice = getItemSellPrice(itemDefinition);
          const sellCard = document.createElement("article");
          sellCard.className = "market-item-card market-sell-card market-item-card--compact";
          sellCard.innerHTML = `
            <div class="market-item-mini-card">
              <span class="item-market-icon">${createItemIconMarkup(itemDefinition)}</span>
              <span class="market-item-value">${formatGold(sellPrice)}</span>
            </div>
            <button class="menu-button secondary market-card-button" type="button" data-sell-item="${itemInstance.instanceId}" ${sellPrice <= 0 ? "disabled" : ""}>
              Sell
            </button>
          `;
          sellCard
            .querySelector("[data-sell-item]")
            ?.addEventListener("click", (event) => {
              event.preventDefault();
              event.stopPropagation();
              profile = sellInventoryItem(profile, itemInstance.instanceId);
              persistProfile();
              renderCamp();
            });
          sellGrid.append(sellCard);
        }
      }

      dialog
        .querySelector("[data-complete-market]")
        ?.addEventListener("click", () => {
          if (isMarketNodeOpen) {
            completeCurrentCampaignNode({
              result: "completed",
              notes: ["Market"]
            });
            renderCamp();
            return;
          }

          closeMarketModal();
        });

      card.append(dialog);
    }

    screen.append(card);
    root.append(screen);

    if (currentRegion && nodeButtonMap.size) {
      requestAnimationFrame(() =>
        drawCampaignConnections(
          mapGrid,
          currentRegion,
          nodeButtonMap,
          pendingNode?.nodeId ?? currentNode?.nodeId ?? null
        )
      );
    }
  }

  function renderBattle(loadout) {
    stopBattle();
    setMode("battle");
    root.innerHTML = "";
    inventoryModalOpen = false;
    marketModalOpen = false;
    trainingModalOpen = false;
    eventModalOpen = false;
    randomEventModalOpen = false;
    campDebugModalOpen = false;
    debugNodeLaunchContext = null;
    unitSheetSlotId = null;
    pendingCampDialog = null;

    const battleRoot = document.createElement("div");
    battleRoot.className = "battle-root";
    root.append(battleRoot);

    battleRuntime = bootstrapGame(battleRoot, {
      ...loadout,
      onBackToCamp: () => renderCamp(),
      onExitToMainMenu: () => renderMainMenu(),
      onResetToMainMenu: () => resetRunToMainMenu(),
      onRestartRun: () => {
        startNewRun();
      },
      onBattleResolved: (outcome, battleSummary) => {
        handleBattleResolved(outcome, loadout.activeUnitSlotIds, battleSummary);
      }
    });
  }

  return {
    start() {
      renderMainMenu();
    }
  };
}

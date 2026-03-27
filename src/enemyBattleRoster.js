import { enemyUnitDefinitions, getEnemyUnitDefinition } from "../data/unitDefinitions.js";
import { applyFactionBonusesToDefinition } from "./factionBonuses.js";
import { allocateEnemyAttributes } from "./enemyAi.js";
import { createDefaultSlotAttributes, deriveUnitDefinition } from "./slotAttributes.js";
import { autoGenerateEnemyUnitPassiveLevels } from "./unitPassiveProgression.js";

function formatBuildRoleLabel(buildRole) {
  if (!buildRole) {
    return "";
  }

  return String(buildRole)
    .split("-")
    .filter(Boolean)
    .map((segment) => `${segment.charAt(0).toUpperCase()}${segment.slice(1)}`)
    .join(" ");
}

export function createEnemyBattleDefinitionId(slotId) {
  return `enemy-battle:${slotId}`;
}

function createFallbackEnemyBuildSlots(fallbackDefinitions) {
  return fallbackDefinitions.map((definition, index) => ({
    slotId: `enemy-unit-slot-${index + 1}`,
    displayName: definition.name,
    unitBaseDefinitionId: definition.sharedBaseDefinitionId ?? null,
    unitDefinitionId: definition.id,
    buildRole: definition.defaultBuildRole ?? null,
    level: 1,
    attributes: createDefaultSlotAttributes(),
    unitPassiveLevels: {},
    equipment: {}
  }));
}

function getEnemyBuildSlotDefinitionId(buildSlot) {
  return getEnemyUnitDefinition(buildSlot?.unitDefinitionId ?? buildSlot?.unitBaseDefinitionId ?? null)?.id ?? null;
}

function getMirroredPlayerSlot(sourceProgressionSlots, index) {
  if (!sourceProgressionSlots.length) {
    return null;
  }

  return sourceProgressionSlots[index % sourceProgressionSlots.length] ?? null;
}

function createEnemyProgressionSlot(
  definition,
  buildSlot,
  sourceSlot,
  enemyRun,
  planningContext,
  randomFn,
  index
) {
  if (
    buildSlot &&
    (buildSlot.attributes ||
      buildSlot.unitPassiveLevels ||
      buildSlot.level ||
      buildSlot.buildRole)
  ) {
    return {
      slotId: buildSlot.slotId ?? `enemy-slot-${index + 1}`,
      displayName: buildSlot.displayName ?? definition.name,
      level: Math.max(1, Number(buildSlot.level) || 1),
      buildRole: buildSlot.buildRole ?? definition.defaultBuildRole ?? null,
      attributes: {
        ...createDefaultSlotAttributes(),
        ...(buildSlot.attributes ?? {})
      },
      equipment: buildSlot.equipment,
      unitPassiveLevels: { ...(buildSlot.unitPassiveLevels ?? {}) },
      pendingPassiveChoices: []
    };
  }

  const pointBudget = Math.max(0, (sourceSlot?.level ?? 1) - 1);
  const attributes = pointBudget
    ? allocateEnemyAttributes(
        definition,
        pointBudget,
        enemyRun,
        planningContext,
        randomFn,
        buildSlot?.buildRole ?? definition.defaultBuildRole ?? null
      )
    : createDefaultSlotAttributes();

  return {
    slotId: buildSlot?.slotId ?? `enemy-slot-${index + 1}`,
    displayName: buildSlot?.displayName ?? definition.name,
    level: pointBudget + 1,
    buildRole: buildSlot?.buildRole ?? definition.defaultBuildRole ?? null,
    attributes,
    equipment: buildSlot?.equipment,
    unitPassiveLevels: autoGenerateEnemyUnitPassiveLevels(
      sourceSlot,
      definition,
      enemyRun,
      planningContext
    ),
    pendingPassiveChoices: []
  };
}

function createEnemyBuildLabel(baseDefinition, buildSlot, index) {
  const buildRoleLabel = formatBuildRoleLabel(buildSlot.buildRole);
  const slotLabel =
    buildSlot.displayName && buildSlot.displayName !== baseDefinition.name
      ? buildSlot.displayName
      : `Enemy ${index + 1}`;

  return buildRoleLabel
    ? `${slotLabel}: ${baseDefinition.name} (${buildRoleLabel})`
    : `${slotLabel}: ${baseDefinition.name}`;
}

// Enemy battle now spawns from real persisted regional build slots. Those slots
// share the same starting bases as the player, but this helper still translates
// them into enemy-owned runtime definitions with unique ids so cooldowns, spawn
// scoring, logging, and automation can reason about concrete enemy builds.
export function buildEnemyBattleRoster({
  enemyBuildSlots = [],
  sourceProgressionSlots = [],
  enemyRun = null,
  planningContext = {},
  enemyFactionBonuses = {},
  fallbackDefinitions = enemyUnitDefinitions,
  randomFn = Math.random
} = {}) {
  const resolvedBuildSlots = enemyBuildSlots.length
    ? enemyBuildSlots
    : createFallbackEnemyBuildSlots(fallbackDefinitions);

  return resolvedBuildSlots
    .map((buildSlot, index) => {
      const baseDefinition =
        getEnemyUnitDefinition(getEnemyBuildSlotDefinitionId(buildSlot)) ??
        fallbackDefinitions[index % Math.max(1, fallbackDefinitions.length)] ??
        null;
      if (!baseDefinition) {
        return null;
      }

      const sourceSlot = getMirroredPlayerSlot(sourceProgressionSlots, index);
      const enemySlot = createEnemyProgressionSlot(
        baseDefinition,
        buildSlot,
        sourceSlot,
        enemyRun,
        planningContext,
        randomFn,
        index
      );
      const enemyBuildLabel = createEnemyBuildLabel(baseDefinition, enemySlot, index);

      return {
        ...applyFactionBonusesToDefinition(
          deriveUnitDefinition(baseDefinition, enemySlot),
          enemyFactionBonuses
        ),
        id: createEnemyBattleDefinitionId(enemySlot.slotId),
        name: enemyBuildLabel,
        slotId: enemySlot.slotId,
        battleSlotId: enemySlot.slotId,
        buildRole: enemySlot.buildRole ?? null,
        sourceDefinitionId: baseDefinition.sharedBaseDefinitionId ?? baseDefinition.id,
        sourceDefinitionName: baseDefinition.name,
        enemyBuildLabel
      };
    })
    .filter(Boolean);
}

import {
  getUnitPassiveAbilityTreesForDefinition,
  resolveUnitPassiveAbilityDefinition
} from "../data/unitPassiveAbilities.js";
import { chooseEnemyUnitPassiveChoice } from "./enemyAi.js";
import { unitSlotBalance } from "../data/gameConfig.js";

function shuffle(list, randomFn = Math.random) {
  const next = list.slice();
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(randomFn() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

function sanitizePassiveChoiceSets(rawChoiceSets, definition) {
  if (!Array.isArray(rawChoiceSets) || !definition) {
    return [];
  }

  const treeMap = new Map(
    getUnitPassiveAbilityTreesForDefinition(definition).map((tree) => [tree.id, tree])
  );

  return rawChoiceSets
    .map((choiceSet) => {
      if (!Array.isArray(choiceSet)) {
        return [];
      }

      return choiceSet.filter(
        (choice) => {
          const tree = treeMap.get(choice?.upgradeId);
          return Boolean(
            tree &&
              Number(choice.nextLevel) > 0 &&
              Number(choice.nextLevel) <= tree.levels.length
          );
        }
      );
    })
    .filter((choiceSet) => choiceSet.length > 0);
}

// Unit passive ownership is stored on slots, so sanitize against the slot's current
// combat role before surfacing anything to camp or battle.
export function sanitizeUnitPassiveLevels(rawLevels, definition) {
  if (!definition) {
    return {};
  }

  const trees = getUnitPassiveAbilityTreesForDefinition(definition);
  const result = {};

  for (const tree of trees) {
    const rawLevel = Number(rawLevels?.[tree.id]) || 0;
    const safeLevel = Math.max(0, Math.min(tree.levels.length, rawLevel));
    if (safeLevel > 0) {
      result[tree.id] = safeLevel;
    }
  }

  return result;
}

export function sanitizeUnitPassiveChoiceSets(rawChoiceSets, definition) {
  return sanitizePassiveChoiceSets(rawChoiceSets, definition);
}

export function getResolvedUnitPassives(slot, definition) {
  if (!definition) {
    return [];
  }

  const passiveLevels = sanitizeUnitPassiveLevels(slot?.unitPassiveLevels, definition);
  return Object.entries(passiveLevels)
    .map(([passiveId, level]) => resolveUnitPassiveAbilityDefinition(passiveId, level))
    .filter(Boolean);
}

// Choice generation upgrades existing passives naturally by offering the next level
// of already-owned trees when that tree is not maxed yet.
export function createUnitPassiveChoices(
  slot,
  definition,
  count = unitSlotBalance.passiveChoiceCount,
  randomFn = Math.random
) {
  if (!definition) {
    return [];
  }

  const passiveLevels = sanitizeUnitPassiveLevels(slot?.unitPassiveLevels, definition);
  const pool = getUnitPassiveAbilityTreesForDefinition(definition)
    .map((tree) => {
      const currentLevel = Number(passiveLevels[tree.id]) || 0;
      if (currentLevel >= tree.levels.length) {
        return null;
      }

      const nextLevel = currentLevel + 1;
      const resolved = resolveUnitPassiveAbilityDefinition(tree.id, nextLevel);
      return {
        upgradeId: tree.id,
        nextLevel,
        name: tree.name,
        description: resolved.description,
        aiTags: [...(resolved.aiTags ?? [])],
        type: resolved.type
      };
    })
    .filter(Boolean);

  return shuffle(pool, randomFn).slice(0, Math.min(count, pool.length));
}

export function enqueueUnitPassiveChoices(slot, definition, choiceCount, randomFn = Math.random) {
  let nextSlot = {
    ...slot,
    unitPassiveLevels: { ...(slot.unitPassiveLevels ?? {}) },
    pendingPassiveChoices: sanitizePassiveChoiceSets(slot.pendingPassiveChoices, definition)
  };

  for (let index = 0; index < choiceCount; index += 1) {
    const choices = createUnitPassiveChoices(
      nextSlot,
      definition,
      unitSlotBalance.passiveChoiceCount,
      randomFn
    );
    if (choices.length) {
      nextSlot.pendingPassiveChoices = [...nextSlot.pendingPassiveChoices, choices];
    }
  }

  return nextSlot;
}

export function applyUnitPassiveChoice(slot, definition, choice) {
  const nextLevels = sanitizeUnitPassiveLevels(slot.unitPassiveLevels, definition);
  nextLevels[choice.upgradeId] = choice.nextLevel;

  return {
    ...slot,
    unitPassiveLevels: nextLevels,
    pendingPassiveChoices: sanitizePassiveChoiceSets(slot.pendingPassiveChoices, definition).slice(1)
  };
}

// Enemy unit passives are not persisted as their own full slot model.
// They are regenerated from mirrored player rank thresholds each battle, then filtered
// through commander-profile scoring so enemy complexity scales without save bloat.
export function autoGenerateEnemyUnitPassiveLevels(
  sourceSlot,
  definition,
  runState = null,
  planningContext = {},
  randomFn = Math.random
) {
  if (!definition || !sourceSlot) {
    return {};
  }

  const rank = Math.max(1, Number(sourceSlot.level) || 1);
  const choiceCount = Math.floor((rank - 1) / unitSlotBalance.passiveChoiceEveryRanks);
  let passiveLevels = {};

  for (let index = 0; index < choiceCount; index += 1) {
    const tempSlot = { unitPassiveLevels: passiveLevels };
    const choices = createUnitPassiveChoices(
      tempSlot,
      definition,
      unitSlotBalance.passiveChoiceCount,
      randomFn
    );
    if (!choices.length) {
      continue;
    }

    const chosen = chooseEnemyUnitPassiveChoice(
      definition,
      choices,
      runState,
      planningContext,
      randomFn
    );
    passiveLevels = {
      ...passiveLevels,
      [chosen.upgradeId]: chosen.nextLevel
    };
  }

  return passiveLevels;
}

import {
  enemyStarterEquipmentByUnitId,
  equipmentSlotDefinitions,
  itemDefinitions,
  playerStarterEquipmentByUnitId
} from "../data/itemDefinitions.js";
import { getItemSellPrice as getCampItemSellPrice } from "../data/campEconomy.js";

// Equipment helpers are the bridge between authored item data and runtime loadouts.
// If a new item uses existing modifier fields, most content work should stop in data files.
export const EQUIPMENT_SLOT_KEYS = equipmentSlotDefinitions.map((slot) => slot.key);

const itemDefinitionMap = new Map(itemDefinitions.map((item) => [item.id, item]));

function normalizeItemInstance(rawInstance) {
  if (!rawInstance || typeof rawInstance.itemId !== "string") {
    return null;
  }

  const definition = itemDefinitionMap.get(rawInstance.itemId);
  if (!definition) {
    return null;
  }

  return {
    instanceId:
      typeof rawInstance.instanceId === "string" && rawInstance.instanceId.trim()
        ? rawInstance.instanceId.trim()
        : null,
    itemId: rawInstance.itemId
  };
}

export function createEmptyEquipmentLoadout() {
  return Object.fromEntries(EQUIPMENT_SLOT_KEYS.map((key) => [key, null]));
}

export function getItemDefinition(itemId) {
  return itemDefinitionMap.get(itemId) ?? null;
}

export function getItemAllowedSlots(itemDefinition) {
  if (!itemDefinition) {
    return [];
  }

  if (Array.isArray(itemDefinition.allowedSlots) && itemDefinition.allowedSlots.length) {
    return itemDefinition.allowedSlots.filter((slotKey) => EQUIPMENT_SLOT_KEYS.includes(slotKey));
  }

  return EQUIPMENT_SLOT_KEYS.includes(itemDefinition.slot) ? [itemDefinition.slot] : [];
}

// Reward/market weighting is read from item data so content rarity can be tuned without
// changing reward logic in appProfile or UI code.
export function getItemOfferChance(itemDefinition) {
  return Math.max(0, Number(itemDefinition?.offerChance) || 0);
}

export function isItemAvailableForRegion(
  itemDefinition,
  { regionIndex = 0, regionDefinitionId = null } = {}
) {
  if (!itemDefinition) {
    return false;
  }

  const minimumRegionIndex = Math.max(0, Number(itemDefinition.availableFromRegionIndex) || 0);
  const maximumRegionIndex = Number.isFinite(Number(itemDefinition.availableUntilRegionIndex))
    ? Math.max(minimumRegionIndex, Number(itemDefinition.availableUntilRegionIndex))
    : null;
  if (regionIndex < minimumRegionIndex) {
    return false;
  }
  if (maximumRegionIndex !== null && regionIndex > maximumRegionIndex) {
    return false;
  }

  if (
    Array.isArray(itemDefinition.allowedRegionDefinitionIds) &&
    itemDefinition.allowedRegionDefinitionIds.length > 0 &&
    !itemDefinition.allowedRegionDefinitionIds.includes(regionDefinitionId)
  ) {
    return false;
  }

  return true;
}

export function getItemDefinitionFromInstance(itemInstance) {
  return getItemDefinition(itemInstance?.itemId);
}

export function getItemMarketPrice(itemDefinition) {
  if (!itemDefinition) {
    return 0;
  }

  return Math.max(1, Number(itemDefinition.marketPrice) || 0);
}

export function getItemSellPrice(itemDefinition) {
  return getCampItemSellPrice(getItemMarketPrice(itemDefinition));
}

export function createItemInstance(itemId, nextItemInstanceId) {
  return {
    instanceId: `item-${nextItemInstanceId}`,
    itemId
  };
}

function normalizeEquipmentLoadout(loadout) {
  const nextLoadout = {
    ...createEmptyEquipmentLoadout(),
    ...loadout
  };
  const weaponDefinition = getItemDefinitionFromInstance(nextLoadout.weapon);
  if (weaponDefinition?.handedness === "two-handed") {
    nextLoadout.offhand = null;
  }
  return nextLoadout;
}

// Sanitizers intentionally discard invalid or outdated gear references so old saves
// do not break when content changes.
export function sanitizeEquipmentLoadout(rawLoadout) {
  const nextLoadout = createEmptyEquipmentLoadout();

  for (const slotKey of EQUIPMENT_SLOT_KEYS) {
    const itemInstance = normalizeItemInstance(rawLoadout?.[slotKey]);
    const definition = getItemDefinitionFromInstance(itemInstance);
    if (!itemInstance || !definition || !getItemAllowedSlots(definition).includes(slotKey)) {
      nextLoadout[slotKey] = null;
      continue;
    }

    nextLoadout[slotKey] = itemInstance;
  }

  return normalizeEquipmentLoadout(nextLoadout);
}

export function sanitizeInventory(rawInventory) {
  if (!Array.isArray(rawInventory)) {
    return [];
  }

  return rawInventory
    .map((entry) => normalizeItemInstance(entry))
    .filter(Boolean);
}

export function getRewardPoolItems(offerContext = {}) {
  return itemDefinitions.filter(
    (item) =>
      item.inRewardPool &&
      getItemOfferChance(item) > 0 &&
      isItemAvailableForRegion(item, offerContext)
  );
}

// Starter equipment comes from content data so new units can be seeded without hardcoding
// their first loadout in profile logic.
export function getStarterEquipmentIdsForUnit(unitDefinitionId, faction) {
  const source =
    faction === "enemy" ? enemyStarterEquipmentByUnitId : playerStarterEquipmentByUnitId;
  return [...(source[unitDefinitionId] ?? [])];
}

export function getEquipmentEntries(loadout) {
  const sanitizedLoadout = sanitizeEquipmentLoadout(loadout);
  return equipmentSlotDefinitions.map((slot) => ({
    ...slot,
    itemInstance: sanitizedLoadout[slot.key],
    definition: getItemDefinitionFromInstance(sanitizedLoadout[slot.key])
  }));
}

export function getEquipmentSummary(loadout) {
  const names = getEquipmentEntries(loadout)
    .filter((entry) => entry.definition)
    .map((entry) => entry.definition.name);

  return names.length ? names.join(", ") : "None";
}

export function getCombatStyleFromEquipment(definition, loadout) {
  const weaponDefinition = getItemDefinitionFromInstance(sanitizeEquipmentLoadout(loadout).weapon);
  if (weaponDefinition?.weaponStyle) {
    return weaponDefinition.weaponStyle;
  }

  return definition.attackRange >= 80 ? "ranged" : "melee";
}

// These totals feed slot-derived combat stats during battle boot and unit-sheet inspection.
export function getEquipmentModifierTotals(loadout) {
  const totals = {
    attributeModifiers: {
      strength: 0,
      agility: 0,
      dexterity: 0,
      vitality: 0
    },
    statModifiers: {
      cost: 0,
      armor: 0,
      attackDamage: 0,
      attackInterval: 0,
      attackRange: 0,
      cooldown: 0,
      dodgeChance: 0,
      maxHp: 0,
      moveSpeed: 0,
      piercingDamage: 0,
      stunChance: 0,
      stunDurationSeconds: 0
    },
    weapon: null
  };

  for (const entry of getEquipmentEntries(loadout)) {
    if (!entry.definition) {
      continue;
    }

    if (entry.key === "weapon") {
      totals.weapon = entry.definition;
    }

    for (const [key, value] of Object.entries(entry.definition.attributeModifiers ?? {})) {
      totals.attributeModifiers[key] += Number(value) || 0;
    }

    for (const [key, value] of Object.entries(entry.definition.statModifiers ?? {})) {
      totals.statModifiers[key] += Number(value) || 0;
    }
  }

  return totals;
}

export function canEquipItemOnLoadout(loadout, itemDefinition, targetSlotKey = null) {
  if (!itemDefinition) {
    return false;
  }

  const normalizedLoadout = sanitizeEquipmentLoadout(loadout);
  const allowedSlots = getItemAllowedSlots(itemDefinition);
  const equipSlotKey = targetSlotKey ?? allowedSlots[0] ?? null;
  if (!equipSlotKey || !allowedSlots.includes(equipSlotKey)) {
    return false;
  }

  if (equipSlotKey === "offhand") {
    const weaponDefinition = getItemDefinitionFromInstance(normalizedLoadout.weapon);
    if (weaponDefinition?.handedness === "two-handed") {
      return false;
    }
  }

  return true;
}

// Equip helpers always return displaced items instead of silently deleting gear.
// The unit sheet and enemy auto-equip both rely on this contract.
export function equipItemOnLoadout(loadout, itemInstance, targetSlotKey = null) {
  const definition = getItemDefinitionFromInstance(itemInstance);
  if (!definition) {
    return {
      loadout: sanitizeEquipmentLoadout(loadout),
      returnedItems: []
    };
  }

  const nextLoadout = sanitizeEquipmentLoadout(loadout);
  const returnedItems = [];
  const allowedSlots = getItemAllowedSlots(definition);
  const equipSlotKey = targetSlotKey ?? allowedSlots[0] ?? null;

  if (!equipSlotKey || !allowedSlots.includes(equipSlotKey)) {
    return {
      loadout: nextLoadout,
      returnedItems: [itemInstance]
    };
  }

  if (equipSlotKey === "offhand") {
    const weaponDefinition = getItemDefinitionFromInstance(nextLoadout.weapon);
    if (weaponDefinition?.handedness === "two-handed") {
      return {
        loadout: nextLoadout,
        returnedItems: [itemInstance]
      };
    }
  }

  if (nextLoadout[equipSlotKey]) {
    returnedItems.push(nextLoadout[equipSlotKey]);
  }
  nextLoadout[equipSlotKey] = itemInstance;

  if (equipSlotKey === "weapon" && definition.handedness === "two-handed" && nextLoadout.offhand) {
    returnedItems.push(nextLoadout.offhand);
    nextLoadout.offhand = null;
  }

  return {
    loadout: nextLoadout,
    returnedItems
  };
}

export function unequipItemFromLoadout(loadout, slotKey) {
  const nextLoadout = sanitizeEquipmentLoadout(loadout);
  const itemInstance = nextLoadout[slotKey] ?? null;
  nextLoadout[slotKey] = null;
  return {
    loadout: nextLoadout,
    itemInstance
  };
}

export function describeItemModifiers(itemDefinition) {
  if (!itemDefinition) {
    return [];
  }

  const lines = [];
  const stats = itemDefinition.statModifiers ?? {};
  const attributes = itemDefinition.attributeModifiers ?? {};

  const addLine = (label, value, suffix = "") => {
    if (!value) {
      return;
    }
    const prefix = value > 0 ? "+" : "";
    lines.push(`${label} ${prefix}${value}${suffix}`);
  };

  addLine("Cost", stats.cost);
  addLine("Armor", stats.armor);
  addLine("Damage", stats.attackDamage);
  addLine("Attack Speed", Number((-stats.attackInterval).toFixed(2)));
  addLine("Move Speed", stats.moveSpeed);
  addLine("Cooldown", stats.cooldown, "s");
  addLine("Max HP", stats.maxHp);
  addLine("Range", stats.attackRange);
  addLine("Piercing", stats.piercingDamage);
  addLine("Dodge", Math.round((stats.dodgeChance ?? 0) * 100), "%");
  addLine("Stun", Math.round((stats.stunChance ?? 0) * 100), "%");

  for (const [attributeKey, value] of Object.entries(attributes)) {
    if (!value) {
      continue;
    }
    const label = attributeKey.charAt(0).toUpperCase() + attributeKey.slice(1);
    addLine(label, value);
  }

  if (itemDefinition.slot === "weapon") {
    lines.unshift(
      `${itemDefinition.weaponStyle === "ranged" ? "Ranged" : "Melee"} ${itemDefinition.handedness === "two-handed" ? "Two-Handed" : "One-Handed"}`
    );
  }

  return lines;
}

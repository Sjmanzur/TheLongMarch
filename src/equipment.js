import {
  enemyStarterEquipmentByUnitId,
  equipmentSlotDefinitions,
  itemDefinitions,
  playerStarterEquipmentByUnitId
} from "../data/itemDefinitions.js";
import { getItemSellPrice as getCampItemSellPrice } from "../data/campEconomy.js";
import { battleBalance } from "../data/gameConfig.js";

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
export function getItemOfferChance(itemDefinition, { regionIndex = 0 } = {}) {
  if (Array.isArray(itemDefinition?.offerChancesByRegion)) {
    return Math.max(0, Number(itemDefinition.offerChancesByRegion[regionIndex]) || 0);
  }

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
      getItemOfferChance(item, offerContext) > 0 &&
      isItemAvailableForRegion(item, offerContext)
  );
}

// Starter equipment comes from content data so new units can be seeded without hardcoding
// their first loadout in profile logic.
export function getStarterEquipmentIdsForUnit(unitId, faction) {
  const source =
    faction === "enemy" ? enemyStarterEquipmentByUnitId : playerStarterEquipmentByUnitId;
  return [...(source[unitId] ?? [])];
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

function createEmptyCombatEffectTotals() {
  return {
    attackSplashRadius: 0,
    linePierceTargets: 0,
    maxAttackTargets: 1,
    onHitStatuses: [],
    repeatAttackCount: 1,
    repeatAttackHitChance: 1,
    allyAttackIntervalAuras: [],
    proximityDamageAuras: []
  };
}

function normalizeStatusPayload(statusEffect) {
  if (!statusEffect || typeof statusEffect.id !== "string") {
    return null;
  }

  return {
    id: statusEffect.id,
    chance: Math.max(0, Number(statusEffect.chance) || 0),
    durationSeconds: Math.max(0, Number(statusEffect.durationSeconds) || 0),
    damagePerSecond: Math.max(0, Number(statusEffect.damagePerSecond) || 0),
    damagePerStep: Math.max(0, Number(statusEffect.damagePerStep) || 0),
    distanceStep: Math.max(0, Number(statusEffect.distanceStep) || 0),
    thresholdHp: Math.max(0, Number(statusEffect.thresholdHp) || 0)
  };
}

function scaleNumber(value, multiplier = 1) {
  return (Number(value) || 0) * multiplier;
}

function getOffhandWeaponEffectivenessMultiplier() {
  return Math.max(
    0,
    Math.min(1, Number(battleBalance.offhandWeaponEffectivenessMultiplier) || 0.5)
  );
}

function normalizeAttackIntervalAura(aura) {
  if (!aura) {
    return null;
  }

  return {
    radius: Math.max(0, Number(aura.radius) || 0),
    attackIntervalOffset: Math.max(0, Number(aura.attackIntervalOffset) || 0)
  };
}

function normalizeProximityDamageAura(aura) {
  if (!aura) {
    return null;
  }

  return {
    radius: Math.max(0, Number(aura.radius) || 0),
    intervalSeconds: Math.max(0.1, Number(aura.intervalSeconds) || 1),
    damage: Math.max(0, Number(aura.damage) || 0)
  };
}

function applyModifierBundleToTotals(totals, bundle = {}, multiplier = 1) {
  for (const [key, value] of Object.entries(bundle.attributeModifiers ?? {})) {
    totals.attributeModifiers[key] += scaleNumber(value, multiplier);
  }

  for (const [key, value] of Object.entries(bundle.statModifiers ?? {})) {
    if (key in totals.statModifiers) {
      totals.statModifiers[key] += scaleNumber(value, multiplier);
    }
  }

  const attackSplash = bundle.combatEffects?.attackSplash ?? null;
  if (attackSplash) {
    totals.combatEffects.attackSplashRadius = Math.max(
      totals.combatEffects.attackSplashRadius,
      Math.max(0, scaleNumber(attackSplash.radius, multiplier))
    );
    const maxTargets = Math.max(1, Number(attackSplash.maxTargets) || 1);
    totals.combatEffects.maxAttackTargets = Math.max(
      totals.combatEffects.maxAttackTargets,
      1 + Math.max(0, Math.round((maxTargets - 1) * multiplier))
    );
  }

  const linePierceTargets = Math.max(0, Number(bundle.combatEffects?.linePierceTargets) || 0);
  if (linePierceTargets > 0) {
    totals.combatEffects.linePierceTargets = Math.max(
      totals.combatEffects.linePierceTargets,
      Math.max(0, Math.round(linePierceTargets * multiplier))
    );
    totals.combatEffects.maxAttackTargets = Math.max(
      totals.combatEffects.maxAttackTargets,
      1 + totals.combatEffects.linePierceTargets
    );
  }

  const repeatAttack = bundle.combatEffects?.repeatAttack ?? null;
  if (repeatAttack) {
    const repeatAttackCount = Math.max(1, Number(repeatAttack.count) || 1);
    const extraRepeatCount = Math.max(0, repeatAttackCount - 1);
    totals.combatEffects.repeatAttackCount = Math.max(
      totals.combatEffects.repeatAttackCount,
      1 + Math.max(0, Math.round(extraRepeatCount * multiplier))
    );
    totals.combatEffects.repeatAttackHitChance = Math.max(
      totals.combatEffects.repeatAttackHitChance >= 1 ? 0 : totals.combatEffects.repeatAttackHitChance,
      Math.max(0, Math.min(1, scaleNumber(repeatAttack.hitChance, multiplier)))
    );
  }

  for (const statusEffect of bundle.combatEffects?.onHitStatuses ?? []) {
    const normalizedStatus = normalizeStatusPayload({
      ...statusEffect,
      chance: scaleNumber(statusEffect?.chance, multiplier),
      durationSeconds: scaleNumber(statusEffect?.durationSeconds, multiplier),
      damagePerSecond: scaleNumber(statusEffect?.damagePerSecond, multiplier),
      damagePerStep: scaleNumber(statusEffect?.damagePerStep, multiplier),
      distanceStep: scaleNumber(statusEffect?.distanceStep, multiplier),
      thresholdHp: scaleNumber(statusEffect?.thresholdHp, multiplier)
    });
    if (normalizedStatus) {
      totals.combatEffects.onHitStatuses.push(normalizedStatus);
    }
  }

  for (const aura of bundle.combatEffects?.allyAttackIntervalAuras ?? []) {
    const normalizedAura = normalizeAttackIntervalAura({
      ...aura,
      radius: scaleNumber(aura?.radius, multiplier),
      attackIntervalOffset: scaleNumber(aura?.attackIntervalOffset, multiplier)
    });
    if (normalizedAura && normalizedAura.attackIntervalOffset > 0 && normalizedAura.radius > 0) {
      totals.combatEffects.allyAttackIntervalAuras.push(normalizedAura);
    }
  }

  for (const aura of bundle.combatEffects?.proximityDamageAuras ?? []) {
    const normalizedAura = normalizeProximityDamageAura({
      ...aura,
      radius: scaleNumber(aura?.radius, multiplier),
      damage: scaleNumber(aura?.damage, multiplier)
    });
    if (normalizedAura && normalizedAura.damage > 0 && normalizedAura.radius > 0) {
      totals.combatEffects.proximityDamageAuras.push(normalizedAura);
    }
  }
}

function doesConditionalBundleApply(bundle, context = {}) {
  if (!bundle) {
    return false;
  }

  if (bundle.combatStyle && bundle.combatStyle !== context.combatStyle) {
    return false;
  }

  return true;
}

// These totals feed slot-derived combat stats during battle boot and unit-sheet inspection.
export function getEquipmentModifierTotals(loadout, context = {}) {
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
      criticalChance: 0,
      criticalDamageMultiplier: 0,
      damageVariance: 0,
      dodgeChance: 0,
      killRewardBonus: 0,
      maxHp: 0,
      moveSpeed: 0,
      piercingDamage: 0,
      stunChance: 0,
      stunDurationSeconds: 0,
      stunImmunity: 0
    },
    weapon: null,
    combatEffects: createEmptyCombatEffectTotals()
  };

  for (const entry of getEquipmentEntries(loadout)) {
    if (!entry.definition) {
      continue;
    }

    if (entry.key === "weapon") {
      totals.weapon = entry.definition;
    }

    const effectivenessMultiplier =
      entry.key === "offhand" && entry.definition.slot === "weapon"
        ? getOffhandWeaponEffectivenessMultiplier()
        : 1;

    applyModifierBundleToTotals(totals, entry.definition, effectivenessMultiplier);

    for (const bundle of entry.definition.conditionalModifiers ?? []) {
      if (!doesConditionalBundleApply(bundle, context)) {
        continue;
      }

      applyModifierBundleToTotals(totals, bundle, effectivenessMultiplier);
    }
  }

  return totals;
}

function formatAttackSpeedModifier(value) {
  if (!value) {
    return null;
  }

  return Number((-value).toFixed(2));
}

function pushModifierLine(lines, label, value, suffix = "") {
  if (!value) {
    return;
  }

  const prefix = value > 0 ? "+" : "";
  lines.push(`${label} ${prefix}${value}${suffix}`);
}

function appendBundleDescriptionLines(lines, bundle = {}, prefix = "") {
  const stats = bundle.statModifiers ?? {};
  const attributes = bundle.attributeModifiers ?? {};
  const labelPrefix = prefix ? `${prefix} ` : "";

  pushModifierLine(lines, `${labelPrefix}Cost`, stats.cost);
  pushModifierLine(lines, `${labelPrefix}Armor`, stats.armor);
  pushModifierLine(lines, `${labelPrefix}Damage`, stats.attackDamage);
  pushModifierLine(lines, `${labelPrefix}Attack Speed`, formatAttackSpeedModifier(stats.attackInterval));
  pushModifierLine(lines, `${labelPrefix}Move Speed`, stats.moveSpeed);
  pushModifierLine(lines, `${labelPrefix}Cooldown`, stats.cooldown, "s");
  pushModifierLine(lines, `${labelPrefix}Max HP`, stats.maxHp);
  pushModifierLine(lines, `${labelPrefix}Range`, stats.attackRange);
  pushModifierLine(lines, `${labelPrefix}Crit Chance`, Math.round((stats.criticalChance ?? 0) * 100), "%");
  pushModifierLine(
    lines,
    `${labelPrefix}Crit Damage`,
    Math.round((stats.criticalDamageMultiplier ?? 0) * 100),
    "%"
  );
  pushModifierLine(lines, `${labelPrefix}Kill Reward`, stats.killRewardBonus);
  pushModifierLine(lines, `${labelPrefix}Damage Variance`, stats.damageVariance);
  pushModifierLine(lines, `${labelPrefix}Piercing`, stats.piercingDamage);
  pushModifierLine(lines, `${labelPrefix}Dodge`, Math.round((stats.dodgeChance ?? 0) * 100), "%");
  pushModifierLine(lines, `${labelPrefix}Stun`, Math.round((stats.stunChance ?? 0) * 100), "%");
  if ((stats.stunImmunity ?? 0) > 0) {
    lines.push(`${labelPrefix}Stun Immunity`);
  }

  for (const [attributeKey, value] of Object.entries(attributes)) {
    if (!value) {
      continue;
    }
    const label = attributeKey.charAt(0).toUpperCase() + attributeKey.slice(1);
    pushModifierLine(lines, `${labelPrefix}${label}`, value);
  }

  const attackSplash = bundle.combatEffects?.attackSplash ?? null;
  if ((attackSplash?.maxTargets ?? 1) > 1) {
    lines.push(
      `${labelPrefix}Hits up to ${Math.max(1, Number(attackSplash.maxTargets) || 1)} targets`
    );
  }

  const linePierceTargets = Math.max(0, Number(bundle.combatEffects?.linePierceTargets) || 0);
  if (linePierceTargets > 0) {
    lines.push(
      `${labelPrefix}Pierces through ${linePierceTargets} extra target${linePierceTargets === 1 ? "" : "s"}`
    );
  }

  const repeatAttack = bundle.combatEffects?.repeatAttack ?? null;
  if ((repeatAttack?.count ?? 1) > 1) {
    lines.push(
      `${labelPrefix}${repeatAttack.count} hit rolls per attack at ${Math.round((repeatAttack.hitChance ?? 1) * 100)}% accuracy each`
    );
  }

  for (const statusEffect of bundle.combatEffects?.onHitStatuses ?? []) {
    const chancePercent = Math.round(Math.max(0, Number(statusEffect.chance) || 0) * 100);
    if (chancePercent <= 0) {
      continue;
    }

    if (statusEffect.id === "bleed") {
      lines.push(
        `${labelPrefix}${chancePercent}% Bleed: ${statusEffect.damagePerSecond ?? 0}/s for ${statusEffect.durationSeconds ?? 0}s`
      );
    } else if (statusEffect.id === "burn") {
      lines.push(
        `${labelPrefix}${chancePercent}% Burn: ${statusEffect.damagePerStep ?? 0} per ${statusEffect.distanceStep ?? 0} moved`
      );
    } else if (statusEffect.id === "poison") {
      lines.push(
        `${labelPrefix}${chancePercent}% Poison: dies at ${statusEffect.thresholdHp ?? 0} HP`
      );
    }
  }

  for (const aura of bundle.combatEffects?.allyAttackIntervalAuras ?? []) {
    lines.push(
      `${labelPrefix}Aura: nearby allies attack ${Number(aura.attackIntervalOffset ?? 0).toFixed(2)}s faster`
    );
  }

  for (const aura of bundle.combatEffects?.proximityDamageAuras ?? []) {
    lines.push(
      `${labelPrefix}Aura: adjacent enemies take ${aura.damage ?? 0} damage every ${aura.intervalSeconds ?? 1}s`
    );
  }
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
  appendBundleDescriptionLines(lines, itemDefinition);

  for (const bundle of itemDefinition.conditionalModifiers ?? []) {
    const prefix = bundle.combatStyle ? `${bundle.combatStyle === "ranged" ? "Ranged" : "Melee"} Only:` : "";
    appendBundleDescriptionLines(lines, bundle, prefix);
  }

  if (itemDefinition.slot === "weapon") {
    lines.unshift(
      `${itemDefinition.weaponStyle === "ranged" ? "Ranged" : "Melee"} ${itemDefinition.handedness === "two-handed" ? "Two-Handed" : "One-Handed"}`
    );
    if (getItemAllowedSlots(itemDefinition).includes("offhand")) {
      lines.push(
        `Off Hand: ${Math.round(getOffhandWeaponEffectivenessMultiplier() * 100)}% effectiveness`
      );
    }
  }

  return lines;
}

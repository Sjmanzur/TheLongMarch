import {
  getCombatStyleFromEquipment,
  getEquipmentEntries,
  getEquipmentModifierTotals,
  getEquipmentSummary
} from "./equipment.js";
import { getResolvedUnitPassives } from "./unitPassiveProgression.js";

export const SLOT_ATTRIBUTE_DEFINITIONS = [
  {
    key: "strength",
    label: "Strength",
    description: "Affects melee attack damage."
  },
  {
    key: "agility",
    label: "Agility",
    description: "Affects movement speed and attack speed."
  },
  {
    key: "dexterity",
    label: "Dexterity",
    description: "Affects ranged attack damage and range."
  },
  {
    key: "vitality",
    label: "Vitality",
    description: "Affects maximum HP."
  }
];

export function createDefaultSlotAttributes() {
  return {
    strength: 0,
    agility: 0,
    dexterity: 0,
    vitality: 0
  };
}

export function sanitizeSlotAttributes(rawAttributes) {
  const defaults = createDefaultSlotAttributes();
  return Object.fromEntries(
    SLOT_ATTRIBUTE_DEFINITIONS.map(({ key }) => [
      key,
      Math.max(0, Number(rawAttributes?.[key]) || defaults[key])
    ])
  );
}

export function isRangedDefinition(definition) {
  return (definition.combatStyle ?? (definition.attackRange >= 80 ? "ranged" : "melee")) === "ranged";
}

export function describeRole(definition) {
  return isRangedDefinition(definition) ? "Ranged" : "Melee";
}

function deriveBuildAiTags(
  definition,
  combatStyle,
  effectiveAttributes,
  equipmentTotals,
  passiveDefinitions,
  derivedStats
) {
  const tags = new Set(definition?.aiTags ?? []);

  tags.add(combatStyle === "ranged" ? "ranged" : "frontline");

  if ((derivedStats.attackDamage ?? 0) >= 20) {
    tags.add("offense");
  }

  if ((equipmentTotals.statModifiers.piercingDamage ?? 0) > 0) {
    tags.add("antiArmor");
  }

  if ((derivedStats.attackInterval ?? 1) <= 0.8 || (derivedStats.cooldown ?? 0) <= 1.2) {
    tags.add("tempo");
  }

  if ((derivedStats.maxHp ?? 0) >= 75 || (derivedStats.armor ?? 0) >= 4) {
    tags.add("defense");
    tags.add("sustain");
  }

  if ((derivedStats.moveSpeed ?? 0) >= 56 || (effectiveAttributes.agility ?? 0) >= 3) {
    tags.add("mobility");
  }

  if (combatStyle === "ranged" && (derivedStats.attackRange ?? 0) >= 120) {
    tags.add("poke");
  }

  if ((derivedStats.stunChance ?? 0) > 0) {
    tags.add("control");
  }

  if (
    passiveDefinitions.some(
      (passive) =>
        passive.type === "twin-volley" ||
        passive.type === "crushing-combo" ||
        passive.type === "stunning-blows"
    )
  ) {
    tags.add("burst");
  }

  return [...tags];
}

export function deriveUnitDefinition(definition, slot) {
  const baseAttributes = sanitizeSlotAttributes(slot?.attributes);
  const equipmentTotals = getEquipmentModifierTotals(slot?.equipment);
  const effectiveAttributes = {
    strength: baseAttributes.strength + (equipmentTotals.attributeModifiers.strength ?? 0),
    agility: baseAttributes.agility + (equipmentTotals.attributeModifiers.agility ?? 0),
    dexterity: baseAttributes.dexterity + (equipmentTotals.attributeModifiers.dexterity ?? 0),
    vitality: baseAttributes.vitality + (equipmentTotals.attributeModifiers.vitality ?? 0)
  };
  const combatStyle = getCombatStyleFromEquipment(definition, slot?.equipment);
  const isRanged = combatStyle === "ranged";
  const baseAttackRange =
    equipmentTotals.weapon?.weaponStyle === "ranged"
      ? Math.max(definition.attackRange, equipmentTotals.weapon.baseAttackRange ?? 90)
      : equipmentTotals.weapon?.weaponStyle === "melee"
        ? Math.min(definition.attackRange, equipmentTotals.weapon.baseAttackRange ?? 24)
        : definition.attackRange;
  const passiveDefinitions = getResolvedUnitPassives(slot, definition);
  const passiveStunChance = passiveDefinitions
    .filter((passive) => passive.type === "stunning-blows")
    .reduce((sum, passive) => sum + (passive.chance ?? 0), 0);
  const passiveStunDuration = passiveDefinitions
    .filter((passive) => passive.type === "stunning-blows")
    .reduce((maxDuration, passive) => Math.max(maxDuration, passive.durationSeconds ?? 0), 0);
  const passiveDodgeChance = passiveDefinitions
    .filter((passive) => passive.type === "nimble-footwork")
    .reduce((sum, passive) => sum + (passive.chance ?? 0), 0);
  const attackDamageBonus = isRanged ? effectiveAttributes.dexterity * 2 : effectiveAttributes.strength * 2;
  const attackRangeBonus = isRanged ? effectiveAttributes.dexterity * 8 : 0;
  const moveSpeedBonus = effectiveAttributes.agility * 4;
  const maxHpBonus = effectiveAttributes.vitality * 10;
  const attackInterval = Math.max(
    0.35,
    definition.attackInterval - effectiveAttributes.agility * 0.04 + (equipmentTotals.statModifiers.attackInterval ?? 0)
  );
  const armor = Math.max(0, equipmentTotals.statModifiers.armor ?? 0);
  const piercingDamage = Math.max(0, equipmentTotals.statModifiers.piercingDamage ?? 0);
  const dodgeChance = Math.min(
    0.85,
    Math.max(0, (equipmentTotals.statModifiers.dodgeChance ?? 0) + passiveDodgeChance)
  );
  const stunChance = Math.min(
    0.85,
    Math.max(0, (equipmentTotals.statModifiers.stunChance ?? 0) + passiveStunChance)
  );
  const stunDurationSeconds = Math.max(
    equipmentTotals.statModifiers.stunDurationSeconds ?? 0,
    passiveStunDuration,
    stunChance > 0 ? 1 : 0
  );
  const derivedDefinition = {
    ...definition,
    baseDefinitionId: definition.id,
    combatStyle,
    attackDamage: definition.attackDamage + attackDamageBonus + (equipmentTotals.statModifiers.attackDamage ?? 0),
    attackInterval: Number(attackInterval.toFixed(2)),
    attackRange: Math.max(
      isRanged ? 80 : 18,
      baseAttackRange + attackRangeBonus + (equipmentTotals.statModifiers.attackRange ?? 0)
    ),
    armor,
    cooldown: Number(
      Math.max(0.2, definition.cooldown + (equipmentTotals.statModifiers.cooldown ?? 0)).toFixed(2)
    ),
    cost: Math.max(1, definition.cost + (equipmentTotals.statModifiers.cost ?? 0)),
    dodgeChance,
    effectiveAttributes,
    equipmentDefinitions: getEquipmentEntries(slot?.equipment),
    equipmentSummary: getEquipmentSummary(slot?.equipment),
    maxHp: definition.maxHp + maxHpBonus + (equipmentTotals.statModifiers.maxHp ?? 0),
    moveSpeed: Math.max(8, definition.moveSpeed + moveSpeedBonus + (equipmentTotals.statModifiers.moveSpeed ?? 0)),
    passiveDefinitions,
    piercingDamage,
    stunChance,
    stunDurationSeconds
  };

  return {
    ...derivedDefinition,
    aiTags: deriveBuildAiTags(
      definition,
      combatStyle,
      effectiveAttributes,
      equipmentTotals,
      passiveDefinitions,
      derivedDefinition
    )
  };
}

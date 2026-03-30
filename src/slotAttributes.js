import {
  getCombatStyleFromEquipment,
  getEquipmentEntries,
  getEquipmentModifierTotals,
  getEquipmentSummary,
  getItemMarketPrice
} from "./equipment.js";
import { getResolvedUnitPassives } from "./unitPassiveProgression.js";
import { battleBalance } from "../data/gameConfig.js";

export const SLOT_ATTRIBUTE_DEFINITIONS = [
  {
    key: "strength",
    label: "Strength",
    description: "Improves melee striking power.",
    effectLines: ["+2 melee attack damage per point."]
  },
  {
    key: "agility",
    label: "Agility",
    description: "Improves footwork and attack tempo.",
    effectLines: ["+4 move speed per point.", "-0.04 attack interval per point."]
  },
  {
    key: "dexterity",
    label: "Dexterity",
    description: "Sharpens ranged pressure.",
    effectLines: ["+2 ranged attack damage per point.", "+8 ranged attack range per point."]
  },
  {
    key: "vitality",
    label: "Vitality",
    description: "Keeps the unit alive longer.",
    effectLines: ["+10 maximum HP per point."]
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
  const statusSummary = derivedStats.statusSummary ?? {};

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

  if ((derivedStats.stunImmune ?? false) === true) {
    tags.add("antiControl");
    tags.add("defense");
  }

  if ((derivedStats.maxAttackTargets ?? 1) > 1) {
    tags.add("burst");
    tags.add("offense");
  }

  if ((derivedStats.repeatAttackCount ?? 1) > 1 || (derivedStats.linePierceTargets ?? 0) > 0) {
    tags.add("burst");
    tags.add("offense");
  }

  if ((derivedStats.criticalChance ?? 0) >= 0.12) {
    tags.add("burst");
    tags.add("offense");
  }

  if ((derivedStats.allyAttackIntervalAuraBonus ?? 0) > 0) {
    tags.add("tempo");
  }

  if ((derivedStats.proximityAuraDamagePerSecond ?? 0) > 0) {
    tags.add("defense");
    tags.add("sustain");
  }

  if ((statusSummary.bleedChance ?? 0) > 0 || (statusSummary.burnChance ?? 0) > 0) {
    tags.add("offense");
  }

  if ((statusSummary.poisonChance ?? 0) > 0) {
    tags.add("burst");
    tags.add("antiArmor");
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

function summarizeOnHitStatuses(statusEffects = []) {
  const summary = {
    bleedChance: 0,
    bleedDamagePerSecond: 0,
    bleedDurationSeconds: 0,
    burnChance: 0,
    burnDamagePerStep: 0,
    burnDistanceStep: 0,
    burnDurationSeconds: 0,
    poisonChance: 0,
    poisonThresholdHp: 0,
    poisonDurationSeconds: 0
  };

  const accumulateChance = (current, next) => 1 - (1 - current) * (1 - next);

  for (const statusEffect of statusEffects) {
    if (!statusEffect?.id) {
      continue;
    }

    if (statusEffect.id === "bleed") {
      summary.bleedChance = accumulateChance(summary.bleedChance, statusEffect.chance ?? 0);
      summary.bleedDamagePerSecond = Math.max(
        summary.bleedDamagePerSecond,
        Number(statusEffect.damagePerSecond) || 0
      );
      summary.bleedDurationSeconds = Math.max(
        summary.bleedDurationSeconds,
        Number(statusEffect.durationSeconds) || 0
      );
    } else if (statusEffect.id === "burn") {
      summary.burnChance = accumulateChance(summary.burnChance, statusEffect.chance ?? 0);
      summary.burnDamagePerStep = Math.max(
        summary.burnDamagePerStep,
        Number(statusEffect.damagePerStep) || 0
      );
      const distanceStep = Math.max(0, Number(statusEffect.distanceStep) || 0);
      if (distanceStep > 0) {
        summary.burnDistanceStep =
          summary.burnDistanceStep > 0
            ? Math.min(summary.burnDistanceStep, distanceStep)
            : distanceStep;
      }
      summary.burnDurationSeconds = Math.max(
        summary.burnDurationSeconds,
        Number(statusEffect.durationSeconds) || 0
      );
    } else if (statusEffect.id === "poison") {
      summary.poisonChance = accumulateChance(summary.poisonChance, statusEffect.chance ?? 0);
      summary.poisonThresholdHp = Math.max(
        summary.poisonThresholdHp,
        Number(statusEffect.thresholdHp) || 0
      );
      summary.poisonDurationSeconds = Math.max(
        summary.poisonDurationSeconds,
        Number(statusEffect.durationSeconds) || 0
      );
    }
  }

  return summary;
}

function computeDerivedKillReward(definition, slot, equipmentDefinitions = []) {
  const baseReward = Math.max(1, Number(definition?.reward) || 0);
  const slotRank = Math.max(1, Number(slot?.level) || 1);
  const equipmentValue = equipmentDefinitions.reduce(
    (sum, itemDefinition) => sum + getItemMarketPrice(itemDefinition),
    0
  );
  const killRewardBonus = equipmentDefinitions.reduce(
    (sum, itemDefinition) => sum + Math.max(0, Number(itemDefinition?.statModifiers?.killRewardBonus) || 0),
    0
  );

  return Math.max(
    1,
    Math.round(
      baseReward +
        killRewardBonus +
        equipmentValue /
          Math.max(1, Number(battleBalance.unitKillRewardEquipmentValueDivisor) || 1) +
        (slotRank - 1) * Math.max(0, Number(battleBalance.unitKillRewardPerRank) || 0)
    )
  );
}

export function deriveUnitDefinition(definition, slot) {
  const baseAttributes = sanitizeSlotAttributes(slot?.attributes);
  const effectiveAttributes = {
    ...baseAttributes
  };
  const combatStyle = getCombatStyleFromEquipment(definition, slot?.equipment);
  const equipmentTotals = getEquipmentModifierTotals(slot?.equipment, { combatStyle });
  effectiveAttributes.strength += equipmentTotals.attributeModifiers.strength ?? 0;
  effectiveAttributes.agility += equipmentTotals.attributeModifiers.agility ?? 0;
  effectiveAttributes.dexterity += equipmentTotals.attributeModifiers.dexterity ?? 0;
  effectiveAttributes.vitality += equipmentTotals.attributeModifiers.vitality ?? 0;
  const isRanged = combatStyle === "ranged";
  const baseAttackRange = equipmentTotals.weapon?.weaponStyle
    ? Math.max(18, equipmentTotals.weapon.baseAttackRange ?? definition.attackRange)
    : definition.attackRange;
  const passiveDefinitions = getResolvedUnitPassives(slot, definition);
  const statusSummary = summarizeOnHitStatuses(equipmentTotals.combatEffects.onHitStatuses);
  const allyAttackIntervalAuraBonus = equipmentTotals.combatEffects.allyAttackIntervalAuras.reduce(
    (sum, aura) => sum + (Number(aura.attackIntervalOffset) || 0),
    0
  );
  const proximityAuraDamagePerSecond = equipmentTotals.combatEffects.proximityDamageAuras.reduce(
    (sum, aura) =>
      sum + (Number(aura.damage) || 0) / Math.max(0.1, Number(aura.intervalSeconds) || 1),
    0
  );
  const passiveStunChance = passiveDefinitions
    .filter((passive) => passive.type === "stunning-blows")
    .reduce((sum, passive) => sum + (passive.chance ?? 0), 0);
  const passiveStunDuration = passiveDefinitions
    .filter((passive) => passive.type === "stunning-blows")
    .reduce((maxDuration, passive) => Math.max(maxDuration, passive.durationSeconds ?? 0), 0);
  const passiveDodgeChance = passiveDefinitions
    .filter((passive) => passive.type === "nimble-footwork")
    .reduce((sum, passive) => sum + (passive.chance ?? 0), 0);
  const powerStat = isRanged ? effectiveAttributes.dexterity : effectiveAttributes.strength;
  const precisionStat = isRanged ? effectiveAttributes.dexterity : effectiveAttributes.agility;
  const attackDamageBonus = isRanged ? effectiveAttributes.dexterity * 2 : effectiveAttributes.strength * 2;
  const attackRangeBonus = isRanged ? effectiveAttributes.dexterity * 8 : 0;
  const moveSpeedBonus = effectiveAttributes.agility * 4;
  const maxHpBonus = effectiveAttributes.vitality * 10;
  const attackDamage =
    definition.attackDamage + attackDamageBonus + (equipmentTotals.statModifiers.attackDamage ?? 0);
  const attackInterval = Math.max(
    0.35,
    definition.attackInterval - effectiveAttributes.agility * 0.04 + (equipmentTotals.statModifiers.attackInterval ?? 0)
  );
  const damageVariance = Math.max(
    1,
    Math.round(
      Math.max(0, Number(battleBalance.baseDamageVariance) || 0) +
        attackDamage * Math.max(0, Number(battleBalance.damageVarianceFromAttackRatio) || 0) +
        powerStat * Math.max(0, Number(battleBalance.damageVariancePerPowerStat) || 0) +
        (equipmentTotals.statModifiers.damageVariance ?? 0)
    )
  );
  const damageStability = Math.max(
    0,
    precisionStat * Math.max(0, Number(battleBalance.damageStabilityPerPrecisionStat) || 0)
  );
  const attackDamageMin = Math.max(
    1,
    Math.round(attackDamage - Math.max(1, damageVariance - damageStability))
  );
  const attackDamageMax = Math.max(attackDamageMin, Math.round(attackDamage + damageVariance));
  const armor = Math.max(0, equipmentTotals.statModifiers.armor ?? 0);
  const piercingDamage = Math.max(0, equipmentTotals.statModifiers.piercingDamage ?? 0);
  const criticalChance = Math.min(
    0.75,
    Math.max(
      0,
      (Number(battleBalance.baseCriticalChance) || 0) +
        precisionStat * Math.max(0, Number(battleBalance.criticalChancePerPrecisionStat) || 0) +
        (equipmentTotals.statModifiers.criticalChance ?? 0)
    )
  );
  const criticalDamageMultiplier = Math.max(
    1.25,
    (Number(battleBalance.baseCriticalDamageMultiplier) || 1.5) +
      powerStat * Math.max(0, Number(battleBalance.criticalDamagePerPowerStat) || 0) +
      (equipmentTotals.statModifiers.criticalDamageMultiplier ?? 0)
  );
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
  const stunImmune = (equipmentTotals.statModifiers.stunImmunity ?? 0) > 0;
  const derivedDefinition = {
    ...definition,
    baseDefinitionId: definition.id,
    combatStyle,
    attackDamage,
    attackDamageMin,
    attackDamageMax,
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
    criticalChance: Number(criticalChance.toFixed(3)),
    criticalDamageMultiplier: Number(criticalDamageMultiplier.toFixed(2)),
    damageVariance,
    dodgeChance,
    effectiveAttributes,
    equipmentDefinitions: getEquipmentEntries(slot?.equipment),
    equipmentSummary: getEquipmentSummary(slot?.equipment),
    level: Math.max(1, Number(slot?.level) || 1),
    maxHp: definition.maxHp + maxHpBonus + (equipmentTotals.statModifiers.maxHp ?? 0),
    maxAttackTargets: Math.max(1, equipmentTotals.combatEffects.maxAttackTargets ?? 1),
    linePierceTargets: Math.max(0, equipmentTotals.combatEffects.linePierceTargets ?? 0),
    moveSpeed: Math.max(8, definition.moveSpeed + moveSpeedBonus + (equipmentTotals.statModifiers.moveSpeed ?? 0)),
    onHitStatuses: equipmentTotals.combatEffects.onHitStatuses.map((statusEffect) => ({ ...statusEffect })),
    passiveDefinitions,
    piercingDamage,
    proximityDamageAuras: equipmentTotals.combatEffects.proximityDamageAuras.map((aura) => ({ ...aura })),
    proximityAuraDamagePerSecond: Number(proximityAuraDamagePerSecond.toFixed(2)),
    repeatAttackCount: Math.max(1, equipmentTotals.combatEffects.repeatAttackCount ?? 1),
    repeatAttackHitChance: Math.max(0, Math.min(1, equipmentTotals.combatEffects.repeatAttackHitChance ?? 1)),
    attackSplashRadius: Math.max(0, equipmentTotals.combatEffects.attackSplashRadius ?? 0),
    allyAttackIntervalAuras: equipmentTotals.combatEffects.allyAttackIntervalAuras.map((aura) => ({ ...aura })),
    allyAttackIntervalAuraBonus: Number(allyAttackIntervalAuraBonus.toFixed(2)),
    statusSummary,
    stunChance,
    stunDurationSeconds,
    stunImmune
  };

  derivedDefinition.reward = computeDerivedKillReward(
    definition,
    slot,
    derivedDefinition.equipmentDefinitions
      .map((entry) => entry.definition)
      .filter(Boolean)
  );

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

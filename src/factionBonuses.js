export function createEmptyFactionBonuses() {
  return {
    resourceTickAmountBonus: 0,
    resourceTickIntervalReduction: 0,
    killResourceBonus: 0,
    activeSkillCooldownReductionPerKill: 0,
    baseMaxHpBonus: 0,
    doubleSpawnEvery: 0,
    unitCooldownReduction: 0,
    unitMaxHpBonus: 0,
    unitMoveSpeedBonus: 0,
    unitRegenPerSecond: 0,
    betweenBattleAutoRepair: 0,
    baseTurretDamage: 0,
    baseTurretRange: 0,
    baseTurretInterval: 0
  };
}

export function mergeFactionBonuses(...bonusSets) {
  const merged = createEmptyFactionBonuses();

  for (const bonusSet of bonusSets) {
    if (!bonusSet) {
      continue;
    }

    merged.resourceTickAmountBonus += bonusSet.resourceTickAmountBonus ?? 0;
    merged.resourceTickIntervalReduction += bonusSet.resourceTickIntervalReduction ?? 0;
    merged.killResourceBonus += bonusSet.killResourceBonus ?? 0;
    merged.activeSkillCooldownReductionPerKill += bonusSet.activeSkillCooldownReductionPerKill ?? 0;
    merged.baseMaxHpBonus += bonusSet.baseMaxHpBonus ?? 0;
    merged.unitCooldownReduction += bonusSet.unitCooldownReduction ?? 0;
    merged.unitMaxHpBonus += bonusSet.unitMaxHpBonus ?? 0;
    merged.unitMoveSpeedBonus += bonusSet.unitMoveSpeedBonus ?? 0;
    merged.unitRegenPerSecond += bonusSet.unitRegenPerSecond ?? 0;
    merged.betweenBattleAutoRepair += bonusSet.betweenBattleAutoRepair ?? 0;
    merged.baseTurretDamage += bonusSet.baseTurretDamage ?? 0;
    merged.baseTurretRange += bonusSet.baseTurretRange ?? 0;
    merged.baseTurretInterval += bonusSet.baseTurretInterval ?? 0;

    if (bonusSet.doubleSpawnEvery) {
      merged.doubleSpawnEvery =
        merged.doubleSpawnEvery > 0
          ? Math.min(merged.doubleSpawnEvery, bonusSet.doubleSpawnEvery)
          : bonusSet.doubleSpawnEvery;
    }
  }

  return merged;
}

export function applyFactionBonusesToDefinition(definition, factionBonuses = {}) {
  if (!definition) {
    return null;
  }

  return {
    ...definition,
    cooldown: Number(
      Math.max(0.2, (definition.cooldown ?? 0) - (factionBonuses.unitCooldownReduction ?? 0)).toFixed(2)
    ),
    maxHp: Math.max(1, (definition.maxHp ?? 0) + (factionBonuses.unitMaxHpBonus ?? 0)),
    moveSpeed: Math.max(8, (definition.moveSpeed ?? 0) + (factionBonuses.unitMoveSpeedBonus ?? 0)),
    regenPerSecond: Number(
      Math.max(0, (definition.regenPerSecond ?? 0) + (factionBonuses.unitRegenPerSecond ?? 0)).toFixed(2)
    )
  };
}

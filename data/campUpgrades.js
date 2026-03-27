// Camp upgrades are persistent meta-progression tied to the camp state, not to individual units.
// The same definitions are read by the player Engineers Guild flow, enemy hidden planners,
// and the shared faction-bonus pipeline used at battle boot.
export const campUpgradeDefinitions = [
  {
    id: "watchtower-archers",
    name: "Watchtower Archers",
    description: "Your camp fires defensive projectiles at nearby enemies.",
    aiTags: ["defense", "control", "ranged"],
    levels: [
      {
        cost: 22,
        description: "Camp towers fire for 8 damage every 3.4 seconds.",
        bonuses: {
          baseTurretDamage: 8,
          baseTurretRange: 170,
          baseTurretInterval: 3.4
        }
      },
      {
        cost: 38,
        description: "Camp towers fire for 10 damage every 3.1 seconds.",
        bonuses: {
          baseTurretDamage: 10,
          baseTurretRange: 182,
          baseTurretInterval: 3.1
        }
      },
      {
        cost: 58,
        description: "Camp towers fire for 12 damage every 2.8 seconds.",
        bonuses: {
          baseTurretDamage: 12,
          baseTurretRange: 194,
          baseTurretInterval: 2.8
        }
      },
      {
        cost: 84,
        description: "Camp towers fire for 14 damage every 2.5 seconds.",
        bonuses: {
          baseTurretDamage: 14,
          baseTurretRange: 206,
          baseTurretInterval: 2.5
        }
      },
      {
        cost: 116,
        description: "Camp towers fire for 16 damage every 2.2 seconds.",
        bonuses: {
          baseTurretDamage: 16,
          baseTurretRange: 218,
          baseTurretInterval: 2.2
        }
      }
    ]
  },
  {
    id: "fortified-palisade",
    name: "Fortified Palisade",
    description: "Expand the camp walls and increase maximum camp HP.",
    aiTags: ["defense", "sustain", "frontline"],
    levels: [
      {
        cost: 18,
        description: "Increase camp max HP by 25.",
        bonuses: {
          baseMaxHpBonus: 25
        }
      },
      {
        cost: 30,
        description: "Increase camp max HP by 50.",
        bonuses: {
          baseMaxHpBonus: 50
        }
      },
      {
        cost: 46,
        description: "Increase camp max HP by 75.",
        bonuses: {
          baseMaxHpBonus: 75
        }
      },
      {
        cost: 68,
        description: "Increase camp max HP by 100.",
        bonuses: {
          baseMaxHpBonus: 100
        }
      },
      {
        cost: 96,
        description: "Increase camp max HP by 125.",
        bonuses: {
          baseMaxHpBonus: 125
        }
      }
    ]
  },
  {
    id: "drill-sergeants",
    name: "Drill Sergeants",
    description: "Train your warband to recover unit-slot cooldowns faster.",
    aiTags: ["tempo", "swarm", "offense"],
    levels: [
      {
        cost: 22,
        description: "Reduce unit cooldowns by 0.2 seconds.",
        bonuses: {
          unitCooldownReduction: 0.2
        }
      },
      {
        cost: 36,
        description: "Reduce unit cooldowns by 0.4 seconds.",
        bonuses: {
          unitCooldownReduction: 0.4
        }
      },
      {
        cost: 54,
        description: "Reduce unit cooldowns by 0.6 seconds.",
        bonuses: {
          unitCooldownReduction: 0.6
        }
      },
      {
        cost: 78,
        description: "Reduce unit cooldowns by 0.8 seconds.",
        bonuses: {
          unitCooldownReduction: 0.8
        }
      },
      {
        cost: 108,
        description: "Reduce unit cooldowns by 1 second.",
        bonuses: {
          unitCooldownReduction: 1
        }
      }
    ]
  },
  {
    id: "reinforced-rations",
    name: "Reinforced Rations",
    description: "Improve supply lines so all units march into battle hardier.",
    aiTags: ["sustain", "frontline", "defense"],
    levels: [
      {
        cost: 18,
        description: "Increase unit max HP by 8.",
        bonuses: {
          unitMaxHpBonus: 8
        }
      },
      {
        cost: 30,
        description: "Increase unit max HP by 16.",
        bonuses: {
          unitMaxHpBonus: 16
        }
      },
      {
        cost: 44,
        description: "Increase unit max HP by 24.",
        bonuses: {
          unitMaxHpBonus: 24
        }
      },
      {
        cost: 62,
        description: "Increase unit max HP by 32.",
        bonuses: {
          unitMaxHpBonus: 32
        }
      },
      {
        cost: 86,
        description: "Increase unit max HP by 40.",
        bonuses: {
          unitMaxHpBonus: 40
        }
      }
    ]
  },
  {
    id: "marching-orders",
    name: "Marching Orders",
    description: "Refine movement drills so your units cover ground faster.",
    aiTags: ["mobility", "tempo", "swarm"],
    levels: [
      {
        cost: 16,
        description: "Increase unit speed by 4.",
        bonuses: {
          unitMoveSpeedBonus: 4
        }
      },
      {
        cost: 26,
        description: "Increase unit speed by 8.",
        bonuses: {
          unitMoveSpeedBonus: 8
        }
      },
      {
        cost: 40,
        description: "Increase unit speed by 12.",
        bonuses: {
          unitMoveSpeedBonus: 12
        }
      },
      {
        cost: 58,
        description: "Increase unit speed by 16.",
        bonuses: {
          unitMoveSpeedBonus: 16
        }
      },
      {
        cost: 82,
        description: "Increase unit speed by 20.",
        bonuses: {
          unitMoveSpeedBonus: 20
        }
      }
    ]
  },
  {
    id: "camp-physicians",
    name: "Camp Physicians",
    description: "Station healers so all units recover gradually while fighting.",
    aiTags: ["sustain", "defense"],
    levels: [
      {
        cost: 20,
        description: "Units regenerate 1 HP every 2 seconds.",
        bonuses: {
          unitRegenPerSecond: 0.5
        }
      },
      {
        cost: 34,
        description: "Units regenerate 1.5 HP every 2 seconds.",
        bonuses: {
          unitRegenPerSecond: 0.75
        }
      },
      {
        cost: 50,
        description: "Units regenerate 2 HP every 2 seconds.",
        bonuses: {
          unitRegenPerSecond: 1
        }
      },
      {
        cost: 70,
        description: "Units regenerate 2.5 HP every 2 seconds.",
        bonuses: {
          unitRegenPerSecond: 1.25
        }
      },
      {
        cost: 96,
        description: "Units regenerate 3 HP every 2 seconds.",
        bonuses: {
          unitRegenPerSecond: 1.5
        }
      }
    ]
  },
  {
    id: "repair-crews",
    name: "Repair Crews",
    description: "Keep workers ready so the camp repairs itself between marches.",
    aiTags: ["sustain", "economy", "defense"],
    levels: [
      {
        cost: 14,
        description: "Repair 5 camp HP automatically between battles.",
        bonuses: {
          betweenBattleAutoRepair: 5
        }
      },
      {
        cost: 24,
        description: "Repair 10 camp HP automatically between battles.",
        bonuses: {
          betweenBattleAutoRepair: 10
        }
      },
      {
        cost: 38,
        description: "Repair 15 camp HP automatically between battles.",
        bonuses: {
          betweenBattleAutoRepair: 15
        }
      },
      {
        cost: 56,
        description: "Repair 20 camp HP automatically between battles.",
        bonuses: {
          betweenBattleAutoRepair: 20
        }
      },
      {
        cost: 80,
        description: "Repair 25 camp HP automatically between battles.",
        bonuses: {
          betweenBattleAutoRepair: 25
        }
      }
    ]
  }
];

const campUpgradeDefinitionMap = new Map(
  campUpgradeDefinitions.map((definition) => [definition.id, definition])
);

function clampLevel(level, maxLevel) {
  return Math.max(1, Math.min(maxLevel, Number(level) || 1));
}

export function getCampUpgradeDefinition(upgradeId) {
  return campUpgradeDefinitionMap.get(upgradeId) ?? null;
}

export function resolveCampUpgradeDefinition(upgradeId, level = 1) {
  const definition = getCampUpgradeDefinition(upgradeId);
  if (!definition) {
    return null;
  }

  const safeLevel = clampLevel(level, definition.levels.length);
  return {
    // Resolved upgrades flatten one authored level into the runtime shape consumed by camp and battle.
    id: definition.id,
    name: definition.name,
    description: definition.description,
    aiTags: [...(definition.aiTags ?? [])],
    level: safeLevel,
    maxLevel: definition.levels.length,
    ...definition.levels[safeLevel - 1]
  };
}

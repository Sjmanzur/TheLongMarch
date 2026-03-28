// Active skill icons are defined here on purpose so camp and battle can render them
// without extra per-skill wiring in controller or HUD code.
function createIconUrl(iconFile) {
  return typeof iconFile === "string" && iconFile.trim()
    ? new URL(`../img/${iconFile}`, import.meta.url).href
    : null;
}

// Fresh runs pick one random skill from this starter pool for both factions.
export const STARTER_ACTIVE_SKILL_IDS = ["gold-windfall", "war-drum"];

// Active skill trees drive:
// - player level-up choices
// - enemy run-upgrade choices
// - equipped skill loadouts
// - camp/battle icon rendering
// - AI scoring through aiTags
export const activeSkillTrees = [
  {
    id: "gold-windfall",
    category: "active",
    name: "Royal Tithe",
    iconFile: "coins-pile.svg",
    iconLabel: "RT",
    aiTags: ["economy", "tempo"],
    levels: [
      {
        description: "Gain 45 supply instantly.",
        cooldownSeconds: 30,
        type: "resource",
        value: 45
      },
      {
        description: "Gain 55 supply instantly.",
        cooldownSeconds: 30,
        type: "resource",
        value: 55
      },
      {
        description: "Gain 70 supply instantly.",
        cooldownSeconds: 25,
        type: "resource",
        value: 70
      }
    ]
  },
  {
    id: "war-drum",
    category: "active",
    name: "War Drum",
    iconFile: "djembe.svg",
    iconLabel: "WD",
    aiTags: ["offense", "swarm", "tempo"],
    levels: [
      {
        description: "Deal 45 damage to all enemy units.",
        cooldownSeconds: 30,
        type: "damage-all-enemies",
        value: 30
      },
      {
        description: "Deal 70 damage to all enemy units.",
        cooldownSeconds: 30,
        type: "damage-all-enemies",
        value: 45
      },
      {
        description: "Deal 85 damage to all enemy units.",
        cooldownSeconds: 25,
        type: "damage-all-enemies",
        value: 60
      }
    ]
  },
  {
    id: "shock-order",
    category: "active",
    name: "Shock Order",
    iconFile: "thunder-struck.svg",
    iconLabel: "SO",
    aiTags: ["control", "defense"],
    levels: [
      {
        description: "Stun all enemy units on the battlefield for 5 seconds.",
        cooldownSeconds: 26,
        type: "stun-all-enemies",
        durationSeconds: 5
      },
      {
        description: "Stun all enemy units on the battlefield for 7 seconds.",
        cooldownSeconds: 24,
        type: "stun-all-enemies",
        durationSeconds: 7
      },
      {
        description: "Stun all enemy units on the battlefield for 9 seconds.",
        cooldownSeconds: 22,
        type: "stun-all-enemies",
        durationSeconds: 9
      }
    ]
  },
  {
    id: "field-mending",
    category: "active",
    name: "Field Mending",
    iconFile: "healing.svg",
    iconLabel: "FM",
    aiTags: ["sustain", "defense"],
    levels: [
      {
        description: "Heal all friendly units by up to 10 HP.",
        cooldownSeconds: 20,
        type: "heal-all-friendlies",
        value: 10
      },
      {
        description: "Heal all friendly units by up to 15 HP.",
        cooldownSeconds: 18,
        type: "heal-all-friendlies",
        value: 15
      },
      {
        description: "Heal all friendly units by up to 20 HP.",
        cooldownSeconds: 16,
        type: "heal-all-friendlies",
        value: 20
      }
    ]
  },
  {
    id: "rally-reset",
    category: "active",
    name: "Rally Reset",
    iconFile: "rally-the-troops.svg",
    iconLabel: "RR",
    aiTags: ["tempo", "control"],
    levels: [
      {
        description: "Reset all of your current unit and skill cooldowns.",
        cooldownSeconds: 28,
        type: "reset-cooldowns"
      },
      {
        description: "Reset all of your current unit and skill cooldowns.",
        cooldownSeconds: 24,
        type: "reset-cooldowns"
      },
      {
        description: "Reset all of your current unit and skill cooldowns.",
        cooldownSeconds: 20,
        type: "reset-cooldowns"
      }
    ]
  },
  {
    id: "quickened-rhythm",
    category: "active",
    name: "Quickened Rhythm",
    iconFile: "fire-dash.svg",
    iconLabel: "QR",
    aiTags: ["tempo", "swarm", "offense"],
    levels: [
      {
        description: "Reduce current and new cooldowns by up to 2 seconds for 10 seconds.",
        cooldownSeconds: 24,
        type: "cooldown-haste",
        value: 2,
        durationSeconds: 10
      },
      {
        description: "Reduce current and new cooldowns by up to 2.5 seconds for 12 seconds.",
        cooldownSeconds: 22,
        type: "cooldown-haste",
        value: 2.5,
        durationSeconds: 12
      },
      {
        description: "Reduce current and new cooldowns by up to 3 seconds for 14 seconds.",
        cooldownSeconds: 20,
        type: "cooldown-haste",
        value: 3,
        durationSeconds: 14
      }
    ]
  },
  {
    id: "battle-fury",
    category: "active",
    name: "Battle Fury",
    iconFile: "thor-fist.svg",
    iconLabel: "BF",
    aiTags: ["offense", "burst"],
    levels: [
      {
        description: "Make all friendly units stronger for 10 seconds.",
        cooldownSeconds: 30,
        type: "damage-boost",
        value: 1.35,
        durationSeconds: 10
      },
      {
        description: "Make all friendly units much stronger for 12 seconds.",
        cooldownSeconds: 27,
        type: "damage-boost",
        value: 1.5,
        durationSeconds: 12
      },
      {
        description: "Make all friendly units overwhelmingly stronger for 14 seconds.",
        cooldownSeconds: 24,
        type: "damage-boost",
        value: 1.65,
        durationSeconds: 14
      }
    ]
  },
  {
    id: "turncoat-order",
    category: "active",
    name: "Turncoat Order",
    iconFile: "rally-the-troops.svg",
    iconLabel: "TO",
    aiTags: ["control", "tempo", "offense"],
    levels: [
      {
        description: "Convert the most threatening enemy unit to your team.",
        cooldownSeconds: 36,
        type: "convert-enemy-units",
        value: 1
      },
      {
        description: "Convert the 2 most threatening enemy units to your team.",
        cooldownSeconds: 34,
        type: "convert-enemy-units",
        value: 2
      },
      {
        description: "Convert the 2 most threatening enemy units to your team with a shorter cooldown.",
        cooldownSeconds: 30,
        type: "convert-enemy-units",
        value: 2
      }
    ]
  }
].map((tree) => ({
  ...tree,
  iconUrl: createIconUrl(tree.iconFile)
}));

// Passive skill trees are always-on run bonuses once unlocked.
// Their bonuses are aggregated by run progression helpers into faction battle bonuses.
export const passiveSkillTrees = [
  {
    id: "full-granary",
    category: "passive",
    name: "Full Granary",
    availableTo: ["player", "enemy"],
    aiTags: ["economy"],
    levels: [
      {
        description: "Gain 5 extra supply every income tick.",
        bonuses: {
          resourceTickAmountBonus: 5
        }
      },
      {
        description: "Gain 10 extra supply every income tick.",
        bonuses: {
          resourceTickAmountBonus: 10
        }
      },
      {
        description: "Gain 15 extra supply every income tick.",
        bonuses: {
          resourceTickAmountBonus: 15
        }
      }
    ]
  },
  {
    id: "swift-ledgers",
    category: "passive",
    name: "Swift Ledgers",
    availableTo: ["player", "enemy"],
    aiTags: ["economy", "tempo"],
    levels: [
      {
        description: "Income arrives 0.5 seconds faster.",
        bonuses: {
          resourceTickIntervalReduction: 0.5
        }
      },
      {
        description: "Income arrives 1 second faster.",
        bonuses: {
          resourceTickIntervalReduction: 1
        }
      },
      {
        description: "Income arrives 1.5 seconds faster.",
        bonuses: {
          resourceTickIntervalReduction: 1.5
        }
      }
    ]
  },
  {
    id: "bounty-claims",
    category: "passive",
    name: "Bounty Claims",
    availableTo: ["player", "enemy"],
    aiTags: ["economy", "offense"],
    levels: [
      {
        description: "Gain 2 extra supply when one of your units gets a kill.",
        bonuses: {
          killResourceBonus: 2
        }
      },
      {
        description: "Gain 4 extra supply when one of your units gets a kill.",
        bonuses: {
          killResourceBonus: 4
        }
      },
      {
        description: "Gain 6 extra supply when one of your units gets a kill.",
        bonuses: {
          killResourceBonus: 6
        }
      }
    ]
  },
  {
    id: "ritual-cadence",
    category: "passive",
    name: "Ritual Cadence",
    availableTo: ["player", "enemy"],
    aiTags: ["tempo", "control"],
    levels: [
      {
        description: "Every kill shortens active skill cooldowns by 0.1 seconds.",
        bonuses: {
          activeSkillCooldownReductionPerKill: 0.1
        }
      },
      {
        description: "Every kill shortens active skill cooldowns by 0.2 seconds.",
        bonuses: {
          activeSkillCooldownReductionPerKill: 0.2
        }
      },
      {
        description: "Every kill shortens active skill cooldowns by 0.3 seconds.",
        bonuses: {
          activeSkillCooldownReductionPerKill: 0.3
        }
      }
    ]
  },
  {
    id: "stone-ramparts",
    category: "passive",
    name: "Stone Ramparts",
    availableTo: ["player", "enemy"],
    aiTags: ["defense", "sustain"],
    levels: [
      {
        description: "Increase base max HP by 25.",
        bonuses: {
          baseMaxHpBonus: 25
        }
      },
      {
        description: "Increase base max HP by 50.",
        bonuses: {
          baseMaxHpBonus: 50
        }
      },
      {
        description: "Increase base max HP by 75.",
        bonuses: {
          baseMaxHpBonus: 75
        }
      }
    ]
  },
  {
    id: "muster-call",
    category: "passive",
    name: "Muster Call",
    availableTo: ["player"],
    aiTags: ["swarm", "tempo"],
    levels: [
      {
        description: "Every 4th unit spawn creates 2 of that unit.",
        bonuses: {
          doubleSpawnEvery: 4
        }
      },
      {
        description: "Every 3rd unit spawn creates 2 of that unit.",
        bonuses: {
          doubleSpawnEvery: 3
        }
      },
      {
        description: "Every 2nd unit spawn creates 2 of that unit.",
        bonuses: {
          doubleSpawnEvery: 2
        }
      }
    ]
  }
];

const activeTreeById = new Map(activeSkillTrees.map((tree) => [tree.id, tree]));
const passiveTreeById = new Map(passiveSkillTrees.map((tree) => [tree.id, tree]));

function clampLevel(level, maxLevel) {
  return Math.max(1, Math.min(maxLevel, Number(level) || 1));
}

export function resolveActiveSkillDefinition(skillId, level = 1) {
  const tree = activeTreeById.get(skillId);
  if (!tree) {
    return null;
  }

  const safeLevel = clampLevel(level, tree.levels.length);
  return {
    // Resolved definitions are the runtime-friendly shape used by battle, camp tooltips,
    // and AI scorers. Keep authoring data in the trees above and let readers resolve levels.
    id: tree.id,
    name: tree.name,
    category: tree.category,
    iconUrl: tree.iconUrl,
    iconLabel: tree.iconLabel ?? "SK",
    aiTags: [...(tree.aiTags ?? [])],
    level: safeLevel,
    maxLevel: tree.levels.length,
    ...tree.levels[safeLevel - 1]
  };
}

export function resolvePassiveSkillDefinition(skillId, level = 1) {
  const tree = passiveTreeById.get(skillId);
  if (!tree) {
    return null;
  }

  const safeLevel = clampLevel(level, tree.levels.length);
  return {
    id: tree.id,
    name: tree.name,
    category: tree.category,
    aiTags: [...(tree.aiTags ?? [])],
    level: safeLevel,
    maxLevel: tree.levels.length,
    ...tree.levels[safeLevel - 1]
  };
}

export const activeSkillDefinitions = activeSkillTrees.map((tree) =>
  resolveActiveSkillDefinition(tree.id, 1)
);

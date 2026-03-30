// Unit passives are separate from run passives on purpose:
// they belong to individual unit slots, not to the whole run.
const ALL_ROLES = ["melee", "ranged"];

// These trees drive:
// - camp-side unit passive choices
// - enemy mirrored passive generation at battle boot
// - unit-sheet passive summaries
// - AI preference scoring through aiTags
export const unitPassiveAbilityTrees = [
  {
    id: "battle-dash",
    name: "Ramming",
    allowedRoles: ALL_ROLES,
    aiTags: ["mobility", "tempo", "control", "burst"],
    levels: [
      {
        type: "battle-dash",
        description: "Rush forward every 3 seconds and slam the first collided enemy for bonus damage and a stun.",
        intervalSeconds: 3,
        distance: 26,
        slamDamageMultiplier: 1.35,
        slamStunDurationSeconds: 0.8
      },
      {
        type: "battle-dash",
        description: "Rush forward every 3 seconds with a longer slam that hits harder and stuns longer.",
        intervalSeconds: 3,
        distance: 38,
        slamDamageMultiplier: 1.55,
        slamStunDurationSeconds: 1.1
      },
      {
        type: "battle-dash",
        description: "Rush forward every 2.5 seconds with a brutal slam for heavy damage and a long stun.",
        intervalSeconds: 2.5,
        distance: 50,
        slamDamageMultiplier: 1.8,
        slamStunDurationSeconds: 1.5
      }
    ]
  },
  {
    id: "stunning-blows",
    name: "Stunning Blows",
    allowedRoles: ALL_ROLES,
    aiTags: ["control", "offense"],
    levels: [
      {
        type: "stunning-blows",
        description: "Attacks have a 12% chance to stun the target.",
        chance: 0.12,
        durationSeconds: 1
      },
      {
        type: "stunning-blows",
        description: "Attacks have an 18% chance to stun the target longer.",
        chance: 0.18,
        durationSeconds: 1.4
      },
      {
        type: "stunning-blows",
        description: "Attacks have a 24% chance to stun the target much longer.",
        chance: 0.24,
        durationSeconds: 1.8
      }
    ]
  },
  {
    id: "nimble-footwork",
    name: "Nimble Footwork",
    allowedRoles: ALL_ROLES,
    aiTags: ["mobility", "defense"],
    levels: [
      {
        type: "nimble-footwork",
        description: "12% chance to dodge incoming damage.",
        chance: 0.12
      },
      {
        type: "nimble-footwork",
        description: "18% chance to dodge incoming damage.",
        chance: 0.18
      },
      {
        type: "nimble-footwork",
        description: "24% chance to dodge incoming damage.",
        chance: 0.24
      }
    ]
  },
  {
    id: "iron-guard",
    name: "Iron Guard",
    allowedRoles: ALL_ROLES,
    aiTags: ["defense", "frontline"],
    levels: [
      {
        type: "iron-guard",
        description: "Ignore the first hit taken.",
        charges: 1
      },
      {
        type: "iron-guard",
        description: "Ignore the first 2 hits taken.",
        charges: 2
      },
      {
        type: "iron-guard",
        description: "Ignore the first 3 hits taken.",
        charges: 3
      }
    ]
  },
  {
    id: "battle-recovery",
    name: "Battle Recovery",
    allowedRoles: ALL_ROLES,
    aiTags: ["sustain", "defense"],
    levels: [
      {
        type: "battle-recovery",
        description: "Regenerate 1 HP per second.",
        hpPerSecond: 1
      },
      {
        type: "battle-recovery",
        description: "Regenerate 2 HP per second.",
        hpPerSecond: 2
      },
      {
        type: "battle-recovery",
        description: "Regenerate 3 HP per second.",
        hpPerSecond: 3
      }
    ]
  },
  {
    id: "dulling-aura",
    name: "Dulling Aura",
    allowedRoles: ALL_ROLES,
    aiTags: ["control", "defense"],
    levels: [
      {
        type: "dulling-aura",
        description: "Nearby enemies attack 15% slower.",
        radius: 84,
        slowFactor: 1.15
      },
      {
        type: "dulling-aura",
        description: "Nearby enemies attack 25% slower.",
        radius: 96,
        slowFactor: 1.25
      },
      {
        type: "dulling-aura",
        description: "Nearby enemies attack 35% slower.",
        radius: 108,
        slowFactor: 1.35
      }
    ]
  },
  {
    id: "twin-volley",
    name: "Twin Volley",
    allowedRoles: ["ranged"],
    aiTags: ["ranged", "offense", "burst"],
    levels: [
      {
        type: "twin-volley",
        description: "Every 3rd shot fires 2 projectiles at once.",
        triggerEvery: 3,
        extraProjectiles: 1
      },
      {
        type: "twin-volley",
        description: "Every 3rd shot fires 3 projectiles at once.",
        triggerEvery: 3,
        extraProjectiles: 2
      },
      {
        type: "twin-volley",
        description: "Every 2nd shot fires 3 projectiles at once.",
        triggerEvery: 2,
        extraProjectiles: 2
      }
    ]
  },
  {
    id: "crushing-combo",
    name: "Crushing Combo",
    allowedRoles: ["melee"],
    aiTags: ["frontline", "control", "burst"],
    levels: [
      {
        type: "crushing-combo",
        description: "Every 3rd hit guarantees a stun.",
        triggerEvery: 3,
        durationSeconds: 1.3
      },
      {
        type: "crushing-combo",
        description: "Every 3rd hit guarantees a longer stun.",
        triggerEvery: 3,
        durationSeconds: 1.8
      },
      {
        type: "crushing-combo",
        description: "Every 2nd hit guarantees a long stun.",
        triggerEvery: 2,
        durationSeconds: 2.2
      }
    ]
  }
];

const unitPassiveAbilityTreesById = new Map(
  unitPassiveAbilityTrees.map((tree) => [tree.id, tree])
);

function clampLevel(level, maxLevel) {
  return Math.max(1, Math.min(maxLevel, Number(level) || 1));
}

// Combat role is derived from the final unit definition contract instead of duplicated in saves.
// That keeps ranged/melee passive pools aligned with content and equipment-driven role switches.
export function getCombatRole(definition) {
  return definition.attackRange >= 80 ? "ranged" : "melee";
}

// Only passives valid for the unit's current combat role can enter its choice pool.
export function getUnitPassiveAbilityTreesForDefinition(definition) {
  const role = getCombatRole(definition);
  return unitPassiveAbilityTrees.filter((tree) => tree.allowedRoles.includes(role));
}

export function resolveUnitPassiveAbilityDefinition(passiveId, level = 1) {
  const tree = unitPassiveAbilityTreesById.get(passiveId);
  if (!tree) {
    return null;
  }

  const safeLevel = clampLevel(level, tree.levels.length);
  return {
    // Resolved passive definitions are what runtime systems actually consume.
    id: tree.id,
    name: tree.name,
    aiTags: [...(tree.aiTags ?? [])],
    level: safeLevel,
    maxLevel: tree.levels.length,
    allowedRoles: tree.allowedRoles.slice(),
    ...tree.levels[safeLevel - 1]
  };
}

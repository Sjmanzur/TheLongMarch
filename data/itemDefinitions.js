// Slot metadata is read by the unit sheet, drag/drop validation, inventory rendering,
// and loadout sanitizers. Adding a new equipment slot requires runtime support too,
// so most content work should reuse these existing slot keys instead of inventing more.
export const equipmentSlotDefinitions = [
  {
    key: "head",
    label: "Head Gear"
  },
  {
    key: "torso",
    label: "Torso Gear"
  },
  {
    key: "legs",
    label: "Legs Gear"
  },
  {
    key: "weapon",
    label: "Weapon"
  },
  {
    key: "offhand",
    label: "Off Hand"
  },
  {
    key: "arms",
    label: "Arms Gear"
  },
  {
    key: "amulet",
    label: "Amulet"
  }
];

function createIconUrl(iconFile) {
  return typeof iconFile === "string" && iconFile.trim()
    ? new URL(`../img/${iconFile}`, import.meta.url).href
    : null;
}

// Item definitions are the source of truth for reward/market content, tooltips,
// starter loadouts, enemy auto-equipping, and derived combat stat modifiers.
// If a change can be expressed with existing fields, no UI code should be needed.
const rawItemDefinitions = [
  {
    // Starter weapons stay out of the reward pool and are seeded through appProfile/equipment helpers.
    id: "club",
    name: "Club",
    iconLabel: "CL",
    slot: "weapon",
    aiTags: ["frontline", "tempo"],
    marketPrice: 0,
    inRewardPool: false,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A rough melee starter weapon.",
    attributeModifiers: {},
    statModifiers: {}
  },
  {
    id: "throwing-stone",
    name: "Throwing Stone",
    iconLabel: "TS",
    slot: "weapon",
    aiTags: ["ranged", "tempo"],
    marketPrice: 0,
    inRewardPool: false,
    handedness: "one-handed",
    weaponStyle: "ranged",
    baseAttackRange: 92,
    description: "A crude ranged starter weapon.",
    attributeModifiers: {},
    statModifiers: {}
  },
  {
    id: "leather-cap",
    name: "Leather Cap",
    iconLabel: "LC",
    slot: "head",
    aiTags: ["defense"],
    marketPrice: 10,
    inRewardPool: true,
    offerChance: 75,
    description: "Light protection for the crown.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      armor: 2
    }
  },
  {
    id: "chainmail",
    name: "Chain Mail",
    iconLabel: "CM",
    slot: "torso",
    aiTags: ["defense", "frontline"],
    marketPrice: 30,
    inRewardPool: true,
    offerChance: 25,
    availableFromRegionIndex: 1,
    description: "Reliable armor with a movement penalty.",
    attributeModifiers: {},
    statModifiers: {
      cost: 5,
      armor: 5,
      moveSpeed: -14,
      cooldown: 0.3
    }
  },
  {
    id: "longsword",
    name: "Longsword",
    iconLabel: "LS",
    slot: "weapon",
    aiTags: ["offense", "burst", "antiArmor"],
    marketPrice: 45,
    inRewardPool: true,
    offerChance: 25,
    availableFromRegionIndex: 2,
    handedness: "two-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "Heavy melee reach with strong piercing cuts.",
    attributeModifiers: {},
    statModifiers: {
      cost: 10,
      attackDamage: 10,
      attackInterval: 0.2,
      piercingDamage: 4,
      moveSpeed: -9,
      cooldown: 0.5
    }
  },
  {
    id: "bow",
    name: "Longbow",
    iconLabel: "LB",
    slot: "weapon",
    aiTags: ["ranged", "poke", "antiArmor"],
    marketPrice: 25,
    inRewardPool: true,
    offerChance: 50,
    availableFromRegionIndex: 1,
    handedness: "two-handed",
    weaponStyle: "ranged",
    baseAttackRange: 92,
    description: "A long-ranged bow that trades firing speed for reach and piercing.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      attackDamage: 2,
      attackInterval: 0.05,
      piercingDamage: 3,
      cooldown: 0.1,
      attackRange: 30
    }
  },
  {
    id: "shortsword",
    name: "Shortsword",
    iconLabel: "SS",
    slot: "weapon",
    aiTags: ["offense", "tempo"],
    marketPrice: 20,
    inRewardPool: true,
    offerChance: 50,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A quick one-handed blade.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      attackDamage: 2,
      attackInterval: -0.06,
      cooldown: 0.3
    }
  },
  {
    id: "buckler",
    name: "Buckler",
    iconLabel: "BK",
    slot: "offhand",
    aiTags: ["defense", "control"],
    marketPrice: 16,
    inRewardPool: true,
    offerChance: 75,
    description: "A small shield that can open stun windows.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      armor: 1,
      stunChance: 0.01,
      stunDurationSeconds: 1,
      moveSpeed: -5,
      cooldown: 0.1
    }
  },
  {
    id: "hatchet",
    name: "Hatchet",
    iconLabel: "HT",
    slot: "weapon",
    aiTags: ["offense", "tempo"],
    marketPrice: 20,
    inRewardPool: true,
    offerChance: 60,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A sharp one-handed axe that trades reach for clean chopping power.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      attackDamage: 3,
      attackInterval: -0.03,
      piercingDamage: 1,
      cooldown: 0.3
    }
  },
  {
    id: "leather-boots",
    name: "Leather Boots",
    iconLabel: "LB",
    slot: "legs",
    aiTags: ["mobility", "defense"],
    marketPrice: 16,
    inRewardPool: true,
    offerChance: 50,
    description: "Light boots that favor footwork over heavy protection.",
    attributeModifiers: {},
    statModifiers: {
      cost: 3,
      moveSpeed: 10,
      cooldown: 0.1,
      armor: 1,
      dodgeChance: 0.05
    }
  },
  {
    id: "kite-shield",
    name: "Kite Shield",
    iconLabel: "KS",
    slot: "offhand",
    aiTags: ["defense", "control", "frontline"],
    marketPrice: 45,
    inRewardPool: true,
    offerChance: 25,
    availableFromRegionIndex: 2,
    description: "A heavy shield that makes the bearer sturdier but slower.",
    attributeModifiers: {},
    statModifiers: {
      cost: 10,
      moveSpeed: -15,
      armor: 15,
      attackInterval: 0.04,
      cooldown: 0.6,
      stunChance: 0.05,
      stunDurationSeconds: 1
    }
  },
  {
    id: "sling",
    name: "Sling",
    iconLabel: "SG",
    slot: "weapon",
    aiTags: ["ranged", "tempo"],
    marketPrice: 7,
    inRewardPool: true,
    offerChance: 60,
    handedness: "two-handed",
    weaponStyle: "ranged",
    baseAttackRange: 92,
    description: "A faster ranged weapon that sacrifices some reach.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      attackDamage: 1,
      attackInterval: -0.05,
      attackRange: -40
    }
  },
  {
    id: "leather-gloves",
    name: "Leather Gloves",
    iconLabel: "LG",
    slot: "arms",
    aiTags: ["tempo", "defense"],
    marketPrice: 15,
    inRewardPool: true,
    offerChance: 50,
    description: "Reinforced gloves that steady the strike without much bulk.",
    attributeModifiers: {},
    statModifiers: {
      cost: 3,
      attackInterval: -0.02,
      armor: 1,
      cooldown: 0.2
    }
  },
  {
    id: "leather-armor",
    name: "Leather Armor",
    iconLabel: "LA",
    slot: "torso",
    aiTags: ["defense"],
    marketPrice: 20,
    inRewardPool: true,
    offerChance: 45,
    description: "A flexible chest piece with modest protection.",
    attributeModifiers: {},
    statModifiers: {
      cost: 5,
      moveSpeed: -5,
      armor: 3,
      cooldown: 0.2
    }
  },
  {
    id: "throwing-lance",
    name: "Throwing Lance",
    iconLabel: "TL",
    slot: "weapon",
    aiTags: ["ranged", "burst", "antiArmor"],
    marketPrice: 25,
    inRewardPool: true,
    offerChance: 35,
    availableFromRegionIndex: 1,
    handedness: "one-handed",
    weaponStyle: "ranged",
    baseAttackRange: 92,
    description: "A brutal ranged weapon that hits hard but slows the throw cycle.",
    attributeModifiers: {},
    statModifiers: {
      cost: 3,
      attackDamage: 6,
      attackInterval: 0.18,
      attackRange: 10,
      piercingDamage: 5,
      cooldown: 0.3
    }
  },
  {
    id: "pickaxe",
    name: "Pickaxe",
    iconLabel: "PX",
    slot: "weapon",
    aiTags: ["offense", "antiArmor"],
    marketPrice: 10,
    inRewardPool: true,
    offerChance: 40,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A rugged mining tool that punches through armor with heavy swings.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      attackDamage: 3,
      attackInterval: 0.2,
      piercingDamage: 2,
      cooldown: 0.1
    }
  },
  {
    id: "iron-boots",
    name: "Iron Boots",
    iconLabel: "IB",
    slot: "legs",
    aiTags: ["defense", "frontline"],
    marketPrice: 25,
    inRewardPool: true,
    offerChance: 10,
    availableFromRegionIndex: 2,
    description: "Dense greaves that add protection at the cost of mobility.",
    attributeModifiers: {},
    statModifiers: {
      cost: 4,
      armor: 4,
      cooldown: 0.3,
      moveSpeed: -1
    }
  },
  {
    id: "sandals",
    name: "Sandals",
    iconLabel: "SD",
    slot: "legs",
    aiTags: ["mobility"],
    marketPrice: 5,
    inRewardPool: true,
    offerChance: 60,
    description: "Simple sandals that trade protection for nimble movement.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      moveSpeed: 4,
      dodgeChance: 0.03
    }
  },
  {
    id: "crossbow",
    name: "Crossbow",
    iconLabel: "CB",
    slot: "weapon",
    aiTags: ["ranged", "burst", "antiArmor"],
    marketPrice: 40,
    inRewardPool: true,
    offerChance: 20,
    availableFromRegionIndex: 2,
    handedness: "two-handed",
    weaponStyle: "ranged",
    baseAttackRange: 92,
    description: "A brutal ranged weapon that favors armor-piercing bolts over firing speed.",
    attributeModifiers: {},
    statModifiers: {
      cost: 10,
      piercingDamage: 9,
      attackDamage: 1,
      attackInterval: 1.5,
      attackRange: 50
    }
  },
  {
    id: "dagger",
    name: "Dagger",
    iconLabel: "DG",
    slot: "weapon",
    aiTags: ["offense", "tempo", "antiArmor"],
    allowedSlots: ["weapon", "offhand"],
    marketPrice: 10,
    inRewardPool: true,
    offerChance: 35,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A fast blade that can replace a main weapon or ride in the off hand.",
    attributeModifiers: {},
    statModifiers: {
      cost: 3,
      piercingDamage: 3,
      attackDamage: 3,
      attackInterval: -1,
      cooldown: 0.2
    }
  },
  {
    id: "gambeson",
    name: "Gambeson",
    iconLabel: "GB",
    slot: "torso",
    aiTags: ["defense", "sustain"],
    marketPrice: 20,
    inRewardPool: true,
    offerChance: 40,
    description: "A padded coat that softens blows without the full weight of chain.",
    attributeModifiers: {},
    statModifiers: {
      cost: 3,
      armor: 2,
      moveSpeed: -10,
      cooldown: 0.1
    }
  },
  {
    id: "plate-armor",
    name: "Plate Armor",
    iconLabel: "PA",
    slot: "torso",
    aiTags: ["defense", "frontline"],
    marketPrice: 42,
    inRewardPool: true,
    offerChance: 18,
    availableFromRegionIndex: 2,
    description: "Heavy plate that turns aside blows but weighs the march down.",
    attributeModifiers: {},
    statModifiers: {
      cost: 8,
      armor: 8,
      moveSpeed: -18,
      cooldown: 0.4
    }
  },
  {
    id: "shortbow",
    name: "Shortbow",
    iconLabel: "SB",
    slot: "weapon",
    aiTags: ["ranged", "tempo", "mobility"],
    marketPrice: 18,
    inRewardPool: true,
    offerChance: 48,
    availableFromRegionIndex: 1,
    handedness: "two-handed",
    weaponStyle: "ranged",
    baseAttackRange: 90,
    description: "A quicker bow with lighter shots and shorter reach.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      attackDamage: 1,
      attackInterval: -0.12,
      attackRange: -24,
      cooldown: 0.1
    }
  },
  {
    id: "morning-star",
    name: "Morning Star",
    iconLabel: "MS",
    slot: "weapon",
    aiTags: ["offense", "control", "frontline"],
    marketPrice: 26,
    inRewardPool: true,
    offerChance: 30,
    availableFromRegionIndex: 2,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A spiked mace built to stagger armored foes.",
    attributeModifiers: {},
    statModifiers: {
      cost: 4,
      attackDamage: 4,
      attackInterval: 0.08,
      stunChance: 0.05,
      stunDurationSeconds: 1.2,
      piercingDamage: 1,
      cooldown: 0.3
    }
  },
  {
    id: "barbute",
    name: "Barbute",
    iconLabel: "BB",
    slot: "head",
    aiTags: ["defense", "frontline"],
    marketPrice: 18,
    inRewardPool: true,
    offerChance: 45,
    availableFromRegionIndex: 1,
    description: "A solid helm that favors protection over comfort.",
    attributeModifiers: {},
    statModifiers: {
      cost: 4,
      armor: 4,
      moveSpeed: -2
    }
  },
  {
    id: "kettle-hat",
    name: "Kettle Hat",
    iconLabel: "KH",
    slot: "head",
    aiTags: ["defense", "mobility"],
    marketPrice: 12,
    inRewardPool: true,
    offerChance: 60,
    description: "A light battlefield hat that offers modest protection.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      armor: 2,
      dodgeChance: 0.03
    }
  },
  {
    id: "hide-armor",
    name: "Hide Armor",
    iconLabel: "HA",
    slot: "torso",
    aiTags: ["defense", "sustain"],
    marketPrice: 18,
    inRewardPool: true,
    offerChance: 52,
    availableFromRegionIndex: 1,
    description: "Layered hides that add toughness without the full burden of chain.",
    attributeModifiers: {},
    statModifiers: {
      cost: 4,
      armor: 2,
      maxHp: 8,
      moveSpeed: -4,
      cooldown: 0.15
    }
  },
  {
    id: "padded-armor",
    name: "Padded Armor",
    iconLabel: "PD",
    slot: "torso",
    aiTags: ["sustain", "frontline"],
    marketPrice: 16,
    inRewardPool: true,
    offerChance: 50,
    availableFromRegionIndex: 1,
    description: "A thick quilted coat that keeps fighters standing longer.",
    attributeModifiers: {},
    statModifiers: {
      cost: 3,
      armor: 1,
      maxHp: 10,
      cooldown: 0.1
    }
  },
  {
    id: "cloth-armor",
    name: "Cloth Armor",
    iconLabel: "CA",
    slot: "torso",
    aiTags: ["mobility", "tempo"],
    marketPrice: 12,
    inRewardPool: true,
    offerChance: 50,
    description: "Light cloth layers that favor evasion over protection.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      moveSpeed: 2,
      dodgeChance: 0.08,
      cooldown: 0.05
    }
  },
  {
    id: "flail",
    name: "Flail",
    iconLabel: "FL",
    slot: "weapon",
    aiTags: ["offense", "control", "frontline"],
    marketPrice: 28,
    inRewardPool: true,
    offerChance: 30,
    availableFromRegionIndex: 3,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A brutal chain weapon that can crack shields and stun on impact.",
    attributeModifiers: {},
    statModifiers: {
      cost: 4,
      attackDamage: 5,
      attackInterval: 0.1,
      stunChance: 0.04,
      stunDurationSeconds: 1.1,
      cooldown: 0.3
    }
  },
  {
    id: "war-horn",
    name: "War Horn",
    iconLabel: "WH",
    slot: "amulet",
    aiTags: ["tempo", "defense"],
    marketPrice: 28,
    inRewardPool: true,
    offerChance: 28,
    availableFromRegionIndex: 1,
    description: "A battlefield horn that quickens nearby allies into a shared rhythm.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1
    },
    combatEffects: {
      allyAttackIntervalAuras: [
        {
          radius: 68,
          attackIntervalOffset: 0.1
        }
      ]
    }
  },
  {
    id: "dueling-sword",
    name: "Dueling Sword",
    iconLabel: "DS",
    slot: "weapon",
    aiTags: ["offense", "tempo", "antiArmor"],
    marketPrice: 24,
    inRewardPool: true,
    offerChance: 38,
    availableFromRegionIndex: 1,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A fast dueling blade built to slip through weak points in armor.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      attackDamage: 2,
      attackInterval: -0.18,
      piercingDamage: 4,
      cooldown: 0.2
    }
  },
  {
    id: "saber",
    name: "Saber",
    iconLabel: "SR",
    slot: "weapon",
    aiTags: ["offense", "tempo", "burst"],
    marketPrice: 24,
    inRewardPool: true,
    offerChance: 34,
    availableFromRegionIndex: 1,
    handedness: "one-handed",
    weaponStyle: "melee",
    baseAttackRange: 24,
    description: "A curved blade that opens cuts which keep draining the target.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      attackDamage: 3,
      attackInterval: -0.08,
      cooldown: 0.2
    },
    combatEffects: {
      onHitStatuses: [
        {
          id: "bleed",
          chance: 0.2,
          durationSeconds: 4,
          damagePerSecond: 2
        }
      ]
    }
  },
  {
    id: "cloth-hood",
    name: "Cloth Hood",
    iconLabel: "CH",
    slot: "head",
    aiTags: ["mobility", "defense"],
    marketPrice: 10,
    inRewardPool: true,
    offerChance: 50,
    description: "A light hood with no real protection, but nimble wearers are harder to pin down.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      dodgeChance: 0.1
    }
  },
  {
    id: "cloth-mantle",
    name: "Cloth Mantle",
    iconLabel: "MT",
    slot: "torso",
    aiTags: ["mobility", "defense"],
    marketPrice: 14,
    inRewardPool: true,
    offerChance: 45,
    description: "A loose mantle that offers no armor, only evasive freedom.",
    attributeModifiers: {},
    statModifiers: {
      cost: 1,
      dodgeChance: 0.12,
      moveSpeed: 2
    }
  },
  {
    id: "spiked-leather-bracers",
    name: "Spiked Leather Bracers",
    iconLabel: "SBR",
    slot: "arms",
    aiTags: ["defense", "sustain", "control"],
    marketPrice: 18,
    inRewardPool: true,
    offerChance: 32,
    availableFromRegionIndex: 1,
    description: "Studded bracers that punish enemies for crowding too close.",
    attributeModifiers: {},
    statModifiers: {
      cost: 2,
      armor: 1
    },
    combatEffects: {
      proximityDamageAuras: [
        {
          radius: 22,
          intervalSeconds: 1,
          damage: 2
        }
      ]
    }
  },
  {
    id: "war-hammer",
    name: "War Hammer",
    iconLabel: "WM",
    slot: "weapon",
    aiTags: ["offense", "burst", "antiArmor", "control", "frontline"],
    marketPrice: 42,
    inRewardPool: true,
    offerChance: 20,
    availableFromRegionIndex: 2,
    handedness: "two-handed",
    weaponStyle: "melee",
    baseAttackRange: 26,
    description: "A crushing two-handed hammer that smashes armor and catches clustered enemies in the swing.",
    attributeModifiers: {},
    statModifiers: {
      cost: 7,
      attackDamage: 10,
      attackInterval: 0.6,
      piercingDamage: 6,
      moveSpeed: -8,
      cooldown: 0.6,
      stunChance: 0.14,
      stunDurationSeconds: 1.25
    },
    combatEffects: {
      attackSplash: {
        radius: 34,
        maxTargets: 3
      }
    }
  },
  {
    id: "hunters-guild-signet",
    name: "Hunter's Guild Signet",
    iconLabel: "HG",
    slot: "amulet",
    aiTags: ["ranged", "tempo", "poke"],
    marketPrice: 20,
    inRewardPool: true,
    offerChance: 34,
    availableFromRegionIndex: 1,
    description: "A signet prized by hunters that sharpens ranged tempo and reach.",
    attributeModifiers: {},
    statModifiers: {},
    conditionalModifiers: [
      {
        combatStyle: "ranged",
        statModifiers: {
          attackRange: 20,
          attackInterval: -0.12
        }
      }
    ]
  },
  {
    id: "bear-teeth-necklace",
    name: "Bear Teeth Necklace",
    iconLabel: "BT",
    slot: "amulet",
    aiTags: ["frontline", "offense", "tempo"],
    marketPrice: 20,
    inRewardPool: true,
    offerChance: 34,
    availableFromRegionIndex: 1,
    description: "A brutal trophy necklace that drives melee fighters into harder, faster swings.",
    attributeModifiers: {},
    statModifiers: {},
    conditionalModifiers: [
      {
        combatStyle: "melee",
        statModifiers: {
          attackDamage: 3,
          attackInterval: -0.08
        }
      }
    ]
  },
  {
    id: "iron-knuckles",
    name: "Iron Knuckles",
    iconLabel: "IK",
    slot: "weapon",
    aiTags: ["tempo", "control", "frontline"],
    marketPrice: 16,
    inRewardPool: true,
    offerChance: 34,
    availableFromRegionIndex: 1,
    handedness: "two-handed",
    weaponStyle: "melee",
    baseAttackRange: 18,
    description: "Ridiculously fast metal knuckles with almost no raw stopping power.",
    attributeModifiers: {},
    statModifiers: {
      cost: -1,
      attackDamage: -8,
      attackInterval: -0.4,
      moveSpeed: 6,
      stunChance: 0.03,
      stunDurationSeconds: 0.8,
      cooldown: -0.1
    }
  },
  {
    id: "cloth-handwraps",
    name: "Cloth Handwraps",
    iconLabel: "HW",
    slot: "arms",
    aiTags: ["tempo", "mobility"],
    marketPrice: 8,
    inRewardPool: true,
    offerChance: 54,
    description: "Simple wraps that trade protection for cleaner, faster handling.",
    attributeModifiers: {},
    statModifiers: {
      attackInterval: -0.05
    }
  },
  {
    id: "metal-tower-shield",
    name: "Metal Tower Shield",
    iconLabel: "TSH",
    slot: "offhand",
    aiTags: ["defense", "frontline", "control"],
    marketPrice: 40,
    inRewardPool: true,
    offerChance: 22,
    availableFromRegionIndex: 2,
    description: "An enormous shield with punishing weight and exceptional protection.",
    attributeModifiers: {},
    statModifiers: {
      cost: 8,
      armor: 20,
      moveSpeed: -22,
      attackInterval: 0.08,
      cooldown: 0.7
    }
  }
];

export const itemDefinitions = rawItemDefinitions.map((definition) => ({
  ...definition,
  iconUrl: createIconUrl(definition.iconFile)
}));

// These tables are the content-owned place for default starting gear.
// Profile sanitization and slot unlock flows read them when seeding or repairing loadouts.
export const playerStarterEquipmentByUnitId = {
  "melee-base": ["club"],
  "ranged-base": ["throwing-stone"]
};

export const enemyStarterEquipmentByUnitId = {
  "melee-base": ["club"],
  "ranged-base": ["throwing-stone"]
};

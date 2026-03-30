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

const WEAPON_STYLE_BASELINES = {
  melee: {
    averageDamage: 1.5,
    attackInterval: 1,
    attackHalfRange: 0.5,
    attackSplashRadius: 30
  },
  ranged: {
    averageDamage: 2,
    attackInterval: 1,
    attackHalfRange: 1,
    attackSplashRadius: 42
  }
};

const WEAPON_ATTACK_DAMAGE_SCALES = {
  melee: 0.7,
  ranged: 0.28
};

const WEAPON_ID_OVERRIDES = {
  "wooden shortsword": "wooden-shortsword",
  "iron shortsword": "iron-shortsword",
  "dueling sword": "dueling-sword",
  "great axe": "great-axe",
  morningstar: "morning-star",
  "war hammer": "war-hammer",
  "iron knuckles": "iron-knuckles",
  "throwing stone": "throwing-stone",
  "throwing axe": "throwing-axe",
  "throwing knives": "throwing-knives",
  shiruken: "shuriken",
  "heavy crossbow": "heavy-crossbow"
};

const WEAPON_NAME_OVERRIDES = {
  club: "Club",
  dagger: "Dagger",
  "wooden shortsword": "Wooden Shortsword",
  "iron shortsword": "Iron Shortsword",
  "dueling sword": "Dueling Sword",
  saber: "Saber",
  scimitar: "Scimitar",
  katana: "Katana",
  falchion: "Falchion",
  longsword: "Longsword",
  greatsword: "Greatsword",
  handaxe: "Handaxe",
  "great axe": "Great Axe",
  mace: "Mace",
  morningstar: "Morning Star",
  flail: "Flail",
  spear: "Spear",
  pickaxe: "Pickaxe",
  "war hammer": "War Hammer",
  "iron knuckles": "Iron Knuckles",
  "throwing stone": "Throwing Stone",
  "throwing axe": "Throwing Axe",
  "throwing knives": "Throwing Knives",
  shiruken: "Shuriken",
  bowler: "Bowler",
  shortbow: "Shortbow",
  longbow: "Longbow",
  crossbow: "Crossbow",
  "heavy crossbow": "Heavy Crossbow",
  handcannon: "Handcannon",
  sling: "Sling"
};

const WEAPON_ICON_LABELS = {
  club: "CL",
  dagger: "DG",
  "wooden shortsword": "WS",
  "iron shortsword": "IS",
  "dueling sword": "DS",
  saber: "SA",
  scimitar: "SC",
  katana: "KT",
  falchion: "FC",
  longsword: "LS",
  greatsword: "GS",
  handaxe: "HX",
  "great axe": "GA",
  mace: "MC",
  morningstar: "MS",
  flail: "FL",
  spear: "SP",
  pickaxe: "PX",
  "war hammer": "WH",
  "iron knuckles": "IK",
  "throwing stone": "TS",
  "throwing axe": "TA",
  "throwing knives": "TK",
  shiruken: "SH",
  bowler: "BW",
  shortbow: "SB",
  longbow: "LB",
  crossbow: "CB",
  "heavy crossbow": "HC",
  handcannon: "HCN",
  sling: "SG"
};

const SHIELD_ID_OVERRIDES = {
  buckler: "buckler",
  "wooden shield": "wooden-shield",
  "iron shield": "iron-shield",
  "heater shield": "heater-shield",
  "tower shield": "tower-shield",
  "kite shield": "kite-shield"
};

const SHIELD_NAME_OVERRIDES = {
  buckler: "Buckler",
  "wooden shield": "Wooden Shield",
  "iron shield": "Iron Shield",
  "heater shield": "Heater Shield",
  "tower shield": "Tower Shield",
  "kite shield": "Kite Shield"
};

const SHIELD_ICON_LABELS = {
  buckler: "BK",
  "wooden shield": "WSH",
  "iron shield": "ISH",
  "heater shield": "HSH",
  "tower shield": "TSH",
  "kite shield": "KSH"
};

const CHEST_ARMOR_ID_OVERRIDES = {
  "cloth mantle": "cloth-mantle",
  "cloth robes": "cloth-robes",
  "padded armor": "padded-armor",
  "leather armor": "leather-armor",
  "studded leather armor": "studded-leather-armor",
  chainmail: "chainmail",
  "iron armor": "iron-armor",
  "steel armor": "steel-armor"
};

const CHEST_ARMOR_NAME_OVERRIDES = {
  "cloth mantle": "Cloth Mantle",
  "cloth robes": "Cloth Robes",
  "padded armor": "Padded Armor",
  "leather armor": "Leather Armor",
  "studded leather armor": "Studded Leather Armor",
  chainmail: "Chainmail",
  "iron armor": "Iron Armor",
  "steel armor": "Steel Armor"
};

const CHEST_ARMOR_ICON_LABELS = {
  "cloth mantle": "CM",
  "cloth robes": "CR",
  "padded armor": "PA",
  "leather armor": "LA",
  "studded leather armor": "SL",
  chainmail: "CH",
  "iron armor": "IA",
  "steel armor": "SA"
};

const ARMS_ARMOR_ID_OVERRIDES = {
  "cloth wraps": "cloth-wraps",
  "leather gloves": "leather-gloves",
  "leather vambraces": "leather-vambraces",
  "spiked leather vambraces": "spiked-leather-vambraces",
  "iron bracers": "iron-bracers",
  "iron gauntlet": "iron-gauntlet",
  "steel gauntlet": "steel-gauntlet",
  "hunter gloves": "hunter-gloves"
};

const ARMS_ARMOR_NAME_OVERRIDES = {
  "cloth wraps": "Cloth Wraps",
  "leather gloves": "Leather Gloves",
  "leather vambraces": "Leather Vambraces",
  "spiked leather vambraces": "Spiked Leather Vambraces",
  "iron bracers": "Iron Bracers",
  "iron gauntlet": "Iron Gauntlet",
  "steel gauntlet": "Steel Gauntlet",
  "hunter gloves": "Hunter Gloves"
};

const ARMS_ARMOR_ICON_LABELS = {
  "cloth wraps": "CW",
  "leather gloves": "LG",
  "leather vambraces": "LV",
  "spiked leather vambraces": "SV",
  "iron bracers": "IB",
  "iron gauntlet": "IG",
  "steel gauntlet": "SGA",
  "hunter gloves": "HG"
};

const LEG_ARMOR_ID_OVERRIDES = {
  sandals: "sandals",
  "leather boots": "leather-boots",
  "iron boots": "iron-boots",
  "steel boots": "steel-boots",
  "felt boots": "felt-boots"
};

const LEG_ARMOR_NAME_OVERRIDES = {
  sandals: "Sandals",
  "leather boots": "Leather Boots",
  "iron boots": "Iron Boots",
  "steel boots": "Steel Boots",
  "felt boots": "Felt Boots"
};

const LEG_ARMOR_ICON_LABELS = {
  sandals: "SD",
  "leather boots": "LBT",
  "iron boots": "IBT",
  "steel boots": "SBT",
  "felt boots": "FB"
};

const HEAD_ARMOR_ID_OVERRIDES = {
  "cloth hood": "cloth-hood",
  "leather cap": "leather-cap",
  "hide helmet": "hide-helmet",
  "mail coif": "mail-coif",
  "kettle hat": "kettle-hat",
  barbute: "barbute",
  "steel sallet": "steel-sallet"
};

const HEAD_ARMOR_NAME_OVERRIDES = {
  "cloth hood": "Cloth Hood",
  "leather cap": "Leather Cap",
  "hide helmet": "Hide Helmet",
  "mail coif": "Mail Coif",
  "kettle hat": "Kettle Hat",
  barbute: "Barbute",
  "steel sallet": "Steel Sallet"
};

const HEAD_ARMOR_ICON_LABELS = {
  "cloth hood": "CHD",
  "leather cap": "LC",
  "hide helmet": "HH",
  "mail coif": "MCF",
  "kettle hat": "KH",
  barbute: "BB",
  "steel sallet": "SS"
};

function parseDamageRange(rangeText) {
  const [minValue, maxValue] = String(rangeText ?? "")
    .replace(/[–-]/g, "-")
    .split("-")
    .map((part) => Number(part.trim()) || 0);

  return {
    min: Math.max(0, minValue),
    max: Math.max(minValue, maxValue)
  };
}

function getOfferChancesByRegion(row) {
  return [
    Math.max(0, Number(row.chanceOfferInRegion1) || 0),
    Math.max(0, Number(row.chanceOfferInRegion2) || 0),
    Math.max(0, Number(row.chanceOfferInRegion3) || 0),
    Math.max(0, Number(row.chanceOfferInRegion4) || 0)
  ];
}

function createWeaponDescription(row, specialEffectLabels = []) {
  const roleText =
    row.weaponStyle === "ranged"
      ? `${row.handedness} ranged weapon`
      : `${row.handedness} melee weapon`;
  const parts = [`A ${roleText} from the current weapon roster.`];

  if (row.offhandAllowed && row.handedness === "one-handed") {
    parts.push("It can also be carried in the off hand.");
  }

  if (row.piercingDamage >= 12) {
    parts.push("It tears through armor.");
  } else if (row.piercingDamage > 0) {
    parts.push("It can slip damage past armor.");
  }

  if (row.attackInterval <= 0.8) {
    parts.push("It favors a fast attack rhythm.");
  } else if (row.attackInterval >= 2) {
    parts.push("It trades speed for crushing impact.");
  }

  if (row.stunChance >= 15) {
    parts.push("Its hits have a high stun chance.");
  } else if (row.stunChance > 0) {
    parts.push("Its hits can occasionally stun.");
  }

  if (row.bleedingChance > 0) {
    parts.push("Its hits can open bleeding wounds.");
  }

  if (row.poisonChance > 0) {
    parts.push("Its hits can poison the target.");
  }

  for (const label of specialEffectLabels) {
    parts.push(label);
  }

  return parts.join(" ");
}

function deriveWeaponAiTags(row, combatEffects) {
  const tags = new Set();
  tags.add(row.weaponStyle === "ranged" ? "ranged" : "frontline");

  if (row.attackInterval <= 1) {
    tags.add("tempo");
  }

  if (row.piercingDamage > 0) {
    tags.add("antiArmor");
  }

  if (row.attackRange >= 120) {
    tags.add("poke");
  }

  if (row.stunChance > 0) {
    tags.add("control");
  }

  if (row.bleedingChance > 0 || row.poisonChance > 0) {
    tags.add("offense");
  }

  if (
    combatEffects.attackSplash ||
    (combatEffects.linePierceTargets ?? 0) > 0 ||
    (combatEffects.repeatAttack?.count ?? 1) > 1
  ) {
    tags.add("burst");
    tags.add("offense");
  }

  return [...tags];
}

function createWeaponCombatEffects(row, averageDamage) {
  const combatEffects = {};
  const specialEffectLabels = [];

  if (row.bleedingChance > 0) {
    combatEffects.onHitStatuses = [
      ...(combatEffects.onHitStatuses ?? []),
      {
        id: "bleed",
        chance: Number((row.bleedingChance / 100).toFixed(3)),
        durationSeconds: 4,
        damagePerSecond: Math.max(1, Math.round(averageDamage * 0.25))
      }
    ];
  }

  if (row.poisonChance > 0) {
    combatEffects.onHitStatuses = [
      ...(combatEffects.onHitStatuses ?? []),
      {
        id: "poison",
        chance: Number((row.poisonChance / 100).toFixed(3)),
        durationSeconds: 6,
        thresholdHp: Math.max(4, Math.round(averageDamage * 0.6))
      }
    ];
  }

  if (row.specialEffect === "attacks up to two enemies in range at once") {
    combatEffects.attackSplash = {
      radius: WEAPON_STYLE_BASELINES[row.weaponStyle]?.attackSplashRadius ?? 30,
      maxTargets: 2
    };
    specialEffectLabels.push("Its swing can hit two enemies in range at once.");
  } else if (row.specialEffect === "splash damage") {
    combatEffects.attackSplash = {
      radius:
        (WEAPON_STYLE_BASELINES[row.weaponStyle]?.attackSplashRadius ?? 30) +
        (row.weaponStyle === "ranged" ? 8 : 4),
      maxTargets: 3
    };
    specialEffectLabels.push("Its impact splashes into nearby enemies.");
  } else if (row.specialEffect === "pierces the first enemy") {
    combatEffects.linePierceTargets = 1;
    specialEffectLabels.push("Its shot pierces through the first target into the next one behind.");
  } else if (row.specialEffect === "3 hits per attack, 50% chance to miss each hit") {
    combatEffects.repeatAttack = {
      count: 3,
      hitChance: 0.5
    };
    specialEffectLabels.push("Each attack rolls three separate hits at 50% hit chance each.");
  }

  return {
    combatEffects,
    specialEffectLabels
  };
}

function createWeaponDefinition(row) {
  const baseline = WEAPON_STYLE_BASELINES[row.weaponStyle] ?? WEAPON_STYLE_BASELINES.melee;
  const { min: damageMin, max: damageMax } = parseDamageRange(row.attackDamage);
  const averageDamage = (damageMin + damageMax) / 2;
  const halfRange = Math.max(0, (damageMax - damageMin) / 2);
  const offerChancesByRegion = getOfferChancesByRegion(row);
  const { combatEffects, specialEffectLabels } = createWeaponCombatEffects(row, averageDamage);
  const inRewardPool = offerChancesByRegion.some((chance) => chance > 0);

  const definition = {
    id: WEAPON_ID_OVERRIDES[row.name] ?? row.name.replace(/\s+/g, "-"),
    name: WEAPON_NAME_OVERRIDES[row.name] ?? row.name,
    iconLabel: WEAPON_ICON_LABELS[row.name] ?? "WP",
    slot: "weapon",
    aiTags: deriveWeaponAiTags(row, combatEffects),
    marketPrice: Math.max(1, Number(row.marketPrice) || 0),
    inRewardPool,
    offerChancesByRegion,
    offerChance: Math.max(...offerChancesByRegion),
    handedness: row.handedness,
    weaponStyle: row.weaponStyle,
    baseAttackRange: Math.max(18, Number(row.attackRange) || 0),
    description: createWeaponDescription(row, specialEffectLabels),
    attributeModifiers: {},
    statModifiers: {
      cost: Math.max(0, Number(row.costPenalty) || 0),
      attackDamage: Math.round(
        Math.max(0, averageDamage - baseline.averageDamage) *
          (WEAPON_ATTACK_DAMAGE_SCALES[row.weaponStyle] ?? 0.5)
      ),
      attackInterval: Number(((Number(row.attackInterval) || 0) - baseline.attackInterval).toFixed(2)),
      cooldown: Math.max(0, Number(row.cooldownPenalty) || 0),
      damageVariance: Math.round((halfRange - baseline.attackHalfRange) * 2),
      moveSpeed: -Math.max(0, Number(row.speedPenalty) || 0),
      piercingDamage: Math.max(0, Math.round((Number(row.piercingDamage) || 0) * 0.6)),
      stunChance: Number((Math.max(0, Number(row.stunChance) || 0) / 100).toFixed(3)),
      stunDurationSeconds: row.stunChance > 0 ? (row.weaponStyle === "ranged" ? 0.9 : 1.1) : 0,
      killRewardBonus: Math.max(0, Number(row.rewardWhenHolderKilled) || 0)
    },
    specialEffect: row.specialEffect || ""
  };

  if (row.offhandAllowed && row.handedness === "one-handed") {
    definition.allowedSlots = ["weapon", "offhand"];
  }

  if (Object.keys(combatEffects).length > 0) {
    definition.combatEffects = combatEffects;
  }

  return definition;
}

function createShieldDescription(row, specialEffectLabels = []) {
  const parts = ["A defensive off hand shield from the current shield roster."];

  if (row.armor >= 8) {
    parts.push("It offers heavy protection.");
  } else if (row.armor > 0) {
    parts.push("It adds reliable protection.");
  }

  if (row.speedPenalty >= 10) {
    parts.push("It noticeably slows the wielder.");
  } else if (row.speedPenalty > 0) {
    parts.push("It slightly slows movement.");
  }

  if (row.stunChance >= 5) {
    parts.push("Shield impacts can occasionally stun attackers.");
  }

  for (const label of specialEffectLabels) {
    parts.push(label);
  }

  return parts.join(" ");
}

function deriveShieldAiTags(row) {
  const tags = new Set(["frontline", "defense", "sustain"]);

  if (row.armor >= 8) {
    tags.add("control");
  }

  if (row.stunChance > 0) {
    tags.add("control");
  }

  if (String(row.specialEffect ?? "").trim().toLowerCase() === "stun immunity") {
    tags.add("antiControl");
  }

  return [...tags];
}

function createShieldDefinition(row) {
  const offerChancesByRegion = getOfferChancesByRegion(row);
  const inRewardPool = offerChancesByRegion.some((chance) => chance > 0);
  const hasStunImmunity = String(row.specialEffect ?? "").trim().toLowerCase() === "stun immunity";
  const specialEffectLabels = [];

  if (hasStunImmunity) {
    specialEffectLabels.push("It makes the bearer immune to stun.");
  }

  return {
    id: SHIELD_ID_OVERRIDES[row.name] ?? row.name.replace(/\s+/g, "-"),
    name: SHIELD_NAME_OVERRIDES[row.name] ?? row.name,
    iconLabel: SHIELD_ICON_LABELS[row.name] ?? "SH",
    slot: "offhand",
    allowedSlots: ["offhand"],
    aiTags: deriveShieldAiTags(row),
    marketPrice: Math.max(1, Number(row.marketPrice) || 0),
    inRewardPool,
    offerChancesByRegion,
    offerChance: Math.max(...offerChancesByRegion),
    description: createShieldDescription(row, specialEffectLabels),
    attributeModifiers: {},
    statModifiers: {
      armor: Math.max(0, Number(row.armor) || 0),
      cooldown: Math.max(0, Number(row.cooldownPenalty) || 0),
      cost: Math.max(0, Number(row.costPenalty) || 0),
      killRewardBonus: Math.max(0, Number(row.rewardWhenHolderKilled) || 0),
      moveSpeed: -Math.max(0, Number(row.speedPenalty) || 0),
      stunChance: Number((Math.max(0, Number(row.stunChance) || 0) / 100).toFixed(3)),
      stunDurationSeconds: row.stunChance > 0 ? 0.85 : 0,
      stunImmunity: hasStunImmunity ? 1 : 0
    },
    specialEffect: row.specialEffect || ""
  };
}

function createChestArmorDescription(row) {
  const parts = ["A torso armor piece from the current chest armor roster."];

  if (row.armor >= 10) {
    parts.push("It offers heavy body protection.");
  } else if (row.armor >= 5) {
    parts.push("It offers solid body protection.");
  } else if (row.armor > 0) {
    parts.push("It offers light body protection.");
  } else {
    parts.push("It trades protection for mobility.");
  }

  if (row.dodgeChance >= 10) {
    parts.push("It gives the wearer a strong dodge edge.");
  } else if (row.dodgeChance > 0) {
    parts.push("It slightly improves dodge.");
  }

  if (row.speedPenalty >= 10) {
    parts.push("It heavily slows movement.");
  } else if (row.speedPenalty > 0) {
    parts.push("It slightly slows movement.");
  }

  return parts.join(" ");
}

function deriveChestArmorAiTags(row) {
  const tags = new Set(["defense", "sustain"]);

  if ((Number(row.dodgeChance) || 0) > 0) {
    tags.add("mobility");
  }

  if ((Number(row.armor) || 0) >= 5) {
    tags.add("frontline");
  }

  if ((Number(row.armor) || 0) >= 10) {
    tags.add("control");
  }

  return [...tags];
}

function createChestArmorDefinition(row) {
  const offerChancesByRegion = getOfferChancesByRegion(row);
  const inRewardPool = offerChancesByRegion.some((chance) => chance > 0);

  return {
    id: CHEST_ARMOR_ID_OVERRIDES[row.name] ?? row.name.replace(/\s+/g, "-"),
    name: CHEST_ARMOR_NAME_OVERRIDES[row.name] ?? row.name,
    iconLabel: CHEST_ARMOR_ICON_LABELS[row.name] ?? "AR",
    slot: "torso",
    allowedSlots: ["torso"],
    aiTags: deriveChestArmorAiTags(row),
    marketPrice: Math.max(1, Number(row.marketPrice) || 0),
    inRewardPool,
    offerChancesByRegion,
    offerChance: Math.max(...offerChancesByRegion),
    description: createChestArmorDescription(row),
    attributeModifiers: {},
    statModifiers: {
      armor: Math.max(0, Number(row.armor) || 0),
      cooldown: Math.max(0, Number(row.cooldownPenalty) || 0),
      cost: Math.max(0, Number(row.costPenalty) || 0),
      dodgeChance: Number((Math.max(0, Number(row.dodgeChance) || 0) / 100).toFixed(3)),
      killRewardBonus: Math.max(0, Number(row.rewardWhenHolderKilled) || 0),
      moveSpeed: -Math.max(0, Number(row.speedPenalty) || 0)
    },
    specialEffect: row.specialEffect || ""
  };
}

function createArmsArmorDescription(row, specialEffectLabels = []) {
  const parts = ["An arms gear piece from the current gauntlet and wraps roster."];

  if ((Number(row.attackInterval) || 0) < 0) {
    parts.push("It improves attack speed.");
  }

  if ((Number(row.armor) || 0) >= 5) {
    parts.push("It offers heavy arm protection.");
  } else if ((Number(row.armor) || 0) > 0) {
    parts.push("It offers light arm protection.");
  }

  for (const label of specialEffectLabels) {
    parts.push(label);
  }

  return parts.join(" ");
}

function deriveArmsArmorAiTags(row) {
  const tags = new Set();

  if ((Number(row.attackInterval) || 0) < 0) {
    tags.add("tempo");
    tags.add("offense");
  }

  if ((Number(row.armor) || 0) > 0) {
    tags.add("defense");
  }

  if (String(row.specialEffect ?? "").trim()) {
    tags.add("control");
    tags.add("sustain");
  }

  if (String(row.specialEffect ?? "").toLowerCase().includes("ranged attacks")) {
    tags.add("ranged");
    tags.add("poke");
  }

  return [...tags];
}

function createArmsArmorDefinition(row) {
  const offerChancesByRegion = getOfferChancesByRegion(row);
  const inRewardPool = offerChancesByRegion.some((chance) => chance > 0);
  const specialEffectText = String(row.specialEffect ?? "").trim().toLowerCase();
  const specialEffectLabels = [];
  const definition = {
    id: ARMS_ARMOR_ID_OVERRIDES[row.name] ?? row.name.replace(/\s+/g, "-"),
    name: ARMS_ARMOR_NAME_OVERRIDES[row.name] ?? row.name,
    iconLabel: ARMS_ARMOR_ICON_LABELS[row.name] ?? "ARMS",
    slot: "arms",
    allowedSlots: ["arms"],
    aiTags: deriveArmsArmorAiTags(row),
    marketPrice: Math.max(1, Number(row.marketPrice) || 0),
    inRewardPool,
    offerChancesByRegion,
    offerChance: Math.max(...offerChancesByRegion),
    attributeModifiers: {},
    statModifiers: {
      armor: Math.max(0, Number(row.armor) || 0),
      attackInterval: Number(Number(row.attackInterval || 0).toFixed(2)),
      cooldown: Math.max(0, Number(row.cooldownPenalty) || 0),
      cost: Math.max(0, Number(row.costPenalty) || 0),
      killRewardBonus: Math.max(0, Number(row.rewardWhenHolderKilled) || 0),
      moveSpeed: -Math.max(0, Number(row.speedPenalty) || 0)
    },
    specialEffect: row.specialEffect || ""
  };

  if (specialEffectText === "damages enemies in melee range for 1hp per second") {
    definition.combatEffects = {
      proximityDamageAuras: [
        {
          radius: 28,
          intervalSeconds: 1,
          damage: 1
        }
      ]
    };
    specialEffectLabels.push("Adjacent enemies take 1 damage per second.");
  }

  if (specialEffectText === "range of ranged attacks +20") {
    definition.conditionalModifiers = [
      {
        combatStyle: "ranged",
        statModifiers: {
          attackRange: 20
        }
      }
    ];
    specialEffectLabels.push("Ranged attacks gain +20 range.");
  }

  definition.description = createArmsArmorDescription(row, specialEffectLabels);
  return definition;
}

function createLegArmorDescription(row, specialEffectLabels = []) {
  const parts = ["A leg armor piece from the current boots and sandals roster."];

  if ((Number(row.speedBoost) || 0) > 0) {
    parts.push("It boosts mobility.");
  }

  if ((Number(row.armor) || 0) >= 4) {
    parts.push("It offers heavy leg protection.");
  } else if ((Number(row.armor) || 0) > 0) {
    parts.push("It offers light leg protection.");
  }

  if ((Number(row.speedPenalty) || 0) > 0) {
    parts.push("Its weight slows the wearer.");
  }

  for (const label of specialEffectLabels) {
    parts.push(label);
  }

  return parts.join(" ");
}

function deriveLegArmorAiTags(row) {
  const tags = new Set();

  if ((Number(row.speedBoost) || 0) > 0) {
    tags.add("mobility");
    tags.add("tempo");
  }

  if ((Number(row.armor) || 0) > 0) {
    tags.add("defense");
  }

  if (String(row.specialEffect ?? "").trim()) {
    tags.add("mobility");
    tags.add("defense");
  }

  return [...tags];
}

function createLegArmorDefinition(row) {
  const offerChancesByRegion = getOfferChancesByRegion(row);
  const inRewardPool = offerChancesByRegion.some((chance) => chance > 0);
  const specialEffectText = String(row.specialEffect ?? "").trim().toLowerCase();
  const specialEffectLabels = [];

  if (specialEffectText === "dodge chance +10%") {
    specialEffectLabels.push("It grants +10% dodge chance.");
  }

  return {
    id: LEG_ARMOR_ID_OVERRIDES[row.name] ?? row.name.replace(/\s+/g, "-"),
    name: LEG_ARMOR_NAME_OVERRIDES[row.name] ?? row.name,
    iconLabel: LEG_ARMOR_ICON_LABELS[row.name] ?? "LGS",
    slot: "legs",
    allowedSlots: ["legs"],
    aiTags: deriveLegArmorAiTags(row),
    marketPrice: Math.max(1, Number(row.marketPrice) || 0),
    inRewardPool,
    offerChancesByRegion,
    offerChance: Math.max(...offerChancesByRegion),
    description: createLegArmorDescription(row, specialEffectLabels),
    attributeModifiers: {},
    statModifiers: {
      armor: Math.max(0, Number(row.armor) || 0),
      cooldown: Math.max(0, Number(row.cooldownPenalty) || 0),
      cost: Math.max(0, Number(row.costPenalty) || 0),
      dodgeChance: specialEffectText === "dodge chance +10%" ? 0.1 : 0,
      killRewardBonus: Math.max(0, Number(row.rewardWhenHolderKilled) || 0),
      moveSpeed:
        Math.max(0, Number(row.speedBoost) || 0) - Math.max(0, Number(row.speedPenalty) || 0)
    },
    specialEffect: row.specialEffect || ""
  };
}

function createHeadArmorDescription(row, specialEffectLabels = []) {
  const parts = ["A head armor piece from the current helmets and hoods roster."];

  if ((Number(row.armor) || 0) >= 8) {
    parts.push("It offers heavy head protection.");
  } else if ((Number(row.armor) || 0) > 0) {
    parts.push("It offers light head protection.");
  } else {
    parts.push("It favors mobility over protection.");
  }

  if ((Number(row.speedPenalty) || 0) > 0) {
    parts.push("Its weight slows the wearer.");
  }

  for (const label of specialEffectLabels) {
    parts.push(label);
  }

  return parts.join(" ");
}

function deriveHeadArmorAiTags(row) {
  const tags = new Set();

  if ((Number(row.armor) || 0) > 0) {
    tags.add("defense");
  }

  if ((Number(row.armor) || 0) >= 5) {
    tags.add("frontline");
  }

  if (String(row.specialEffect ?? "").trim()) {
    tags.add("mobility");
  }

  return [...tags];
}

function createHeadArmorDefinition(row) {
  const offerChancesByRegion = getOfferChancesByRegion(row);
  const inRewardPool = offerChancesByRegion.some((chance) => chance > 0);
  const specialEffectText = String(row.specialEffect ?? "").trim().toLowerCase();
  const specialEffectLabels = [];

  if (specialEffectText === "dodge chance +5%") {
    specialEffectLabels.push("It grants +5% dodge chance.");
  }

  return {
    id: HEAD_ARMOR_ID_OVERRIDES[row.name] ?? row.name.replace(/\s+/g, "-"),
    name: HEAD_ARMOR_NAME_OVERRIDES[row.name] ?? row.name,
    iconLabel: HEAD_ARMOR_ICON_LABELS[row.name] ?? "HD",
    slot: "head",
    allowedSlots: ["head"],
    aiTags: deriveHeadArmorAiTags(row),
    marketPrice: Math.max(1, Number(row.marketPrice) || 0),
    inRewardPool,
    offerChancesByRegion,
    offerChance: Math.max(...offerChancesByRegion),
    description: createHeadArmorDescription(row, specialEffectLabels),
    attributeModifiers: {},
    statModifiers: {
      armor: Math.max(0, Number(row.armor) || 0),
      cooldown: Math.max(0, Number(row.cooldownPenalty) || 0),
      cost: Math.max(0, Number(row.costPenalty) || 0),
      dodgeChance: specialEffectText === "dodge chance +5%" ? 0.05 : 0,
      killRewardBonus: Math.max(0, Number(row.rewardWhenHolderKilled) || 0),
      moveSpeed: -Math.max(0, Number(row.speedPenalty) || 0)
    },
    specialEffect: row.specialEffect || ""
  };
}

const weaponRows = [
  {
    name: "club",
    weaponStyle: "melee",
    attackDamage: "1 - 2",
    piercingDamage: 0,
    attackInterval: 1,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 2,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 1,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "dagger",
    weaponStyle: "melee",
    attackDamage: "2 - 3",
    piercingDamage: 3,
    attackInterval: 0.9,
    handedness: "one-handed",
    offhandAllowed: true,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 2,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 10,
    specialEffect: "",
    chanceOfferInRegion1: 8,
    chanceOfferInRegion2: 8,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 4
  },
  {
    name: "wooden shortsword",
    weaponStyle: "melee",
    attackDamage: "2 - 4",
    piercingDamage: 0,
    attackInterval: 1,
    handedness: "one-handed",
    offhandAllowed: true,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 5,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0.2,
    speedPenalty: 2,
    marketPrice: 10,
    specialEffect: "",
    chanceOfferInRegion1: 14,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "iron shortsword",
    weaponStyle: "melee",
    attackDamage: "4 - 6",
    piercingDamage: 3,
    attackInterval: 1.05,
    handedness: "one-handed",
    offhandAllowed: true,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 0.5,
    speedPenalty: 5,
    marketPrice: 30,
    specialEffect: "",
    chanceOfferInRegion1: 5,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 12,
    chanceOfferInRegion4: 8
  },
  {
    name: "dueling sword",
    weaponStyle: "melee",
    attackDamage: "5 - 7",
    piercingDamage: 6,
    attackInterval: 0.95,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 4,
    cooldownPenalty: 1,
    speedPenalty: 2,
    marketPrice: 40,
    specialEffect: "",
    chanceOfferInRegion1: 1,
    chanceOfferInRegion2: 5,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 8
  },
  {
    name: "saber",
    weaponStyle: "melee",
    attackDamage: "6 - 8",
    piercingDamage: 3,
    attackInterval: 1,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 5,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 1,
    speedPenalty: 5,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 3,
    chanceOfferInRegion2: 8,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 8
  },
  {
    name: "scimitar",
    weaponStyle: "melee",
    attackDamage: "6 - 7",
    piercingDamage: 3,
    attackInterval: 1,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 5,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 1,
    speedPenalty: 5,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 3,
    chanceOfferInRegion2: 8,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 8
  },
  {
    name: "katana",
    weaponStyle: "melee",
    attackDamage: "9 - 11",
    piercingDamage: 5,
    attackInterval: 0.95,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 10,
    rewardWhenHolderKilled: 2,
    costPenalty: 5,
    cooldownPenalty: 2,
    speedPenalty: 3,
    marketPrice: 40,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 8
  },
  {
    name: "falchion",
    weaponStyle: "melee",
    attackDamage: "8 - 10",
    piercingDamage: 4,
    attackInterval: 1.15,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 5,
    bleedingChance: 5,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 1.5,
    speedPenalty: 6,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 3,
    chanceOfferInRegion2: 7,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 8
  },
  {
    name: "longsword",
    weaponStyle: "melee",
    attackDamage: "12 - 15",
    piercingDamage: 8,
    attackInterval: 1.5,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 2,
    costPenalty: 6,
    cooldownPenalty: 2.5,
    speedPenalty: 10,
    marketPrice: 75,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 8
  },
  {
    name: "greatsword",
    weaponStyle: "melee",
    attackDamage: "15 - 19",
    piercingDamage: 10,
    attackInterval: 1.8,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 4,
    costPenalty: 8,
    cooldownPenalty: 3.5,
    speedPenalty: 15,
    marketPrice: 100,
    specialEffect: "attacks up to two enemies in range at once",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 3,
    chanceOfferInRegion4: 5
  },
  {
    name: "handaxe",
    weaponStyle: "melee",
    attackDamage: "5 - 6",
    piercingDamage: 3,
    attackInterval: 1.05,
    handedness: "one-handed",
    offhandAllowed: true,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 0.2,
    speedPenalty: 5,
    marketPrice: 30,
    specialEffect: "",
    chanceOfferInRegion1: 12,
    chanceOfferInRegion2: 12,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 6
  },
  {
    name: "great axe",
    weaponStyle: "melee",
    attackDamage: "13 - 15",
    piercingDamage: 13,
    attackInterval: 2,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 3,
    costPenalty: 5,
    cooldownPenalty: 3,
    speedPenalty: 10,
    marketPrice: 80,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 4,
    chanceOfferInRegion4: 6
  },
  {
    name: "mace",
    weaponStyle: "melee",
    attackDamage: "5 - 6",
    piercingDamage: 1,
    attackInterval: 1.2,
    handedness: "one-handed",
    offhandAllowed: true,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 10,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 1,
    speedPenalty: 7,
    marketPrice: 25,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 6
  },
  {
    name: "morningstar",
    weaponStyle: "melee",
    attackDamage: "8 - 11",
    piercingDamage: 5,
    attackInterval: 1.35,
    handedness: "one-handed",
    offhandAllowed: true,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 10,
    bleedingChance: 0,
    rewardWhenHolderKilled: 2,
    costPenalty: 3,
    cooldownPenalty: 1.5,
    speedPenalty: 8,
    marketPrice: 40,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 4,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 8
  },
  {
    name: "flail",
    weaponStyle: "melee",
    attackDamage: "6 - 14",
    piercingDamage: 4,
    attackInterval: 1.7,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 5,
    bleedingChance: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 1.5,
    speedPenalty: 8,
    marketPrice: 40,
    specialEffect: "3 hits per attack, 50% chance to miss each hit",
    chanceOfferInRegion1: 2,
    chanceOfferInRegion2: 5,
    chanceOfferInRegion3: 7,
    chanceOfferInRegion4: 7
  },
  {
    name: "spear",
    weaponStyle: "melee",
    attackDamage: "6 - 7",
    piercingDamage: 6,
    attackInterval: 1.05,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 40,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 1,
    speedPenalty: 4,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 6,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 8
  },
  {
    name: "pickaxe",
    weaponStyle: "melee",
    attackDamage: "4 - 6",
    piercingDamage: 6,
    attackInterval: 1.35,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 15,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 1.2,
    speedPenalty: 5,
    marketPrice: 25,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 3,
    chanceOfferInRegion4: 0
  },
  {
    name: "war hammer",
    weaponStyle: "melee",
    attackDamage: "18 - 25",
    piercingDamage: 16,
    attackInterval: 2.4,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 20,
    bleedingChance: 0,
    rewardWhenHolderKilled: 5,
    costPenalty: 10,
    cooldownPenalty: 5,
    speedPenalty: 20,
    marketPrice: 120,
    specialEffect: "splash damage",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 2,
    chanceOfferInRegion4: 4
  },
  {
    name: "iron knuckles",
    weaponStyle: "melee",
    attackDamage: "1 - 2",
    piercingDamage: 0,
    attackInterval: 0.8,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 25,
    poisonChance: 0,
    stunChance: 5,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0.2,
    speedPenalty: 0,
    marketPrice: 25,
    specialEffect: "",
    chanceOfferInRegion1: 6,
    chanceOfferInRegion2: 5,
    chanceOfferInRegion3: 2,
    chanceOfferInRegion4: 0
  },
  {
    name: "throwing stone",
    weaponStyle: "ranged",
    attackDamage: "1 - 3",
    piercingDamage: 0,
    attackInterval: 1.05,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 90,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 1,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "throwing axe",
    weaponStyle: "ranged",
    attackDamage: "2 - 4",
    piercingDamage: 2,
    attackInterval: 1.2,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 90,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 1,
    speedPenalty: 4,
    marketPrice: 30,
    specialEffect: "",
    chanceOfferInRegion1: 4,
    chanceOfferInRegion2: 1,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "throwing knives",
    weaponStyle: "ranged",
    attackDamage: "3 - 4",
    piercingDamage: 3,
    attackInterval: 1,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 110,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 5,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 1,
    speedPenalty: 3,
    marketPrice: 30,
    specialEffect: "",
    chanceOfferInRegion1: 4,
    chanceOfferInRegion2: 4,
    chanceOfferInRegion3: 1,
    chanceOfferInRegion4: 0
  },
  {
    name: "shiruken",
    weaponStyle: "ranged",
    attackDamage: "4 - 6",
    piercingDamage: 1,
    attackInterval: 0.95,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 80,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 8,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 1.5,
    speedPenalty: 0,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 3,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 6
  },
  {
    name: "bowler",
    weaponStyle: "ranged",
    attackDamage: "5 - 6",
    piercingDamage: 0,
    attackInterval: 1.25,
    handedness: "one-handed",
    offhandAllowed: false,
    attackRange: 120,
    poisonChance: 0,
    stunChance: 10,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 1,
    speedPenalty: 5,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 4,
    chanceOfferInRegion2: 1,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "shortbow",
    weaponStyle: "ranged",
    attackDamage: "6 - 8",
    piercingDamage: 4,
    attackInterval: 1.3,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 140,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 2,
    speedPenalty: 5,
    marketPrice: 45,
    specialEffect: "",
    chanceOfferInRegion1: 2,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 10
  },
  {
    name: "longbow",
    weaponStyle: "ranged",
    attackDamage: "10 - 13",
    piercingDamage: 7,
    attackInterval: 1.7,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 170,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 3,
    costPenalty: 4,
    cooldownPenalty: 3,
    speedPenalty: 6,
    marketPrice: 65,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 10
  },
  {
    name: "crossbow",
    weaponStyle: "ranged",
    attackDamage: "14 - 18",
    piercingDamage: 15,
    attackInterval: 2.2,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 180,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 4,
    costPenalty: 6,
    cooldownPenalty: 4,
    speedPenalty: 7,
    marketPrice: 80,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 1,
    chanceOfferInRegion3: 5,
    chanceOfferInRegion4: 8
  },
  {
    name: "heavy crossbow",
    weaponStyle: "ranged",
    attackDamage: "18 - 22",
    piercingDamage: 18,
    attackInterval: 2.5,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 190,
    poisonChance: 0,
    stunChance: 0,
    bleedingChance: 0,
    rewardWhenHolderKilled: 5,
    costPenalty: 8,
    cooldownPenalty: 6,
    speedPenalty: 10,
    marketPrice: 100,
    specialEffect: "pierces the first enemy",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 3,
    chanceOfferInRegion4: 5
  },
  {
    name: "handcannon",
    weaponStyle: "ranged",
    attackDamage: "19 - 26",
    piercingDamage: 5,
    attackInterval: 3,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 130,
    poisonChance: 0,
    stunChance: 15,
    bleedingChance: 0,
    rewardWhenHolderKilled: 4,
    costPenalty: 10,
    cooldownPenalty: 6,
    speedPenalty: 18,
    marketPrice: 140,
    specialEffect: "splash damage",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 1,
    chanceOfferInRegion4: 3
  },
  {
    name: "sling",
    weaponStyle: "ranged",
    attackDamage: "3 - 4",
    piercingDamage: 0,
    attackInterval: 1.1,
    handedness: "two-handed",
    offhandAllowed: false,
    attackRange: 110,
    poisonChance: 0,
    stunChance: 8,
    bleedingChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 1,
    speedPenalty: 0,
    marketPrice: 20,
    specialEffect: "",
    chanceOfferInRegion1: 14,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  }
];

const shieldRows = [
  {
    name: "buckler",
    armor: 1,
    stunChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 0.5,
    speedPenalty: 0,
    marketPrice: 10,
    specialEffect: "",
    chanceOfferInRegion1: 16,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "wooden shield",
    armor: 3,
    stunChance: 2,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 0.5,
    speedPenalty: 2,
    marketPrice: 20,
    specialEffect: "",
    chanceOfferInRegion1: 14,
    chanceOfferInRegion2: 12,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 3
  },
  {
    name: "iron shield",
    armor: 4,
    stunChance: 5,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 1,
    speedPenalty: 5,
    marketPrice: 35,
    specialEffect: "",
    chanceOfferInRegion1: 3,
    chanceOfferInRegion2: 8,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 10
  },
  {
    name: "heater shield",
    armor: 8,
    stunChance: 3,
    rewardWhenHolderKilled: 2,
    costPenalty: 4,
    cooldownPenalty: 2,
    speedPenalty: 10,
    marketPrice: 45,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 6
  },
  {
    name: "tower shield",
    armor: 10,
    stunChance: 3,
    rewardWhenHolderKilled: 3,
    costPenalty: 5,
    cooldownPenalty: 3,
    speedPenalty: 15,
    marketPrice: 65,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 1,
    chanceOfferInRegion3: 4,
    chanceOfferInRegion4: 6
  },
  {
    name: "kite shield",
    armor: 13,
    stunChance: 3,
    rewardWhenHolderKilled: 3,
    costPenalty: 6,
    cooldownPenalty: 3,
    speedPenalty: 25,
    marketPrice: 100,
    specialEffect: "stun immunity",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 1,
    chanceOfferInRegion4: 2
  }
];

const chestArmorRows = [
  {
    name: "cloth mantle",
    armor: 0,
    dodgeChance: 10,
    rewardWhenHolderKilled: 0,
    costPenalty: 3,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 15,
    specialEffect: "",
    chanceOfferInRegion1: 14,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "cloth robes",
    armor: 1,
    dodgeChance: 5,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0.5,
    speedPenalty: 0,
    marketPrice: 7,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 8,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 4
  },
  {
    name: "padded armor",
    armor: 3,
    dodgeChance: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 2,
    cooldownPenalty: 1,
    speedPenalty: 5,
    marketPrice: 20,
    specialEffect: "",
    chanceOfferInRegion1: 16,
    chanceOfferInRegion2: 14,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 6
  },
  {
    name: "leather armor",
    armor: 5,
    dodgeChance: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 4,
    cooldownPenalty: 1,
    speedPenalty: 5,
    marketPrice: 30,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 12,
    chanceOfferInRegion3: 12,
    chanceOfferInRegion4: 8
  },
  {
    name: "studded leather armor",
    armor: 7,
    dodgeChance: 0,
    rewardWhenHolderKilled: 2,
    costPenalty: 5,
    cooldownPenalty: 1.5,
    speedPenalty: 5,
    marketPrice: 40,
    specialEffect: "",
    chanceOfferInRegion1: 3,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 10
  },
  {
    name: "chainmail",
    armor: 10,
    dodgeChance: 0,
    rewardWhenHolderKilled: 3,
    costPenalty: 7,
    cooldownPenalty: 2,
    speedPenalty: 8,
    marketPrice: 55,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 3,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 8
  },
  {
    name: "iron armor",
    armor: 9,
    dodgeChance: 0,
    rewardWhenHolderKilled: 4,
    costPenalty: 9,
    cooldownPenalty: 2,
    speedPenalty: 12,
    marketPrice: 65,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 5,
    chanceOfferInRegion4: 6
  },
  {
    name: "steel armor",
    armor: 13,
    dodgeChance: 0,
    rewardWhenHolderKilled: 5,
    costPenalty: 11,
    cooldownPenalty: 3,
    speedPenalty: 18,
    marketPrice: 80,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 2,
    chanceOfferInRegion4: 4
  }
];

const armsArmorRows = [
  {
    name: "cloth wraps",
    armor: 0,
    attackInterval: -0.2,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 5,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "leather gloves",
    armor: 2,
    attackInterval: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 2,
    cooldownPenalty: 0.8,
    speedPenalty: 0,
    marketPrice: 12,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 4
  },
  {
    name: "leather vambraces",
    armor: 1,
    attackInterval: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 0.5,
    speedPenalty: 0,
    marketPrice: 10,
    specialEffect: "",
    chanceOfferInRegion1: 12,
    chanceOfferInRegion2: 8,
    chanceOfferInRegion3: 4,
    chanceOfferInRegion4: 5
  },
  {
    name: "spiked leather vambraces",
    armor: 1,
    attackInterval: 0,
    rewardWhenHolderKilled: 2,
    costPenalty: 2,
    cooldownPenalty: 0.8,
    speedPenalty: 0,
    marketPrice: 21,
    specialEffect: "damages enemies in melee range for 1hp per second",
    chanceOfferInRegion1: 2,
    chanceOfferInRegion2: 4,
    chanceOfferInRegion3: 5,
    chanceOfferInRegion4: 5
  },
  {
    name: "iron bracers",
    armor: 3,
    attackInterval: 0,
    rewardWhenHolderKilled: 2,
    costPenalty: 2,
    cooldownPenalty: 1,
    speedPenalty: 2,
    marketPrice: 20,
    specialEffect: "",
    chanceOfferInRegion1: 2,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 8
  },
  {
    name: "iron gauntlet",
    armor: 5,
    attackInterval: 0,
    rewardWhenHolderKilled: 3,
    costPenalty: 3,
    cooldownPenalty: 1,
    speedPenalty: 3,
    marketPrice: 38,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 5,
    chanceOfferInRegion4: 6
  },
  {
    name: "steel gauntlet",
    armor: 7,
    attackInterval: 0,
    rewardWhenHolderKilled: 4,
    costPenalty: 4,
    cooldownPenalty: 1.2,
    speedPenalty: 5,
    marketPrice: 45,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 2,
    chanceOfferInRegion4: 4
  },
  {
    name: "hunter gloves",
    armor: 1,
    attackInterval: -0.3,
    rewardWhenHolderKilled: 1,
    costPenalty: 1,
    cooldownPenalty: 0.7,
    speedPenalty: 0,
    marketPrice: 35,
    specialEffect: "range of ranged attacks +20",
    chanceOfferInRegion1: 1,
    chanceOfferInRegion2: 3,
    chanceOfferInRegion3: 4,
    chanceOfferInRegion4: 4
  }
];

const legArmorRows = [
  {
    name: "sandals",
    armor: 0,
    speedBoost: 10,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 10,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "leather boots",
    armor: 1,
    speedBoost: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 1,
    cooldownPenalty: 0.2,
    speedPenalty: 0,
    marketPrice: 15,
    specialEffect: "",
    chanceOfferInRegion1: 10,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 4
  },
  {
    name: "iron boots",
    armor: 2,
    speedBoost: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 2,
    cooldownPenalty: 0.4,
    speedPenalty: 4,
    marketPrice: 22,
    specialEffect: "",
    chanceOfferInRegion1: 3,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 8
  },
  {
    name: "steel boots",
    armor: 5,
    speedBoost: 0,
    rewardWhenHolderKilled: 1,
    costPenalty: 3,
    cooldownPenalty: 1,
    speedPenalty: 6,
    marketPrice: 40,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 2,
    chanceOfferInRegion4: 4
  },
  {
    name: "felt boots",
    armor: 1,
    speedBoost: 10,
    rewardWhenHolderKilled: 2,
    costPenalty: 2,
    cooldownPenalty: 0.5,
    speedPenalty: 0,
    marketPrice: 35,
    specialEffect: "dodge chance +10%",
    chanceOfferInRegion1: 1,
    chanceOfferInRegion2: 3,
    chanceOfferInRegion3: 4,
    chanceOfferInRegion4: 4
  }
];

const headArmorRows = [
  {
    name: "cloth hood",
    armor: 0,
    rewardWhenHolderKilled: 0,
    costPenalty: 0,
    cooldownPenalty: 0,
    speedPenalty: 0,
    marketPrice: 10,
    specialEffect: "dodge chance +5%",
    chanceOfferInRegion1: 16,
    chanceOfferInRegion2: 6,
    chanceOfferInRegion3: 0,
    chanceOfferInRegion4: 0
  },
  {
    name: "leather cap",
    armor: 2,
    rewardWhenHolderKilled: 0,
    costPenalty: 1,
    cooldownPenalty: 0.2,
    speedPenalty: 0,
    marketPrice: 12,
    specialEffect: "",
    chanceOfferInRegion1: 12,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 6,
    chanceOfferInRegion4: 3
  },
  {
    name: "hide helmet",
    armor: 4,
    rewardWhenHolderKilled: 1,
    costPenalty: 1,
    cooldownPenalty: 0.4,
    speedPenalty: 0,
    marketPrice: 20,
    specialEffect: "",
    chanceOfferInRegion1: 8,
    chanceOfferInRegion2: 10,
    chanceOfferInRegion3: 10,
    chanceOfferInRegion4: 8
  },
  {
    name: "mail coif",
    armor: 5,
    rewardWhenHolderKilled: 2,
    costPenalty: 3,
    cooldownPenalty: 0.8,
    speedPenalty: 2,
    marketPrice: 30,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 3,
    chanceOfferInRegion3: 8,
    chanceOfferInRegion4: 8
  },
  {
    name: "kettle hat",
    armor: 6,
    rewardWhenHolderKilled: 2,
    costPenalty: 4,
    cooldownPenalty: 1,
    speedPenalty: 2,
    marketPrice: 45,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 2,
    chanceOfferInRegion3: 5,
    chanceOfferInRegion4: 6
  },
  {
    name: "barbute",
    armor: 9,
    rewardWhenHolderKilled: 3,
    costPenalty: 7,
    cooldownPenalty: 1.5,
    speedPenalty: 5,
    marketPrice: 55,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 1,
    chanceOfferInRegion4: 3
  },
  {
    name: "steel sallet",
    armor: 8,
    rewardWhenHolderKilled: 3,
    costPenalty: 5,
    cooldownPenalty: 1.3,
    speedPenalty: 3,
    marketPrice: 50,
    specialEffect: "",
    chanceOfferInRegion1: 0,
    chanceOfferInRegion2: 0,
    chanceOfferInRegion3: 2,
    chanceOfferInRegion4: 4
  }
];

// Item definitions are the source of truth for reward/market content, tooltips,
// starter loadouts, enemy auto-equipping, and derived combat stat modifiers.
// The live roster currently contains weapons plus defensive offhand shields, chest armor, arms gear, leg armor, and head armor.
export const itemDefinitions = [
  ...weaponRows.map((row) => ({
    ...createWeaponDefinition(row),
    iconUrl: createIconUrl(null)
  })),
  ...shieldRows.map((row) => ({
    ...createShieldDefinition(row),
    iconUrl: createIconUrl(null)
  })),
  ...chestArmorRows.map((row) => ({
    ...createChestArmorDefinition(row),
    iconUrl: createIconUrl(null)
  })),
  ...armsArmorRows.map((row) => ({
    ...createArmsArmorDefinition(row),
    iconUrl: createIconUrl(null)
  })),
  ...legArmorRows.map((row) => ({
    ...createLegArmorDefinition(row),
    iconUrl: createIconUrl(null)
  })),
  ...headArmorRows.map((row) => ({
    ...createHeadArmorDefinition(row),
    iconUrl: createIconUrl(null)
  }))
];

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

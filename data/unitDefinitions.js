// Player and enemy now share the same opening build foundations.
// Player slots persist those shared base ids directly, while the enemy keeps
// mirrored enemy-side definition ids so runtime maps can still distinguish
// factions cleanly without reintroducing rigid enemy archetypes.

export const LEGACY_PLAYER_UNIT_BASE_ID_MAP = {
  militia: "melee-base",
  archer: "ranged-base"
};

export const LEGACY_ENEMY_UNIT_DEFINITION_ID_MAP = {
  raider: "enemy-melee-base",
  slinger: "enemy-ranged-base",
  "melee-base": "enemy-melee-base",
  "ranged-base": "enemy-ranged-base"
};

const ENEMY_BASE_PRESENTATION = {
  "melee-base": {
    id: "enemy-melee-base",
    reward: 10,
    color: 0xff7d6b
  },
  "ranged-base": {
    id: "enemy-ranged-base",
    reward: 16,
    color: 0xffc2b8
  }
};

function getDefaultBuildRole(definition) {
  return definition.attackRange >= 80 ? "ranged-support" : "frontline";
}

export const playerUnitBaseDefinitions = [
  {
    // The player's frontline starts as a simple melee base and is later shaped by
    // attributes, weapon choice, other gear, unit passives, run bonuses, and camp upgrades.
    id: "melee-base",
    name: "Melee Base",
    faction: "player",
    definitionType: "player-base",
    defaultBuildRole: "frontline",
    aiTags: ["tempo"],
    cost: 18,
    reward: 5,
    cooldown: 1.4,
    maxHp: 35,
    moveSpeed: 65,
    attackDamage: 13,
    attackRange: 24,
    attackInterval: 0.8,
    color: 0x5dc6ff
  },
  {
    // The ranged base starts lighter and longer-ranged, but remains a build foundation
    // rather than a closed class. Gear and progression can still push it in new directions.
    id: "ranged-base",
    name: "Ranged Base",
    faction: "player",
    definitionType: "player-base",
    defaultBuildRole: "ranged-support",
    aiTags: ["poke"],
    cost: 25,
    reward: 5,
    cooldown: 2.2,
    maxHp: 25,
    moveSpeed: 40,
    attackDamage: 18,
    attackRange: 118,
    attackInterval: 1.5,
    color: 0xcbe9ff
  }
];

// Enemy regional build slots now start from the same underlying bases as the
// player. These mirrored definitions keep enemy-only ids so runtime maps and
// automation can still distinguish factions without needing duplicate battle code.
export const enemyUnitDefinitions = playerUnitBaseDefinitions.map((definition) => {
  const presentation = ENEMY_BASE_PRESENTATION[definition.id] ?? {};

  return {
    ...definition,
    id: presentation.id ?? `enemy-${definition.id}`,
    faction: "enemy",
    definitionType: "enemy-base",
    sharedBaseDefinitionId: definition.id,
    defaultBuildRole: definition.defaultBuildRole ?? getDefaultBuildRole(definition),
    reward: presentation.reward ?? definition.reward,
    color: presentation.color ?? definition.color
  };
});

export const unitDefinitions = [...playerUnitBaseDefinitions, ...enemyUnitDefinitions];

const playerUnitBaseDefinitionMap = new Map(
  playerUnitBaseDefinitions.map((definition) => [definition.id, definition])
);
const enemyUnitDefinitionMap = new Map(
  enemyUnitDefinitions.map((definition) => [definition.id, definition])
);

export function migrateLegacyPlayerUnitBaseId(unitId) {
  return LEGACY_PLAYER_UNIT_BASE_ID_MAP[unitId] ?? unitId ?? null;
}

export function migrateLegacyEnemyUnitDefinitionId(unitId) {
  return LEGACY_ENEMY_UNIT_DEFINITION_ID_MAP[unitId] ?? unitId ?? null;
}

export function getPlayerUnitBaseDefinition(unitBaseId) {
  return playerUnitBaseDefinitionMap.get(migrateLegacyPlayerUnitBaseId(unitBaseId)) ?? null;
}

export function getEnemyUnitDefinition(unitId) {
  return enemyUnitDefinitionMap.get(migrateLegacyEnemyUnitDefinitionId(unitId)) ?? null;
}

export function getEnemyUnitDefinitionIdForBase(unitBaseId) {
  const migratedBaseId = migrateLegacyPlayerUnitBaseId(unitBaseId);
  return (
    enemyUnitDefinitions.find((definition) => definition.sharedBaseDefinitionId === migratedBaseId)?.id ??
    null
  );
}

export function getEnemySharedBaseDefinitionId(unitId) {
  return getEnemyUnitDefinition(unitId)?.sharedBaseDefinitionId ?? migrateLegacyPlayerUnitBaseId(unitId);
}

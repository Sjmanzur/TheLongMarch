// Player and enemy now share the same opening build foundations.
// Player slots persist player-base ids directly, while enemy regional slots
// persist enemy definition ids that point back to those shared bases.

const ENEMY_BASE_PRESENTATION = {
  "melee-base": {
    id: "enemy-melee-base",
    reward: 7,
    color: 0xff7d6b
  },
  "ranged-base": {
    id: "enemy-ranged-base",
    reward: 9,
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
    cost: 15,
    reward: 3,
    cooldown: 1.5,
    maxHp: 30,
    moveSpeed: 42,
    attackDamage: 3,
    attackRange: 24,
    attackInterval: 1,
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
    cost: 20,
    reward: 3,
    cooldown: 2.1,
    maxHp: 20,
    moveSpeed: 25,
    attackDamage: 5,
    attackRange: 100,
    attackInterval: 1.4,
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

export function getPlayerUnitBaseDefinition(unitBaseId) {
  return playerUnitBaseDefinitionMap.get(unitBaseId ?? null) ?? null;
}

export function getEnemyUnitDefinition(unitId) {
  return enemyUnitDefinitionMap.get(unitId ?? null) ?? null;
}

export function getEnemyUnitDefinitionIdForBase(unitBaseId) {
  return (
    enemyUnitDefinitions.find((definition) => definition.sharedBaseDefinitionId === unitBaseId)?.id ??
    null
  );
}

export function getEnemySharedBaseDefinitionId(unitId) {
  return getEnemyUnitDefinition(unitId)?.sharedBaseDefinitionId ?? null;
}

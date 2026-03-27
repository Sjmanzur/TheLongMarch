import { rollRareKillGold } from "../../../data/campEconomy.js";

export function createSpawnSystem(scene, matchState, rules, unitDefinitions) {
  const definitionsById = new Map(unitDefinitions.map((definition) => [definition.id, definition]));
  const projectileThreshold = 80;
  const factionSpawnCounts = {
    player: 0,
    enemy: 0
  };

  function createHealthBar(x, y, fillColor) {
    const width = 30;
    const height = 5;
    const container = scene.add.container(x, y - 24);

    const background = scene.add.rectangle(0, 0, width, height, 0x140f0b, 0.7);
    background.setOrigin(0.5);
    background.setStrokeStyle(1, 0xe7d6af, 0.35);

    const fill = scene.add.rectangle(-(width / 2), 0, width - 2, height - 2, fillColor, 0.95);
    fill.setOrigin(0, 0.5);

    container.add([background, fill]);

    return { container, fill, width };
  }

  function createProjectileVisual(originX, originY, definition, faction) {
    const color = faction === "player" ? 0xe7d6af : 0xf3b5a7;
    const projectile = scene.add.circle(originX, originY - 8, 4, color, 0.95);
    projectile.setDepth(5);
    return {
      sprite: projectile,
      speed: 220 + definition.moveSpeed,
      faction
    };
  }

  function createRareBountyMarker(originX, originY) {
    const marker = scene.add.rectangle(originX, originY - 11, 18, 6, 0xe1c55f, 0.95);
    marker.setStrokeStyle(1, 0xfff0ad, 0.9);
    marker.setDepth(6);
    return marker;
  }

  function spawnUnitInstance(definition, requesterFaction, { skipCost = false, skipCooldown = false, bonusOffset = 0 } = {}) {
    const base = matchState.getBase(requesterFaction);
    const direction = requesterFaction === "player" ? 1 : -1;
    const spawnX = base.x + direction * (48 + bonusOffset);
    const sprite = scene.add.rectangle(spawnX, rules.laneY, 28, 28, definition.color);
    sprite.setStrokeStyle(2, 0xf5ead9, 0.55);
    const healthBar = createHealthBar(spawnX, rules.laneY, requesterFaction === "player" ? 0x87d37c : 0xd95f52);

    const unitState = matchState.createUnitState(definition, sprite);
    unitState.healthBar = healthBar;
    if (requesterFaction === "enemy") {
      unitState.rareKillGoldAmount = rollRareKillGold();
      if (unitState.rareKillGoldAmount > 0) {
        unitState.bountyMarker = createRareBountyMarker(spawnX, rules.laneY);
      }
    }
    matchState.addUnit(unitState);

    if (!skipCooldown) {
      matchState.setCooldown(requesterFaction, definition.id, definition.cooldown);
    }
    if (!skipCost) {
      matchState.spendResource(requesterFaction, definition.cost);
    }

    return unitState;
  }

  return {
    isRanged(definition) {
      return definition.attackRange >= projectileThreshold;
    },

    createProjectileVisual,

    trySpawn(unitId, requesterFaction) {
      if (matchState.isFinished()) {
        return false;
      }

      const definition = definitionsById.get(unitId);
      if (!definition || definition.faction !== requesterFaction) {
        return false;
      }

      if (matchState.getCooldown(requesterFaction, unitId) > 0) {
        return false;
      }

      if (!matchState.canAfford(requesterFaction, definition.cost)) {
        return false;
      }

      spawnUnitInstance(definition, requesterFaction);
      factionSpawnCounts[requesterFaction] += 1;

      const doubleSpawnEvery = matchState.getFactionBonuses(requesterFaction).doubleSpawnEvery ?? 0;
      if (doubleSpawnEvery > 0 && factionSpawnCounts[requesterFaction] % doubleSpawnEvery === 0) {
        spawnUnitInstance(definition, requesterFaction, {
          skipCost: true,
          skipCooldown: true,
          bonusOffset: 18
        });
      }

      return true;
    }
  };
}

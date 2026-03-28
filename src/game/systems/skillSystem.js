export function createSkillSystem(
  matchState,
  {
    playerSkillDefinitions = [],
    enemySkillDefinitions = [],
    startingCooldownRatio = 0
  } = {}
) {
  const definitionsByFaction = {
    player: new Map(playerSkillDefinitions.map((definition) => [definition.id, definition])),
    enemy: new Map(enemySkillDefinitions.map((definition) => [definition.id, definition]))
  };

  if (startingCooldownRatio > 0) {
    for (const [faction, definitions] of Object.entries({
      player: playerSkillDefinitions,
      enemy: enemySkillDefinitions
    })) {
      for (const definition of definitions) {
        matchState.setSkillCooldown(
          faction,
          definition.id,
          definition.cooldownSeconds * startingCooldownRatio
        );
      }
    }
  }

  function getFactionUnitColor(faction, definition) {
    const isRanged = (definition?.attackRange ?? 0) >= 80;
    if (faction === "player") {
      return isRanged ? 0xcbe9ff : 0x5dc6ff;
    }

    return isRanged ? 0xffc2b8 : 0xff7d6b;
  }

  function convertUnitsToFaction(faction, unitCount = 1) {
    const friendlyBase = matchState.getBase(faction);
    const hostileUnits = matchState
      .getUnits()
      .filter((unit) => unit.faction !== faction && unit.hp > 0 && !unit.isDying)
      .sort(
        (left, right) =>
          Math.abs(left.x - friendlyBase.x) - Math.abs(right.x - friendlyBase.x) ||
          left.hp - right.hp
      )
      .slice(0, Math.max(0, Math.floor(Number(unitCount) || 0)));

    if (!hostileUnits.length) {
      return false;
    }

    for (const unit of hostileUnits) {
      const definition = matchState.getDefinition(unit.definitionId);
      const nextColor = getFactionUnitColor(faction, definition);
      unit.faction = faction;
      unit.lastDamagedBy = null;
      unit.attackTimer = 0;
      unit.rareKillGoldAmount = 0;
      if (unit.bountyMarker) {
        unit.bountyMarker.destroy();
        unit.bountyMarker = null;
      }
      unit.sprite.fillColor = nextColor;
      unit.baseFillColor = nextColor;
      if (unit.healthBar?.fill) {
        unit.healthBar.fill.fillColor = faction === "player" ? 0x87d37c : 0xd95f52;
      }
    }

    return true;
  }

  return {
    tryUseSkill(skillId, faction) {
      if (matchState.isFinished()) {
        return false;
      }

      const definition = definitionsByFaction[faction]?.get(skillId);
      if (!definition) {
        return false;
      }

      if (matchState.getSkillCooldown(faction, skillId) > 0) {
        return false;
      }

      if (definition.type === "resource") {
        matchState.addResource(faction, definition.value, "skill");
      } else if (definition.type === "damage-all-enemies") {
        matchState.addUiEvent("war-drum", { faction });
        for (const unit of matchState.getUnits()) {
          if (unit.faction === faction || unit.hp <= 0 || unit.isDying) {
            continue;
          }

          unit.hp -= definition.value;
          unit.lastDamagedBy = faction;
        }
      } else if (definition.type === "stun-all-enemies") {
        matchState.addUiEvent("stun-flash", { faction });
        for (const unit of matchState.getUnits()) {
          if (unit.faction === faction || unit.hp <= 0 || unit.isDying) {
            continue;
          }

          matchState.setUnitStatus(unit, "stun", definition.durationSeconds);
        }
      } else if (definition.type === "heal-all-friendlies") {
        const affectedUnitIds = [];
        for (const unit of matchState.getUnits()) {
          if (unit.faction !== faction || unit.hp <= 0 || unit.isDying) {
            continue;
          }

          const nextHp = Math.min(unit.maxHp, unit.hp + definition.value);
          if (nextHp !== unit.hp) {
            unit.hp = nextHp;
            affectedUnitIds.push(unit.runtimeId);
          }
        }

        if (affectedUnitIds.length) {
          matchState.addUiEvent("heal-wave", { faction, unitIds: affectedUnitIds });
        }
      } else if (definition.type === "reset-cooldowns") {
        matchState.clearCooldowns(faction);
      } else if (definition.type === "cooldown-haste") {
        matchState.reduceCooldowns(faction, definition.value);
        matchState.setFactionEffect(faction, "cooldown-haste", {
          value: definition.value,
          durationSeconds: definition.durationSeconds
        });
      } else if (definition.type === "damage-boost") {
        matchState.setFactionEffect(faction, "damage-boost", {
          value: definition.value,
          durationSeconds: definition.durationSeconds
        });
      } else if (definition.type === "convert-enemy-units") {
        if (!convertUnitsToFaction(faction, definition.value)) {
          return false;
        }
      } else {
        return false;
      }

      matchState.setSkillCooldown(faction, skillId, definition.cooldownSeconds);
      return true;
    }
  };
}

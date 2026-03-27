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
      } else {
        return false;
      }

      matchState.setSkillCooldown(faction, skillId, definition.cooldownSeconds);
      return true;
    }
  };
}

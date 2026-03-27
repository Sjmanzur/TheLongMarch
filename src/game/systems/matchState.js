export function createMatchState({
  unitDefinitions,
  baseDefinitions,
  rules,
  factionBonuses = {},
  startingBaseHp = {},
  activeSkillDefinitions = [],
  playerSkillDefinitions = activeSkillDefinitions,
  enemySkillDefinitions = activeSkillDefinitions
}) {
  const definitionMap = new Map(unitDefinitions.map((definition) => [definition.id, definition]));
  const resources = {
    player: {
      current: rules.startingResource,
      max: rules.maxResource
    },
    enemy: {
      current: rules.enemyStartingResource,
      max: rules.enemyMaxResource
    }
  };

  const state = {
    units: [],
    projectiles: [],
    cooldowns: new Map(),
    factionEffects: {
      player: new Map(),
      enemy: new Map()
    },
    resourceEvents: [],
    uiEvents: [],
    incomeProgress: {
      player: 0,
      enemy: 0
    },
    nextResourceEventId: 1,
    nextUiEventId: 1,
    nextUnitId: 1,
    battleStats: {
      kills: {
        player: 0,
        enemy: 0
      },
      rareKillGold: {
        player: 0,
        enemy: 0
      }
    },
    elapsedTime: 0,
    isFinished: false,
    message: "",
    hud: null,
    bases: baseDefinitions.map((base) => ({
      ...base,
      maxHp:
        base.maxHp + (factionBonuses[base.faction]?.baseMaxHpBonus ?? 0),
      hp: Math.max(
        0,
        Math.min(
          base.maxHp + (factionBonuses[base.faction]?.baseMaxHpBonus ?? 0),
          Number(startingBaseHp[base.faction])
            || base.maxHp + (factionBonuses[base.faction]?.baseMaxHpBonus ?? 0)
        )
      )
    }))
  };

  return {
    getDefinition(unitId) {
      return definitionMap.get(unitId);
    },

    getUnits() {
      return state.units;
    },

    addUnit(unit) {
      state.units.push(unit);
    },

    addProjectile(projectile) {
      state.projectiles.push(projectile);
    },

    getProjectiles() {
      return state.projectiles;
    },

    removeFinishedProjectiles() {
      state.projectiles = state.projectiles.filter((projectile) => {
        if (projectile.isDone) {
          projectile.sprite.destroy();
          return false;
        }

        return true;
      });
    },

    removeDeadUnits() {
      state.units = state.units.filter((unit) => !unit.isRemoved);
    },

    getBase(faction) {
      return state.bases.find((base) => base.faction === faction);
    },

    getEnemyBase(faction) {
      return state.bases.find((base) => base.faction !== faction);
    },

    canAfford(faction, cost) {
      return resources[faction].current >= cost;
    },

    spendResource(faction, cost) {
      resources[faction].current -= cost;
      state.resourceEvents.push({
        id: state.nextResourceEventId++,
        faction,
        amount: -cost,
        source: "spend"
      });
    },

    addResource(faction, amount, source = "generic") {
      resources[faction].current = Math.min(resources[faction].max, resources[faction].current + amount);
      state.resourceEvents.push({
        id: state.nextResourceEventId++,
        faction,
        amount,
        source
      });
    },

    getResourceState(faction) {
      return resources[faction];
    },

    getFactionBonuses(faction) {
      return factionBonuses[faction] ?? {};
    },

    setIncomeProgress(faction, progress) {
      state.incomeProgress[faction] = progress;
    },

    addUiEvent(type, payload = {}) {
      state.uiEvents.push({
        id: state.nextUiEventId++,
        type,
        ...payload
      });
    },

    recordUnitKill(faction) {
      if (!state.battleStats.kills[faction] && state.battleStats.kills[faction] !== 0) {
        state.battleStats.kills[faction] = 0;
      }
      state.battleStats.kills[faction] += 1;
    },

    addRareKillGold(faction, amount) {
      const nextAmount = Math.max(0, Number(amount) || 0);
      if (nextAmount <= 0) {
        return;
      }

      if (
        !state.battleStats.rareKillGold[faction] &&
        state.battleStats.rareKillGold[faction] !== 0
      ) {
        state.battleStats.rareKillGold[faction] = 0;
      }
      state.battleStats.rareKillGold[faction] += nextAmount;
    },

    getBattleStats() {
      return {
        playerKills: state.battleStats.kills.player ?? 0,
        enemyKills: state.battleStats.kills.enemy ?? 0,
        playerRareKillGold: state.battleStats.rareKillGold.player ?? 0,
        enemyRareKillGold: state.battleStats.rareKillGold.enemy ?? 0
      };
    },

    getTime() {
      return state.elapsedTime;
    },

    advanceTime(deltaSeconds) {
      state.elapsedTime += deltaSeconds;

      for (const effects of Object.values(state.factionEffects)) {
        for (const [effectId, effect] of effects.entries()) {
          if (effect.expiresAt <= state.elapsedTime) {
            effects.delete(effectId);
          }
        }
      }

      for (const unit of state.units) {
        if (!unit.statusEffects) {
          continue;
        }

        for (const [statusId, effect] of Object.entries(unit.statusEffects)) {
          if (effect.expiresAt <= state.elapsedTime) {
            delete unit.statusEffects[statusId];
          }
        }
      }
    },

    setFactionEffect(faction, effectId, effect) {
      state.factionEffects[faction].set(effectId, {
        ...effect,
        expiresAt: state.elapsedTime + effect.durationSeconds
      });
    },

    getFactionEffect(faction, effectId) {
      return state.factionEffects[faction].get(effectId) ?? null;
    },

    hasFactionEffect(faction, effectId) {
      return state.factionEffects[faction].has(effectId);
    },

    clearCooldowns(faction) {
      for (const key of [...state.cooldowns.keys()]) {
        if (key.startsWith(`${faction}:`)) {
          state.cooldowns.delete(key);
        }
      }
    },

    reduceCooldowns(faction, amountSeconds) {
      for (const [key, timeLeft] of [...state.cooldowns.entries()]) {
        if (!key.startsWith(`${faction}:`)) {
          continue;
        }

        const nextValue = Math.max(0, timeLeft - amountSeconds);
        if (nextValue <= 0) {
          state.cooldowns.delete(key);
        } else {
          state.cooldowns.set(key, nextValue);
        }
      }
    },

    reduceSkillCooldowns(faction, amountSeconds) {
      for (const [key, timeLeft] of [...state.cooldowns.entries()]) {
        if (!key.startsWith(`${faction}:skill:`)) {
          continue;
        }

        const nextValue = Math.max(0, timeLeft - amountSeconds);
        if (nextValue <= 0) {
          state.cooldowns.delete(key);
        } else {
          state.cooldowns.set(key, nextValue);
        }
      }
    },

    setCooldown(faction, unitId, seconds) {
      const hasteEffect = this.getFactionEffect(faction, "cooldown-haste");
      const adjustedSeconds = Math.max(0, seconds - (hasteEffect?.value ?? 0));
      if (adjustedSeconds <= 0) {
        state.cooldowns.delete(`${faction}:${unitId}`);
        return;
      }

      state.cooldowns.set(`${faction}:${unitId}`, adjustedSeconds);
    },

    setSkillCooldown(faction, skillId, seconds) {
      const hasteEffect = this.getFactionEffect(faction, "cooldown-haste");
      const adjustedSeconds = Math.max(0, seconds - (hasteEffect?.value ?? 0));
      if (adjustedSeconds <= 0) {
        state.cooldowns.delete(`${faction}:skill:${skillId}`);
        return;
      }

      state.cooldowns.set(`${faction}:skill:${skillId}`, adjustedSeconds);
    },

    tickCooldowns(deltaSeconds) {
      for (const [unitId, timeLeft] of state.cooldowns.entries()) {
        const nextValue = Math.max(0, timeLeft - deltaSeconds);
        if (nextValue <= 0) {
          state.cooldowns.delete(unitId);
        } else {
          state.cooldowns.set(unitId, nextValue);
        }
      }
    },

    getCooldown(faction, unitId) {
      return state.cooldowns.get(`${faction}:${unitId}`) ?? 0;
    },

    getSkillCooldown(faction, skillId) {
      return state.cooldowns.get(`${faction}:skill:${skillId}`) ?? 0;
    },

    createUnitState(definition, sprite) {
      const passiveDefinitions = definition.passiveDefinitions ?? [];
      const ignoreFirstHitPassive = passiveDefinitions.find((passive) => passive.type === "iron-guard");
      return {
        runtimeId: state.nextUnitId++,
        definitionId: definition.id,
        faction: definition.faction,
        maxHp: definition.maxHp,
        hp: definition.maxHp,
        x: sprite.x,
        y: sprite.y,
        attackTimer: 0,
        lastDamagedBy: null,
        rareKillGoldAmount: 0,
        bountyMarker: null,
        statusEffects: {},
        isDying: false,
        isRemoved: false,
        sprite,
        baseScale: sprite.scaleX || 1,
        baseFillColor: sprite.fillColor ?? 0xffffff,
        baseAlpha: sprite.alpha ?? 1,
        marchStackCount: 1,
        passiveDefinitions,
        passiveState: {
          dashTimer: 0,
          regenRemainder: 0,
          attackCount: 0,
          ignoredHitsRemaining: ignoreFirstHitPassive?.charges ?? 0,
          proximityAuraTimers: {}
        }
      };
    },

    setUnitStatus(unit, statusId, durationSeconds, payload = {}) {
      if (!unit?.statusEffects || !statusId) {
        return;
      }

      const nextDurationSeconds = Math.max(0, Number(durationSeconds) || 0);
      const currentEffect = unit.statusEffects[statusId] ?? null;
      const nextEffect = {
        ...(currentEffect ?? {}),
        ...payload,
        expiresAt: state.elapsedTime + nextDurationSeconds,
        durationSeconds: nextDurationSeconds
      };

      if (statusId === "bleed") {
        nextEffect.damagePerSecond = Math.max(
          Number(currentEffect?.damagePerSecond) || 0,
          Number(payload.damagePerSecond) || 0
        );
      } else if (statusId === "burn") {
        nextEffect.damagePerStep = Math.max(
          Number(currentEffect?.damagePerStep) || 0,
          Number(payload.damagePerStep) || 0
        );
        const nextDistanceStep = Math.max(0, Number(payload.distanceStep) || 0);
        if (nextDistanceStep > 0) {
          nextEffect.distanceStep =
            currentEffect?.distanceStep && currentEffect.distanceStep > 0
              ? Math.min(currentEffect.distanceStep, nextDistanceStep)
              : nextDistanceStep;
        }
        nextEffect.progressDistance = Number(currentEffect?.progressDistance) || 0;
      } else if (statusId === "poison") {
        nextEffect.thresholdHp = Math.max(
          Number(currentEffect?.thresholdHp) || 0,
          Number(payload.thresholdHp) || 0
        );
      }

      unit.statusEffects[statusId] = nextEffect;
    },

    getUnitStatusEffect(unit, statusId) {
      return unit?.statusEffects?.[statusId] ?? null;
    },

    getUnitStatusRemaining(unit, statusId) {
      const effect = this.getUnitStatusEffect(unit, statusId);
      if (!effect) {
        return 0;
      }

      return Math.max(0, effect.expiresAt - state.elapsedTime);
    },

    finish(message, outcome = null) {
      state.isFinished = true;
      state.message = message;
      state.outcome = outcome;
    },

    isFinished() {
      return state.isFinished;
    },

    setHud(hud) {
      state.hud = hud;
    },

    refreshHud() {
      if (state.hud) {
        state.hud.render(this.getSnapshot());
      }
    },

    getSnapshot() {
      const playerResources = resources.player;
      const enemyResources = resources.enemy;
      const playerDefinitions = [...definitionMap.values()].filter((definition) => definition.faction === "player");
      const enemyDefinitions = [...definitionMap.values()].filter((definition) => definition.faction === "enemy");

      return {
        resource: playerResources.current,
        maxResource: playerResources.max,
        resourceTickAmount: rules.resourceTickAmount + (factionBonuses.player?.resourceTickAmountBonus ?? 0),
        resourceTickIntervalSeconds: Math.max(
          1,
          rules.resourceTickIntervalSeconds - (factionBonuses.player?.resourceTickIntervalReduction ?? 0)
        ),
        cooldowns: Object.fromEntries(
          [...state.cooldowns.entries()]
            .filter(([key]) => key.startsWith("player:"))
            .filter(([key]) => !key.startsWith("player:skill:"))
            .map(([key, value]) => [key.replace("player:", ""), value])
        ),
        enemyCooldowns: Object.fromEntries(
          [...state.cooldowns.entries()]
            .filter(([key]) => key.startsWith("enemy:"))
            .filter(([key]) => !key.startsWith("enemy:skill:"))
            .map(([key, value]) => [key.replace("enemy:", ""), value])
        ),
        skillCooldowns: Object.fromEntries(
          [...state.cooldowns.entries()]
            .filter(([key]) => key.startsWith("player:skill:"))
            .map(([key, value]) => [key.replace("player:skill:", ""), value])
        ),
        enemySkillCooldowns: Object.fromEntries(
          [...state.cooldowns.entries()]
            .filter(([key]) => key.startsWith("enemy:skill:"))
            .map(([key, value]) => [key.replace("enemy:skill:", ""), value])
        ),
        enemyResource: enemyResources.current,
        enemyMaxResource: enemyResources.max,
        incomeProgress: state.incomeProgress.player,
        enemyIncomeProgress: state.incomeProgress.enemy,
        bases: state.bases.map((base) => ({
          id: base.id,
          faction: base.faction,
          hp: Math.max(0, Math.ceil(base.hp)),
          maxHp: base.maxHp
        })),
        playerUnits: playerDefinitions,
        enemyUnits: enemyDefinitions,
        playerSkills: playerSkillDefinitions.slice(),
        enemySkills: enemySkillDefinitions.slice(),
        resourceEvents: state.resourceEvents.slice(),
        uiEvents: state.uiEvents.slice(),
        playerEffects: {
          cooldownHaste: this.hasFactionEffect("player", "cooldown-haste"),
          damageBoost: this.hasFactionEffect("player", "damage-boost")
        },
        enemyEffects: {
          cooldownHaste: this.hasFactionEffect("enemy", "cooldown-haste"),
          damageBoost: this.hasFactionEffect("enemy", "damage-boost")
        },
        battleStats: this.getBattleStats(),
        message: state.message,
        isFinished: state.isFinished,
        outcome: state.outcome ?? null
      };
    }
  };
}

function lerp(start, end, alpha) {
  return start + (end - start) * alpha;
}

function darkenColor(color, intensity = 0) {
  const clampedIntensity = Math.max(0, Math.min(1, intensity));
  const multiplier = 1 - clampedIntensity;
  const red = Math.round(((color >> 16) & 0xff) * multiplier);
  const green = Math.round(((color >> 8) & 0xff) * multiplier);
  const blue = Math.round((color & 0xff) * multiplier);
  return (red << 16) | (green << 8) | blue;
}

function findNearestEnemy(unit, units) {
  let nearest = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of units) {
    if (candidate.faction === unit.faction || candidate.hp <= 0) {
      continue;
    }

    const distance = Math.abs(candidate.x - unit.x);
    if (distance < nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  }

  return { nearest, nearestDistance };
}

function getUnitPassive(unit, type) {
  return unit.passiveDefinitions?.find((passive) => passive.type === type) ?? null;
}

export function createCombatSystem(matchState, rules, helpers = {}) {
  const {
    isRangedUnit = () => false,
    createProjectileVisual = null,
    playHurtEffect = null,
    playDeathEffect = null
  } = helpers;
  const baseAttackTimers = {
    player: 0,
    enemy: 0
  };

  function syncHealthBar(unit) {
    if (!unit.healthBar) {
      return;
    }

    const healthRatio = Math.max(0, unit.hp) / unit.maxHp;
    const fillWidth = Math.max(0, (unit.healthBar.width - 2) * healthRatio);
    unit.healthBar.container.x = unit.x;
    unit.healthBar.container.y = unit.y - 24;
    unit.healthBar.fill.width = fillWidth;
    unit.healthBar.container.setVisible(true);
  }

  function syncUnitDecorations(unit) {
    if (!unit?.bountyMarker || unit.isDying || unit.isRemoved) {
      return;
    }

    unit.bountyMarker.x = unit.x;
    unit.bountyMarker.y = unit.y - 11;
  }

  function getAttackSlowFactor(unit, units) {
    let slowFactor = 1;

    for (const candidate of units) {
      if (
        candidate.faction === unit.faction ||
        candidate.hp <= 0 ||
        candidate.isDying ||
        candidate.isRemoved
      ) {
        continue;
      }

      const auraPassive = getUnitPassive(candidate, "dulling-aura");
      if (!auraPassive) {
        continue;
      }

      const distance = Math.abs(candidate.x - unit.x);
      if (distance <= auraPassive.radius) {
        slowFactor = Math.max(slowFactor, auraPassive.slowFactor);
      }
    }

    return slowFactor;
  }

  function applyDamage(attacker, target, damage, attackStats = {}) {
    if (!target || target.hp <= 0 || target.isDying || target.isRemoved) {
      return false;
    }

    const attackerDefinition = attacker?.definitionId ? matchState.getDefinition(attacker.definitionId) : null;
    const targetDefinition = matchState.getDefinition(target.definitionId);
    if ((targetDefinition?.dodgeChance ?? 0) > 0 && Math.random() < targetDefinition.dodgeChance) {
      return false;
    }

    if ((target.passiveState?.ignoredHitsRemaining ?? 0) > 0) {
      target.passiveState.ignoredHitsRemaining -= 1;
      return false;
    }

    const effectiveArmor = Math.max(
      0,
      (targetDefinition?.armor ?? 0) - (attackStats.piercingDamage ?? attackerDefinition?.piercingDamage ?? 0)
    );
    const finalDamage = Math.max(0, damage - effectiveArmor);
    if (finalDamage <= 0) {
      return false;
    }

    target.hp -= finalDamage;
    target.lastDamagedBy = attacker.faction;
    if (playHurtEffect) {
      playHurtEffect(target);
    }
    return true;
  }

  function applyOnHitPassives(attacker, target, definition) {
    if (!target || target.hp <= 0 || target.isDying || target.isRemoved) {
      return;
    }

    let stunDuration = 0;
    if ((definition?.stunChance ?? 0) > 0 && Math.random() < definition.stunChance) {
      stunDuration = Math.max(stunDuration, definition.stunDurationSeconds ?? 1);
    }

    const comboPassive = !isRangedUnit(definition) ? getUnitPassive(attacker, "crushing-combo") : null;
    if (
      comboPassive &&
      (attacker.passiveState?.attackCount ?? 0) > 0 &&
      attacker.passiveState.attackCount % comboPassive.triggerEvery === 0
    ) {
      stunDuration = Math.max(stunDuration, comboPassive.durationSeconds);
    }

    if (stunDuration > 0) {
      matchState.setUnitStatus(target, "stun", stunDuration);
    }
  }

  function getExtraProjectileHits(unit) {
    const volleyPassive = getUnitPassive(unit, "twin-volley");
    if (!volleyPassive) {
      return 0;
    }

    if ((unit.passiveState?.attackCount ?? 0) % volleyPassive.triggerEvery !== 0) {
      return 0;
    }

    return volleyPassive.extraProjectiles ?? 0;
  }

  function updateUnitPassives(unit, definition, deltaSeconds, enemyBase, canAdvance) {
    const recoveryPassive = getUnitPassive(unit, "battle-recovery");
    const totalRegenPerSecond = (recoveryPassive?.hpPerSecond ?? 0) + (definition.regenPerSecond ?? 0);
    if (totalRegenPerSecond > 0 && unit.hp > 0 && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + totalRegenPerSecond * deltaSeconds);
    }

    const dashPassive = getUnitPassive(unit, "battle-dash");
    if (!dashPassive) {
      return;
    }

    unit.passiveState.dashTimer = Math.max(0, (unit.passiveState.dashTimer ?? 0) - deltaSeconds);
    if (!canAdvance || unit.passiveState.dashTimer > 0) {
      return;
    }

    const direction = unit.faction === "player" ? 1 : -1;
    const maxForwardX = unit.faction === "player" ? enemyBase.x - 46 : enemyBase.x + 46;
    const desiredX = unit.x + direction * dashPassive.distance;
    unit.x =
      direction > 0
        ? Math.min(desiredX, maxForwardX)
        : Math.max(desiredX, maxForwardX);
    unit.sprite.x = unit.x;
    unit.passiveState.dashTimer = dashPassive.intervalSeconds;
  }

  function spawnProjectile(attacker, targetX, targetY, definition) {
    if (!createProjectileVisual || !isRangedUnit(definition)) {
      return null;
    }

    return {
      ...createProjectileVisual(attacker.x, attacker.y, definition, attacker.faction),
      targetX,
      targetY: targetY - 8
    };
  }

  function spawnBaseProjectile(base, targetX, targetY) {
    if (!createProjectileVisual) {
      return null;
    }

    return {
      ...createProjectileVisual(base.x, rules.laneY, { moveSpeed: 0 }, base.faction),
      targetX,
      targetY: targetY - 8
    };
  }

  function updateProjectiles(deltaSeconds) {
    const projectiles = matchState.getProjectiles();

    for (const projectile of projectiles) {
      const dx = projectile.targetX - projectile.sprite.x;
      const dy = projectile.targetY - projectile.sprite.y;
      const distance = Math.hypot(dx, dy);
      const maxStep = projectile.speed * deltaSeconds;

      if (distance <= maxStep || distance === 0) {
        projectile.sprite.x = projectile.targetX;
        projectile.sprite.y = projectile.targetY;
        projectile.isDone = true;
        continue;
      }

      projectile.sprite.x += (dx / distance) * maxStep;
      projectile.sprite.y += (dy / distance) * maxStep;
    }

    matchState.removeFinishedProjectiles();
  }

  function getDamageMultiplier(faction) {
    const effect = matchState.getFactionEffect(faction, "damage-boost");
    return effect?.value ?? 1;
  }

  function getMarchStackCount(unit, units, intents, overlapDistance) {
    let count = 1;

    for (const candidate of units) {
      if (
        candidate.runtimeId === unit.runtimeId ||
        candidate.faction !== unit.faction ||
        candidate.hp <= 0 ||
        candidate.isDying ||
        candidate.isRemoved
      ) {
        continue;
      }

      const candidateIntent = intents.get(candidate.runtimeId);
      if (!candidateIntent?.canAdvance) {
        continue;
      }

      if (Math.abs(candidate.x - unit.x) <= overlapDistance) {
        count += 1;
      }
    }

    return count;
  }

  function syncUnitVisuals(unit, isStunned, hasDamageBoost, elapsedTime, marchStackCount = 1) {
    if (!unit?.sprite || unit.isDying || unit.isRemoved) {
      return;
    }

    const targetScale = unit.baseScale * (hasDamageBoost ? 1.15 : 1);
    const nextScale = lerp(unit.sprite.scaleX, targetScale, 0.14);
    unit.sprite.setScale(nextScale);
    unit.marchStackCount = Math.max(1, marchStackCount);

    const overlapIntensity = Math.min(1, Math.max(0, unit.marchStackCount - 1) * 0.24);
    const targetAlpha = Math.max(0.72, unit.baseAlpha - overlapIntensity * 0.18);
    const targetColor = darkenColor(unit.baseFillColor, overlapIntensity * 0.55);

    if (typeof unit.sprite.setFillStyle === "function") {
      unit.sprite.setFillStyle(targetColor, targetAlpha);
    } else {
      unit.sprite.fillColor = targetColor;
      unit.sprite.alpha = targetAlpha;
    }

    if (isStunned) {
      const blinkAlpha = Math.sin(elapsedTime * 16) > 0 ? targetAlpha * 0.35 : targetAlpha;
      unit.sprite.alpha = blinkAlpha;
    }
  }

  function updateBaseTurrets(units, deltaSeconds) {
    for (const faction of ["player", "enemy"]) {
      const bonuses = matchState.getFactionBonuses(faction);
      if (
        (bonuses.baseTurretDamage ?? 0) <= 0 ||
        (bonuses.baseTurretRange ?? 0) <= 0 ||
        (bonuses.baseTurretInterval ?? 0) <= 0
      ) {
        continue;
      }

      baseAttackTimers[faction] = Math.max(0, baseAttackTimers[faction] - deltaSeconds);
      if (baseAttackTimers[faction] > 0) {
        continue;
      }

      const base = matchState.getBase(faction);
      const target = units
        .filter(
          (unit) =>
            unit.faction !== faction &&
            unit.hp > 0 &&
            !unit.isDying &&
            !unit.isRemoved &&
            Math.abs(unit.x - base.x) <= bonuses.baseTurretRange
        )
        .sort((left, right) => Math.abs(left.x - base.x) - Math.abs(right.x - base.x))[0];

      if (!target) {
        continue;
      }

      applyDamage(
        { faction, definitionId: null },
        target,
        bonuses.baseTurretDamage,
        { piercingDamage: 0 }
      );

      const projectile = spawnBaseProjectile(base, target.x, target.y);
      if (projectile) {
        matchState.addProjectile(projectile);
      }

      baseAttackTimers[faction] = bonuses.baseTurretInterval;
    }
  }

  return {
    update(deltaSeconds) {
      if (matchState.isFinished()) {
        return;
      }

      const units = matchState.getUnits();
      const elapsedTime = matchState.getTime();
      const unitIntents = new Map();

      for (const unit of units) {
        if (unit.hp <= 0) {
          continue;
        }

        const definition = matchState.getDefinition(unit.definitionId);
        const enemyBase = matchState.getEnemyBase(unit.faction);
        const { nearest, nearestDistance } = findNearestEnemy(unit, units);
        const baseDistance = Math.abs(enemyBase.x - unit.x);
        const canHitUnit = nearest && nearestDistance <= definition.attackRange + rules.unitCollisionRange;
        const canHitBase = baseDistance <= definition.attackRange + rules.baseHitRange;

        unitIntents.set(unit.runtimeId, {
          definition,
          enemyBase,
          nearest,
          nearestDistance,
          canHitUnit,
          canHitBase,
          canAdvance: !canHitUnit && !canHitBase
        });
      }

      for (const unit of units) {
        if (unit.hp <= 0) {
          continue;
        }

        const intent = unitIntents.get(unit.runtimeId);
        if (!intent) {
          continue;
        }

        const { definition, enemyBase, nearest, nearestDistance, canHitUnit, canHitBase, canAdvance } = intent;
        const attackSlowFactor = getAttackSlowFactor(unit, units);
        unit.attackTimer = Math.max(0, unit.attackTimer - deltaSeconds / attackSlowFactor);
        const stunRemaining = matchState.getUnitStatusRemaining(unit, "stun");
        const isStunned = stunRemaining > 0;
        const hasDamageBoost = matchState.hasFactionEffect(unit.faction, "damage-boost");
        const marchStackCount = canAdvance
          ? getMarchStackCount(unit, units, unitIntents, rules.unitCollisionRange)
          : 1;
        syncUnitVisuals(unit, isStunned, hasDamageBoost, elapsedTime, marchStackCount);

        if (isStunned) {
          syncHealthBar(unit);
          continue;
        }

        const attackDamage = Math.round(definition.attackDamage * getDamageMultiplier(unit.faction));

        updateUnitPassives(unit, definition, deltaSeconds, enemyBase, canAdvance);

        if (canHitUnit) {
          if (unit.attackTimer <= 0) {
            unit.passiveState.attackCount = (unit.passiveState.attackCount ?? 0) + 1;
            const totalHits = 1 + (isRangedUnit(definition) ? getExtraProjectileHits(unit) : 0);
            for (let hitIndex = 0; hitIndex < totalHits; hitIndex += 1) {
              const hitLanded = applyDamage(unit, nearest, attackDamage);
              if (hitLanded) {
                applyOnHitPassives(unit, nearest, definition);
              }
            }
            unit.attackTimer = definition.attackInterval;
            for (let projectileIndex = 0; projectileIndex < totalHits; projectileIndex += 1) {
              const projectile = spawnProjectile(unit, nearest.x, nearest.y, definition);
              if (projectile) {
                projectile.sprite.x += projectileIndex * 4;
                matchState.addProjectile(projectile);
              }
            }
          }
        } else if (canHitBase) {
          if (unit.attackTimer <= 0) {
            unit.passiveState.attackCount = (unit.passiveState.attackCount ?? 0) + 1;
            const totalHits = 1 + (isRangedUnit(definition) ? getExtraProjectileHits(unit) : 0);
            enemyBase.hp -= attackDamage * totalHits;
            unit.attackTimer = definition.attackInterval;
            for (let projectileIndex = 0; projectileIndex < totalHits; projectileIndex += 1) {
              const projectile = spawnProjectile(unit, enemyBase.x, rules.laneY, definition);
              if (projectile) {
                projectile.sprite.x += projectileIndex * 4;
                matchState.addProjectile(projectile);
              }
            }
          }
        } else {
          const direction = unit.faction === "player" ? 1 : -1;
          unit.x += direction * definition.moveSpeed * deltaSeconds;
          unit.sprite.x = unit.x;
        }

        syncHealthBar(unit);
        syncUnitDecorations(unit);
      }

      updateBaseTurrets(units, deltaSeconds);

      for (const unit of units) {
        if (unit.hp <= 0 && !unit.isDying) {
          unit.isDying = true;
          const definition = matchState.getDefinition(unit.definitionId);
          if (unit.lastDamagedBy) {
            matchState.recordUnitKill(unit.lastDamagedBy);
            const factionBonuses = matchState.getFactionBonuses(unit.lastDamagedBy);
            matchState.addResource(
              unit.lastDamagedBy,
              definition.reward + (factionBonuses.killResourceBonus ?? 0)
            );
            if (unit.lastDamagedBy === "player" && unit.faction === "enemy" && (unit.rareKillGoldAmount ?? 0) > 0) {
              matchState.addRareKillGold("player", unit.rareKillGoldAmount);
            }
            if ((factionBonuses.activeSkillCooldownReductionPerKill ?? 0) > 0) {
              matchState.reduceSkillCooldowns(
                unit.lastDamagedBy,
                factionBonuses.activeSkillCooldownReductionPerKill
              );
            }
          }
          if (playDeathEffect) {
            playDeathEffect(unit, () => {
              if (unit.healthBar) {
                unit.healthBar.container.destroy();
              }
              if (unit.bountyMarker) {
                unit.bountyMarker.destroy();
              }
              if (unit.healOverlay) {
                unit.healOverlay.destroy();
                unit.healOverlay = null;
              }
              unit.sprite.destroy();
              unit.isRemoved = true;
            });
          } else {
            if (unit.healthBar) {
              unit.healthBar.container.destroy();
            }
            if (unit.bountyMarker) {
              unit.bountyMarker.destroy();
            }
            if (unit.healOverlay) {
              unit.healOverlay.destroy();
              unit.healOverlay = null;
            }
            unit.sprite.destroy();
            unit.isRemoved = true;
          }
        }
      }

      matchState.removeDeadUnits();
      updateProjectiles(deltaSeconds);

      const playerBase = matchState.getBase("player");
      const enemyBase = matchState.getBase("enemy");

      if (enemyBase.hp <= 0) {
        matchState.finish(rules.victoryText, "victory");
      } else if (playerBase.hp <= 0) {
        matchState.finish(rules.defeatText, "defeat");
      }
    }
  };
}

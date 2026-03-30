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

function blendColors(baseColor, overlayColor, alpha = 0.5) {
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  const baseRed = (baseColor >> 16) & 0xff;
  const baseGreen = (baseColor >> 8) & 0xff;
  const baseBlue = baseColor & 0xff;
  const overlayRed = (overlayColor >> 16) & 0xff;
  const overlayGreen = (overlayColor >> 8) & 0xff;
  const overlayBlue = overlayColor & 0xff;

  const red = Math.round(baseRed * (1 - clampedAlpha) + overlayRed * clampedAlpha);
  const green = Math.round(baseGreen * (1 - clampedAlpha) + overlayGreen * clampedAlpha);
  const blue = Math.round(baseBlue * (1 - clampedAlpha) + overlayBlue * clampedAlpha);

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

  function getVisibleStatusTint(unit) {
    if (matchState.getUnitStatusRemaining(unit, "burn") > 0) {
      return {
        fillColor: 0xff7e3d,
        strokeColor: 0xffbc7e,
        strength: 0.55
      };
    }

    if (matchState.getUnitStatusRemaining(unit, "poison") > 0) {
      return {
        fillColor: 0x79b84a,
        strokeColor: 0xb4ec82,
        strength: 0.45
      };
    }

    if (matchState.getUnitStatusRemaining(unit, "bleed") > 0) {
      return {
        fillColor: 0xb64747,
        strokeColor: 0xe99393,
        strength: 0.4
      };
    }

    return null;
  }

  function applyPoisonThreshold(unit) {
    if (!unit || unit.hp <= 0 || unit.isDying || unit.isRemoved) {
      return false;
    }

    const poisonEffect = matchState.getUnitStatusEffect(unit, "poison");
    if (!poisonEffect) {
      return false;
    }

    const thresholdHp = Math.max(0, Number(poisonEffect.thresholdHp) || 0);
    if (thresholdHp <= 0 || unit.hp > thresholdHp) {
      return false;
    }

    unit.hp = 0;
    return true;
  }

  function applyDamage(attacker, target, damage, attackStats = {}) {
    if (!target || target.hp <= 0 || target.isDying || target.isRemoved) {
      return false;
    }

    const attackerDefinition = attacker?.definitionId ? matchState.getDefinition(attacker.definitionId) : null;
    const targetDefinition = matchState.getDefinition(target.definitionId);
    if (
      !attackStats.ignoreDodge &&
      (targetDefinition?.dodgeChance ?? 0) > 0 &&
      Math.random() < targetDefinition.dodgeChance
    ) {
      return false;
    }

    if (!attackStats.ignoreGuard && (target.passiveState?.ignoredHitsRemaining ?? 0) > 0) {
      target.passiveState.ignoredHitsRemaining -= 1;
      return false;
    }

    const effectiveArmor = attackStats.ignoreArmor
      ? 0
      : Math.max(
          0,
          (targetDefinition?.armor ?? 0) -
            (attackStats.piercingDamage ?? attackerDefinition?.piercingDamage ?? 0)
        );
    const finalDamage = Math.max(0, damage - effectiveArmor);
    if (finalDamage <= 0) {
      return false;
    }

    target.hp -= finalDamage;
    target.lastDamagedBy = attacker?.faction ?? target.lastDamagedBy;
    applyPoisonThreshold(target);
    if (playHurtEffect && attackStats.showHurtEffect !== false) {
      playHurtEffect(target);
    }
    return true;
  }

  function rollAttackDamage(unit, definition, extraMultiplier = 1) {
    const minimumDamage = Math.max(
      1,
      Math.round((definition?.attackDamageMin ?? definition?.attackDamage ?? 1) * extraMultiplier)
    );
    const maximumDamage = Math.max(
      minimumDamage,
      Math.round((definition?.attackDamageMax ?? definition?.attackDamage ?? minimumDamage) * extraMultiplier)
    );
    const rolledDamage =
      minimumDamage + Math.floor(Math.random() * (maximumDamage - minimumDamage + 1));
    const isCritical =
      (definition?.criticalChance ?? 0) > 0 && Math.random() < (definition?.criticalChance ?? 0);

    return {
      isCritical,
      damage: Math.max(
        1,
        Math.round(
          rolledDamage *
            (isCritical ? Math.max(1, definition?.criticalDamageMultiplier ?? 1.5) : 1) *
            getDamageMultiplier(unit.faction)
        )
      )
    };
  }

  function applyStunStatus(target, durationSeconds) {
    if (!target || durationSeconds <= 0) {
      return;
    }

    const targetDefinition = matchState.getDefinition(target.definitionId);
    if (targetDefinition?.stunImmune) {
      return;
    }

    matchState.setUnitStatus(target, "stun", durationSeconds);
  }

  function applyStatusPayload(attacker, target, statusEffect) {
    if (!statusEffect?.id || statusEffect.chance <= 0) {
      return;
    }

    if (Math.random() >= statusEffect.chance) {
      return;
    }

    matchState.setUnitStatus(target, statusEffect.id, statusEffect.durationSeconds ?? 0, {
      sourceFaction: attacker?.faction ?? null,
      sourceDefinitionId: attacker?.definitionId ?? null,
      damagePerSecond: statusEffect.damagePerSecond ?? 0,
      damagePerStep: statusEffect.damagePerStep ?? 0,
      distanceStep: statusEffect.distanceStep ?? 0,
      thresholdHp: statusEffect.thresholdHp ?? 0
    });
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
      applyStunStatus(target, stunDuration);
    }

    for (const statusEffect of definition?.onHitStatuses ?? []) {
      applyStatusPayload(attacker, target, statusEffect);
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

  function getRepeatAttackCount(definition) {
    return Math.max(1, Number(definition?.repeatAttackCount) || 1);
  }

  function doesAttackAttemptHit(definition) {
    const hitChance = Math.max(0, Math.min(1, Number(definition?.repeatAttackHitChance) || 1));
    return Math.random() < hitChance;
  }

  function updateUnitPassives(unit, definition, deltaSeconds, enemyBase, canAdvance, units) {
    const recoveryPassive = getUnitPassive(unit, "battle-recovery");
    const totalRegenPerSecond = (recoveryPassive?.hpPerSecond ?? 0) + (definition.regenPerSecond ?? 0);
    if (totalRegenPerSecond > 0 && unit.hp > 0 && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + totalRegenPerSecond * deltaSeconds);
    }

    const dashPassive = getUnitPassive(unit, "battle-dash");
    if (!dashPassive) {
      return 0;
    }

    unit.passiveState.dashTimer = Math.max(0, (unit.passiveState.dashTimer ?? 0) - deltaSeconds);
    if (!canAdvance || unit.passiveState.dashTimer > 0) {
      return 0;
    }

    const direction = unit.faction === "player" ? 1 : -1;
    const maxForwardX = unit.faction === "player" ? enemyBase.x - 46 : enemyBase.x + 46;
    const previousX = unit.x;
    const desiredX = unit.x + direction * dashPassive.distance;
    unit.x =
      direction > 0
        ? Math.min(desiredX, maxForwardX)
        : Math.max(desiredX, maxForwardX);
    unit.sprite.x = unit.x;
    unit.passiveState.dashTimer = dashPassive.intervalSeconds;
    const movedDistance = Math.abs(unit.x - previousX);

    const slamTarget = Array.isArray(units)
      ? units
          .filter(
            (candidate) =>
              candidate.faction !== unit.faction &&
              candidate.hp > 0 &&
              !candidate.isDying &&
              !candidate.isRemoved &&
              Math.abs(candidate.x - unit.x) <= rules.unitCollisionRange + 6
          )
          .sort((left, right) => Math.abs(left.x - unit.x) - Math.abs(right.x - unit.x))[0] ?? null
      : null;

    if (slamTarget) {
      const slamRoll = rollAttackDamage(unit, definition, dashPassive.slamDamageMultiplier ?? 1.5);
      const hitLanded = applyDamage(unit, slamTarget, slamRoll.damage, {
        piercingDamage: definition?.piercingDamage ?? 0,
        ignoreDodge: true
      });
      unit.attackTimer = Math.max(unit.attackTimer, Math.max(0.35, definition.attackInterval ?? 0.35));

      if (hitLanded) {
        applyStunStatus(slamTarget, dashPassive.slamStunDurationSeconds ?? 1);
        applyOnHitPassives(unit, slamTarget, definition);
      }

      unit.x =
        direction > 0
          ? Math.min(unit.x, slamTarget.x - rules.unitCollisionRange)
          : Math.max(unit.x, slamTarget.x + rules.unitCollisionRange);
      unit.sprite.x = unit.x;
    }

    return movedDistance;
  }

  function updatePeriodicStatusEffects(unit, deltaSeconds) {
    const bleedEffect = matchState.getUnitStatusEffect(unit, "bleed");
    if (bleedEffect?.damagePerSecond) {
      bleedEffect.tickTimer = (bleedEffect.tickTimer ?? 0) + deltaSeconds;
      while (bleedEffect.tickTimer >= 1) {
        applyDamage(
          {
            faction: bleedEffect.sourceFaction,
            definitionId: bleedEffect.sourceDefinitionId
          },
          unit,
          bleedEffect.damagePerSecond,
          {
            ignoreArmor: true,
            ignoreDodge: true,
            ignoreGuard: true
          }
        );
        bleedEffect.tickTimer -= 1;
        if (unit.hp <= 0 || unit.isDying || unit.isRemoved) {
          return;
        }
      }
    }

    applyPoisonThreshold(unit);
  }

  function applyBurnMovement(unit, movedDistance) {
    if (!movedDistance || movedDistance <= 0) {
      return;
    }

    const burnEffect = matchState.getUnitStatusEffect(unit, "burn");
    if (!burnEffect?.damagePerStep || !burnEffect?.distanceStep) {
      return;
    }

    burnEffect.progressDistance = (burnEffect.progressDistance ?? 0) + movedDistance;
    while (burnEffect.progressDistance >= burnEffect.distanceStep) {
      applyDamage(
        {
          faction: burnEffect.sourceFaction,
          definitionId: burnEffect.sourceDefinitionId
        },
        unit,
        burnEffect.damagePerStep,
          {
            ignoreArmor: true,
            ignoreDodge: true,
            ignoreGuard: true
          }
        );
      burnEffect.progressDistance -= burnEffect.distanceStep;
      if (unit.hp <= 0 || unit.isDying || unit.isRemoved) {
        return;
      }
    }
  }

  function updateProximityDamageAuras(unit, definition, units, deltaSeconds) {
    if (!Array.isArray(definition?.proximityDamageAuras) || !definition.proximityDamageAuras.length) {
      return;
    }

    unit.passiveState.proximityAuraTimers = unit.passiveState.proximityAuraTimers ?? {};

    definition.proximityDamageAuras.forEach((aura, auraIndex) => {
      const timerKey = `proximity-${auraIndex}`;
      const currentTimer = Math.max(0, (unit.passiveState.proximityAuraTimers[timerKey] ?? 0) - deltaSeconds);
      unit.passiveState.proximityAuraTimers[timerKey] = currentTimer;
      if (currentTimer > 0) {
        return;
      }

      const targets = units.filter(
        (candidate) =>
          candidate.faction !== unit.faction &&
          candidate.hp > 0 &&
          !candidate.isDying &&
          !candidate.isRemoved &&
          Math.abs(candidate.x - unit.x) <= aura.radius
      );

      if (!targets.length) {
        unit.passiveState.proximityAuraTimers[timerKey] = 0;
        return;
      }

      for (const target of targets) {
        applyDamage(
          {
            faction: unit.faction,
            definitionId: unit.definitionId
          },
          target,
          aura.damage,
          {
            ignoreDodge: true,
            ignoreGuard: true
          }
        );
      }

      unit.passiveState.proximityAuraTimers[timerKey] = aura.intervalSeconds;
    });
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

  function getNearbyAllyAttackIntervalBonus(unit, units) {
    let totalBonus = 0;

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

      const candidateDefinition = matchState.getDefinition(candidate.definitionId);
      for (const aura of candidateDefinition?.allyAttackIntervalAuras ?? []) {
        if (Math.abs(candidate.x - unit.x) <= aura.radius) {
          totalBonus += aura.attackIntervalOffset ?? 0;
        }
      }
    }

    return totalBonus;
  }

  function getAttackTargets(unit, primaryTarget, units, definition) {
    if (!primaryTarget) {
      return [];
    }

    const maxAttackTargets = Math.max(1, Number(definition?.maxAttackTargets) || 1);
    const attackSplashRadius = Math.max(0, Number(definition?.attackSplashRadius) || 0);
    const targets = [primaryTarget];

    if (maxAttackTargets > 1 && attackSplashRadius > 0) {
      const splashTargets = units
        .filter(
          (candidate) =>
            candidate.runtimeId !== primaryTarget.runtimeId &&
            candidate.faction !== unit.faction &&
            candidate.hp > 0 &&
            !candidate.isDying &&
            !candidate.isRemoved &&
            Math.abs(candidate.x - unit.x) <= definition.attackRange + rules.unitCollisionRange &&
            Math.abs(candidate.x - primaryTarget.x) <= attackSplashRadius
        )
        .sort((left, right) => {
          const leftPrimaryDistance = Math.abs(left.x - primaryTarget.x);
          const rightPrimaryDistance = Math.abs(right.x - primaryTarget.x);
          if (leftPrimaryDistance !== rightPrimaryDistance) {
            return leftPrimaryDistance - rightPrimaryDistance;
          }

          return Math.abs(left.x - unit.x) - Math.abs(right.x - unit.x);
        });

      for (const candidate of splashTargets) {
        targets.push(candidate);
        if (targets.length >= maxAttackTargets) {
          break;
        }
      }
    }

    const linePierceTargets = Math.max(0, Number(definition?.linePierceTargets) || 0);
    if (linePierceTargets > 0) {
      const direction = unit.faction === "player" ? 1 : -1;
      const piercedTargets = units
        .filter(
          (candidate) =>
            candidate.runtimeId !== primaryTarget.runtimeId &&
            candidate.faction !== unit.faction &&
            candidate.hp > 0 &&
            !candidate.isDying &&
            !candidate.isRemoved &&
            Math.abs(candidate.x - unit.x) <= definition.attackRange + rules.unitCollisionRange &&
            (direction > 0 ? candidate.x > primaryTarget.x : candidate.x < primaryTarget.x)
        )
        .sort((left, right) => (direction > 0 ? left.x - right.x : right.x - left.x))
        .slice(0, linePierceTargets);

      for (const candidate of piercedTargets) {
        if (!targets.some((target) => target.runtimeId === candidate.runtimeId)) {
          targets.push(candidate);
        }
      }
    }

    return targets;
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
    let targetColor = darkenColor(unit.baseFillColor, overlapIntensity * 0.55);
    let targetStrokeColor = 0xf5ead9;
    const statusTint = getVisibleStatusTint(unit);
    if (statusTint) {
      targetColor = blendColors(targetColor, statusTint.fillColor, statusTint.strength);
      targetStrokeColor = blendColors(targetStrokeColor, statusTint.strokeColor, 0.65);
    }

    if (typeof unit.sprite.setFillStyle === "function") {
      unit.sprite.setFillStyle(targetColor, targetAlpha);
    } else {
      unit.sprite.fillColor = targetColor;
      unit.sprite.alpha = targetAlpha;
    }
    if (typeof unit.sprite.setStrokeStyle === "function") {
      unit.sprite.setStrokeStyle(2, targetStrokeColor, 0.7);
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
        const nearbyAllyAttackIntervalBonus = getNearbyAllyAttackIntervalBonus(unit, units);
        const effectiveAttackInterval = Math.max(
          0.35,
          (definition.attackInterval ?? 0.35) - nearbyAllyAttackIntervalBonus
        );
        unit.attackTimer = Math.max(0, unit.attackTimer - deltaSeconds / attackSlowFactor);
        const stunRemaining = matchState.getUnitStatusRemaining(unit, "stun");
        const isStunned = stunRemaining > 0;
        const hasDamageBoost = matchState.hasFactionEffect(unit.faction, "damage-boost");
        const marchStackCount = canAdvance
          ? getMarchStackCount(unit, units, unitIntents, rules.unitCollisionRange)
          : 1;
        syncUnitVisuals(unit, isStunned, hasDamageBoost, elapsedTime, marchStackCount);
        updatePeriodicStatusEffects(unit, deltaSeconds);
        updateProximityDamageAuras(unit, definition, units, deltaSeconds);

        if (unit.hp <= 0 || unit.isDying || unit.isRemoved) {
          syncHealthBar(unit);
          continue;
        }

        if (isStunned) {
          syncHealthBar(unit);
          continue;
        }

        const passiveMovementDistance = updateUnitPassives(
          unit,
          definition,
          deltaSeconds,
          enemyBase,
          canAdvance,
          units
        );
        applyBurnMovement(unit, passiveMovementDistance);

        if (canHitUnit) {
          if (unit.attackTimer <= 0) {
            unit.passiveState.attackCount = (unit.passiveState.attackCount ?? 0) + 1;
            const extraProjectileHits = isRangedUnit(definition) ? getExtraProjectileHits(unit) : 0;
            const attackTargets = getAttackTargets(unit, nearest, units, definition);
            const primaryTarget = attackTargets[0] ?? null;
            const secondaryTargets = attackTargets.slice(1);
            const repeatAttackCount = getRepeatAttackCount(definition);
            const primaryHitCount = primaryTarget ? (1 + extraProjectileHits) * repeatAttackCount : 0;

            for (let hitIndex = 0; hitIndex < primaryHitCount; hitIndex += 1) {
              if (!doesAttackAttemptHit(definition)) {
                continue;
              }
              const attackRoll = rollAttackDamage(unit, definition);
              const hitLanded = applyDamage(unit, primaryTarget, attackRoll.damage);
              if (hitLanded) {
                applyOnHitPassives(unit, primaryTarget, definition);
              }
            }

            for (const target of secondaryTargets) {
              for (let hitIndex = 0; hitIndex < repeatAttackCount; hitIndex += 1) {
                if (!doesAttackAttemptHit(definition)) {
                  continue;
                }
                const attackRoll = rollAttackDamage(unit, definition);
                const hitLanded = applyDamage(unit, target, attackRoll.damage);
                if (hitLanded) {
                  applyOnHitPassives(unit, target, definition);
                }
              }
            }

            unit.attackTimer = effectiveAttackInterval;
            for (let projectileIndex = 0; projectileIndex < primaryHitCount; projectileIndex += 1) {
              const projectile = spawnProjectile(unit, primaryTarget.x, primaryTarget.y, definition);
              if (projectile) {
                projectile.sprite.x += projectileIndex * 4;
                matchState.addProjectile(projectile);
              }
            }

            for (const target of secondaryTargets) {
              const projectile = spawnProjectile(unit, target.x, target.y, definition);
              if (projectile) {
                matchState.addProjectile(projectile);
              }
            }
          }
        } else if (canHitBase) {
          if (unit.attackTimer <= 0) {
            unit.passiveState.attackCount = (unit.passiveState.attackCount ?? 0) + 1;
            const totalHits =
              (1 + (isRangedUnit(definition) ? getExtraProjectileHits(unit) : 0)) *
              getRepeatAttackCount(definition);
            let totalDamage = 0;
            for (let hitIndex = 0; hitIndex < totalHits; hitIndex += 1) {
              if (!doesAttackAttemptHit(definition)) {
                continue;
              }
              totalDamage += rollAttackDamage(unit, definition).damage;
            }
            enemyBase.hp -= totalDamage;
            unit.attackTimer = effectiveAttackInterval;
            for (let projectileIndex = 0; projectileIndex < totalHits; projectileIndex += 1) {
              const projectile = spawnProjectile(unit, enemyBase.x, rules.laneY, definition);
              if (projectile) {
                projectile.sprite.x += projectileIndex * 4;
                matchState.addProjectile(projectile);
              }
            }
          }
        } else {
          const previousX = unit.x;
          const direction = unit.faction === "player" ? 1 : -1;
          unit.x += direction * definition.moveSpeed * deltaSeconds;
          unit.sprite.x = unit.x;
          applyBurnMovement(unit, Math.abs(unit.x - previousX));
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

import Phaser from "phaser";
import {
  enemyUnitDefinitions,
  getPlayerUnitBaseDefinition,
  playerUnitBaseDefinitions
} from "../../../data/unitDefinitions.js";
import { baseDefinitions } from "../../../data/baseDefinitions.js";
import { matchRules } from "../../../data/matchRules.js";
import { aiSpawnProfile } from "../../../data/aiProfile.js";
import { getEnemyAiProfile } from "../../../data/enemyAiProfiles.js";
import { resolveActiveSkillDefinition } from "../../../data/runUpgrades.js";
import { createMatchState } from "../systems/matchState.js";
import { createEconomySystem } from "../systems/economySystem.js";
import { createSpawnSystem } from "../systems/spawnSystem.js";
import { createCombatSystem } from "../systems/combatSystem.js";
import { createAISystem } from "../systems/aiSystem.js";
import { createSkillSystem } from "../systems/skillSystem.js";
import {
  analyzeEnemyBattleAction,
  createEnemyPlanningContext
} from "../../enemyAi.js";
import { buildEnemyBattleRoster } from "../../enemyBattleRoster.js";
import { applyFactionBonusesToDefinition } from "../../factionBonuses.js";
import {
  deriveUnitDefinition
} from "../../slotAttributes.js";
import {
  createBattleReplayRecorder,
  runBattleBatchSimulation
} from "../../battleAnalysis.js";
import { saveBattleReports } from "../../battleReportClient.js";

function getPlayerSlotDefinitionId(slot) {
  return slot?.unitId ?? null;
}

export class BattleScene extends Phaser.Scene {
  constructor(hud, callbacks = {}) {
    super("battle");
    this.hud = hud;
    this.callbacks = callbacks;
    this.isPausedState = false;
    this.outcomeReported = false;
  }

  create() {
    this.isPausedState = false;
    this.outcomeReported = false;
    this.seenBattleUiEvents = new Set();
    this.lastBatchSimulationReport = null;
    const selectedPlayerUnitSlots = this.callbacks.playerUnitSlots?.length
      ? this.callbacks.playerUnitSlots
      : playerUnitBaseDefinitions.map((unitBase, index) => ({
          slotId: `unit-slot-${index + 1}`,
          displayName: `Unit ${index + 1}`,
          unitId: unitBase.id
        }));
    const fullPlayerUnitSlotMeta = this.callbacks.playerUnitSlotMeta?.length
      ? this.callbacks.playerUnitSlotMeta
      : selectedPlayerUnitSlots;
    const fullPlayerSkillSlots = this.callbacks.playerSkillSlots?.length
      ? this.callbacks.playerSkillSlots
      : [resolveActiveSkillDefinition("gold-windfall", 1), resolveActiveSkillDefinition("war-drum", 1)].map((skill, index) => ({
          slotId: `skill-slot-${index + 1}`,
          isUnlocked: index === 0,
          equippedSkillId: index === 0 ? skill?.id ?? null : null,
          definition: index === 0 ? skill : null
        }));

    this.playerUnitDefinitions = selectedPlayerUnitSlots
      .map((slot) => {
        const definition = getPlayerUnitBaseDefinition(getPlayerSlotDefinitionId(slot));
        if (!definition) {
          return null;
        }

        const derivedDefinition = deriveUnitDefinition(definition, slot);
        return {
          ...applyFactionBonusesToDefinition(
            derivedDefinition,
            this.callbacks.factionBonuses?.player
          ),
          name: slot.displayName,
          slotId: slot.slotId,
          sourceDefinitionId: definition.id
        };
      })
      .filter(Boolean);
    this.enemyRun = this.callbacks.enemyRun ?? null;
    this.enemyAiProfile = getEnemyAiProfile(this.enemyRun?.profileId);
    this.enemyPlanningContext = createEnemyPlanningContext({
      playerDefinitions: this.playerUnitDefinitions
    });
    const sourceProgressionSlots = fullPlayerUnitSlotMeta.filter(
      (slot) => slot.isUnlocked && getPlayerSlotDefinitionId(slot)
    );
    const enemyBuildSlots = this.callbacks.enemyUnitSlots?.length
      ? this.callbacks.enemyUnitSlots
      : enemyUnitDefinitions.map((unit, index) => ({
          slotId: `enemy-unit-slot-${index + 1}`,
          displayName: `Enemy ${index + 1}`,
          unitId: unit.id,
          equipment: {}
        }));
    // Enemy build slots now mirror the same shared opening bases as the player,
    // but battle still gives each enemy slot its own runtime id and cooldown identity.
    this.enemyUnitDefinitions = buildEnemyBattleRoster({
      enemyBuildSlots,
      sourceProgressionSlots,
      enemyRun: this.enemyRun,
      planningContext: this.enemyPlanningContext,
      enemyFactionBonuses: this.callbacks.factionBonuses?.enemy
    });
    this.unitDefinitions = [...this.playerUnitDefinitions, ...this.enemyUnitDefinitions];
    this.baseDefinitions = baseDefinitions;
    this.rules = this.callbacks.matchRules ?? matchRules;
    this.aiProfile = aiSpawnProfile;
    this.factionBonuses = this.callbacks.factionBonuses ?? {
      player: {},
      enemy: {}
    };
    this.playerSkillDefinitions = this.callbacks.playerSkillDefinitions ?? [];
    this.enemySkillDefinitions = this.callbacks.enemySkillDefinitions ?? [];
    this.enemyPassiveDefinitions = this.callbacks.enemyPassiveDefinitions ?? [];
    this.playerUnitSlotMeta = fullPlayerUnitSlotMeta.map((slot) => {
      const definition = getPlayerUnitBaseDefinition(getPlayerSlotDefinitionId(slot));

      return {
        ...slot,
        definition: definition
          ? {
              ...applyFactionBonusesToDefinition(
                deriveUnitDefinition(definition, slot),
                this.factionBonuses.player
              ),
              name: slot.displayName,
              slotId: slot.slotId,
              sourceDefinitionId: definition.id
            }
          : null
      };
    });
    this.playerSkillSlotMeta = fullPlayerSkillSlots.map((slot) => ({ ...slot }));

    this.matchState = createMatchState({
      unitDefinitions: this.unitDefinitions,
      baseDefinitions: this.baseDefinitions,
      rules: this.rules,
      factionBonuses: this.factionBonuses,
      startingBaseHp: this.callbacks.startingBaseHp ?? {},
      activeSkillDefinitions: [...this.playerSkillDefinitions, ...this.enemySkillDefinitions],
      playerSkillDefinitions: this.playerSkillDefinitions,
      enemySkillDefinitions: this.enemySkillDefinitions
    });
    this.replayRecorder = createBattleReplayRecorder({
      battleContext: this.callbacks.battleReportContext ?? null,
      enemyProfileId: this.enemyRun?.profileId,
      enemyRun: this.enemyRun ? { ...this.enemyRun } : null,
      enemyRegionalState: this.callbacks.enemyRegionalState ?? null,
      matchRules: {
        missionStage: this.callbacks.battleReportContext?.missionStage ?? null,
        startingResource: this.rules?.startingResource ?? null,
        maxResource: this.rules?.maxResource ?? null,
        resourceTickAmount: this.rules?.resourceTickAmount ?? null,
        resourceTickInterval: this.rules?.resourceTickInterval ?? null,
        startingSkillCooldownRatio: this.rules?.startingSkillCooldownRatio ?? null
      },
      factionBonuses: this.factionBonuses,
      playerUnitDefinitions: this.playerUnitDefinitions,
      enemyUnitDefinitions: this.enemyUnitDefinitions,
      playerSkillDefinitions: this.playerSkillDefinitions,
      enemySkillDefinitions: this.enemySkillDefinitions
    });
    this.replayRecorder.recordFrame(this.matchState, true);

    this.drawBackdrop();

    this.economy = createEconomySystem(this.matchState, this.rules);
    this.spawnSystem = createSpawnSystem(this, this.matchState, this.rules, this.unitDefinitions);
    this.skillSystem = createSkillSystem(this.matchState, {
      playerSkillDefinitions: this.playerSkillDefinitions,
      enemySkillDefinitions: this.enemySkillDefinitions,
      startingCooldownRatio: this.rules.startingSkillCooldownRatio ?? 0
    });
    this.combatSystem = createCombatSystem(this.matchState, this.rules, {
      isRangedUnit: (definition) => this.spawnSystem.isRanged(definition),
      createProjectileVisual: (x, y, definition, faction) =>
        this.spawnSystem.createProjectileVisual(x, y, definition, faction),
      playHurtEffect: (unit) => this.playHurtEffect(unit),
      playDeathEffect: (unit, onComplete) => this.playDeathEffect(unit, onComplete),
      playHealEffect: (unit) => this.playHealEffect(unit)
    });
    this.aiSystem = createAISystem(
      this.matchState,
      this.aiProfile,
      this.unitDefinitions,
      (unitId) => this.spawnSystem.trySpawn(unitId, "enemy"),
      (skillId, faction) => this.skillSystem.tryUseSkill(skillId, faction),
      this.enemySkillDefinitions,
      this.rules,
      {
        spawnableUnitIds: this.enemyUnitDefinitions.map((definition) => definition.id),
        chooseAction: () =>
          analyzeEnemyBattleAction(
            this.matchState,
            this.enemyUnitDefinitions,
            this.enemySkillDefinitions,
            this.enemyRun?.profileId
          ),
        onDecision: (entry) => {
          this.replayRecorder?.recordAiDecision(entry);
        }
      }
    );

    this.registerKeyboardShortcuts();

    this.hud.bind({
      getSnapshot: () => this.getHudSnapshot(),
      onSpawn: (unitId) => this.spawnSystem.trySpawn(unitId, "player"),
      onSkill: (skillId) => this.skillSystem.tryUseSkill(skillId, "player"),
      onRestartRun: () => this.callbacks.onRestartRun?.(),
      onPauseToggle: () => this.togglePause(),
      onBackToCamp: () => this.callbacks.onBackToCamp?.(),
      onExitToMainMenu: () => this.callbacks.onExitToMainMenu?.(),
      onResetToMainMenu: () => this.callbacks.onResetToMainMenu?.(),
      onDebugWin: () => this.forceOutcome("victory"),
      onDebugLose: () => this.forceOutcome("defeat"),
      onDebugCullEnemies: () => this.killAllEnemyUnits(),
      onDebugRunBatchSimulation: () => this.runBatchSimulationReport(),
      onDebugVisibilityChange: (isVisible) => this.handleDebugVisibilityChange(isVisible),
      unitSlots: this.playerUnitSlotMeta,
      skillSlots: this.playerSkillSlotMeta,
      enemyPassives: this.enemyPassiveDefinitions,
      enemyAiProfile: this.enemyAiProfile
    });
    this.renderHud();
  }

  update(_time, deltaMs) {
    if (this.isPausedState) {
      return;
    }

    const deltaSeconds = deltaMs / 1000;

    this.economy.update(deltaSeconds);
    this.aiSystem.update(deltaMs);
    this.combatSystem.update(deltaSeconds);
    this.updateBattlefieldEffects();
    this.replayRecorder?.recordFrame(this.matchState);
    this.reportOutcomeIfNeeded();
    this.renderHud();
  }

  getHudSnapshot() {
    return {
      ...this.matchState.getSnapshot(),
      isPaused: this.isPausedState,
      debugMenuOpen: this.hud.isDebugVisible?.() ?? false,
      enemyRegionalState: this.callbacks.enemyRegionalState ?? null,
      enemyAiDecisions: this.replayRecorder?.getRecentDecisions?.() ?? [],
      aiSimulationReport: this.lastBatchSimulationReport ?? null
    };
  }

  handleDebugVisibilityChange(isVisible) {
    if (this.matchState?.isFinished()) {
      return;
    }

    this.isPausedState = Boolean(isVisible);
    this.renderHud();
  }

  toggleDebugMenu(forceVisible = null) {
    const nextVisible =
      forceVisible === null ? !(this.hud.isDebugVisible?.() ?? false) : Boolean(forceVisible);
    this.hud.toggleDebug(nextVisible);
  }

  togglePause(forceState = null) {
    if (!this.matchState || this.matchState.isFinished()) {
      return;
    }

    if ((this.hud.isDebugVisible?.() ?? false) && forceState !== true) {
      this.hud.toggleDebug(false);
      if (forceState === false) {
        return;
      }
    }

    this.isPausedState = forceState === null ? !this.isPausedState : forceState;
    this.renderHud();
  }

  registerKeyboardShortcuts() {
    this.escapeKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.escapeKey.on("down", () => {
      if (this.hud.isDebugVisible?.()) {
        this.toggleDebugMenu(false);
        return;
      }
      this.togglePause();
    });

    const debugToggleKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H);
    debugToggleKey.on("down", () => {
      this.toggleDebugMenu();
    });

    [
      Phaser.Input.Keyboard.KeyCodes.ONE,
      Phaser.Input.Keyboard.KeyCodes.TWO,
      Phaser.Input.Keyboard.KeyCodes.THREE,
      Phaser.Input.Keyboard.KeyCodes.FOUR,
      Phaser.Input.Keyboard.KeyCodes.FIVE
    ].forEach((keyCode, index) => {
      const key = this.input.keyboard.addKey(keyCode);
      key.on("down", () => {
        this.trySpawnBySlotIndex(index);
      });
    });

    [
      Phaser.Input.Keyboard.KeyCodes.Q,
      Phaser.Input.Keyboard.KeyCodes.W,
      Phaser.Input.Keyboard.KeyCodes.E,
      Phaser.Input.Keyboard.KeyCodes.R
    ].forEach((keyCode, index) => {
      const key = this.input.keyboard.addKey(keyCode);
      key.on("down", () => {
        this.tryUseSkillBySlotIndex(index);
      });
    });
  }

  canUseBattleShortcut() {
    return !!this.matchState && !this.matchState.isFinished() && !this.isPausedState;
  }

  trySpawnBySlotIndex(index) {
    if (!this.canUseBattleShortcut()) {
      return;
    }

    const slot = this.playerUnitSlotMeta?.[index];
    if (!slot?.definition?.id) {
      return;
    }

    this.spawnSystem.trySpawn(slot.definition.id, "player");
    this.renderHud();
  }

  tryUseSkillBySlotIndex(index) {
    if (!this.canUseBattleShortcut()) {
      return;
    }

    const slot = this.playerSkillSlotMeta?.[index];
    if (!slot?.definition?.id) {
      return;
    }

    this.skillSystem.tryUseSkill(slot.definition.id, "player");
    this.renderHud();
  }

  renderHud() {
    this.hud.render(this.getHudSnapshot());
  }

  reportOutcomeIfNeeded() {
    const snapshot = this.matchState.getSnapshot();
    if (!snapshot.outcome || this.outcomeReported) {
      return;
    }

    this.outcomeReported = true;
    this.replayRecorder?.recordFrame(this.matchState, true);
    this.replayRecorder?.finalize({
      outcome: snapshot.outcome,
      battleStats: snapshot.battleStats,
      playerCampHp: snapshot.bases.find((base) => base.faction === "player")?.hp ?? 0,
      enemyCampHp: snapshot.bases.find((base) => base.faction === "enemy")?.hp ?? 0
    });
    const replayData = this.replayRecorder?.getReplayData?.();
    const aiLogData = this.replayRecorder?.getAiLogData?.();
    if (replayData || aiLogData) {
      saveBattleReports({
        replayData,
        aiLogData,
        context: this.callbacks.battleReportContext ?? {}
      });
    }
    this.callbacks.onBattleResolved?.(snapshot.outcome, {
      durationSeconds: this.matchState.getTime(),
      resourceRemaining: snapshot.resource,
      enemyResourceRemaining: snapshot.enemyResource,
      enemyUnitsKilled: snapshot.battleStats?.playerKills ?? 0,
      playerUnitsLost: snapshot.battleStats?.enemyKills ?? 0,
      rareKillGold: snapshot.battleStats?.playerRareKillGold ?? 0,
      enemyRareKillGold: snapshot.battleStats?.enemyRareKillGold ?? 0,
      playerCampHp: snapshot.bases.find((base) => base.faction === "player")?.hp ?? 0,
      enemyCampHp: snapshot.bases.find((base) => base.faction === "enemy")?.hp ?? 0
    });
  }

  forceOutcome(outcome) {
    if (this.matchState.isFinished()) {
      return;
    }

    const message = outcome === "victory" ? this.rules.victoryText : this.rules.defeatText;
    this.matchState.finish(message, outcome);
    this.reportOutcomeIfNeeded();
    this.renderHud();
  }

  runBatchSimulationReport() {
    const report = runBattleBatchSimulation({
      rules: this.rules,
      baseDefinitions: this.baseDefinitions,
      unitDefinitions: this.unitDefinitions,
      playerUnitDefinitions: this.playerUnitDefinitions,
      enemyUnitDefinitions: this.enemyUnitDefinitions,
      playerSkillDefinitions: this.playerSkillDefinitions,
      enemySkillDefinitions: this.enemySkillDefinitions,
      factionBonuses: this.factionBonuses,
      startingBaseHp: this.callbacks.startingBaseHp ?? {},
      enemyProfileId: this.enemyRun?.profileId
    });

    this.lastBatchSimulationReport = report;
    window.__theLongMarchLastBatchSimulation = report;
    this.renderHud();
  }

  killAllEnemyUnits() {
    if (this.matchState.isFinished()) {
      return;
    }

    for (const unit of this.matchState.getUnits()) {
      if (unit.faction === "enemy" && unit.hp > 0 && !unit.isDying) {
        unit.hp = 0;
        unit.lastDamagedBy = "player";
      }
    }

    this.renderHud();
  }

  drawBackdrop() {
    const { width, height } = this.scale;
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x20304d, 0x20304d, 0x0f1726, 0x0f1726, 1);
    sky.fillRect(0, 0, width, height);

    const lane = this.add.graphics();
    lane.fillStyle(0x473423, 1);
    lane.fillRoundedRect(50, this.rules.laneY - 42, width - 100, 84, 22);
    lane.lineStyle(2, 0xb8915f, 0.9);
    lane.strokeRoundedRect(50, this.rules.laneY - 42, width - 100, 84, 22);

    for (const base of this.baseDefinitions) {
      const color = base.faction === "player" ? 0x586b49 : 0x8f4638;
      const label = base.faction === "player" ? "Your Camp" : "Enemy Camp";

      const rect = this.add.rectangle(base.x, this.rules.laneY, 60, 120, color);
      rect.setStrokeStyle(3, 0xf4efe6, 0.8);
      this.add.text(base.x, this.rules.laneY - 90, label, {
        fontFamily: "Georgia",
        fontSize: "18px",
        color: "#eef3ff"
      }).setOrigin(0.5);
    }

    this.desaturateOverlay = this.add.rectangle(width / 2, height / 2, width, height, 0xa7adba, 0);
    this.desaturateOverlay.setDepth(20);
    this.desaturateOverlay.setBlendMode(Phaser.BlendModes.SATURATION);
  }

  playHurtEffect(unit) {
    if (!unit?.sprite || unit.isDying || unit.isRemoved || unit.isShaking) {
      return;
    }

    unit.isShaking = true;
    const baseX = unit.x;
    this.tweens.add({
      targets: unit.sprite,
      x: baseX + 4,
      duration: 45,
      yoyo: true,
      repeat: 2,
      onUpdate: () => {
        if (unit.healthBar?.container) {
          unit.healthBar.container.x = unit.sprite.x;
        }
      },
      onComplete: () => {
        unit.isShaking = false;
        if (!unit.isRemoved) {
          unit.sprite.x = unit.x;
          if (unit.healthBar?.container) {
            unit.healthBar.container.x = unit.x;
          }
        }
      }
    });
  }

  playDeathEffect(unit, onComplete) {
    const targets = [unit.sprite];
    if (unit.healthBar?.container) {
      targets.push(unit.healthBar.container);
    }

    this.tweens.add({
      targets,
      alpha: 0,
      duration: 220,
      ease: "Quad.easeOut",
      onComplete: () => {
        onComplete();
      }
    });
  }

  playHealEffect(unit) {
    if (!unit?.sprite || unit.isDying || unit.isRemoved) {
      return;
    }

    if (unit.healOverlay) {
      unit.healOverlay.destroy();
      unit.healOverlay = null;
    }

    const overlay = this.add.rectangle(
      unit.sprite.x,
      unit.sprite.y,
      unit.sprite.width ?? 28,
      unit.sprite.height ?? 28,
      0xd76e6e,
      0
    );
    overlay.setDepth((unit.sprite.depth ?? 0) + 1);
    overlay.setScale(unit.sprite.scaleX ?? 1, unit.sprite.scaleY ?? 1);
    unit.healOverlay = overlay;

    this.tweens.add({
      targets: overlay,
      alpha: { from: 0, to: 0.5 },
      duration: 100,
      yoyo: true,
      repeat: 0,
      onUpdate: () => {
        if (!unit.isRemoved && !unit.isDying && unit.sprite) {
          overlay.x = unit.sprite.x;
          overlay.y = unit.sprite.y;
          overlay.setScale(unit.sprite.scaleX ?? 1, unit.sprite.scaleY ?? 1);
        }
      },
      onComplete: () => {
        if (unit.healOverlay === overlay) {
          unit.healOverlay = null;
        }
        overlay.destroy();
      }
    });
  }

  playStunFlash(faction) {
    const flash = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, 0x6ca8ff, 0);
    flash.setDepth(25);
    this.tweens.add({
      targets: flash,
      alpha: { from: 0, to: 0.24 },
      duration: 90,
      yoyo: true,
      onComplete: () => flash.destroy()
    });
  }

  updateBattlefieldEffects() {
    const snapshot = this.matchState.getSnapshot();
    const targetDesaturation = snapshot.playerEffects.cooldownHaste || snapshot.enemyEffects.cooldownHaste ? 0.8 : 0;
    if (this.desaturateOverlay) {
      this.desaturateOverlay.alpha = Phaser.Math.Linear(this.desaturateOverlay.alpha, targetDesaturation, 0.08);
    }

    for (const event of snapshot.uiEvents) {
      if (this.seenBattleUiEvents?.has(event.id)) {
        continue;
      }

      if (!this.seenBattleUiEvents) {
        this.seenBattleUiEvents = new Set();
      }
      this.seenBattleUiEvents.add(event.id);

      if (event.type === "stun-flash") {
        this.playStunFlash(event.faction);
      } else if (event.type === "heal-wave" && Array.isArray(event.unitIds)) {
        for (const runtimeId of event.unitIds) {
          const unit = this.matchState.getUnits().find((entry) => entry.runtimeId === runtimeId);
          if (unit) {
            this.playHealEffect(unit);
          }
        }
      }
    }
  }

  shutdown() {
    this.hud.destroy?.();
  }
}

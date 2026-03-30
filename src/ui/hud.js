import { createSkillVisualMarkup } from "../contentVisuals.js";
import { getCampUpgradeDefinition } from "../../data/campUpgrades.js";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatCooldown(value) {
  return value > 0 ? `${value.toFixed(1)}s` : "Ready";
}

function formatPercent(value) {
  return `${Math.round((Number(value) || 0) * 100)}%`;
}

function formatNumber(value, decimals = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return "0";
  }
  return decimals > 0 ? number.toFixed(decimals) : `${Math.round(number)}`;
}

function formatRole(definition) {
  return definition.attackRange >= 80 ? "Ranged" : "Melee";
}

function formatDamageRange(definition) {
  if (!definition) {
    return "0";
  }

  const minimumDamage = Math.max(0, Number(definition.attackDamageMin ?? definition.attackDamage) || 0);
  const maximumDamage = Math.max(minimumDamage, Number(definition.attackDamageMax ?? definition.attackDamage) || 0);
  return minimumDamage === maximumDamage
    ? formatNumber(minimumDamage)
    : `${formatNumber(minimumDamage)}-${formatNumber(maximumDamage)}`;
}

function formatPassiveLine(passives = []) {
  if (!passives.length) {
    return "Passives: none";
  }
  return `Passives: ${passives.map((passive) => `${passive.name} Lv ${passive.level}`).join(", ")}`;
}

function formatEquipmentLine(definition) {
  return `Gear: ${definition.equipmentSummary ?? "None"}`;
}

function formatStatusSummaryLine(definition) {
  const statusSummary = definition.statusSummary ?? {};
  const lines = [];

  if ((statusSummary.bleedChance ?? 0) > 0) {
    lines.push(
      `Bleed ${formatPercent(statusSummary.bleedChance)} for ${formatNumber(
        statusSummary.bleedDurationSeconds ?? 0
      )}s @ ${formatNumber(statusSummary.bleedDamagePerSecond ?? 0)}/s`
    );
  }

  if ((statusSummary.burnChance ?? 0) > 0) {
    lines.push(
      `Burn ${formatPercent(statusSummary.burnChance)} for ${formatNumber(
        statusSummary.burnDurationSeconds ?? 0
      )}s @ ${formatNumber(statusSummary.burnDamagePerStep ?? 0)} per ${formatNumber(
        statusSummary.burnDistanceStep ?? 0
      )} moved`
    );
  }

  if ((statusSummary.poisonChance ?? 0) > 0) {
    lines.push(
      `Poison ${formatPercent(statusSummary.poisonChance)} at ${formatNumber(
        statusSummary.poisonThresholdHp ?? 0
      )} HP`
    );
  }

  return lines.length ? `Statuses: ${lines.join(" | ")}` : "Statuses: none";
}

function formatAuraLine(definition) {
  const lines = [];

  if ((definition.allyAttackIntervalAuraBonus ?? 0) > 0) {
    lines.push(
      `Allies attack ${formatNumber(definition.allyAttackIntervalAuraBonus, 2)}s faster nearby`
    );
  }

  if ((definition.proximityAuraDamagePerSecond ?? 0) > 0) {
    lines.push(
      `Adjacent enemies take ${formatNumber(definition.proximityAuraDamagePerSecond, 2)}/s`
    );
  }

  return lines.length ? `Auras: ${lines.join(" | ")}` : "Auras: none";
}

function buildDetailGrid(rows, singleColumn = false) {
  return `
    <div class="battle-detail-grid ${singleColumn ? "single-column" : ""}">
      ${rows
        .map(
          ({ label, value }) => `
            <span>
              <strong>${label}</strong>
              <span>${value}</span>
            </span>
          `
        )
        .join("")}
    </div>
  `;
}

function defaultDetailMarkup() {
  return `
    <h3>Hover A Slot</h3>
    <p>Hover a unit or skill slot to inspect it here.</p>
  `;
}

function lockedDetailMarkup(title, copy) {
  return `
    <h3>${title}</h3>
    <p>${copy}</p>
  `;
}

function unitDetailMarkup(slot) {
  const definition = slot.definition;
  if (!definition) {
    return lockedDetailMarkup(slot.displayName, "This unit slot is currently unavailable.");
  }

  return `
    <h3>${slot.displayName}</h3>
    ${buildDetailGrid([
      { label: "Role", value: formatRole(definition) },
      { label: "HP", value: formatNumber(definition.maxHp) },
      { label: "Damage", value: formatDamageRange(definition) },
      { label: "Move", value: formatNumber(definition.moveSpeed) },
      { label: "Attack", value: `${formatNumber(definition.attackInterval, 2)}s` },
      { label: "Unit CD", value: `${formatNumber(definition.cooldown, 1)}s` }
    ])}
    ${buildDetailGrid([
      { label: "Cost", value: formatNumber(definition.cost) },
      { label: "Range", value: formatNumber(definition.attackRange) },
      { label: "Armor", value: formatNumber(definition.armor ?? 0) },
      { label: "Pierce", value: formatNumber(definition.piercingDamage ?? 0) },
      { label: "Crit", value: formatPercent(definition.criticalChance ?? 0) },
      { label: "Crit Dmg", value: `x${formatNumber(definition.criticalDamageMultiplier ?? 1, 2)}` },
      { label: "Dodge", value: formatPercent(definition.dodgeChance ?? 0) },
      { label: "Stun", value: formatPercent(definition.stunChance ?? 0) },
      { label: "Targets", value: formatNumber(definition.maxAttackTargets ?? 1) }
    ])}
    <p class="battle-detail-secondary">${formatEquipmentLine(definition)}</p>
    <p class="battle-detail-secondary">${formatStatusSummaryLine(definition)}</p>
    <p class="battle-detail-secondary">${formatAuraLine(definition)}</p>
    <p class="battle-detail-secondary">${formatPassiveLine(definition.passiveDefinitions)}</p>
  `;
}

function skillDetailMarkup(slot) {
  const definition = slot.definition;
  if (!slot.isUnlocked) {
    return lockedDetailMarkup("Locked Skill Slot", "Unlockable later.");
  }
  if (!definition) {
    return lockedDetailMarkup("Empty Skill Slot", "Equip a skill in camp to use it here.");
  }

  return `
    <h3>${definition.name}</h3>
    <div class="battle-detail-icon">${createSkillVisualMarkup(definition)}</div>
    <p class="battle-detail-copy">${definition.description}</p>
    ${buildDetailGrid(
      [
        { label: "Level", value: `${definition.level} / ${definition.maxLevel}` },
        { label: "Cooldown", value: `${definition.cooldownSeconds}s` }
      ],
      true
    )}
  `;
}

function renderSimpleList(target, values, emptyCopy) {
  target.innerHTML = "";
  const rows = values.length ? values : [emptyCopy];
  for (const value of rows) {
    const item = document.createElement("div");
    item.className = "debug-item";
    item.innerHTML = `<span>${value}</span>`;
    target.append(item);
  }
}

function createDebugMetaPills(entries) {
  return entries
    .filter((entry) => entry.value !== null && entry.value !== undefined && `${entry.value}` !== "")
    .map(
      (entry) => `
        <span>
          <strong>${entry.label}</strong>
          <span>${entry.value}</span>
        </span>
      `
    )
    .join("");
}

function renderCommanderSummary(target, profile, regionalState) {
  target.innerHTML = "";
  const rows = [];
  if (profile) {
    rows.push({ title: profile.name, lines: [profile.description] });
  }

  const currentState = regionalState?.currentState ?? null;
  const lastTransition = regionalState?.lastTransition ?? null;
  if (regionalState) {
    rows.push({
      title: "Regional Plan",
      lines: [
        `Respec count ${Math.max(0, Number(regionalState.respecCount) || 0)}`,
        currentState
          ? `Gold ${formatNumber(currentState.gold)} | Run Lv ${formatNumber(currentState.runLevel)}`
          : "No audited regional state recorded.",
        currentState
          ? `Camp HP ${formatNumber(currentState.campCurrentHp)} | Skill ${currentState.equippedActiveSkillId ?? "None"}`
          : "",
        lastTransition?.reason ? `Last transition: ${lastTransition.reason}` : ""
      ].filter(Boolean)
    });
  }

  if (!rows.length) {
    renderSimpleList(target, [], "No commander data recorded.");
    return;
  }

  for (const row of rows) {
    const item = document.createElement("div");
    item.className = "debug-item";
    item.innerHTML = `
      <strong>${row.title}</strong>
      ${row.lines.map((line) => `<span>${line}</span>`).join("")}
    `;
    target.append(item);
  }
}

function renderCampUpgradeList(target, upgradeLevels = {}) {
  target.innerHTML = "";
  const visibleUpgrades = Object.entries(upgradeLevels)
    .filter(([, level]) => Math.max(0, Number(level) || 0) > 0)
    .map(([upgradeId, level]) => ({
      name: getCampUpgradeDefinition(upgradeId)?.name ?? upgradeId,
      level: Math.max(0, Number(level) || 0)
    }))
    .sort((left, right) => right.level - left.level || left.name.localeCompare(right.name));

  if (!visibleUpgrades.length) {
    renderSimpleList(target, [], "No enemy camp upgrades purchased.");
    return;
  }

  for (const upgrade of visibleUpgrades) {
    const item = document.createElement("div");
    item.className = "debug-item";
    item.innerHTML = `
      <strong>${upgrade.name}</strong>
      <span>Level ${upgrade.level}</span>
    `;
    target.append(item);
  }
}

function renderSkillList(target, definitions, cooldowns = {}) {
  target.innerHTML = "";
  if (!definitions.length) {
    renderSimpleList(target, [], "No enemy active skill equipped.");
    return;
  }

  for (const definition of definitions) {
    const item = document.createElement("div");
    item.className = "debug-item";
    item.innerHTML = `
      <strong>${definition.name}</strong>
      <span>Cooldown ${formatCooldown(cooldowns[definition.id] ?? 0)} / ${formatNumber(definition.cooldownSeconds, 1)}s</span>
      <span>${definition.description}</span>
    `;
    target.append(item);
  }
}

function renderPassiveList(target, passiveDefinitions) {
  target.innerHTML = "";
  if (!passiveDefinitions.length) {
    renderSimpleList(target, [], "No enemy passive skills equipped.");
    return;
  }

  for (const passive of passiveDefinitions) {
    const item = document.createElement("div");
    item.className = "debug-item";
    item.innerHTML = `
      <strong>${passive.name}</strong>
      ${passive.level !== undefined && passive.level !== null && passive.level !== "" ? `<span>Level ${passive.level}</span>` : ""}
      <span>${passive.description}</span>
    `;
    target.append(item);
  }
}

function renderEnemyUnitCards(target, definitions, cooldowns = {}) {
  target.innerHTML = "";
  if (!definitions.length) {
    renderSimpleList(target, [], "No enemy unit builds were registered for this battle.");
    return;
  }

  for (const definition of definitions) {
    const attributes = definition.effectiveAttributes ?? {};
    const equipmentNames = (definition.equipmentDefinitions ?? [])
      .filter((entry) => entry.definition)
      .map((entry) => `${entry.label}: ${entry.definition.name}`);
    const passiveNames = (definition.passiveDefinitions ?? []).map((passive) => `${passive.name} Lv ${passive.level}`);
    const aiTags = Array.isArray(definition.aiTags) ? definition.aiTags : [];
    const item = document.createElement("article");
    item.className = "debug-item debug-unit-card";
    item.innerHTML = `
      <div class="debug-unit-card-head">
        <div>
          <strong>${definition.enemyBuildLabel ?? definition.name}</strong>
          <span>${definition.sourceDefinitionName ?? definition.name}</span>
        </div>
        <div class="debug-unit-card-kicker">
          <span>${formatRole(definition)}</span>
          <span>${formatCooldown(cooldowns[definition.id] ?? 0)}</span>
        </div>
      </div>
      <div class="debug-stat-grid">
        ${createDebugMetaPills([
          { label: "HP", value: formatNumber(definition.maxHp) },
          { label: "Damage", value: formatDamageRange(definition) },
          { label: "Range", value: formatNumber(definition.attackRange) },
          { label: "Atk", value: `${formatNumber(definition.attackInterval, 2)}s` },
          { label: "Move", value: formatNumber(definition.moveSpeed) },
          { label: "Spawn CD", value: `${formatNumber(definition.cooldown, 1)}s` },
          { label: "Cost", value: formatNumber(definition.cost) },
          { label: "Armor", value: formatNumber(definition.armor ?? 0) },
          { label: "Pierce", value: formatNumber(definition.piercingDamage ?? 0) },
          { label: "Crit", value: formatPercent(definition.criticalChance ?? 0) },
          { label: "Crit Dmg", value: `x${formatNumber(definition.criticalDamageMultiplier ?? 1, 2)}` },
          { label: "Dodge", value: formatPercent(definition.dodgeChance ?? 0) },
          { label: "Stun", value: formatPercent(definition.stunChance ?? 0) },
          { label: "Targets", value: formatNumber(definition.maxAttackTargets ?? 1) },
          { label: "Build Role", value: definition.buildRole ?? "None" }
        ])}
      </div>
      <div class="debug-stat-grid debug-attribute-grid">
        ${createDebugMetaPills([
          { label: "Strength", value: formatNumber(attributes.strength ?? 0) },
          { label: "Agility", value: formatNumber(attributes.agility ?? 0) },
          { label: "Dexterity", value: formatNumber(attributes.dexterity ?? 0) },
          { label: "Vitality", value: formatNumber(attributes.vitality ?? 0) }
        ])}
      </div>
      <div class="debug-tag-strip">
        <span><strong>Gear</strong> ${equipmentNames.length ? equipmentNames.join(" | ") : "None"}</span>
        <span><strong>Statuses</strong> ${formatStatusSummaryLine(definition).replace("Statuses: ", "")}</span>
        <span><strong>Auras</strong> ${formatAuraLine(definition).replace("Auras: ", "")}</span>
        <span><strong>Passives</strong> ${passiveNames.length ? passiveNames.join(", ") : "None"}</span>
        <span><strong>AI Tags</strong> ${aiTags.length ? aiTags.join(", ") : "None"}</span>
      </div>
    `;
    target.append(item);
  }
}

function renderSimulationReport(target, report) {
  target.innerHTML = "";
  if (!report) {
    renderSimpleList(target, [], "No simulation report yet.");
    return;
  }

  const item = document.createElement("div");
  item.className = "debug-item";
  item.innerHTML = `
    <strong>${report.simulationCount} simulations</strong>
    <span>Enemy ${report.enemyProfileName ?? report.enemyProfileId ?? "Unknown"} | Player bot ${report.playerBotProfileId ?? "Unknown"}</span>
    <span>Enemy win ${formatPercent(report.enemyWinRate)} | Player win ${formatPercent(report.playerWinRate)} | Timeout ${formatPercent(report.timeoutRate)}</span>
    <span>Avg duration ${report.averageDurationSeconds.toFixed(1)}s | Player base ${report.averagePlayerBaseHp.toFixed(1)} | Enemy base ${report.averageEnemyBaseHp.toFixed(1)}</span>
    <span>Enemy spawns ${report.averageEnemySpawnActions.toFixed(1)} | Skills ${report.averageEnemySkillActions.toFixed(1)} | Deferred ${report.averageEnemyDeferredActions.toFixed(1)}</span>
  `;
  target.append(item);
}

export function createHudController({ topRoot, bottomRoot, overlayRoot, debugRoot }) {
  const battlefieldHud = document.createElement("div");
  battlefieldHud.className = "battlefield-top-hud";
  const playerBaseBar = document.createElement("div");
  playerBaseBar.className = "base-bar player-base-bar";
  playerBaseBar.innerHTML = `<span class="base-bar-label">Your Camp</span><div class="base-bar-track"><div class="base-bar-fill player-fill"></div></div>`;
  const resourceBadge = document.createElement("button");
  resourceBadge.className = "battle-resource-badge";
  resourceBadge.type = "button";
  resourceBadge.innerHTML = `<span class="status-label">Resources</span><strong data-resource-value>0</strong><span class="battle-resource-popups"></span>`;
  const enemyBaseBar = document.createElement("div");
  enemyBaseBar.className = "base-bar enemy-base-bar";
  enemyBaseBar.innerHTML = `<span class="base-bar-label">Enemy Camp</span><div class="base-bar-track"><div class="base-bar-fill enemy-fill"></div></div>`;
  battlefieldHud.append(playerBaseBar, resourceBadge, enemyBaseBar);

  const pauseBar = document.createElement("div");
  pauseBar.className = "pause-bar";
  pauseBar.innerHTML = `<button class="pause-button" type="button">Pause</button>`;

  const controlLayout = document.createElement("div");
  controlLayout.className = "battle-control-layout";
  const detailPanel = document.createElement("section");
  detailPanel.className = "battle-detail-panel";
  detailPanel.innerHTML = defaultDetailMarkup();
  const spawnRow = document.createElement("div");
  spawnRow.className = "battle-slot-row";
  const skillGrid = document.createElement("div");
  skillGrid.className = "battle-skill-grid";
  controlLayout.append(detailPanel, spawnRow, skillGrid);

  const resourceTooltip = document.createElement("div");
  resourceTooltip.className = "resource-tooltip hidden";
  resourceTooltip.innerHTML = `<div class="resource-tooltip-body"><strong>Supply Income</strong><span data-resource-tooltip-copy>Gain 10 supply every 5 seconds.</span></div>`;
  const warningStack = document.createElement("div");
  warningStack.className = "warning-stack";
  const flashOverlay = document.createElement("div");
  flashOverlay.className = "battlefield-flash hidden";
  const pauseOverlay = document.createElement("div");
  pauseOverlay.className = "defeat-overlay hidden";
  pauseOverlay.innerHTML = `
    <div class="defeat-panel pause-panel">
      <span class="status-label">Paused</span>
      <h2>Battle Paused</h2>
      <p>Press ESC or the pause button again to return to the fight.</p>
      <div class="overlay-actions">
        <button class="overlay-button" type="button" data-pause-debug-toggle>Open Debug Menu</button>
        <button class="overlay-button" type="button" data-pause-abandon-run>Abandon Run</button>
      </div>
    </div>
  `;
  const outcomeOverlay = document.createElement("div");
  outcomeOverlay.className = "defeat-overlay hidden";
  outcomeOverlay.innerHTML = `
    <div class="defeat-panel">
      <span class="status-label" data-outcome-kicker>Battle Over</span>
      <h2 data-outcome-title>The line has broken</h2>
      <p data-outcome-body>Gather your forces and take the field again.</p>
      <div class="overlay-actions">
        <button class="restart-button" type="button">New Run</button>
        <button class="overlay-button" type="button" data-back-to-camp>Back To Camp</button>
        <button class="overlay-button" type="button" data-exit-to-menu>Back To Main Menu</button>
      </div>
    </div>
  `;

  const debugBackdrop = document.createElement("div");
  debugBackdrop.className = "battle-debug-backdrop hidden";
  const debugPanel = document.createElement("div");
  debugPanel.className = "debug-panel battle-debug-modal hidden";
  debugPanel.innerHTML = `
    <div class="battle-debug-shell">
      <header class="battle-debug-header">
        <div>
          <span class="status-label">Battle Debug</span>
          <h2>Enemy State</h2>
          <p>Inspect the enemy commander, regional plan, and build-derived unit stats.</p>
        </div>
        <div class="battle-debug-header-actions">
          <button class="overlay-button" type="button" data-debug-close>Resume Battle</button>
        </div>
      </header>
      <div class="battle-debug-grid">
        <section class="debug-section"><span class="status-label">Enemy Economy</span><div class="debug-value" data-enemy-resource>0 / 0</div></section>
        <section class="debug-section"><span class="status-label">Enemy Commander</span><div class="debug-list" data-enemy-commander></div></section>
        <section class="debug-section"><span class="status-label">Enemy Camp Upgrades</span><div class="debug-list" data-enemy-camp-upgrades></div></section>
        <section class="debug-section"><span class="status-label">Enemy Skills</span><div class="debug-list" data-enemy-skills></div></section>
        <section class="debug-section"><span class="status-label">Enemy Passive Skills</span><div class="debug-list" data-enemy-passives></div></section>
        <section class="debug-section battle-debug-wide"><span class="status-label">Enemy Unit Builds</span><div class="debug-list battle-debug-unit-list" data-enemy-units></div></section>
        <section class="debug-section"><span class="status-label">AI Simulation</span><div class="debug-list" data-ai-simulation-report></div><div class="debug-actions"><button class="debug-action" type="button" data-debug-run-simulation>Run Batch Simulation</button></div></section>
        <section class="debug-section"><span class="status-label">Debug Actions</span><div class="debug-actions"><button class="debug-action" type="button" data-debug-win>Win Battle</button><button class="debug-action" type="button" data-debug-lose>Lose Battle</button><button class="debug-action" type="button" data-debug-cull>Kill All Enemy Units</button></div></section>
      </div>
    </div>
  `;

  topRoot.append(pauseBar);
  bottomRoot.append(controlLayout, warningStack);
  overlayRoot.append(battlefieldHud, resourceTooltip, flashOverlay, pauseOverlay, outcomeOverlay);
  debugRoot.append(debugBackdrop, debugPanel);

  const state = {
    getSnapshot: null,
    onSpawn: null,
    onSkill: null,
    onRestartRun: null,
    onPauseToggle: null,
    onBackToCamp: null,
    onExitToMainMenu: null,
    onResetToMainMenu: null,
    onDebugWin: null,
    onDebugLose: null,
    onDebugCullEnemies: null,
    onDebugRunBatchSimulation: null,
    onDebugVisibilityChange: null,
    enemyPassives: [],
    enemyAiProfile: null,
    unitButtons: [],
    skillButtons: [],
    seenResourceEventIds: new Set(),
    seenUiEventIds: new Set(),
    warningTimeouts: [],
    debugVisible: false
  };

  const pauseButton = pauseBar.querySelector(".pause-button");
  const pauseDebugToggle = pauseOverlay.querySelector("[data-pause-debug-toggle]");
  const pauseAbandonRunButton = pauseOverlay.querySelector("[data-pause-abandon-run]");
  const restartButton = outcomeOverlay.querySelector(".restart-button");
  const backToCampButton = outcomeOverlay.querySelector("[data-back-to-camp]");
  const exitToMenuButton = outcomeOverlay.querySelector("[data-exit-to-menu]");
  const outcomeKicker = outcomeOverlay.querySelector("[data-outcome-kicker]");
  const outcomeTitle = outcomeOverlay.querySelector("[data-outcome-title]");
  const outcomeBody = outcomeOverlay.querySelector("[data-outcome-body]");
  const resourceValue = resourceBadge.querySelector("[data-resource-value]");
  const resourceTooltipCopy = resourceTooltip.querySelector("[data-resource-tooltip-copy]");
  const resourcePopups = resourceBadge.querySelector(".battle-resource-popups");
  const enemyResourceValue = debugPanel.querySelector("[data-enemy-resource]");
  const enemyCommanderList = debugPanel.querySelector("[data-enemy-commander]");
  const enemyCampUpgradeList = debugPanel.querySelector("[data-enemy-camp-upgrades]");
  const enemySkillsList = debugPanel.querySelector("[data-enemy-skills]");
  const enemyPassivesList = debugPanel.querySelector("[data-enemy-passives]");
  const enemyUnitsList = debugPanel.querySelector("[data-enemy-units]");
  const aiSimulationReportList = debugPanel.querySelector("[data-ai-simulation-report]");

  function setDebugVisible(nextVisible) {
    const normalized = Boolean(nextVisible);
    if (state.debugVisible === normalized) {
      return;
    }

    state.debugVisible = normalized;
    debugBackdrop.classList.toggle("hidden", !state.debugVisible);
    debugPanel.classList.toggle("hidden", !state.debugVisible);
    pauseDebugToggle.textContent = state.debugVisible ? "Hide Debug Menu" : "Open Debug Menu";
    state.onDebugVisibilityChange?.(state.debugVisible);
  }

  pauseButton.addEventListener("click", () => state.onPauseToggle?.());
  pauseDebugToggle.addEventListener("click", () => setDebugVisible(!state.debugVisible));
  pauseAbandonRunButton.addEventListener("click", () => state.onResetToMainMenu?.());
  restartButton.addEventListener("click", () => state.onRestartRun?.());
  backToCampButton.addEventListener("click", () => state.onBackToCamp?.());
  exitToMenuButton.addEventListener("click", () => {
    const outcome = state.getSnapshot?.().outcome ?? null;
    if (outcome === "defeat") {
      state.onResetToMainMenu?.();
      return;
    }
    state.onExitToMainMenu?.();
  });
  debugBackdrop.addEventListener("click", () => setDebugVisible(false));
  debugPanel.querySelector("[data-debug-close]").addEventListener("click", () => setDebugVisible(false));
  debugPanel.querySelector("[data-debug-win]").addEventListener("click", () => state.onDebugWin?.());
  debugPanel.querySelector("[data-debug-lose]").addEventListener("click", () => state.onDebugLose?.());
  debugPanel.querySelector("[data-debug-cull]").addEventListener("click", () => state.onDebugCullEnemies?.());
  debugPanel
    .querySelector("[data-debug-run-simulation]")
    .addEventListener("click", () => state.onDebugRunBatchSimulation?.());

  resourceBadge.addEventListener("mouseenter", showResourceTooltip);
  resourceBadge.addEventListener("mouseleave", hideResourceTooltip);
  resourceBadge.addEventListener("focus", showResourceTooltip);
  resourceBadge.addEventListener("blur", hideResourceTooltip);

  function showResourceTooltip() {
    resourceTooltip.classList.remove("hidden");
    const badgeRect = resourceBadge.getBoundingClientRect();
    const overlayRect = overlayRoot.getBoundingClientRect();
    const tooltipRect = resourceTooltip.getBoundingClientRect();
    const desiredLeft = badgeRect.left - overlayRect.left + badgeRect.width / 2 - tooltipRect.width / 2;
    const left = clamp(desiredLeft, 8, Math.max(8, overlayRect.width - tooltipRect.width - 8));
    const top = badgeRect.top - overlayRect.top - tooltipRect.height - 10;
    resourceTooltip.style.left = `${left}px`;
    resourceTooltip.style.top = `${top}px`;
  }

  function hideResourceTooltip() {
    resourceTooltip.classList.add("hidden");
  }

  function setDetailMarkup(html) {
    detailPanel.innerHTML = html;
  }

  function showWarning(message) {
    const warning = document.createElement("div");
    warning.className = "warning-toast";
    warning.textContent = message;
    warningStack.append(warning);
    window.requestAnimationFrame(() => warning.classList.add("is-visible"));
    const fadeTimeout = window.setTimeout(() => {
      warning.classList.remove("is-visible");
      const removeTimeout = window.setTimeout(() => warning.remove(), 220);
      state.warningTimeouts.push(removeTimeout);
    }, 1100);
    state.warningTimeouts.push(fadeTimeout);
  }

  function spawnResourcePopup(amount) {
    const popup = document.createElement("span");
    popup.className = "supply-popup";
    popup.textContent = amount >= 0 ? `+${amount}` : `${amount}`;
    resourcePopups.append(popup);
    requestAnimationFrame(() => popup.classList.add("is-visible"));
    window.setTimeout(() => {
      popup.classList.remove("is-visible");
      window.setTimeout(() => popup.remove(), 350);
    }, 750);
  }

  function playWarDrumFlash(faction) {
    flashOverlay.className = `battlefield-flash ${faction}-flash`;
    requestAnimationFrame(() => {
      flashOverlay.classList.add("is-visible");
      window.setTimeout(() => {
        flashOverlay.classList.remove("is-visible");
        window.setTimeout(() => {
          flashOverlay.className = "battlefield-flash hidden";
        }, 250);
      }, 120);
    });
  }

  function getSpawnWarning(snapshot, slot) {
    if (!slot.isUnlocked) {
      return "This unit slot is locked.";
    }
    if (!slot.definition) {
      return "No unit is assigned to this slot.";
    }
    if (snapshot.isFinished) {
      return "The battle is already over.";
    }

    const cooldown = snapshot.cooldowns[slot.definition.id] ?? 0;
    if (cooldown > 0) {
      return `${slot.displayName} is still recovering.`;
    }
    if (snapshot.resource < slot.definition.cost) {
      return `You need ${slot.definition.cost - snapshot.resource} more supply.`;
    }
    return null;
  }

  function getSkillWarning(snapshot, slot) {
    if (!slot.isUnlocked) {
      return "This skill slot is locked.";
    }
    if (!slot.definition) {
      return "No active skill is equipped in this slot.";
    }
    if (snapshot.isFinished) {
      return "The battle is already over.";
    }

    const cooldown = snapshot.skillCooldowns[slot.definition.id] ?? 0;
    if (cooldown > 0) {
      return `${slot.definition.name} is not ready yet.`;
    }
    return null;
  }

  function render(snapshot) {
    resourceValue.textContent = `${Math.floor(snapshot.resource)}`;
    resourceTooltipCopy.textContent = `Gain ${snapshot.resourceTickAmount} supply every ${snapshot.resourceTickIntervalSeconds.toFixed(1)} seconds.`;

    const playerBase = snapshot.bases.find((base) => base.faction === "player");
    const enemyBase = snapshot.bases.find((base) => base.faction === "enemy");
    const playerFillRatio = playerBase.hp / playerBase.maxHp;
    const enemyFillRatio = enemyBase.hp / enemyBase.maxHp;

    playerBaseBar.querySelector(".base-bar-fill").style.width = `${Math.max(0, playerFillRatio) * 100}%`;
    enemyBaseBar.querySelector(".base-bar-fill").style.width = `${Math.max(0, enemyFillRatio) * 100}%`;
    playerBaseBar.querySelector(".base-bar-label").textContent = `Your Camp ${playerBase.hp} / ${playerBase.maxHp}`;
    enemyBaseBar.querySelector(".base-bar-label").textContent = `Enemy Camp ${enemyBase.hp} / ${enemyBase.maxHp}`;

    for (const { button, slot } of state.unitButtons) {
      const definition = slot.definition;
      const cooldown = definition ? snapshot.cooldowns[definition.id] ?? 0 : 0;
      const fillRatio = definition ? (cooldown > 0 ? cooldown / definition.cooldown : 1) : 0;
      const isLocked = !slot.isUnlocked || !definition;
      const costBlocked = definition ? snapshot.resource < definition.cost : false;
      const isCoolingDown = definition ? cooldown > 0 : false;

      button.disabled = isLocked;
      button.classList.toggle("is-locked", !slot.isUnlocked);
      button.classList.toggle("is-empty", slot.isUnlocked && !definition);
      button.classList.toggle("is-disabled", slot.isUnlocked && (costBlocked || isCoolingDown || snapshot.isFinished));
      button.classList.toggle("is-cost-blocked", costBlocked);
      button.querySelector("[data-slot-fill]").style.width = `${Math.max(0, Math.min(1, fillRatio)) * 100}%`;
      button.querySelector("[data-slot-subtitle]").textContent = definition
        ? `Cost ${definition.cost}`
        : slot.isUnlocked
          ? "Unassigned"
          : "Locked";
    }

    for (const { button, slot } of state.skillButtons) {
      const definition = slot.definition;
      const cooldown = definition ? snapshot.skillCooldowns[definition.id] ?? 0 : 0;
      const fillRatio = definition ? (cooldown > 0 ? cooldown / definition.cooldownSeconds : 1) : 0;
      const isLocked = !slot.isUnlocked || !definition;
      button.disabled = isLocked;
      button.classList.toggle("is-locked", !slot.isUnlocked);
      button.classList.toggle("is-empty", slot.isUnlocked && !definition);
      button.classList.toggle("is-disabled", slot.isUnlocked && (!!cooldown || snapshot.isFinished));
      button.querySelector("[data-slot-fill]").style.width = `${Math.max(0, Math.min(1, fillRatio)) * 100}%`;
    }

    enemyResourceValue.textContent = `${Math.floor(snapshot.enemyResource)} / ${snapshot.enemyMaxResource}`;
    renderCommanderSummary(enemyCommanderList, state.enemyAiProfile, snapshot.enemyRegionalState ?? null);
    renderCampUpgradeList(
      enemyCampUpgradeList,
      snapshot.enemyRegionalState?.currentState?.campUpgradeLevels ?? {}
    );
    renderSkillList(enemySkillsList, snapshot.enemySkills ?? [], snapshot.enemySkillCooldowns ?? {});
    renderPassiveList(enemyPassivesList, state.enemyPassives);
    renderEnemyUnitCards(enemyUnitsList, snapshot.enemyUnits ?? [], snapshot.enemyCooldowns ?? {});
    renderSimulationReport(aiSimulationReportList, snapshot.aiSimulationReport ?? null);

    for (const event of snapshot.resourceEvents) {
      if (event.faction === "player" && !state.seenResourceEventIds.has(event.id)) {
        state.seenResourceEventIds.add(event.id);
        spawnResourcePopup(event.amount);
      }
    }

    for (const event of snapshot.uiEvents) {
      if (!state.seenUiEventIds.has(event.id) && event.type === "war-drum") {
        state.seenUiEventIds.add(event.id);
        playWarDrumFlash(event.faction);
      }
    }

    if (snapshot.outcome === "defeat") {
      outcomeKicker.textContent = "Your Warband Fell";
      outcomeTitle.textContent = "The line has broken";
      outcomeBody.textContent = "Your campaign ends here. Start a new run or return to the main menu to rebuild from the beginning.";
      restartButton.textContent = "New Run";
      exitToMenuButton.textContent = "Back To Main Menu";
      restartButton.classList.remove("hidden");
    } else if (snapshot.outcome === "victory") {
      outcomeKicker.textContent = "Victory";
      outcomeTitle.textContent = "The enemy banner falls";
      outcomeBody.textContent = "Your warband holds the field. Return to camp to prepare the next march.";
      exitToMenuButton.textContent = "Back To Main Menu";
      restartButton.classList.add("hidden");
      backToCampButton.classList.remove("hidden");
    } else {
      exitToMenuButton.textContent = "Back To Main Menu";
      restartButton.classList.remove("hidden");
      backToCampButton.classList.remove("hidden");
    }

    if (snapshot.outcome === "defeat") {
      backToCampButton.classList.add("hidden");
    }

    pauseButton.textContent = snapshot.isPaused ? "Resume" : "Pause";
    pauseOverlay.classList.toggle("hidden", !snapshot.isPaused || !!snapshot.outcome || state.debugVisible);
    outcomeOverlay.classList.toggle("hidden", !snapshot.outcome);
    debugBackdrop.classList.toggle("hidden", !state.debugVisible);
    debugPanel.classList.toggle("hidden", !state.debugVisible);
  }

  return {
    bind({
      getSnapshot,
      onSpawn,
      onSkill,
      onRestartRun,
      onPauseToggle,
      onBackToCamp,
      onExitToMainMenu,
      onResetToMainMenu,
      onDebugWin,
      onDebugLose,
      onDebugCullEnemies,
      onDebugRunBatchSimulation,
      onDebugVisibilityChange,
      unitSlots,
      skillSlots,
      enemyPassives = [],
      enemyAiProfile = null
    }) {
      state.getSnapshot = getSnapshot;
      state.onSpawn = onSpawn;
      state.onSkill = onSkill;
      state.onRestartRun = onRestartRun;
      state.onPauseToggle = onPauseToggle;
      state.onBackToCamp = onBackToCamp;
      state.onExitToMainMenu = onExitToMainMenu;
      state.onResetToMainMenu = onResetToMainMenu;
      state.onDebugWin = onDebugWin;
      state.onDebugLose = onDebugLose;
      state.onDebugCullEnemies = onDebugCullEnemies;
      state.onDebugRunBatchSimulation = onDebugRunBatchSimulation;
      state.onDebugVisibilityChange = onDebugVisibilityChange;
      state.enemyPassives = enemyPassives;
      state.enemyAiProfile = enemyAiProfile;
      state.unitButtons = [];
      state.skillButtons = [];
      state.seenResourceEventIds.clear();
      state.seenUiEventIds.clear();
      spawnRow.innerHTML = "";
      skillGrid.innerHTML = "";
      setDetailMarkup(defaultDetailMarkup());

      for (const slot of unitSlots) {
        const button = document.createElement("button");
        button.className = "battle-slot unit-slot";
        button.type = "button";
        button.innerHTML = `
          <div class="button-cooldown-fill" data-slot-fill></div>
          <div class="battle-slot-inner">
            <strong>${slot.isUnlocked ? slot.displayName : "Locked Unit Slot"}</strong>
            <span data-slot-subtitle>${slot.definition ? `Cost ${slot.definition.cost}` : slot.isUnlocked ? "Unassigned" : "Locked"}</span>
          </div>
        `;
        button.addEventListener("mouseenter", () => setDetailMarkup(unitDetailMarkup(slot)));
        button.addEventListener("focus", () => setDetailMarkup(unitDetailMarkup(slot)));
        button.addEventListener("click", () => {
          const snapshot = state.getSnapshot();
          const warning = getSpawnWarning(snapshot, slot);
          if (warning) {
            showWarning(warning);
            render(state.getSnapshot());
            return;
          }
          state.onSpawn(slot.definition.id);
          render(state.getSnapshot());
        });
        spawnRow.append(button);
        state.unitButtons.push({ button, slot });
      }

      for (const slot of skillSlots) {
        const button = document.createElement("button");
        button.className = "battle-slot skill-slot";
        button.type = "button";
        button.innerHTML = `
          <div class="button-cooldown-fill" data-slot-fill></div>
          <div class="battle-skill-slot-inner">
            ${slot.definition ? `${createSkillVisualMarkup(slot.definition)}` : `<span class="skill-slot-placeholder">${slot.isUnlocked ? "Empty" : "Locked"}</span>`}
          </div>
        `;
        button.addEventListener("mouseenter", () => setDetailMarkup(skillDetailMarkup(slot)));
        button.addEventListener("focus", () => setDetailMarkup(skillDetailMarkup(slot)));
        button.addEventListener("click", () => {
          const snapshot = state.getSnapshot();
          const warning = getSkillWarning(snapshot, slot);
          if (warning) {
            showWarning(warning);
            render(state.getSnapshot());
            return;
          }
          state.onSkill(slot.definition.id);
          render(state.getSnapshot());
        });
        skillGrid.append(button);
        state.skillButtons.push({ button, slot });
      }
    },

    render,

    toggleDebug(forceVisible = null) {
      setDebugVisible(forceVisible === null ? !state.debugVisible : forceVisible);
    },

    isDebugVisible() {
      return state.debugVisible;
    },

    destroy() {
      for (const timeoutId of state.warningTimeouts) {
        window.clearTimeout(timeoutId);
      }
      state.warningTimeouts = [];
    }
  };
}

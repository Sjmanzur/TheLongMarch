# Technical Design

## Source-Of-Truth Process

1. Read `project-overview.md`, `game-design.md`, `technical-design.md`, `change-log.md`, and `open-questions.md` before starting work.
2. Resolve documentation conflicts before editing code.
3. Update relevant documents in the same change as the code.
4. Use `TESTING.md` to verify behavior after changes and extend it when new behavior is added.
5. Use `docs/content-authoring-guide.md` when adding or modifying data-driven content so file ownership stays clear.

## Architecture

The prototype is intentionally split into small systems:

- `data/`: stable definitions and rules
- `data/gameConfig.js`: centralized generic tuning values for economy, progression, camp capacity, baseline battle difficulty, and battle-start cooldown policy
- `data/campEconomy.js`: gold reward formulas, market sizing, and camp slot-unlock costs
- `data/matchRules.js`: shared battle-rule readers, including mission-stage-adjusted per-tick income generation
- `data/campaignNodeDefinitions.js`: authored node types plus node-facing labels and descriptions
- `data/campaignRegionDefinitions.js`: themed war-path region definitions, per-region node budgets, commander-profile pools, engineer-pity path rules, and region-level enemy planning modifiers
- `data/campaignEventDefinitions.js`: authored event definitions, immediate-outcome pools, and campaign-choice effect data
- `data/campUpgrades.js`: camp-upgrade definitions, upgrade costs, levels, and AI-facing tags
- `data/enemyAiProfiles.js`: persistent enemy commander archetypes plus profile-owned battle-preference weights and regional-respec planning modifiers for battle and meta decisions
- `data/aiTestScenarios.js`: data-driven player loadout presets and scripted AI decision scenarios for automation, including optional profile-specific expectations
- `data/itemDefinitions.js`: equipment-slot definitions, starter weapons, the live reward/market roster for weapons, shields, chest armor, arms gear, leg armor, and head armor, literal per-region offer percentages, icon metadata, and authored effect payloads such as on-hit statuses, splash attacks, line-pierce shots, repeated hit rolls, shield stun immunity, proximity damage auras, ranged-only conditional range bonuses, and dodge/mobility armor modifiers
- `data/runUpgrades.js`: active-skill and passive-skill upgrade trees, starter-skill pool, active-skill icon metadata, and level-resolution helpers
- `data/unitPassiveAbilities.js`: role-aware unit-passive trees and passive-level resolution helpers
- `src/game/scene/`: Phaser scene orchestration and rendering
- `src/game/systems/`: economy, spawning, combat, AI, and match-state logic
- `src/appController.js`: high-level screen flow between main menu, camp, and battle
- `src/appProfile.js`: local browser persistence for run state, fixed unit slots, skill slots, gold, camp state, enemy regional state, visit-based market offers, and unit-slot progression
- `src/campaignState.js`: campaign generation, node-selection state, region advancement, and mission-stage progression
- `src/campState.js`: camp-state sanitization, repair helpers, upgrade resolution, and camp bonus aggregation
- `src/battleAnalysis.js`: shared replay recording, enemy-decision logging, and browser-side batch simulation utilities for AI iteration
- `src/battleReportClient.js`: browser-side bridge for automatically clearing and saving battle logs into the local `reports/` folder when Vite is serving the project
- `src/aiHarness.js`: seeded headless battle simulation, scenario probes, scorecards, automation reporting, and baseline-comparison helpers for AI iteration
- `src/campaignHarness.js`: seeded campaign simulation, node-resolution heuristics, and aggregate report generation for route, event, market, engineers, and progression analysis
- `src/contentVisuals.js`: shared rendering helpers for skill and item icons so camp and battle read from the same content-owned metadata
- `src/equipment.js`: equipment-instance helpers, compatibility checks, loadout normalization, conditional modifier aggregation, offhand-weapon effectiveness scaling, and item-description utilities
- `src/enemyAi.js`: shared enemy commander scoring for battle actions, run upgrades, active-skill equips, stat growth, passive picks, hidden reward choices, and gear evaluation
- `src/enemyBattleRoster.js`: shared translation layer that turns commander-owned enemy regional build slots into unique runtime battle definitions for spawns, cooldowns, replay, and debugging
- `src/factionBonuses.js`: shared bonus aggregation for run passives and camp upgrades before battle boot
- `src/runProgression.js`: player/enemy run XP, upgrade-choice generation, passive-bonus resolution, and skill-level ownership helpers
- `src/unitPassiveProgression.js`: unit-slot passive choice generation, validation, and enemy passive auto-generation
- `src/ui/`: HUD and button rendering helpers
- `scripts/ai-sim.js`: CLI entry point that runs the seeded AI automation suite and writes a JSON report
- `scripts/campaign-sim.js`: CLI entry point that runs the seeded campaign automation suite and writes a JSON report
- `vite.config.js`: local Vite middleware that exposes the battle-report save/reset bridge used by automatic replay and AI-log export
- Active skills are implemented as data-driven gameplay actions routed through a dedicated skill system so later loadout selection can be layered on cleanly.
- Run upgrades are implemented as data-driven active/passive skill trees so both player and enemy can use the same unlock and upgrade rules without embedding progression logic in the controller.
- Unit passives are implemented as separate data-driven trees so unit-slot progression can evolve independently from run-level skill progression.
- Unit presentation remains data-backed and scene-driven, with health-bar visuals attached to runtime unit state so richer visuals can be introduced later without changing combat rules.
- The battlefield is a dedicated fixed-aspect viewport that contains the Phaser canvas and any battlefield-only overlays.

## Data Contracts

### `UnitDefinition`

- `id: string`
- `name: string`
- `faction: "player" | "enemy"`
- `definitionType?: "player-base" | "enemy-base"`
- `defaultBuildRole?: string`
- `aiTags?: string[]`
- `cost: number`
- `reward: number`
- `cooldown: number`
- `maxHp: number`
- `moveSpeed: number`
- `attackDamage: number`
- `attackDamageMin?: number`
- `attackDamageMax?: number`
- `attackRange: number`
- `attackInterval: number`
- `criticalChance?: number`
- `criticalDamageMultiplier?: number`
- `color: number`
- `maxAttackTargets?: number`
- `attackSplashRadius?: number`
- `onHitStatuses?: Array<{ id: string, chance: number, durationSeconds?: number, damagePerSecond?: number, damagePerStep?: number, distanceStep?: number, thresholdHp?: number }>`
- `allyAttackIntervalAuras?: Array<{ radius: number, attackIntervalOffset: number }>`
- `proximityDamageAuras?: Array<{ radius: number, intervalSeconds: number, damage: number }>`

- Player-side entries now act as build foundations rather than fixed classes.
- Enemy-side entries now mirror those same shared build foundations through enemy-only ids, so both factions start from the same opening bases without colliding in runtime maps.

### `BaseDefinition`

- `id: string`
- `faction: "player" | "enemy"`
- `maxHp: number`
- `x: number`

### `MatchRules`

- `startingResource: number`
- `maxResource: number`
- `resourceTickAmount: number`
- `resourceTickIntervalSeconds: number`
- `enemyStartingResource: number`
- `enemyMaxResource: number`
- `enemyResourceTickAmount: number`
- `enemyResourceTickIntervalSeconds: number`
- `startingSkillCooldownRatio: number`
- `aiDecisionIntervalMs: number`
- `laneY: number`
- `unitCollisionRange: number`
- `baseHitRange: number`
- `victoryText: string`
- `defeatText: string`

### `AISpawnProfile`

- `initialDelayMs: number`

### `ActiveSkillDefinition`

- `id: string`
- `name: string`
- `description: string`
- `aiTags?: string[]`
- `cooldownSeconds: number`
- `type: string`
- `value?: number`
- `durationSeconds?: number`

### Persisted App Profile

- `hasActiveRun: boolean`
- `wins: number`
- `losses: number`
- `gold: number`
- `enemyGold: number`
- `playerRun: { level: number, xp: number, nextLevelXp: number, activeSkillLevels: Record<string, number>, passiveSkillLevels: Record<string, number>, pendingChoices: UpgradeChoice[][] }`
- `enemyRun: { profileId: string, level: number, xp: number, nextLevelXp: number, activeSkillLevels: Record<string, number>, passiveSkillLevels: Record<string, number>, equippedActiveSkillId: string | null }`
- `playerCampState: { currentHp: number, upgradeLevels: Record<string, number> }`
- `enemyCampState: { currentHp: number, upgradeLevels: Record<string, number> }`
- `enemyRegionalState: { version: number, currentRegionRunId: string | null, currentRegionDefinitionId: string | null, commanderProfileId: string | null, respecCount: number, currentPlan: EnemyCommanderRespecPlan | null, lastTransition: RegionCommanderTransition | null, currentState: EnemyRegionalSnapshot | null } | null`
- `campaignState: { version: number, seed: number, currentRegionIndex: number, currentNodeId: string | null, pendingNode: { nodeId: string, mode: "battle" | "service", note: string } | null, globalNodeProgress: number, regionOrder: string[], regions: CampaignRegionInstance[], visibleNodeIds: string[], completedNodeIds: string[], discoveredNodeIds: string[], history: CampaignHistoryEntry[] }`
- `unitSlots: Array<{ slotId: string, displayName: string, isUnlocked: boolean, unitId: string | null, level: number, xp: number, nextLevelXp: number, unspentAttributePoints: number, attributes: { strength: number, agility: number, dexterity: number, vitality: number }, unitPassiveLevels: Record<string, number>, pendingPassiveChoices: UnitPassiveChoice[][], equipment: EquipmentLoadout }>`
- `enemyUnitSlots: Array<{ slotId: string, displayName: string, unitId: string | null, regionRunId: string | null, commanderProfileId: string | null, mirroredPlayerSlotId: string | null, buildRole: string | null, level: number, attributes: { strength: number, agility: number, dexterity: number, vitality: number }, unitPassiveLevels: Record<string, number>, equipment: EquipmentLoadout }>`
- `skillSlots: Array<{ slotId: string, isUnlocked: boolean, equippedSkillId: string | null }>`
- `inventoryItems: ItemInstance[]`
- `marketOfferItemIds: string[]`
- `pendingItemChoices: string[][]`
- `pendingRewardSummaries: Array<{ missionStage: number, battleDurationSeconds?: number, stageGold: number, speedGold: number, thriftGold: number, bountyGold: number, total: number } | null>`
- `nextItemInstanceId: number`

Notes:

- `unitSlots[].level` is still the internal stored field name, but the player-facing UI presents that value as unit `Rank`.
- `unitSlots[].unitId` is now the single persisted unit reference for both player and enemy slots.
- `wins` and `losses` are still retained in the save shape as long-term counters, but the camp summary now emphasizes player run level and XP instead.
- `enemyRegionalState.currentPlan` is an audit record of the current commander's region-entry respec, including seeded gold, target run level, reward-draft count, camp-planning passes, build plan, and recorded setup actions.
- `enemyRegionalState.currentState` is the lightweight live snapshot of the current region commander after later battles update gold, skills, camp upgrades, and slot builds.
- Early-region fairness is controlled by `enemyRegionalBalance` plus `enemyAiBalance`: hidden setup gold is intentionally modest, opening-battle parity zeroes setup drafts/planning and also clamps the enemy back to shared starting run-level parity for battle one, and later post-battle camp spending is capped so battle-two enemy growth stays closer to player-visible progression.

## Runtime Flow

1. App controller loads a persisted browser profile, including whether a run is currently active, boots to the main menu, routes between configuration, camp, and battle, and mounts or destroys the Phaser battle instance as needed.
2. Profile loading sanitizes player-run state, enemy-run state, campaign state, player/enemy camp state, enemy regional state, fixed unit slots, enemy regional build slots, gold, enemy gold, market offers, inventory items, pending item rewards, and equipped skill slots against the current runtime schema, including normalizing overflowed XP, repairing missing starter gear for current slots that do not yet carry explicit equipment data, and re-evaluating the enemy equipped-skill choice against the current shared commander scorer.
3. Campaign state generates 4 themed regions, lays each region out as a full visible graph between explicit entry and exit battles on a fixed 5-lane map, uses internal route steps with 3 to 5 nodes each, allows each node to branch into 1 to 3 nodes on the next step, allows adjacent-step connections to jump 0, 1, or 2 lanes, keeps each region's first node as a battle, budgets 1 to 2 markets plus 2 to 6 total event-type nodes and 0 to 1 engineers per region, guarantees an early engineer in the next region if the previous region had none, tracks the current node plus selected pending node, and synchronizes the active enemy commander profile to the current region.
4. Camp renders 5 visible fixed unit slots and 4 visible skill slots, with 2 unit slots and 1 skill slot unlocked by default.
5. Camp summary now shows player run level, XP-to-next-level, persistent gold, camp HP, and a dynamic route-action button instead of permanent `Start Battle`, `Market`, and `Camp` buttons.
6. The camp mission panel now renders only the current war-path region, a compact connected node map, and the currently selected node description.
7. Camp uses drag-and-drop skill icon cards for active-skill equipping, hover tooltips for camp-skill inspection, and modal overlays for confirmations, progression choices, inventory, market, training, player-facing camp management, authored events, immediate-outcome event results, per-unit sheet management, plus a keyboard-toggled developer debug modal for manual node/service launches and instant level-ups.
8. Clicking an unlocked unit slot opens a unit-sheet modal that combines attribute allocation, derived details, passive summaries, equipment slots, and available inventory items in a character-sheet-style two-by-two layout.
9. The unit-sheet detail section supports attribute allocation and a single compact inspector that shows a summary strip, an attributes section, and a derived-stat section stacked vertically, with progression points stored directly on the unit slot and rendered to the player as `Rank`.
10. Camp also renders currently unlocked passive run skills plus modal flows for pending player-run choices, pending item rewards, pending unit-passive choices, inventory browsing, node-gated market buying/selling, node-gated camp management, training, events, immediate-outcome event results, and unit-sheet gear management.
11. Pending player-run choices can be resolved either by taking one of the 3 offered skill upgrades or by consuming that choice set for a configurable gold reward, while pending unit-passive choices can be resolved either by taking one of the 3 offered passives or by consuming that choice set for a configurable extra attribute point.
12. Unit-sheet equipment management renders the run inventory as tooltip-enabled icon squares and uses drag-and-drop onto slot-aware equipment targets rather than click-to-equip cards, while already equipped items can also be dragged back into inventory to unequip them or moved between compatible slots such as `Weapon` and `Off Hand`; the equipment side is still arranged as a compact silhouette: centered `Head`, `Torso / Arms`, `Weapon / Off Hand`, and `Amulet / Legs`.
13. The unit-sheet detail section derives unit combat data from equipment but does not list equipped item names directly in the main camp screen.
14. Unit-slot rank gains are persisted independently from run-level gains, and every configurable passive-threshold interval the slot queues its own pending unit-passive choice set.
15. Market nodes reuse the shared market-offer state, reroll a fresh 5-offer stock only when the player enters that visit, and do not auto-refill after purchases; Engineers Guild nodes reuse the shared camp-repair and camp-upgrade systems, and both services still commit that branch once the player enters them and complete the node when the player leaves the service modal.
16. Training nodes spend gold for one targeted attribute point on one unlocked unit slot, surface both drill cost and current gold in the modal, disable unaffordable drill buttons, and still complete that node if the player leaves without buying.
17. Event nodes apply authored effect payloads into the shared profile state, including gold, camp HP, run XP, unit XP, and direct item gains; their modal header now also shows current player gold, level, and XP progress, unaffordable gold-cost choices are rendered inactive, authored setbacks that escalate into combat launch battle immediately, and instant-outcome event nodes resolve and complete as soon as the player launches them.
18. Battle startup derives player unit availability from unlocked fixed player-base slots, derives player combat stats from the slot's chosen base plus persisted attributes and equipment, resolves the slot's owned unit passives, resolves active-skill definitions from the player run's owned skill levels, merges run-passive bonuses with camp-upgrade bonuses for both factions, applies mission-stage-adjusted battle-income rules, carries the persisted player camp HP into the next battle, and starts the enemy camp at full HP every battle.
19. Scene boots and loads those per-battle match rules, camp definitions, wrapped player base definitions with player-facing slot names, and an enemy unit roster whose runtime battle stats now read from region-persistent enemy build slots owned by the current commander; those enemy slots now start from mirrored versions of the same shared melee/ranged player bases before commander planning layers attributes, passives, gear, and build roles on top.
20. Battle boot now translates each enemy regional build slot into its own unique runtime battle definition id, so enemy spawns, cooldowns, replay logs, and debug summaries refer to real slot-owned builds instead of sharing one abstract archetype id.
21. BattleScene uses the enemy run's currently equipped active skill definition rather than exposing the full enemy active-skill pool to the match.
22. Systems initialize match state with faction-specific economy, cooldowns, runtime units, runtime unit passives, projectile visuals, full starting skill cooldowns for both factions, passive-bonus-adjusted camp HP, and resource event history for HUD effects.
23. HUD renders the pause button, battlefield-top resource display, battlefield camp bars, a shared bottom detail panel with fixed layout footprint, visible slot-based unit and skill controls, and a centered debug modal that pauses the battle while showing enemy commander summary, enemy camp-upgrade state, enemy passive summaries, enemy equipment summaries through enemy build definitions, and enemy-focused developer actions.
24. BattleScene also records sampled battle snapshots plus scored enemy decisions into a replay recorder so live battles can auto-save replay and AI-log JSON into the local `reports/` folder through the Vite bridge while still supporting on-demand batch analysis without changing the core combat loop; those exports now include richer battle context, enemy regional metadata, summarized unit/skill definitions, and decision aggregates.
25. Hover interactions route unit and skill information into the shared detail panel, while the resource-rate tooltip remains attached only to the battlefield resource display.
26. Player and AI request spawns through the spawn system using the same affordability and cooldown checks, with faction passive bonuses able to inject extra spawned units for effects like every-4th-spawn duplication.
27. Player and enemy AI systems can now each receive an explicit list of legal spawn ids, which keeps slot-based enemy spawn parity and harness-side sparring bots from accidentally validating against the wrong faction roster.
28. Player and AI can activate data-driven skills through the skill system, which applies effects and enforces cooldowns symmetrically using each faction's resolved owned active-skill definitions.
29. Match state tracks timed faction effects, per-unit status effects, faction bonuses, and elapsed match time so temporary buffs, crowd-control, passive economy bonuses, camp-upgrade bonuses, and unit-runtime passives remain data-driven.
30. Economy and combat systems consume merged faction bonuses to adjust income amount, income interval, build-derived kill rewards, active-skill cooldown reduction per kill, extra spawns, camp HP, unit HP, unit movement, unit regeneration, and optional camp turret attacks.
31. Combat system updates unit movement, targeting, attacks, camp-turret fire, deaths, camp damage, kill rewards, projectile visuals, health-bar synchronization, armor and piercing resolution, derived min/max damage rolls, crit checks, dodge checks, item/passive stun chances, generic unit-status ticking, item-driven splash attacks and auras, impact-style `Ramming` passive collisions, and same-position marching stack shading each frame, while kill-resource payouts now read from the spawned unit's current gear-and-rank-derived reward value.
32. BattleScene owns pause toggling, debug shortcuts, outcome reporting, battlefield-wide skill visuals such as flashes, healing overlays, and temporary desaturation, plus automatic replay/log persistence and the browser-side batch-simulation entry point surfaced through the debug modal.
33. During battle, match-state summary data tracks player enemy-kill counts, spared supply, rare kill-gold bounty drops, and the ending HP of both camps so victory rewards and persistent camp-state changes can be resolved in camp progression instead of hardcoded inside combat UI.
34. On victory, the app controller awards unit-slot XP, awards player and enemy run XP, computes gold from the current campaign mission stage plus battle summary duration, spared supply, and rare bounty drops, applies any pending region-completion bonus when the cleared battle was a region exit, preserves the current market stock until the next actual market visit, generates configurable random player upgrade choices for each player run level gained, heals the player camp by 25 HP per player level gained, fully repairs the player camp when a region-completion reward says to do so, auto-levels the enemy run through commander-profile-scored upgrade selection, catches the current enemy regional build slots up against the latest mirrored player ranks, queues any unit-passive choices unlocked by new unit ranks, queues one item-reward choice set plus its matching gold-summary data for the player, adds the chosen item to inventory without auto-opening the unit-sheet modal, persists the updated player camp HP, reapplies automatic between-battle camp repair upgrades, lets the enemy choose its best hidden reward from a percent-rolled mini-pool before auto-equipping that item if worthwhile, re-evaluates the enemy's equipped active skill against those updated regional builds, normalizes enemy camp HP back to full for the next battle, lets the enemy spend hidden gold on camp upgrades, completes the selected battle node, advances regions when an exit node is cleared, triggers a full hidden commander respec for the next region if ownership changed, and persists the updated profile. The first regional respec of a fresh run is the one exception: it seeds hidden gold immediately but suppresses pre-battle reward drafts and camp planning and clamps the enemy back to shared starting run-level parity so battle one opens on true starter parity.
35. Enemy reward auto-equip still uses the shared equipment pipeline, but the planner now explicitly refuses to put melee weapons into the off hand of ranged enemy slots, preventing ranged builds from drifting into odd hybrid loadouts just because an offhand sidearm scored as free value.
35. Camp market purchases create new inventory item instances directly from percent-rolled item definitions, while selling only touches unequipped inventory items so equipped gear remains authoritative on the owning unit slot; sell values are floored to at least 1 gold.
36. Gold-based unit-slot unlocking flips the next locked player slot to `isUnlocked`, assigns it a random standard player base, catches it up to the lowest currently unlocked player slot rank with the matching unspent attribute-point budget and pending passive milestones, and seeds it with that base's starter weapon loadout; gold-based skill-slot unlocking only reveals the new empty skill capacity.
37. Player and unit debug level-ups now live in the camp-only `H` debug modal instead of the battle overlay, so battle debug stays focused on enemy-state inspection.
38. The defeat overlay's `New Run` action resets the persisted profile through the app controller and returns directly to camp, while defeat-side `Back To Main Menu` and pause-side `Abandon Run` also reset the run before leaving battle.
39. Camp no longer depends on a persistent shared selected-details panel; the mission panel now carries the route-selection map, and detailed unit inspection still lives inside the unit-sheet modal opened from each unlocked unit slot.

## Scalability Decisions

- All unit stats live in data files, not scene code.
- Spawn requests flow through one system so costs, cooldowns, and lane validation stay centralized.
- AI uses a lightweight profile plus standard spawn requests so it can be replaced later without rewriting combat.
- Runtime entities hold only mutable match state; immutable balance values come from definitions.
- Match-end UI reads outcome state from shared match state instead of embedding restart rules in combat logic.
- Battlefield overlays are mounted inside the viewport container so end-state UI and debug UI cannot change document flow or battlefield size.
- Reward values are explicit unit data so economy tuning stays decoupled from unit cost.
- Projectile visuals are presentation-only and do not delay or alter damage application.
- Passive income is tick-based rather than continuously regenerated so future upgrades can modify tick amount and interval independently.
- Skill definitions are data-driven so future pre-battle selection can expand the skill pool without changing execution paths.
- Resource-change popups and battlefield flashes are event-driven UI reactions sourced from match-state event history instead of being hardcoded into individual buttons.
- Button cooldown fills are rendered from snapshot cooldown ratios so both unit and skill controls share the same presentation model, remaining visually full while ready and draining down during recovery.
- Unavailable player actions surface HUD-side warning toasts driven by snapshot validation so feedback can improve without changing the underlying spawn or skill systems.
- Screen flow is centralized outside Phaser so future camp systems, configuration, mission selection, and meta-progression can grow without entangling battle code with non-battle UI.
- Campaign progression is stored as generated region/node instances plus lightweight completion state, so future scouting, narrative flags, and enemy route adaptation can grow without rewriting the existing battle or camp-service systems.
- Unit-slot progression is stored on slots rather than unit definitions so future loadout systems can evolve into upgrades, renames, or modifiers without losing slot history.
- Slot attributes are stored on the slot and converted into derived combat stats at battle boot, so camp progression can expand without mutating the immutable base unit definitions.
- Player unit bases and enemy unit definitions intentionally share one broad data shape, and the enemy-side definitions are now mirrored from those same shared player bases, so both factions can grow from the same opening foundations while runtime ids remain unique.
- Unit-slot passive choices are stored on the slot separately from attributes, so future unit customization can expand without overloading the attribute system.
- Equipment is stored as item instances inside slot loadouts plus a separate run inventory, so duplicate items and future rarity systems can be supported without flattening gear into one-off booleans.
- Equipment hover copy, icon visuals, reward cards, inventory cards, drag/drop targets, conditional melee/ranged item bonuses, and most item-owned combat effects are all generated from shared item definitions, so most new items can be added without touching camp UI code.
- Units, skills, passives, and items can expose optional `aiTags`, so future AI improvements can reason over content categories instead of hardcoding specific ids in multiple systems.
- Market pricing, sell values, literal per-region offer chances, gold rewards, slot-unlock costs, and other generic balance knobs live in dedicated data/config helpers so camp economy tuning can grow without rewriting battle or inventory systems.
- `src/campaignHarness.js` and `npm run campaign:sim` provide seeded campaign-level automation on top of the existing AI battle harness, so economy, route, event, market, and progression systems can be probed without inventing a second progression ruleset.
- Camp upgrades are defined as leveled data entries and reduced to the same shared faction-bonus model as run passives, so persistent camp meta-progression can expand without branching battle logic per upgrade id.
- Active-skill visuals are resolved from the skill definitions themselves, so camp and battle HUD rendering no longer need per-skill icon wiring in separate scripts.
- Enemy regional build slots now persist their own attributes, passive levels, build-role intent, and equipment for the life of the current region, while also serving as the real battle spawn roster through unique runtime battle ids.
- Enemy regional ownership is now explicit in a dedicated `enemyRegionalState` wrapper, so current hidden gold, run upgrades, camp upgrades, and commander transition metadata stay auditable without moving battle systems away from the existing top-level profile fields.
- Run upgrades are stored as skill-level maps rather than one-off booleans, so later levels of the same active/passive skill naturally re-enter the upgrade pool without new save-model branches.
- Player and enemy run progression share the same upgrade-tree definitions, keeping balance changes in one data-driven source instead of splitting player-only and AI-only progression rules.
- Enemy unit passive generation now upgrades the current regional enemy build state when mirrored player rank thresholds are crossed, so enemy complexity can grow within a region without forcing full spawn-parity or a fresh rebuild every battle.
- Locked slot visibility is part of the persisted slot model so future unlock systems can activate dormant slots without changing the camp layout or save shape.
- Enemy equipped-skill selection is stored on the enemy run state rather than by mutating immutable skill definitions, keeping between-battle AI progression separate from content data.
- The enemy commander profile is stored on the enemy run state and evaluated through shared utility scorers, so smarter AI can expand without moving battle or camp rules into hardcoded one-off branches.
- Region definitions and commander profiles now both contribute data-driven planning modifiers to the enemy regional respec, so each new commander can rebuild gold, camp spending, and gear pressure in a readable way without hardcoded region branches in controller code.
- Enemy AI control re-queries faster after failed or intentionally skipped actions, so better scorers immediately translate into more responsive battlefield behavior instead of longer idle gaps.
- Battle-action scorers use shared lane-pressure context such as camp-health ratios, frontline/ranged counts, nearby threats, and nearby push distance, so skill timing and spawn choice improve without bypassing the existing legal-action checks.
- Commander profiles can also express battle-preference weights for opener shape, support timing, and finishing bias, so archetype-specific behaviors like `Executioner` support conversion stay data-driven instead of growing into id-based battle hacks.
- AI-analysis tools reuse the same battle systems and enemy scorers inside the browser instead of maintaining a separate tuning ruleset, so live logs, auto-saved replay files, and batch simulations stay aligned with real gameplay behavior.
- The CLI AI harness reuses those same battle systems in headless Node execution, so automated profile sweeps and scenario probes stay aligned with the real browser match rules instead of drifting into a separate sandbox.
- Automation presets live in data files and the harness writes deterministic JSON reports, so future AI tuning can be regression-tested without hardcoding one-off script logic per scenario; scenario expectations can also be overridden per commander profile when a behavior should differ by archetype.
- Battle slot rendering is driven from full persistent slot metadata rather than only the active subset, so locked future slots can stay visible in combat UI without expanding gameplay permissions.
- Temporary cooldown shortening is applied centrally inside match-state cooldown writes, so both existing and newly-started cooldowns respect the effect without duplicating logic in spawn and skill systems.
- Timed battle buffs and debuffs are represented as faction effects and unit status effects rather than hardcoded scene flags, keeping future active-skill expansion within the existing system boundaries.

# The Long March Codex

Documentation-first prototype for an expandable browser auto-battler.

## Workflow Rules

1. Before starting any task, reread the documentation in `docs/`.
2. If any documents conflict, resolve the documentation first.
3. A feature is not complete until both code and docs are updated.
4. Prefer data-driven additions over hardcoded branching so the game can scale cleanly.

## Project Structure

- `docs/`: source-of-truth design and technical documentation
- `src/`: game code and UI glue
- `data/`: stable gameplay definitions and match rules
- `assets/`: static assets and future art/audio

## Scripts

- `npm run dev`: start the browser build locally
- `npm run build`: create a production build
- `npm run ai:sim`: run the seeded AI automation suite and write a JSON report to `reports/ai-sim-report.json`

## Documentation And QA

- `TESTING.md`: manual verification checklist for the current prototype
- `PROMPT_TEMPLATE.md`: reusable prompt for safe feature work and bug fixing
- `docs/content-authoring-guide.md`: detailed Spanish authoring guide for units, skills, items, campaign content, balance, and AI-facing tags

## Current Vertical Slice

- Single-lane player-versus-AI camp defense
- Resource regeneration and unit cooldowns
- Two shared opening unit bases mirrored by both factions
- Camp destruction win/lose condition

## Adding Content

For the full beginner-safe walkthrough, read `docs/content-authoring-guide.md` first.

### Add A Player Active Skill

1. Add a new tree to `data/runUpgrades.js` inside `activeSkillTrees`.
2. Give it a unique `id`, a `name`, and one or more `levels`.
3. If you want custom icon art, set `iconFile` in the same tree object. The camp and battle UI now read that icon metadata directly from `data/runUpgrades.js`, so you do not need to wire the icon again in controller or HUD scripts.
4. If you want the smarter enemy AI to value the skill correctly, add optional `aiTags` such as `economy`, `tempo`, `offense`, `burst`, `defense`, `sustain`, or `control`.
5. Reuse an existing `type` if the effect already exists. If you do that, the run-upgrade pool, camp choice dialog, and battle loadout flow will pick it up automatically.
   Current supported active-skill types include `resource`, `damage-all-enemies`, `stun-all-enemies`, `heal-all-friendlies`, `reset-cooldowns`, `cooldown-haste`, `damage-boost`, and `convert-enemy-units`.
6. If the skill needs a brand-new effect type, add the behavior to `src/game/systems/skillSystem.js` and any matching battlefield visual to `src/game/scene/BattleScene.js`.
7. If you skip `iconFile`, the UI automatically falls back to the tree's `iconLabel` or a short monogram.

### Add A Player Passive Skill

1. Add a new tree to `data/runUpgrades.js` inside `passiveSkillTrees`.
2. Put the passive values inside `levels[].bonuses`.
3. Add optional `aiTags` if you want enemy-run planners to value the passive intelligently.
4. If the bonus uses an existing field such as income, kill reward, cooldown reduction, extra spawns, or base HP, no extra UI work is needed.
5. If the bonus introduces a new stat, wire that bonus into the runtime systems that consume it, usually one or more of:
   - `src/runProgression.js`
   - `src/game/systems/matchState.js`
   - `src/game/systems/economySystem.js`
   - `src/game/systems/combatSystem.js`

### Add A Unit Passive Skill

1. Add a new tree to `data/unitPassiveAbilities.js` inside `unitPassiveAbilityTrees`.
2. Set `allowedRoles` to `["melee"]`, `["ranged"]`, or both.
3. Add optional `aiTags` if you want enemy mirrored-unit generation to choose that passive more intelligently.
4. If the new passive uses an existing `type`, the choice pool and unit-detail UI will pick it up automatically.
5. If it introduces a new behavior type, add the runtime handling in the systems that manage unit behavior, usually:
   - `src/unitPassiveProgression.js`
   - `src/game/systems/matchState.js`
   - `src/game/systems/combatSystem.js`

### Add A New Item

1. Add a new object to `data/itemDefinitions.js`.
2. Fill in:
   - `id`
   - `name`
   - `iconLabel`
   - optional `iconFile`
   - `slot`
   - `marketPrice`
   - `offerChance`
   - optional `aiTags`
   - `description`
   - `inRewardPool`
   - `attributeModifiers`
   - `statModifiers`
3. If the item only works for melee or ranged builds, use `conditionalModifiers` instead of hardcoding that logic in runtime.
4. If the item needs on-hit statuses, splash attacks, or auras, author those payloads directly inside `combatEffects`.
5. If the item can be equipped in more than one place, also add:
   - `allowedSlots`
6. If the item is a weapon, also add:
   - `handedness`
   - `weaponStyle`
   - `baseAttackRange`
7. `offerChance` controls how often the item can appear in market offers and post-battle reward choices relative to the other reward-pool items.
8. If the item should be starter gear, add its id to `playerStarterEquipmentByUnitId` or `enemyStarterEquipmentByUnitId`. On the player side those keys now use base ids such as `melee-base` and `ranged-base`.
9. If the item only uses existing modifier fields, conditional modifiers, or existing combat-effect payloads, the reward modal, inventory modal, unit sheet, drag/drop validation, and item tooltips will all update automatically.
10. If the item introduces a brand-new stat or a brand-new combat-effect family, extend:
   - `src/equipment.js`
   - `src/slotAttributes.js`
   - the battle system that consumes that stat

### Add A Camp Upgrade

1. Add a new upgrade tree to `data/campUpgrades.js`.
2. Give it:
   - `id`
   - `name`
   - `description`
   - optional `aiTags`
   - `levels`
3. Put each upgrade step inside `levels[]` with:
   - `level`
   - `cost`
   - `description`
   - `bonuses`
4. If the bonus uses an existing field such as `baseMaxHpBonus`, `unitCooldownReduction`, `unitMaxHpBonus`, `unitMoveSpeedBonus`, `unitRegenPerSecond`, `betweenBattleAutoRepair`, `baseTurretDamage`, `baseTurretRange`, or `baseTurretInterval`, the camp modal, persistence, and battle boot path will pick it up automatically.
5. If the bonus introduces a brand-new field, wire it into:
   - `src/factionBonuses.js`
   - `src/campState.js`
   - the runtime system that consumes that field, usually `src/game/systems/combatSystem.js`, `src/game/systems/matchState.js`, or `src/appProfile.js`
6. Keep generic repair and upgrade balance knobs in `data/gameConfig.js`, not inside controller logic.

### Add Or Tune Campaign Content

1. Open:
   - `data/campaignRegionDefinitions.js` for themed region pools, commander weighting, and weighted special-node distributions
   - `data/campaignNodeDefinitions.js` for player-facing node labels and descriptions
   - `data/campaignEventDefinitions.js` for authored event choices and immediate-outcome event pools
2. Keep route generation rules in `src/campaignState.js` and keep balance knobs in `data/gameConfig.js`.
3. Prefer reusing existing effect primitives such as:
   - `goldDelta`
   - `campHpDelta`
   - `playerRunXp`
   - `unitSlotXp`
   - `randomItemCount`
4. Market and Engineers Guild nodes should gate existing systems, not replace them with separate one-off logic.
5. If you add a new campaign node type later, extend the node definitions first, then route its resolution through `src/appController.js` and shared profile helpers instead of embedding state transitions directly in UI markup.

### Tune Enemy AI

1. Open `data/enemyAiProfiles.js`.
2. Adjust commander archetypes there instead of scattering enemy-decision constants through battle or profile code.
3. Remember that the enemy now also keeps commander-owned regional build slots, and battle spawns now come from those real slot builds, so `buildRolePreferences` in `data/enemyAiProfiles.js` influence both how those builds grow and which concrete enemy slots the AI prefers to deploy.
4. Regional commander resets are now data-driven too: `regionalPlanning` in `data/enemyAiProfiles.js`, `enemyPlanning` / `strategyTags` in `data/campaignRegionDefinitions.js`, and `enemyRegionalBalance` in `data/gameConfig.js` together control how a new region commander rebuilds hidden gold, run upgrades, camp upgrades, and setup gear.
5. Use `aiTags` in `data/unitDefinitions.js`, `data/runUpgrades.js`, `data/unitPassiveAbilities.js`, and `data/itemDefinitions.js` so new content automatically participates in the shared enemy utility scorers.
6. Keep generic thresholds in `data/gameConfig.js` and keep `src/enemyAi.js` as the reader that translates those tags and weights into decisions.
7. Use the in-battle debug overlay to inspect recent enemy decisions, export a replay JSON, export an AI-decision log JSON, or run a browser-side batch simulation before changing weights blindly.
8. Enemy run-upgrade picks, active-skill equips, hidden reward-item choices, regional respec planning, and regional build growth all flow through the same shared scorers, so prefer improving those shared utilities instead of patching one-off decisions in app flow code.
9. Keep `src/battleAnalysis.js` aligned with the real battle systems instead of adding a separate tuning-only ruleset, so simulation results stay representative of actual matches.
10. Add new automated profile sweeps or scenario probes in `data/aiTestScenarios.js` instead of hardcoding them into the CLI script.
11. If a scenario should expect different answers from different commanders, use `profileExpectations` in `data/aiTestScenarios.js` rather than branching inside the harness.
12. Use `npm run ai:sim` for seeded automation, and pass `--baseline=reports/ai-sim-report.json` when you want a quick regression comparison against an older saved report.

### Tune Generic Balance

1. Open `data/gameConfig.js`.
2. Adjust the grouped values for:
   - battle economy
   - mission-stage battle-income scaling
   - camp HP
   - camp repair ratios and camp-upgrade balance
   - camp slot counts and unlock defaults
   - market offer counts and unlock costs
   - run XP scaling
   - unit-rank XP scaling
   - passive-choice cadence and counts
3. Use `data/campEconomy.js`, `data/matchRules.js`, and progression helpers as readers of that config, not as new places to introduce duplicate balance constants. Market stock now rerolls on each visit instead of auto-restocking after purchases or victories.

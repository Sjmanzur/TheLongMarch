# Project Overview

## Vision

Build a simple but expandable 2D browser auto-battler where the player spawns units to defend their base and destroy an enemy base controlled by AI.

## Golden Rules

1. Documentation is the primary source of truth for project context.
2. Scalability matters from the beginning, even when mechanics stay simple.

## Pillars

- Readable, documented systems over fast but brittle implementation.
- Data-driven gameplay definitions so content can expand without rewriting core systems.
- Short feedback loops with a playable browser prototype.
- Modular systems for economy, spawning, combat, AI, and match flow.
- A restrained medieval fantasy presentation that supports the theme without overcomplicating the prototype.

## Target Platform

- Desktop browser

## Genre

- 2D side-view lane auto-battler / base-defense prototype

## Current Scope

- Main menu screen
- Configuration screen
- Camp screen
- Local browser persistence for camp and run progress
- A generated war-path campaign with 4 themed regions, region-end rewards, and an entry-to-exit Slay-the-Spire-style route from camp on a fixed 5-lane map where each internal step rolls 3 to 5 nodes, each node can branch into 1 to 3 connections on the next step, and the full regional graph stays visible for path planning
- Camp progression screen with fixed unit slots built from player unit bases, a unit-sheet modal for inspection/equipment, and skill-slot drag-and-drop
- Camp-side `H` debug modal for manual node/service launches and instant progression testing
- Camp equipment flow with battle-reward item choices, inventory browsing, drag-to-unequip handling, and per-unit equipment management
- A single live item roster in `data/itemDefinitions.js`, currently authored as weapons plus offhand shields, chest armor, arms gear, leg armor, and head armor from balance-table-style sources and used directly by rewards, market offers, tooltips, and enemy gearing
- Data-driven weapon effects that can now add on-hit statuses, splash attacks, line-pierce shots, and repeated hit rolls
- Runtime combat now resolves attacks through damage ranges, crit chance, crit damage, and impact-style movement passives instead of only flat fixed hits
- Node-gated service flow for battles, per-visit-restocking market visits, unit training, engineers-guild repairs/upgrades, authored `?` event nodes, and immediate-outcome `?` event nodes
- Persistent player camp HP plus an engineers-guild modal for repairs and gold-funded camp upgrades
- Player run level-ups now also restore camp HP, and clearing a full region now fully repairs the player camp
- Centralized generic balance tuning in `data/gameConfig.js`
- Content-owned icon metadata for active skills and items so new content can be added without extra UI wiring
- Persistent gold rewards, region-end bonus rewards, a camp market whose offers are rolled from literal per-region item percentages with owned-item offer penalties, region-based item locks, visit-based restocks, and gold-based slot unlocking with catch-up slot progression
- Player run leveling with random level-up choices between active and passive skills, including the new enemy-conversion active skill path
- Enemy commander profiles with utility-scored battle decisions, run upgrades, and equipment choices
- Region-persistent enemy build slots that now start from the same shared melee/ranged bases as the player, while keeping commander-owned attributes, passives, equipment, and build-role intent across battles within the current region
- Full enemy regional planning that now gives each commander its own hidden gold, run build, camp-upgrade plan, gear drafts, and doctrine respec when a new region commander takes over
- Battle-time enemy spawns now come from those real regional build slots, each with its own runtime cooldown identity, instead of a single abstract shared roster id
- Faster enemy decision retries plus stronger pressure-aware skill, spawn, and equipment scoring
- Automatic battle-log export into the local `reports/` folder while running through Vite, plus automatic cleanup of older logs when a fresh run starts
- Enemy-focused battle debug modal plus darker readability shading for stacked marching units
- Seeded CLI AI automation with profile sweeps, scenario probes, scorecards, JSON reporting, and optional baseline comparison
- Enemy post-battle camp-upgrade planning
- Enemy run leveling with profile-driven upgrade choices and one equipped active skill
- Unit-slot rank progression with attribute allocation
- Unit-slot passive-ability progression with role-aware random choices every 3 ranks
- One lane
- One player resource that now scales upward across campaign progress through higher per-tick battle income and richer build-based kill rewards
- Victory gold now scales from mission stage, battle speed, spared resources, and rare bounty drops instead of from flat kill-count gold
- Offhand-capable weapons stay usable, but they operate at half effectiveness when carried in the off hand
- AI enemy
- Two camps
- Two shared opening unit bases mirrored by both factions

## Non-Goals For v1

- Multiplayer networking
- Multiple lanes
- Large permanent tech trees beyond the current per-run upgrade prototype
- Hero abilities
- Cloud or account-based save progression
- Final art or audio polish

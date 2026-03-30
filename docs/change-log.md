# Change Log

## 2026-03-30

- Re-authored the full live item roster's `chanceOfferInRegion1..4` values around much stricter rarity bands, so early regions now surface mostly starter-tier and modest gear while premium items stay blocked, rare, or genuinely late-game by region.
- Tweaked reward/market fallback filling so equal-chance items break ties with a tiny random roll instead of file order, preventing one "common" item from monopolizing offers just because it appears first in `data/itemDefinitions.js`.
- Retuned `Swarm Captain` after the global weapon-speed normalization: the profile now values `ranged` and `poke` pressure more explicitly, punishes unsupported frontline spam more strongly, and shifts some attribute/equipment preference away from pure attack-speed stacking toward mixed damage plus sturdier pressure.
- Re-normalized the full live weapon roster's `attackInterval` values so fast weapons still feel fast, normal weapons sit in a healthier middle band, and heavy hitters stay slow without collapsing into absurd attack-speed edge cases once build stats are applied.
- Tightened fresh-run opening parity again so battle one now clamps the enemy back to the shared starting run level as well as starter gear, preventing pre-upgraded enemy active skills like `War Drum II` from appearing before the enemy has actually earned levels in-run.
- Changed item-offer generation so `chanceOfferInRegion1..4` now behave like literal percent chances rolled once per reward or market set instead of repeated internal re-rolls, making `1%` drops genuinely rare while still using fallback filling to avoid empty reward or market slots.
- Re-economized enemy AI action, gear, upgrade, and skill scoring around tighter score bands plus minimal randomness so commanders keep stronger personalities without collapsing into perfectly deterministic picks.
- Reduced `Turncoat Order` over-dominance in both equip-time and cast-time scoring, and taught spawn scoring to read derived build power plus role tags more directly so the enemy waits less and deploys its real slot builds more proactively.
- Fixed the AI harness so scenario probes no longer inherit battle-start skill cooldowns, and made the player sparring bot use its intended profile/scoring path instead of silently defaulting to the wrong commander brain.
- Enriched replay and AI-log autoexports with battle context, summarized unit and skill definitions, enemy regional metadata, rounded candidate score data, and aggregate decision summaries for easier post-run analysis.
- Added a first campaign-level automation harness plus `npm run campaign:sim`, so regional route flow, market and event resolution, and multi-node economy/progression can now be probed in seeded reports alongside the existing battle AI suite.

## 2026-03-27

- Tightened early item pacing so heavy outliers like `Crossbow`, `Heavy Crossbow`, and `Iron Gauntlet` are no longer eligible in region 1 offers, making the new per-region offer weights read more like a progression curve instead of a loose rarity hint.
- Reduced early hidden enemy snowball by lowering region-entry hidden gold, raising the threshold for camp-spending decisions, and capping enemy camp-management to fewer purchases per battle.
- Stopped enemy ranged builds from auto-equipping melee weapons into `Off Hand`, so ranged regional slots no longer treat a free sidearm as an always-correct upgrade over the shared `Throwing Stone` opener.

- Replaced the mixed old equipment pool with a clean authored live roster in `data/itemDefinitions.js`, then reintroduced a narrow shield family as real offhand items with per-region offer weights and runtime stun-immunity support, a torso chest-armor family with authored armor/dodge profiles, an arms-gear family with speed bonuses plus authored proximity/ranged conditional effects, a leg-armor family with authored mobility and dodge variants, and a head-armor family with light dodge or heavy protection variants.
- Collapsed the old layered item-authoring path into one current weapon source that stores each weapon's full stat line, per-region offer chances, and special-effect payload in one place.
- Added direct runtime support for region-weighted item offers, line-pierce weapon shots, and repeated-hit weapons so the new roster can express effects like Heavy Crossbow piercing and Flail multi-roll attacks without legacy override scaffolding.

- Cleanup extensivo del runtime: los slots del jugador y del enemigo ahora persisten un solo `unitId`, se eliminaron los mirrors transicionales de ids de unidad y se quitaron las rutas de carga que intentaban reconciliar shapes viejas del profile y la campania.
- Simplified campaign/profile loading so version mismatches now rebuild against the current schema instead of carrying forward transitional migration branches.
- Tightened documentation and content authoring notes around the single-source-of-truth `unitId` model and the current no-backward-compat cleanup stance.

- Imported the attached `docs/weaponSheet.xlsx` balance pass into `data/itemDefinitions.js` as a data-driven weapon-sheet layer that overrides earlier authored weapon rows by id and adds the missing melee / ranged weapons in one place.
- Added spreadsheet-backed weapon stats for newly introduced weapons such as Wooden Shortsword, Iron Shortsword, Scimitar, Katana, Falchion, Greatsword, Great Axe, Spear, Throwing Axe, Throwing Knives, Shuriken, Bowler, Longbow, Heavy Crossbow, and Handcannon.
- Added item-driven `killRewardBonus` support so especially valuable weapons can increase the resource reward granted when their holder is killed, matching the balance sheet more closely.
- Reworked victory-gold calculation so battle rewards now come from mission stage, battle speed, spared supply, and rare bounty drops instead of adding direct kill-count gold.
- Changed region-clear rewards to grant a fixed 3 player run XP plus 2 unit-slot XP to each unlocked unit while still keeping the existing bonus-gold and full-camp-heal flow.
- Added derived damage ranges and crit stats on top of central attack power, so combat now rolls real min-max hits and critical strikes instead of only fixed attack-damage numbers.
- Renamed the `Battle Dash` unit passive to `Ramming` and made its movement burst now slam the first collided enemy for bonus damage plus a stun.
- Added drag-and-drop handling for already equipped gear in the unit sheet, so compatible items can now move between `Weapon` and `Off Hand` and any equipped item can be dragged back into inventory to unequip it.
- Adjusted player-slot sanitization so starter gear is still seeded for current slots that need it, but intentionally unequipped gear no longer silently reappears after a refresh.
- Added exact numeric attribute-help tooltip copy, player-camp recovery of 25 HP per player run level gained, and full camp restoration when a region is cleared.
- Added a generic 50%-effectiveness penalty for weapons carried in the off hand, keeping offhand-capable weapons flexible without letting them match full main-hand power.
- Rebalanced early and mid-run battle economy by adding mission-stage-scaled resource ticks, making kill-resource rewards depend on unit gear and rank, and raising full-repair pricing so army upgrades are less choked by overly tight gold/supply pacing.
- Changed market flow so stock no longer auto-restocks after purchases or victories and instead rerolls once per market visit, while newly unlocked unit slots now catch up to the lowest currently unlocked player-slot rank with matching attribute points and pending passive milestones.
- Renamed campaign `Event` node labels to `?`, made authored/immediate event modals show current gold, run level, and XP-to-next-level, and disabled event/training actions when the player cannot afford them.
- Added attribute helper tooltips in the unit sheet and guaranteed that each region-entry battle now connects to every node in the next map step so the first fork is always fully visible.
- Added the new active-skill path `Turncoat Order`, which converts the most threatening enemy unit at level 1 and 2 enemy units at later levels, and taught the AI to value and cast that new control skill.
- Added data-driven combat-status support for bleeding, burning, and poison-threshold kills, plus item-driven splash attacks and unit-owned support / proximity auras inside the shared combat system.
- Extended equipment aggregation and derived-unit stats so items can now author conditional melee/ranged bonuses and richer combat-effect payloads without adding one-off controller code.
- Added War Horn, Dueling Sword, Saber, Cloth Hood, Cloth Mantle, Spiked Leather Bracers, War Hammer, Hunter's Guild Signet, Bear Teeth Necklace, Iron Knuckles, Cloth Handwraps, and Metal Tower Shield to the item pool.
- Expanded unit-sheet and battle/debug readouts so builds with new armor, status, multi-target, or aura behavior are easier to inspect.
- Made the full war-path graph inspectable again by removing hard-disabled future nodes, centering the entry/exit nodes, strengthening the connection rendering, and adding direct path-highlighting on node hover/focus so route planning works more like Slay the Spire.
- Fixed the campaign-map connection layer so branches render against the real scrollable map width, use corrected node-center coordinates, and stay clearly visible instead of disappearing into the background.
- Fixed a camp-only regression where the connection-drawing `requestAnimationFrame` had been left inside `renderConfiguration()` instead of `renderCamp()`, which prevented the `.campaign-map-connections` SVG from being inserted at all.
- Improved the Training modal so it now shows both current gold and drill cost, and unaffordable drill buttons now read as disabled instead of looking fully available.
- Prioritized event outcome notifications ahead of queued reward/level-up modals and made those event notifications enumerate the concrete rewards or losses that were applied.
- Expanded the battle debug modal so enemy camp upgrades are listed explicitly and enemy unit gear readouts are easier to audit against the hidden regional state and exported reports.
- Tightened the war-path target again so internal route steps now aim for 3 to 5 nodes each on a fixed 5-lane map, individual nodes can branch into 1 to 3 destinations on the next step, and the full graph is meant to stay visible enough for route planning instead of only immediate choice confirmation.
- Expanded the war-path layout target from the older 16-node, 3-to-4-lane graph into a broader 8-step regional route with a fixed 5-lane map, 26 to 38 total nodes, and clearer visual support for 1-lane and 2-lane diagonal connections.
- Reworked war-path generation into a 3-to-4-lane interconnected region graph with line rendering in camp, richer per-region node budgets, 1 to 2 markets per region, 2 to 6 total event-type nodes per region, and an engineer pity rule that guarantees an early engineer in the next region if the previous region had none.
- Added region-completion bonus rewards so clearing a region exit battle now grants extra gold, player run XP, and unit-slot XP on top of the normal victory flow.
- Added region-based item locking plus an owned-item offer penalty, so items already equipped or sitting in inventory are slightly less likely to reappear and stronger gear can be delayed until later regions.
- Added automatic replay and AI-log export into the local `reports/` folder through a Vite bridge, clearing older report files automatically when a fresh run starts, and removed the old manual export buttons from battle debug.
- Rebuilt the battle debug overlay into a centered pause-on-open modal that hides player-side debug noise, removes recent-decision/export sections, and presents clearer enemy commander, regional-state, skill, passive, and full unit-build stat readouts.

## 2026-03-26

- Added darker overlap shading for same-position marching units so stacked pushes stay readable instead of completely hiding the column behind the front rectangle.
- Removed the redundant camp `campaign choice strip`, keeping the war-path panel focused on the compact node map plus the selected node description.
- Added a camp-only `H` debug modal for manually launching battle/services/events and instantly leveling the player run or unlocked unit slots without consuming the selected route.
- Tightened the in-battle debug overlay so it now shows enemy-side state only, while player/unit debug leveling moved to the camp debug modal.
- Changed battle-start skill behavior so both factions begin with their equipped active skills on full cooldown instead of starting ready on frame one.
- Converged the enemy away from `Raider` / `Slinger` foundations and onto the same shared `Melee Base` / `Ranged Base` opening units as the player, while keeping enemy-only runtime ids so battle spawn maps, cooldowns, logs, and harness scenarios stay unambiguous.
- Updated enemy slot persistence, regional respec planning, starter gear seeding, battle-roster translation, AI gear valuation, and AI automation scenarios so the enemy now truly builds forward from those shared bases instead of from separate authored archetypes.
- Locked the opening battle of a fresh run to true equipment parity by suppressing pre-battle enemy reward drafts and camp-planning passes until that first fight is resolved, so the enemy now enters battle one with only the same starter weapons as the player.
- Added phase-3 enemy regional parity: each region commander now owns an explicit hidden `enemyRegionalState`, and entering a new region triggers a full enemy respec of hidden gold, run upgrades, equipped skill, camp-upgrade plan, setup gear, and slot builds based on current region rules plus visible player progression.
- Extended region and commander data with region-strategy tags plus regional-planning modifiers, so new commanders can rebuild doctrine in a data-driven way instead of relying on one-off region branches.
- Replay exports now also carry the current enemy regional state in their metadata, making commander transitions easier to audit.
- Added phase-2 enemy spawn parity in battle: the enemy now deploys real commander-owned regional build slots with unique runtime ids and cooldowns instead of choosing from one shared abstract `raider` / `slinger` roster button.
- Added a shared `enemyBattleRoster` translation layer plus AI/logging/harness updates so replay exports, debug readouts, scenario probes, and batch simulation all understand slot-owned enemy builds rather than only authored enemy ids.
- Fixed a harness validation bug that had been checking the scripted player sparring bot's spawn ids against the enemy roster, which made automated results less trustworthy than intended.
- Added phase-1 regional enemy build persistence: enemy slots now keep commander-owned attributes, unit passives, equipment, mirrored player-slot ties, and build-role intent for the life of the current region instead of rebuilding those slot stats from scratch every battle.
- Updated enemy planning and battle boot so commander build roles now influence enemy stat growth, passive picks, reward-item valuation, and equipped-skill scoring, while battle still uses the existing abstract spawn roster for safety.
- Prepared later convergence work by keying enemy build ownership to the current region / commander pair, so a future full regional respec and true spawn-from-slot parity can be layered on without replacing the new save shape again.
- Refactored the player-side unit model away from closed `Militia` / `Archer` classes into free-build bases, with `melee-base` and `ranged-base` now acting as the player's persisted unit foundations while keeping enemy units on authored definitions for now.
- Introduced the player-base model that eventually converged on today's single `unitId` slot reference.
- Updated battle boot, camp flow, enemy planning readers, starter gear mappings, AI test data, and documentation so the player side now reads unit bases consistently while the enemy continues to evaluate builds from final derived stats and tags.
- Added a dedicated `docs/content-authoring-guide.md` in Spanish with a beginner-safe walkthrough for units, items, run skills, unit passives, campaign nodes/events, campaign regions, economy tuning, starter gear, and AI tag authoring.
- Added explanatory maintenance comments to the key content-owner and progression-reader files so new developers can understand which data belongs where and which runtime systems consume it.

## 2026-03-24

- Fixed the war-path victory handoff freeze caused by a mistyped pending-node helper inside `appController.js`, which had been throwing a `ReferenceError` as soon as a battle win tried to complete its campaign node.
- Tightened the first war-path pass so each region now starts on a real entry battle, every two-choice branch always includes at least one battle node, each region is capped at three special nodes, old branches lock properly after advancing, and market / engineers / training visits now consume the march even when the player leaves without buying anything.
- Simplified the war-path camp UI so it only shows the current region, removes the clear-route flow and stage readout, swaps node selection directly between choices, and keeps only the selected node's description instead of repeating both node descriptions inline.
- Changed chance-style nodes into player-facing `Event` nodes that resolve immediately on launch, and changed event setbacks that trigger combat to start that battle immediately instead of returning to camp first.
- Added a first-pass war-path campaign layer with 4 themed generated regions, 16 nodes per region, persistent node progress in the save file, region-based commander-profile switching, and a new camp mission panel that renders the current route, reachable node choices, and the currently selected next node.
- Replaced always-available `Start Battle`, `Market`, and `Camp Works` access with node-gated route actions, while preserving the underlying market, repair, camp-upgrade, inventory, unit-sheet, and reward systems.
- Added first-pass `Training`, `Event`, and `Random Event` node resolution in camp, including targeted gold-funded attribute training, authored event choice cards with success/failure summaries, random outcome resolution, and event-triggered battle escalation for failed choices.

## 2026-03-22

- Added profile-driven opener preferences to the enemy commander system so `Executioner Duke` converts stable early `Raider` pressure into `Slinger` support more reliably, and extended the AI harness with a profile-aware support-conversion scenario to catch one-note opener regressions automatically.
- Improved early-run enemy AI so it values its first real combat skill more strongly, re-equips stale enemy skill loadouts on profile load, mixes ranged support into early openings more reliably, and evaluates hidden equipment rewards from a small scored pool instead of a single blind item roll.
- Tightened the enemy AI with faster re-evaluation after failed or low-value choices, stronger camp-pressure-aware battle scoring, smarter buff timing, and better commander-style weighting for run upgrades, unit passives, and equipment choices.
- Added developer-facing AI-analysis tooling to the battle debug overlay: live recent-decision logging, replay JSON export, AI-log JSON export, and browser-side batch simulation against a scripted player sparring bot.
- Added a seeded CLI AI automation harness with data-driven player loadouts, scripted scenario probes, behavior scorecards, JSON report output, and optional baseline comparison for regression checks.
- Fixed the `Field Mending` heal visual crash by replacing the old sprite-tint assumption with a temporary red overlay that works with the project's rectangle-based unit render objects.
- Refined `Camp Works` into a compact player-only modal: enemy camp data is hidden, player gold is shown in the modal header, and camp repairs now offer 1 HP, 5 HP, or full-repair shortcuts with better discounts on larger repairs.
- Changed enemy camp damage to stop persisting between battles, so enemy camp upgrades still carry forward but every battle now starts against a fully repaired enemy camp.
- Added battle hotkeys for `ESC`, `H`, `1` to `5`, and `QWER`, and marked rare bounty enemies visually with a gold-tinted top marker before they drop extra gold on death.
- Added persistent player/enemy camp state with saved camp HP, gold-funded repairs, a shared camp-upgrade data model, and a new `Camp Works` modal in camp for player-side repairs and camp upgrades.
- Added leveled camp upgrades for camp projectile defense, camp max HP, lower unit spawn cooldowns, higher unit HP, higher unit speed, unit regeneration, and automatic between-battle camp repair, and merged those bonuses into the shared faction-bonus pipeline used at battle boot.
- Extended enemy post-battle planning so the enemy commander can now spend hidden gold on camp repairs and camp upgrades in addition to run upgrades, skill choices, and equipment evaluation.
- Added Plate Armor, Shortbow, Longbow, Morning Star, Barbute, Kettle Hat, Hide Armor, Padded Armor, Cloth Armor, and Flail to the item pool.
- Added fallback meta-choice buttons so player run level-up dialogs can grant gold and unit-passive dialogs can grant attribute points instead of forcing a skill/passive pick.
- Added persisted active-run tracking so the main menu can switch between `Play` and `Continue Run` / `New Run` states.
- Fixed run-reset flow inconsistencies so defeat-side `Back To Main Menu` and pause-side `Abandon Run` now clear the current run before leaving battle, while victory-side `Back To Main Menu` still preserves the active run.
- Renamed the defeat reset action from `Restart The Run` to `New Run` and simplified the pause menu to `Abandon Run` plus the debug toggle.
- Reworked the enemy AI around persistent commander profiles instead of flat randomness.
- Added shared AI scoring helpers so enemy battle actions, run-upgrade picks, equipped-skill selection, mirrored stat growth, and mirrored unit-passive choices all use the same data-driven evaluation approach.
- Added `aiTags` to units, active skills, passive skills, unit passives, and items so future content can participate in enemy decision-making without hardcoded id checks.
- Upgraded enemy post-battle equipment logic from simple slot preference checks to a profile-aware gear evaluation pass.
- Added enemy commander readouts to the battle debug overlay and documented the new AI-authoring path in `README.md`.

## 2026-03-21

- Initialized the repository for an expandable browser auto-battler prototype.
- Added documentation-first workflow rules and source-of-truth documents.
- Defined the initial game design, technical architecture, and data contracts.
- Implemented the first playable vertical slice:
  - single lane
  - player resource regeneration
  - unit costs and cooldowns
  - AI spawning
  - unit combat and base damage
  - win/lose states
- Added `TESTING.md` with a repeatable manual test checklist for the prototype.
- Added `PROMPT_TEMPLATE.md` with a cautious implementation prompt that enforces doc review, scalability, and regression safety.
- Restyled the interface toward a restrained medieval fantasy look while keeping the layout minimal.
- Moved spawn controls below the battlefield and added hover-based unit stat previews.
- Added subtle battlefield health bars for units.
- Added a defeat menu with a restart button.
- Fixed battlefield layout growth by moving to a dedicated fixed-aspect battlefield viewport.
- Moved the defeat menu into a dimmed overlay on top of the battlefield instead of below it.
- Added symmetric AI economy rules so the enemy now spends hidden resource and obeys cooldowns when spawning.
- Added per-unit kill rewards granted to the faction that gets the kill.
- Added visual projectile feedback for ranged attacks without changing damage timing.
- Reworked the HUD to use battlefield base bars, a compact supply square, victory and defeat overlays, and a collapsible debug panel.
- Switched passive resource income from continuous regeneration to discrete 10-resource ticks every 5 seconds.
- Fixed debug panel collapsing, moved the debug panel to the right, and tightened the desktop layout to avoid scrolling.
- Added default active skills for both player and AI with long cooldowns.
- Added hurt and death feedback animations for units.
- Compressed the HUD by moving unit, skill, and income details into hover tooltips so spawn buttons remain reachable.
- Added supply progress feedback, resource popups for all gains and spending, corrected base-bar sides, and added a visual War Drum flash cue.
- Removed the mistakenly added Spearman unit and realigned the docs with the intended roster.
- Moved unit and skill buttons into one shared control row, switched skill buttons to icon-style presentation, fixed tooltip placement, and added cooldown progress fills to action buttons.
- Refined the shared action row so unit spawns stay left and skills stay right, simplified button text, redesigned tooltips for readability, corrected tooltip anchoring above each control, and fixed action-button cooldown fills so they drain after use instead of animating backwards.
- Fixed the critical tooltip anchoring bug by positioning tooltips relative to the HUD layer, moved supply and action controls into one aligned control band, replaced skill placeholders with SVG icons from `img/`, and added warning toasts when the player clicks unavailable actions.
- Added first-pass application flow with a main menu, a camp screen before battle, a pause menu accessible by button or `ESC`, and extra navigation options on victory/defeat overlays.
- Restored visible unit cost text on spawn buttons, added red affordability feedback, and simplified unit tooltips to HP, damage, role, and speed only.
- Added local browser persistence for wins, losses, loadout slots, and unit-slot experience/levels.
- Reworked camp into a real loadout screen with 2 unit slots, 1 skill slot, available unit/skill cards, battle-start validation, and a reset-progress control.
- Battle now mounts only the units and skill equipped in camp, the debug panel gained win/lose/cull shortcuts, and the centered battle layout no longer reserves empty space for the debug column.
- Expanded camp to always show 5 unit slots and 3 skill slots, with 2 unit slots and 1 skill slot unlocked by default.
- Reworked camp equipping to use drag-and-drop into unlocked slots and replaced browser confirmation dialogs with an in-app modal warning.
- Allowed camp-screen scrolling so the meta layout can grow without compressing the interface.
- Removed `Restart Battle` from the victory menu while keeping it on defeat.
- Limited the enemy to one randomly selected active skill per battle for the current balance pass.
- Redesigned camp around a larger mission-prep layout with selected-unit details, mission placeholder, fixed unit slots, and a dedicated equipped-powers area.
- Changed unit slots from draggable loadout choices into fixed progression slots tied to `Unit 1` and `Unit 2`.
- Expanded total skill slots from 3 to 4 while keeping only 1 unlocked by default.
- Added a `Configuration` screen from the main menu and moved `Reset Progress` there.
- Fixed camp skill drag-and-drop so dropping a skill into an unlocked slot now equips it reliably.
- Updated camp skill cards to compact icon squares and made skill clicks reuse the selected-details panel.
- Reworked battle HUD around a shared details panel, 5 visible unit slots, 4 visible skill slots, battlefield-top resources, and a pause-toggled translucent debug overlay.
- Removed the battle subtitle and replaced battle slot hover tooltips with detail-panel updates.
- Stabilized the battle HUD so hovering different unit and skill details no longer resizes the slot band, and centered/scaled camp skill icons so they fill their square buttons cleanly.
- Locked the camp selected-details card to a stable size, enlarged the battle details card while shrinking slot controls slightly, and corrected the enemy base bar alignment back to the right battlefield margin.
- Matched the camp lower-band panel heights and compacted both camp and battle stat cards so their fixed-size detail panels can show common data without scrollbars.
- Expanded the active-skill pool with stun, heal, cooldown reset, temporary cooldown haste, and temporary strength-buff effects plus their associated battlefield visuals.
- Slimmed battle unit details down to HP, attack damage, role, speed, and cooldown only, removed the redundant details kicker, and centered battle slot text for both active and locked slots.
- Added slot attributes plus point allocation in camp, with unit cards showing pending-level-up badges and battle stats now derived from slot progression instead of only base unit definitions.
- Restructured the camp briefing screen so the action buttons sit higher, enlarged the selected-details panel, and replaced the unit tab strip with arrow-based inspector navigation.
- Refined the camp screen again by simplifying unit cards down to names only, expanding the extended-details stat list, cleaning up skill-detail typography, fixing attribute-row width shifts when `+` buttons appear, and aligning the top action row with the summary counters.
- Changed the defeat reset action into `Restart The Run`, which now resets camp progression and returns to camp instead of restarting the current battle.
- Added per-battle enemy stat scaling that mirrors player slot levels through randomized role-appropriate attribute allocation.
- Simplified battle unit details into a compact inline stat readout so the fixed details panel fits without boxed stat tiles.
- Tightened the camp summary row, shrank and centered unit-slot cards, defaulted camp inspection to the first unlocked unit slot, and assigned dedicated SVG icons to the remaining active skills.
- Removed `Back To Camp` from the defeat menu while keeping it available on victory and pause flows.
- Renamed the player-facing unit progression term from `Level` to `Rank` while keeping the same underlying slot-progression model.
- Added run-level progression for both player and enemy, including run XP, run level thresholds, owned active-skill levels, passive-skill levels, and enemy-side auto-picks between battles.
- Added a random starter active skill per run for both factions, limited at run start to either `Royal Tithe` or `War Drum`.
- Added a player level-up choice dialog in camp that rolls 3 random active/passive upgrades and applies the chosen skill or skill-level increase.
- Added passive run bonuses for supply-per-tick, faster income timing, extra supply on kills, active-skill cooldown reduction on kills, and higher base max HP.
- Changed the camp summary from wins/losses to player level plus XP-to-next-level and added a `Passive Skills Unlocked This Run` section.
- Applied passive run bonuses to battle economy, kill rewards, skill cooldown reduction, and base max HP for both factions.
- Changed the enemy's single equipped active skill from per-battle randomness to run-state progression that upgrades and re-equips between battles.
- Added unit-slot passive progression with role-aware random choice pools every 3 ranks, plus camp-side choice modals that open from the unit slot cards.
- Added unit passive effects for dash bursts, stun chances, dodge, ignored opening hits, regeneration, attack-slow aura, ranged split volleys, and melee guaranteed combo stuns.
- Added enemy-unit passive mirroring at battle boot and expanded the debug overlay to show enemy passives, enemy unit passives, and quick buttons for leveling the player run or unit ranks.
- Added the `Muster Call` run passive so later passive upgrades can duplicate every Nth unit spawn without hardcoding that effect into scene logic.
- Added a data-driven equipment system with starter weapons, reward-pool gear, run inventory, per-unit equipment loadouts, and enemy auto-equipping between battles.
- Equipment now modifies derived unit stats such as armor, piercing, dodge, stun chance, attack damage, attack range, movement speed, cost, cooldown, and melee/ranged weapon role.
- Added a post-battle item reward modal, an inventory modal, and per-unit equipment modals in camp.
- Expanded battle debug summaries so enemy unit entries now show their equipment alongside passive abilities and combat stats.
- Refined the camp reward/equipment flow so item rewards return cleanly to camp, equipment is handled through drag-and-drop icon squares with hover tooltips, and gear lists no longer clutter the unit-details panel.
- Expanded the reward-pool item roster with Hatchet, Leather Boots, Kite Shield, Sling, Leather Gloves, Leather Armor, and Throwing Lance, and documented the scalable content-authoring path for future skills, passives, and items.
- Added persistent gold rewards from victories, rare kill-gold bounty drops, a 5-offer camp market with buy/sell flow, and gold-based unlocking for additional unit slots and active-skill slots.
- Updated unit-slot unlocking so new slots immediately recruit a random standard player unit with starter gear, switched market and reward item rolls to weighted appearance chances, compacted the market to icon-plus-price cards with hover tooltips, fixed inventory selling, and added Pickaxe, Iron Boots, Sandals, Crossbow, Dagger, and Gambeson to the item pool.
- Hardened camp economy and unlock flows by flooring sell values to at least 1 gold, resetting newly unlocked unit slots to clean baseline progression data, and replacing stale future-recruit wording with generic unassigned-slot copy.
- Centralized generic balance tuning in `data/gameConfig.js`, moved active-skill and item icon metadata into the same definition files that own their gameplay data, removed the old shared camp description square, expanded the mission panel to full width, and replaced unit-card inspection with a larger unit-sheet modal that combines rank management, details, passive readouts, equipment slots, and draggable inventory items.
- Hardened player-slot loading so repaired or newly assigned unlocked slots always regain valid starter equipment instead of keeping a missing-weapon loadout after broken transitional data loads.
- Reshaped the unit-sheet modal into a more character-sheet-like composition with details on the left, equipment on the right, passive abilities below, and inventory in its own lower panel, while keeping the existing progression and drag/drop systems intact.
- Flattened the unit-sheet details area into one wider combined view so attributes and derived stats are visible at the same time, removing the extra tab/arrow toggle and repeated header copy.
- Tightened the unit-sheet modal again so it better matches the intended mockup: a denser details block, a compact silhouette-style equipment layout, and shorter passive/inventory panels that fit the sheet without wasting vertical space.
- Reworked the unit-sheet modal once more to improve readability: the sheet is wider, attributes and derived unit info are now stacked as separate sections, and the head-slot alignment is centered over the equipment silhouette.
- Hardened save/load maintenance by normalizing overflowed run and unit XP on load, validating pending upgrade-choice queues against current content definitions, preserving valid equipped gear when repairing missing starter weapons, and removing stale camp selected-detail state left over from the older inline-details UI.
- Persisted pending victory-gold summaries alongside reward-choice queues so refreshing during the post-battle reward flow keeps the gold breakdown visible instead of dropping it.

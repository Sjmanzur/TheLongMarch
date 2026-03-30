# Game Design

## Core Loop

1. The player starts on the main menu.
2. The player enters the camp screen before starting the next battle or resolving the next war-path node.
3. In camp, the player reviews fixed unit slots, equips active skills by dragging them into unlocked skill slots, and chooses the next reachable campaign node from the current war path.
4. During battle, the player gains resource over time, and later mission stages raise that income so upgraded armies can still be fielded.
5. The player spends resource to spawn equipped units, respecting cooldowns.
6. Enemy AI follows the same spawn rules as the player, using its own hidden resource pool, unit costs, and cooldowns.
7. Units advance along a single lane toward the opposing base.
8. Units stop when enemies are in range, attack until the target dies, then continue marching.
9. Defeating a unit grants a resource reward to the faction that landed the killing blow, with that reward derived from the unit's current build value rather than from a flat archetype-only payout.
10. Ranged units show visible projectile travel as combat feedback without changing damage timing.
11. Units that reach the enemy camp damage it directly.
12. The match ends when one camp reaches zero HP.
13. Victory grants 3 XP to the unlocked player unit slots that participated in the battle.
14. Victory also grants 1 run XP to both the player run and the enemy run.
15. When the player run levels up, camp presents 3 random upgrade choices drawn from active and passive skills, the player camp also recovers 25 HP, and the player chooses 1.
16. Instead of taking one of those run-upgrade choices, the player can take 30 gold from the same modal.
17. When the enemy run levels up, it chooses 1 upgrade from its own scored pool based on its current commander profile and the player's current build, then re-evaluates which owned active skill should be equipped for the next battle.
18. Every 3 unit ranks, that unit slot earns 1 passive-ability choice from a role-appropriate random pool of 3 options.
19. When a unit slot has a passive choice waiting, clicking that unit slot in camp opens a required choice modal for that unit.
20. Instead of taking one of those unit-passive choices, the player can take 1 extra attribute point for that slot from the same modal.
21. After each victory, the player also gets a battle-reward choice between 3 random equipment items.
22. Victory also grants persistent gold based on mission stage, battle speed, spared supply, and any rare bounty drops earned during that battle.
23. Player camp HP persists between battles instead of fully resetting after every victory.
24. The chosen item is added to the run inventory and can be equipped onto a unit from camp.
25. After each victory, the enemy also evaluates a hidden percent-rolled reward mini-pool, selects the most valuable equipment option for its current build, and equips it if the upgrade is worthwhile.
26. The campaign run is structured as 4 themed regions with an entry battle, an exit battle, and a generated branching route between them.
27. Each internal route step renders as an interconnected node graph inspired by Slay the Spire on a fixed 5-lane map, with 3 to 5 nodes per step so committing to one branch can block nodes farther ahead.
28. Each node should connect to 1 to 3 nodes on the next step, with adjacent-step links allowed to shift straight ahead, 1 lane, or 2 lanes.
29. The full regional graph should stay visible in camp so the player can plan future routes instead of only seeing the immediately reachable next choice.
30. The first node of every region is always a battle.
31. Reachable campaign nodes can currently be:
  - Battle
  - Market
  - Training
  - Engineers Guild
  - `?` Event
32. Each region now budgets 1 to 2 `Market` nodes, 2 to 6 total `Event`-type nodes, and 0 to 1 `Engineers Guild` nodes, with an engineer pity rule that guarantees an early engineer in the next region if the previous region had none.
33. Market access is node-gated instead of always available, and still offers 5 random non-repeating items for gold while allowing unused equipment to be sold for a fraction of its price.
34. Market stock no longer auto-refreshes after battles or purchases; instead, each separate market visit rerolls a fresh offer set.
35. Items the player already owns in equipment or inventory are still eligible for rewards and market offers, but their effective offer chance is reduced by 20% compared to unseen items.
36. Some items are region-gated, so stronger gear only starts appearing from later regions onward.
37. Engineers Guild access is also node-gated instead of always available, and it still handles player camp repairs plus persistent camp upgrades.
38. Training nodes let the player spend gold to buy 1 specific attribute point for 1 chosen unlocked unit slot, while the training modal shows both drill cost and current gold and disables unaffordable drill buttons.
39. Event nodes can either present authored modal choices with success odds and mixed rewards or punishments, or resolve an immediate random road outcome on launch.
40. Event modals show the player's current gold, level, and XP-to-next-level, and any choice that cannot be paid for is shown as inactive.
41. Event setbacks that escalate into combat launch the battle immediately instead of returning to camp first.
42. Clearing a region exit battle grants an extra region-completion reward on top of the normal battle reward flow, currently front-loaded as bonus gold plus 3 player run XP plus 2 unit-slot XP to each unlocked unit, and also fully repairs the player camp.
43. Gold can also unlock additional unit slots and active-skill slots in camp, with each new slot costing more than the last.
42. Enemy camp damage does not persist between battles, so each new battle starts with the enemy camp at full HP.
43. The enemy commander can still spend hidden gold on camp upgrades between victories through the same shared system, but enemy camp-repair details are not shown to the player in camp.
44. Each war-path region also assigns its own enemy commander profile, so the enemy personality can change as the run advances from region to region.
45. Enemy state now persists by region rather than across the full campaign: the current commander owns that region's hidden run levels, equipped skill, gold, camp upgrades, and slot builds for as long as that region lasts.
46. When the campaign advances into a new region, the new commander performs a full hidden respec of the enemy state based only on the current region rules and the player's visible progression:
  - run upgrades and equipped skill are rebuilt
  - hidden gold is reseeded
  - camp upgrades are replanned
  - slot builds and their gear are rebuilt
47. Enemy regional build slots then belong to that current region's commander and persist their attributes, unit passives, equipment, and build-role intent across battles within that region.
48. Battle-time enemy spawns now come from those real regional build slots, so each enemy build has its own cooldown identity instead of sharing one abstract archetype button.
49. Enemy units also scale from player slot progression:
  - melee enemy units invest mirrored level-up points through commander-profile weights over Strength, Agility, and Vitality
  - ranged enemy units invest mirrored level-up points through commander-profile weights over Agility, Dexterity, and Vitality
50. Enemy slots still catch up from mirrored player rank thresholds, but that pressure is now added onto the current regional build state instead of rebuilding fresh enemy slot stats every battle.
51. Enemy units also receive hidden role-appropriate passive abilities based on those mirrored rank thresholds, chosen through the same commander-profile heuristics and then kept for the rest of the current region.
52. Each enemy region uses one hidden commander profile such as a defensive bulwark, fast skirmisher, swarm leader, or burst-focused executioner so it plays with a readable personality instead of flat randomness.
53. Enemy battle decisions should re-evaluate quickly after a failed or low-value choice instead of sitting idle through the full normal decision interval.
54. Enemy skill timing should avoid wasteful self-buff recasts, lean harder into emergency defense when the enemy camp is threatened, and lean harder into finishing pressure when the player camp is already weak.
55. Enemy between-battle choices should bias run upgrades, unit passives, active-skill equips, equipment reward picks, and regional respec plans toward the current commander style, the current region theme, the player's visible build, and the enemy's own persistent regional builds instead of relying on flat random preference.
56. Burst-focused commanders such as `Executioner Duke` should convert an early successful frontline into ranged support pressure when the lane is stable, instead of defaulting to endless identical frontline spam every battle.

## Match Rules

- Match type: single-player versus AI
- Lane count: 1
- Starting resource: 40
- Maximum resource: 100
- Resource income starts at 10 every 5 seconds and rises by 2 every 2 mission stages
- Enemy starting resource: 40
- Enemy maximum resource: 100
- Enemy resource income starts at 10 every 5 seconds and rises by 2 every 2 mission stages
- Battle-start skill cooldown: full cooldown for both factions
- Victory: enemy camp HP reaches 0
- Defeat: player camp HP reaches 0
- Victory gold starts from a mission-stage base value and increases with later stages.
- Victory gold also gains a speed bonus when the battle is won quickly, still gains thrift gold from spared supply, and still adds rare bounty drops from enemy kills.
- Enemy kills no longer add direct bonus gold on their own.
- Rare bounty drops from enemy kills are intentionally uncommon.
- Rare bounty enemies should be visually identifiable through a yellow-gold tint layered over their normal color.

## Unit Roster

### Player

- Melee Base
  - Cheap frontline starting base
  - Fast spawn cycle
  - Reward on death: 5
  - Further identity comes from slot attributes, equipment, unit passives, run bonuses, and camp bonuses
- Ranged Base
  - More expensive ranged starting base
  - Slower spawn cycle
  - Reward on death: 5
  - Further identity comes from slot attributes, equipment, unit passives, run bonuses, and camp bonuses
- No third player base is in scope for this iteration.

### Enemy

- Enemy regions now start from mirrored Melee Base and Ranged Base foundations that share the player's opening combat stats and starter weapons.
- Those mirrored enemy foundations keep enemy-only runtime ids, colors, and death rewards so spawn maps, cooldowns, logs, and debug summaries stay unambiguous.
- The first battle of a fresh run enforces strict starter-gear parity: the enemy keeps only those base starter weapons and does not pre-spend hidden reward drafts or camp-planning passes before that opener resolves.
- Further identity comes from commander-selected build roles, mirrored attributes, equipment, unit passives, run bonuses, and camp bonuses.

## Camp Rules

- Each side has one camp with a fixed HP pool that can be upgraded during the run.
- Player camp HP persists between battles, while the enemy camp starts each battle at full HP.
- Camps do not move.
- By default, camps deal no passive damage.
- Camp upgrades can add a defensive projectile attack against nearby enemies.
- Any hostile unit in camp attack range can damage the camp using its normal attack cadence.
- The player can spend gold in camp to repair 1 HP at a time, repair 5 HP at a discounted rate, or repair the camp to full at a larger but now meaningfully scaled discount instead of near-free full restores.
- Camp upgrades can currently improve:
  - camp projectile defense
  - camp max HP
  - unit spawn cooldowns
  - unit max HP
  - unit movement speed
  - unit regeneration
  - automatic between-battle camp repair
- Each camp upgrade has 5 levels.

## UX And Presentation Rules

- The interface should read as minimalist medieval fantasy rather than modern sci-fi or clean SaaS UI.
- The application now has four high-level screens:
  - main menu
  - configuration
  - camp
  - battle
- The main menu is the first screen shown on launch.
- If no run is currently active, the main menu contains the game title plus `Play` and `Configuration` buttons.
- If a run is already active, the main menu shows `Continue Run`, `New Run`, and `Configuration`.
- The camp screen is the staging screen between main menu and battle.
- The configuration screen currently contains:
  - reset progress
  - back to main menu
- Camp currently shows:
  - player level
  - player XP toward the next level
  - persistent gold
  - current camp HP
  - 5 unit slots
  - 4 active skill slots
  - 2 unlocked unit slots by default
  - 1 unlocked active skill slot by default
  - currently owned active skills
  - passives unlocked during the current run
- Camp active skills are inspected through compact hover tooltips on the skill cards and equipped skill slots.
- Camp active skills use compact square icon cards with centered SVG artwork and are equipped by dragging them into unlocked skill slots.
- All current active skills now use dedicated SVG artwork in camp and battle instead of fallback monograms.
- Unit slots use player-facing names that continue by slot order:
  - Unit 1
  - Unit 2
  - later unlocked slots continue as Unit 3, Unit 4, and Unit 5
- Camp allows vertical scrolling so the meta screen can expand without compressing the layout.
- Unit slots are fixed progression slots and are no longer manually equipped in camp.
- Unit slots are fixed progression slots and can also carry equipment loadouts.
- Active skills are equipped by dragging their cards into unlocked skill slots.
- Locked slots stay visible as future unlock hooks but cannot be used yet.
- The next locked unit slot and the next locked skill slot can now be unlocked with gold in camp.
- Unlocking an extra unit slot now immediately assigns a random standard melee or ranged player base to that slot.
- Newly unlocked unit slots now catch up to the lowest currently unlocked player slot rank, start with the matching unspent attribute-point budget, queue any passive-choice milestones that rank implies, and still receive their normal starter weapons.
- Camp includes:
  - a full-width war-path campaign panel
  - a primary route-action button that changes with the currently selected node
  - an inventory button
  - a back to main menu button
- The war-path panel shows:
  - the current region and its theme
  - the current region's enemy commander profile
  - a compact full-region node map with the entire route visible for planning
  - internal route steps on a fixed 5-lane map that each roll 3 to 5 nodes
  - clearly readable 1-to-3-way branch connections from each node into the next step
  - only the selected node's description
- Selecting a node in the war-path panel immediately replaces the previous pending choice instead of requiring a separate clear step.
- Launching a Market, Engineers Guild, Training, or Event node commits that branch of the march, so the sibling choice is lost even if the player leaves without buying anything.
- A fresh run or newly entered region starts with its entry battle already selected.
- The camp-works modal is player-facing only and keeps the information compact:
  - current player camp HP
  - player gold shown at the upper right
  - repair shortcuts for 1 HP, 5 HP, and full repair
  - player camp-upgrade cards
- The camp-works modal is normally reached through an `Engineers Guild` node and its exit action finishes that node once the player is done there.
- The market modal is normally reached through a `Market` node and its exit action finishes that node once the player is done shopping.
- Training nodes open a modal that lets the player buy 1 targeted attribute point for 1 chosen unlocked unit slot before continuing the march, shows current gold alongside drill cost, and still advances the route if the player leaves without buying.
- Event nodes open authored choice cards that show success odds plus success and failure summaries.
- Event choice buttons become inactive when the player cannot currently afford their gold cost.
- Immediate-outcome event nodes apply their rolled result as soon as the player launches them and then advance the route.
- Clicking an unlocked unit slot opens a unit-sheet modal for that unit.
- The camp main screen no longer keeps a persistent selected unit or skill detail square.
- Unit slot cards now act as entry points into the unit sheet instead of expanding details inline on the main camp screen.
- The unit sheet follows a character-sheet composition:
  - a compact rank-and-details block on the upper left
  - a silhouette-style equipment block on the upper right
  - passive abilities on the lower left
  - available inventory items on the lower right
- Unit-sheet inspection now uses one combined details view instead of separate tabs.
- The selected unit header stays stable at the top of the sheet:
  - unit name as title
  - role as subtitle
  - rank and XP progress as supporting text
- The details view now separates slot attributes from derived combat stats so the sheet stays readable:
  - a compact summary strip first
  - attributes in their own section
  - derived combat stats in a separate section directly underneath
- Attribute helper tooltips now show exact per-point impact:
  - Strength: +2 melee attack damage
  - Agility: +4 move speed and -0.04 attack interval
  - Dexterity: +2 ranged attack damage and +8 range
  - Vitality: +10 max HP
- The camp action buttons sit in the top summary row so the screen reads like a compact mission briefing instead of a split details dashboard.
- The camp action buttons align with the player-level summary cards in the top summary row.
- The camp summary row keeps the smaller player-level / XP counters on the left and a tighter grouped action cluster on the right.
- The mission-selection panel now fills the full width of the top camp stage after removing the old shared description square.
- The camp lower-band panels for unit slots and equipped skills should visually share the same outer height.
- Camp unit-slot cards only need to show the unit name, keeping the cards smaller and cleaner.
- Camp unit-slot cards are compact, centered, and smaller in height so more of the lower band reads at a glance.
- Unit slot progression is informational only for now:
  - slots start at Rank 1
  - victory grants 3 XP to unlocked active unit slots only
  - first rank-up happens immediately at 3 XP
  - later rank requirements increase by 3 each time
  - each rank-up grants 1 unspent attribute point for that slot
  - every 3 ranks the unit slot gets a passive-ability choice
  - camp slot cards show a badge when attribute points or passive choices are waiting
  - the attribute panel is shown first when selecting a unit
  - attributes are:
    - Strength: affects melee attack damage
    - Agility: affects movement speed and attack speed
    - Dexterity: affects ranged attack damage and ranged attack range
    - Vitality: affects max HP
- Camp extended unit details now show:
  - max HP
  - speed
  - melee or ranged attack damage
  - attack speed
  - range for ranged units only
  - cost
  - cooldown
- The unit sheet shows the unit's currently unlocked passive abilities.
- Unit passive abilities have levels, and once a passive is chosen its upgraded versions can appear again in later unit-passive choice pools.
- The unit-passive choice dialog also includes a small fallback button that grants 1 extra attribute point instead of a passive.
- Unit and equipment `attackDamage` now act as a central power value, while actual per-hit damage is rolled inside a derived runtime range that depends on stats, gear, and temporary battle effects.
- Critical chance and critical damage are also derived combat stats and are shown in camp/debug readouts.
- Current unit passive pool includes:
  - Ramming
  - Stunning Blows
  - Nimble Footwork
  - Iron Guard
  - Battle Recovery
  - Dulling Aura
  - Twin Volley for ranged units only
  - Crushing Combo for melee units only
- The player begins each new run with exactly 1 owned active skill, randomized between `Royal Tithe` and `War Drum`.
- Active skills and passive skills each have levels, and choosing an upgrade adds the next level of that skill into the future upgrade pool.
- Passive skills available in the current prototype can improve:
  - supply gained per income tick
  - time between income ticks
  - supply gained per kill
  - active-skill cooldown reduction per kill
  - base max HP
  - every 4th unit spawn creating 2 of the same unit
- Camp shows a level-up dialog whenever the player returns from battle with pending run-upgrade choices.
- The camp level-up dialog presents 3 random upgrade choices and the player must choose 1 before continuing normal camp planning.
- The camp level-up dialog also includes a small fallback button that grants 30 gold instead of a skill choice.
- Camp includes a dedicated `Passive Skills Unlocked This Run` section so the current run bonuses stay visible.
- Camp also includes:
  - a battle-reward modal after victories
  - an inventory modal for unequipped items
  - a market modal for buying and selling equipment with gold
  - a unit-sheet modal accessible from each unlocked unit card
- Choosing a battle-reward item adds it to the run inventory and returns the player to camp without automatically opening the unit-sheet modal.
- The battle-reward modal also summarizes the gold gained from that victory.
- The market offers 5 non-repeating items at a time from the same shared item families as rewards.
- Each item's `chanceOfferInRegionX` is treated as a literal percent chance rolled once per reward or market set, not as a relative weight; `0` blocks that region entirely and `1` is meant to feel genuinely rare.
- Battle-reward item choices also come from the same percent-rolled item pipeline as the market.
- Buying from the market adds the item directly to the run inventory.
- Selling works only on unequipped inventory items and returns a fraction of the item's market price, with a minimum sell value of 1 gold.
- The unit-sheet modal shows available items as small draggable icon squares with hover tooltips instead of large click-to-equip cards.
- Equipped items can also be dragged back into inventory to unequip them, and offhand-capable items can be dragged between `Weapon` and `Off Hand` when the current loadout allows it.
- The unit-sheet modal arranges equipped slots as a compact body-layout silhouette:
  - Head centered above the upper equipment pair
  - Torso and Arms side by side
  - Weapon and Off Hand side by side
  - Amulet and Legs in the bottom row
- The unit-sheet modal is the only place in camp that shows unit details, passive readouts, and equipment loadout information.
- While dragging an item in the unit-sheet modal, the matching slot is highlighted and the incorrect slots are visibly darkened.
- If the unit-sheet modal content overflows the viewport, the modal itself and the available-item area can scroll.
- The camp main screen no longer reserves a shared unit/skill description square; unit details are inspected inside the unit-sheet modal and skill details are inspected through hover tooltips.
- Battle shows a title-only header and a pause button, without a descriptive subtitle under the game title.
- The battle bottom band now always shows:
  - a shared unit/skill details panel on the left
  - 5 visible unit spawn slots in the center
  - 4 visible skill slots on the right
- The battle details panel keeps a stable footprint so hovering different units and skills does not resize the rest of the HUD.
- The battle details panel is intentionally larger than the slot controls so unit and skill information remains readable without internal scrolling during normal play.
- Camp and battle details panels should use compact stat presentation so common unit/skill data fits without internal scrolling during normal play.
- Locked battle slots remain visible but are not interactable until unlocked in camp.
- Hovering a battle unit or skill slot updates the shared details panel instead of opening floating button tooltips.
- Active skill buttons use icon-first presentation with themed SVG artwork instead of persistent text labels in the main HUD.
- The player's current supply is shown inside the battlefield area near the top center.
- Hovering the battlefield supply display shows how much passive supply is gained over time.
- Passive supply gains show a brief floating popup over the battlefield supply display.
- Any supply change, including gains and spending, shows a brief floating popup over the battlefield supply display.
- The passive-income progress bar is no longer shown in battle.
- Spawn and skill buttons show cooldown state with a faded progress fill in the slot background, staying full while ready and draining after use until the control becomes available again.
- Attempting to use a unit or skill while it is unavailable shows a brief warning rather than failing silently.
- Spawn buttons show their cost directly on the button, and the cost turns red when the player cannot afford that unit.
- Battle unit details show only HP, attack damage, role, speed, and cooldown, without a separate `Details` title line.
- Battle unit details use a compact inline stat line instead of boxed stat tiles so the panel fits without scrolling.
- Battle unit-slot text and locked-slot text are centered inside their slot buttons.
- Battle always shows all 5 unit slots and all 4 skill slots, while only unlocked equipped content is interactable.
- The two current player base slots are shown to the player as `Unit 1` and `Unit 2` in both camp and battle.
- Base health is shown as bars over the battlefield rather than as top status cards.
- The player base bar appears on the left and the enemy base bar appears on the right.
- The enemy base bar should sit against the right-side battlefield margin rather than drifting inward toward the center.
- The layout should fit on normal desktop play without page scrolling.
- Units display subtle but readable in-world health bars.
- Units briefly shake when damaged and fade out when killed.
- Battle includes a pause menu that can be opened with a button or the `ESC` key.
- The pause menu offers:
  - abandon run
  - show or hide the debug overlay
- Pressing `H` in camp opens a developer-only debug modal for manual service/event launches plus instant player/unit leveling.
- Keyboard shortcuts are available in battle:
  - `ESC`: pause or resume
  - `H`: show or hide the debug overlay
  - `1` to `5`: try to spawn the matching unit slot
  - `Q`, `W`, `E`, `R`: try to activate skill slots 1 to 4
- On victory, the game dims the battlefield and shows an outcome menu centered on top of the battlefield with:
  - back to camp
  - back to main menu
- On defeat, the outcome menu includes:
  - new run
  - back to main menu
- The defeat menu does not show `Back To Camp`.
- Choosing `New Run` from the defeat menu resets the current camp progression and returns the player to a fresh camp state.
- Choosing `Back To Main Menu` from the defeat menu also resets the current run before returning to the main menu.
- Choosing `Abandon Run` from the pause menu resets the current run and returns to the main menu.
- Camp does not require manual unit equipping for the current two unlocked unit slots.
- Camp warns before battle start with an in-app confirmation dialog if the unlocked active skill slot is left empty.
- The player can equip owned active skills in camp, while passive skills are always-on once unlocked for the run.
- The enemy keeps its own run level, owned skills, passive bonuses, currently equipped active skill, hidden gold, camp upgrades, and slot builds between battles within the same region.
- That hidden enemy progression is still intentionally conservative in early regions: opening parity suppresses pre-battle setup, early hidden gold is lower than before, and post-battle camp spending is capped so the second battle does not jump into a full camp-upgrade stack too easily.
- The enemy does not keep one commander for the full run anymore; a new region can assign a new commander and trigger a full hidden respec of that region-owned enemy state.
- Enemy regional build slots now persist for the life of the current region, then are replaced by the next commander's freshly replanned regional doctrine when the campaign advances.
- Enemy camp damage still does not persist between battles, even though enemy camp upgrades and hidden gold now belong to the current region commander.
- Debug information is now an in-battle translucent overlay that is toggled from the pause menu instead of a permanent side panel.
- The battle debug overlay now focuses on enemy-only runtime information: enemy economy, commander/regional state, enemy camp upgrades, skills, passives, build summaries, and AI-analysis tools.
- The battle debug overlay also shows enemy equipment data through the enemy unit debug entries.
- The battle debug overlay also shows the current enemy commander profile so AI behavior can be understood while testing.
- The battle debug overlay is now a centered pause-on-open modal, and battle logs are exported automatically into the local `reports/` folder instead of through manual debug buttons.
- Active skills start battles on full cooldown for both factions instead of beginning ready on frame one.
- The current active skill pool contains:
  - Gain 50 supply instantly
  - Deal 20 damage to all enemy units
  - Stun all enemy units for 5 seconds
  - Heal all friendly units by up to 10 HP
  - Reset all current unit and skill cooldowns
  - Reduce current and new cooldowns by up to 2 seconds for a short duration
  - Make all friendly units stronger for 10 seconds
  - Convert the most threatening enemy unit, then 2 units at later levels
- When War Drum is used, the battlefield gives a brief visual flash so the player can notice the effect.
- When the stun skill is used, the battlefield gives a blue flash and affected enemy units blink while stunned.
- When the heal skill is used, affected units briefly show a fading red overlay.
- While the cooldown-shortening skill is active, the battlefield visibly desaturates.
- While the strength-buff skill is active, affected units gradually grow in size.
- When multiple marching units overlap in the same space, their rectangles darken and lose some opacity so stacked pushes remain readable.
- Active skills have long cooldowns and are now part of pre-battle loadout planning.
- The debug panel includes developer shortcuts to win, lose, or instantly clear enemy units.

## Equipment Rules

- Units can equip:
  - head gear
  - torso gear
  - legs gear
  - weapons
  - off-hand items
  - arms gear
  - amulets
- The current live item pool is intentionally narrow and content-owned: weapons plus offhand shields, chest armor, arms gear, leg armor, and head armor, even though the loadout layout still reserves the wider equipment silhouette for future expansions.
- Weapons can be one-handed or two-handed.
- Weapons define whether the unit currently fights as melee or ranged.
- Two-handed weapons prevent using an off-hand item at the same time.
- If a weapon is allowed in the off hand, its item-provided effects are only 50% effective there.
- Enemy ranged builds no longer auto-equip melee weapons into `Off Hand`; that sidearm flexibility is preserved for the player loadout system, but the enemy planner now keeps ranged slots focused on their actual ranged build identity.
- The current starter weapons are:
  - Unit 1 / Melee Base: Club
  - Unit 2 / Ranged Base: Throwing Stone
- Equipment can modify both slot attributes and combat stats.
- Current extra combat stats introduced by equipment are:
  - piercing damage
  - stun chance
  - on-hit status application
  - multi-target splash attacks
  - line-pierce shots
  - repeated hit rolls
- Piercing damage ignores the same amount of target armor.
- Stun chance gives a chance to stun the current target on hit.
- Bleeding causes a unit to take flat damage every second while the status lasts.
- Burning causes a unit to take damage every configured distance traveled while the status lasts.
- Poisoning creates a death threshold: once the unit's HP is reduced to that poisoned threshold or lower, it dies immediately.
- Splash attacks can hit multiple enemy units in the same swing when equipment grants extra targets and splash radius.
- The current weapon roster actively uses bleed, splash, line-pierce, repeated-hit, stun, and kill-reward hooks. Burning and poisoning are implemented in runtime and ready for future content, even though the current weapon table does not yet ship a live burning weapon and all current poison chances are zero.
- The current shield roster actively uses armor, stun chance, kill-reward scaling, literal per-region offer percentages, and one live immunity hook through `Kite Shield` stun immunity.
- The current chest-armor roster actively uses armor, dodge chance, kill-reward scaling, and literal per-region offer percentages through the `torso` slot.
- The current arms-gear roster actively uses attack-speed modifiers, armor, kill-reward scaling, literal per-region offer percentages, a proximity-damage aura on `Spiked Leather Vambraces`, and a ranged-only range bonus on `Hunter Gloves`.
- The current leg-armor roster actively uses movement bonuses, armor, kill-reward scaling, literal per-region offer percentages, and a dodge-focused mobility variant through `Felt Boots`.
- The current head-armor roster actively uses armor, kill-reward scaling, literal per-region offer percentages, and a light dodge-focused variant through `Cloth Hood`.
- Current reward-pool weapons include:
  - Dagger
  - Wooden Shortsword
  - Iron Shortsword
  - Dueling Sword
  - Saber
  - Scimitar
  - Katana
  - Falchion
  - Longsword
  - Greatsword
  - Handaxe
  - Great Axe
  - Mace
  - Morning Star
  - Flail
  - Spear
  - Pickaxe
  - War Hammer
  - Iron Knuckles
  - Throwing Axe
  - Throwing Knives
  - Shuriken
  - Bowler
  - Shortbow
  - Longbow
  - Crossbow
  - Heavy Crossbow
  - Handcannon
  - Sling
- `Club` and `Throwing Stone` remain starter-only weapons and are not part of the normal reward/market pool.
- Shields are all offhand-only and can enter rewards/markets through their authored regional offer percentages.
- Chest armors are all torso-only and can enter rewards/markets through their authored regional offer percentages.
- Arms gear is all arms-slot-only and can enter rewards/markets through its authored regional offer percentages.
- Leg armor is all legs-slot-only and can enter rewards/markets through its authored regional offer percentages.
- Head armor is all head-slot-only and can enter rewards/markets through its authored regional offer percentages.
- Current example equipment effects include:
  - flat cost changes
  - flat attack-damage changes
  - damage-variance changes around the rolled min-max hit range
  - attack-speed changes through attack-interval adjustment
  - range changes
  - movement-speed changes
  - cooldown changes
  - piercing-damage bonuses
  - stun-chance bonuses
  - on-hit bleed applications
  - multi-target splash attacks
  - line-pierce shots
  - repeated hit rolls
  - kill-reward bonuses on especially valuable weapons

## Expansion Hooks

- Additional lanes can be represented as lane identifiers in match rules and spawn orders.
- Factions can extend unit definitions with tags and modifiers.
- Upgrades can modify shared resource flow, spawn cooldowns, and unit stats.
- Abilities can be modeled as reusable effects attached to units or bases.
- Multiplayer can swap the AI controller for a networked input controller without replacing combat rules.

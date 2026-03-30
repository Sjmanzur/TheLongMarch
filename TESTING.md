# Testing Guide

Use this checklist after any gameplay or UI change. If behavior changes, update this file in the same task.

## Setup

1. Run `npm install` if dependencies are not installed.
2. Run `npm run dev`.
3. Open the local Vite URL in a desktop browser.

## Core Smoke Test

1. Confirm the page loads to the main menu without a blank screen or console-crash behavior.
2. Confirm the main menu shows the game title plus `Play` and `Configuration` when no run is active, or `Continue Run`, `New Run`, and `Configuration` when a run is active.
3. Click `Play` and confirm the camp screen appears.
4. Confirm the camp screen shows player level, XP-to-next-level, gold, and camp HP, plus a full-width war-path panel, grouped action buttons, available active powers, a passive-skills section, unit slots, and skill slots.
5. Confirm the camp screen can scroll vertically without breaking layout.
6. Confirm the top camp stage no longer shows a persistent shared unit/skill description square.
7. Click an unlocked unit slot and confirm a unit-sheet modal opens instead of replacing content inline on the camp screen.
8. Confirm the `Unit Slots` panel and `Equipped Skills` panel in the lower camp band visually match in height.
9. Return to the main menu and open `Configuration`.
10. Confirm the configuration screen shows `Reset Progress` and `Back To Main Menu`.
11. In camp, select a reachable `Battle` node and use the primary route-action button, then confirm the battle starts with the title, battlefield-top resources, visible skill slots, visible spawn slots, and battlefield render.
12. Confirm the match begins immediately and enemy units start spawning after a short delay.
13. Confirm the interface reads as minimalist medieval fantasy rather than modern neon or sci-fi.
14. Confirm the spawn controls are displayed below the battlefield.
15. Confirm the battlefield reaches a stable size and does not keep growing while the match runs.
16. Confirm debug is no longer a permanent side panel.
17. Confirm the game fits on a normal desktop viewport without page scrolling during battle.
18. Confirm all skill and spawn buttons are reachable and clickable without scrolling.
19. Confirm the bottom battle band shows a details panel on the left, 5 unit slots in the middle, and 4 skill slots on the right.
20. Confirm the battle view includes a visible pause button.
21. Confirm the battle screen stays visually centered because debug now appears as an overlay instead of a side column.
22. Hover across different unit and skill slots and confirm the bottom HUD keeps a stable size instead of stretching or shrinking.
23. Confirm the details panel is large enough to read unit and skill info without internal scrolling during normal play.

## Camp Skill Interaction

1. Hover an available skill card in camp and confirm a tooltip shows that skill's details.
2. Drag a skill card into the unlocked skill slot and confirm the slot updates immediately instead of staying empty.
3. Hover an equipped skill slot and confirm the same tooltip-style inspection is available there.
4. Confirm available camp skills are rendered as compact square icon cards.
5. Confirm locked camp skill slots do not accept drops.
6. Confirm the SVG icon is centered inside each camp skill card and fills the button cleanly.
7. Confirm the newly added skill SVGs appear for the skills that previously used fallback text badges.
8. Confirm the camp main layout no longer depends on a shared unit/skill details panel for skill inspection.

## Economy And Cooldown Checks

1. Observe that supply starts at `40 / 100`.
2. Wait and confirm supply increases in 10-point ticks every 5 seconds instead of continuously.
3. Spawn `Unit 1` from its starting melee base and confirm supply is reduced by its cost.
4. Confirm the unit button still shows its cost text.
5. Spend down below a unit's cost and confirm that cost text turns red.
6. Try to spam the same unit and confirm cooldown prevents immediate re-spawn.
7. Spend most of the supply and confirm buttons show unaffordable state when cost cannot be paid.
8. Wait for supply and cooldown recovery and confirm buttons become usable again.
9. Let the AI run and confirm enemy spawns do not ignore cooldowns or flood the lane unrealistically.
10. Confirm a brief floating popup appears above the battlefield resource display when passive income is added.
11. Open the pause menu, enable the debug overlay, and confirm it shows enemy resource and current enemy cooldown values.
12. Confirm the player sees only the currently equipped active skill buttons and they enter cooldown after use.
13. Confirm the enemy debug list shows only one currently equipped active skill for the battle.
14. Confirm the AI can trigger only that equipped skill over time.
15. Confirm the AI no longer wastes obvious skill casts, such as healing at full health or using lane-wide control skills when no player units are present.
16. Start a battle with one or more equipped skills and confirm both factions begin with those skills on full cooldown instead of ready on frame one.
17. Confirm the AI now varies between waiting, spawning, and skill use instead of always taking a random action every decision tick.
18. Confirm the AI reacts quickly after a failed or skipped decision instead of visibly idling through a full decision interval.
19. Confirm the AI avoids immediately recasting temporary self-buffs while those same effects are already active.
20. Confirm the AI leans toward frontline reinforcements and defensive control when the enemy camp is under immediate pressure.
21. Confirm the AI leans toward haste, damage buffs, or aggressive ranged pressure when the player camp is already close to defeat.
22. In an early run where the enemy begins with `Royal Tithe`, win one or more battles, start the next battle, and confirm the enemy can switch to a newly unlocked combat skill instead of staying locked on economy-only behavior.
23. In early `Bulwark Marshal` battles, confirm the enemy starts mixing `Ranged Base` support in behind `Melee Base` pressure instead of leaning on one repeated frontline build.
24. In early `Executioner Duke` battles, confirm the enemy starts converting its first successful `Melee Base` pressure into `Ranged Base` support when the lane is stable instead of repeating pure frontline chains every opener.
25. Confirm spending supply on unit spawns shows a negative popup in the battlefield resource display.
26. Confirm using `Royal Tithe` shows a positive popup in the battlefield resource display.
27. Confirm there is no passive-income progress bar shown in battle.
28. Confirm both unit buttons and skill buttons show cooldown state through a faded background progress fill that starts full on use, drains during recovery, and appears full again when ready.
29. Try clicking a unit that is on cooldown or too expensive and confirm a brief warning appears.
30. Try clicking a skill that is on cooldown and confirm a brief warning appears.
31. Confirm the battle unit details panel shows only HP, attack damage, speed, role, and cooldown.
32. Confirm active unit-slot and locked-slot text are centered inside their buttons.
33. Confirm battle unit details use one compact inline stat readout instead of boxed stat tiles and still fit the panel cleanly.
34. If `Muster Call` is unlocked later in a run, confirm the resource/debug behavior still stays readable when a doubled spawn happens.

## Camp Loadout And Progression

1. Confirm the war-path panel shows only the current region name/theme, the current region's enemy commander, the full region graph for planning, and only the selected node's description.
2. Start a fresh run and confirm the region-entry battle is already selected instead of forcing a second-stage choice first.
3. After clearing the entry battle, confirm the next reachable nodes appear on the connected map graph and that choosing one route can leave other deeper nodes inaccessible.
4. Click one reachable node on the map, then click another, and confirm the second click immediately replaces the selection without needing a `Clear Route` step.
5. Confirm the regional map uses a fixed 5-lane layout and each internal map step rolls between 3 and 5 nodes.
6. Confirm every internal node shows 1 to 3 visible outgoing connections into the next step.
7. Confirm the opening entry battle connects to every node in the next map step so the first fork is always fully open.
8. Confirm some adjacent-step connections can shift by 2 lanes and that those wider jumps are visually distinguishable from straight or 1-lane links.
9. Confirm the full route graph stays readable enough to plan several steps ahead instead of only the immediate next node.
10. Confirm the connection lines remain visible across the full map width and do not disappear when the route grid is wider than the visible panel.
11. Hover or focus a future non-selectable node and confirm its direct connections still highlight clearly even though that node cannot be chosen yet.

12. Confirm camp shows exactly 5 unit slots and 4 skill slots.
13. Confirm exactly 2 unit slots and 1 skill slot start unlocked by default, while the rest are visibly locked.
14. Confirm the unlocked unit slots are shown as `Unit 1` and `Unit 2`.
15. Confirm `Unit 1` starts from the melee base with a `Club`, and `Unit 2` starts from the ranged base with a `Throwing Stone`.
16. Confirm unit slots are clickable and no longer draggable.
17. Click `Unit 1` and confirm the unit-sheet modal opens with rank, XP, passive info, equipment slots, and available items.
18. Close the unit sheet, click `Unit 2`, and confirm the modal updates to the second unit.
19. Confirm the main camp screen itself does not keep a persistent selected-unit panel anymore.
20. Confirm available active skills are shown in a draggable source strip of square icon cards.
21. Drag a skill card into the unlocked skill slot and confirm the slot updates immediately.
22. Confirm locked skill slots do not accept drops.
23. Select a `Battle` node and try to start battle with the unlocked skill slot empty; confirm an in-app confirmation dialog appears, but still allows continuing.
24. Start battle and confirm battle shows all 5 unit slots, with only the unlocked fixed unit slots available for use.
25. If the unlocked skill slot is equipped, confirm battle shows all 4 skill slots but only the equipped unlocked one is usable.
26. On the first battle of a fresh run, confirm the enemy also starts with only the shared-base starter weapons (`Club` / `Throwing Stone`) and no pre-equipped reward or market gear, then win that battle and return to camp.
27. Confirm each unlocked active unit slot gained 3 XP.
28. Confirm the first victory ranks the active unit slots from Rank 1 to Rank 2 immediately.
29. Win additional battles and confirm next rank thresholds increase to 6, then 9, then 12 XP.
30. Confirm the camp summary shows the player run level and `XP To Level` instead of wins/losses.
31. Confirm the player starts a fresh run with only 1 owned active skill, randomized between `Royal Tithe` and `War Drum`.
32. Win a battle from a fresh run and confirm player level increases from 1 to 2, then camp opens a choice dialog with 3 random upgrade options.
33. Confirm the 3 choice cards can include both active skills and passive skills, and that only 1 can be chosen.
34. Confirm the player level-up dialog also includes a small fallback button to take `30 Gold` instead of a skill choice.
35. Choose a new active skill and confirm it appears in the available-skills strip but is not auto-equipped into the unlocked skill slot.
36. Choose a passive skill and confirm it appears in the `Passive Skills Unlocked This Run` section.
37. Win additional battles and confirm upgraded versions of already-owned active/passive skills can appear later in the random choice pool.
38. After a level-up, confirm the relevant unit slot card shows a badge indicating an unspent attribute point.
39. Click a ranked-up unit slot and confirm the unit sheet opens with attributes and derived combat stats already visible together.
40. Confirm the unit-sheet header keeps the unit name, role, and `Rank / XP` summary visible without repeating that same information in a second large header block.
41. Confirm the attributes area shows Strength, Agility, Dexterity, Vitality, current unspent points, and `+` buttons while points are available.
42. Hover or focus each attribute `?` helper and confirm the tooltip explains which combat stats that attribute changes.
43. Confirm those attribute helper tooltips now include the exact numeric per-point impact instead of only generic wording.
44. Confirm the derived-stats area sits underneath the attributes section and shows max HP, speed, melee or ranged attack damage, attack speed, cost, cooldown, and range only for ranged units without needing a tab or arrow toggle.
45. Equip gear that grants armor, pierce, dodge, stun, extra targets, statuses, or auras and confirm the unit sheet now reflects those derived combat stats or summary lines without overflowing the modal.
45. Click a `+` button and confirm the chosen attribute increases by 1 while unspent points decrease by 1.
46. Confirm the attribute rows do not resize when `+` buttons appear or disappear.
47. Confirm the wider combined details layout fits cleanly without forcing the unit sheet to become excessively tall, and that the head gear slot is visually centered over the equipment silhouette.
48. Win additional battles and confirm the enemy's equipped active skill and passive bonuses can change as the enemy run levels, with gear changes only starting after that opening battle has been resolved.
49. Refresh the page and confirm the enemy keeps the same hidden commander profile for the current region instead of rerolling every visit inside that region.
50. Start an early-region battle and confirm the enemy build labels and summaries are now rooted in the same shared `Melee Base` / `Ranged Base` foundations as the player rather than `Raider` / `Slinger` classes.
51. After ranking up player unit slots, start a new battle and confirm enemy melee units still scale only through Strength, Agility, or Vitality while enemy ranged units still scale only through Agility, Dexterity, or Vitality, but their point spread now reflects a readable commander style instead of flat randomness.
52. Win more than one battle inside the same region and confirm the enemy's gear, mirrored rank catch-up, and commander-owned unit passives persist and keep building forward instead of regenerating as a completely fresh enemy every battle.
53. Start another battle in that same region and confirm the enemy spawn/cooldown identity now lines up with those persisted regional builds rather than a single shared abstract archetype id.
54. Refresh the page and confirm player run level, enemy run level, unlocked passives, owned active skills, selected skill loadout, slot rank data, spent attribute points, inventory items, equipped unit gear, and the enemy commander profile remain persisted.
55. While staying inside the same region, refresh the page and confirm the enemy also keeps that region commander's hidden gold, camp-upgrade state, current build slots, and active doctrine plan instead of silently rerolling them.
56. From the defeat screen, click `New Run` and confirm the game returns to camp with player/enemy run progression, slot rank progression, attribute points, and equipped skills reset to defaults.
57. Use `Reset Progress` from the configuration screen and confirm all persisted values return to their defaults.
58. Rank a unit slot up to Rank 3 and confirm clicking that slot opens a modal with 3 random unit passive choices.
59. Confirm the unit passive modal requires choosing 1 option and that the chosen passive appears in the unit detail panel afterward.
60. Confirm the unit passive modal also includes a small fallback button to take `+1 Attribute Point` instead of a passive, and that using it consumes the pending passive-choice set.
61. Rank the same unit slot up again to the next passive threshold and confirm upgraded versions of already-chosen unit passives can appear in the unit passive choice pool.
62. Confirm ranged unit slots can roll `Twin Volley` but not `Crushing Combo`.
63. Confirm melee unit slots can roll `Crushing Combo` but not `Twin Volley`.
65. Win a battle and return to camp, then confirm a battle-reward modal appears with 3 random item choices.
66. Confirm the battle-reward modal also shows the gold gained from that victory as a breakdown.
67. Refresh the page while that battle-reward modal is still pending and confirm both the reward choices and the gold breakdown remain visible.
68. Choose 1 reward item and confirm it is added to the run inventory without automatically opening the unit sheet.
69. Open the `Inventory` modal and confirm it lists all unequipped items as small icon squares with hover tooltips.
70. Open the unit sheet from an unlocked unit card and confirm current gear is shown in a compact silhouette layout with `Head` centered above, `Torso / Arms`, `Weapon / Off Hand`, and `Amulet / Legs`, while inventory items are shown as small draggable icon squares.
71. Hover an available item in the unit sheet and confirm the tooltip shows the item name, description, and modifiers.
72. Start dragging an inventory item and confirm the matching slot highlights while the incorrect slots darken.
73. Drop an inventory item onto its matching slot and confirm it equips successfully.
74. Drag an already equipped item from its slot back into the inventory grid and confirm it unequips without needing a separate button.
75. Drag a main-hand weapon such as `Club` back into inventory, refresh the page, and confirm the weapon slot stays intentionally empty instead of starter gear silently reappearing.
76. Equip an offhand-capable weapon such as `Dagger`, drag it between `Weapon` and `Off Hand`, and confirm the move works when the current loadout allows it.
77. Replace a weapon and confirm the previous weapon returns to the inventory instead of disappearing.
78. Confirm off-hand items cannot be equipped while a two-handed weapon is active.
79. Equip an offhand shield such as `Buckler` or `Wooden Shield` and confirm it only fits `Off Hand`, increases derived armor, and can appear in rewards/market according to region weighting.
80. Equip `Kite Shield`, enter battle, and confirm the holder no longer receives stun even when hit by stun-capable weapons or ramming slams.
81. Equip a torso armor such as `Cloth Mantle`, `Leather Armor`, or `Steel Armor` and confirm it only fits `Torso`, updates derived armor or dodge correctly, and can appear in rewards/market according to region weighting.
82. Equip arms gear such as `Cloth Wraps`, `Spiked Leather Vambraces`, or `Hunter Gloves` and confirm it only fits `Arms`, updates derived attack speed or armor correctly, and can appear in rewards/market according to region weighting.
83. Equip `Spiked Leather Vambraces`, enter battle, and confirm adjacent enemies take the passive 1 damage per second aura while staying close.
84. Equip `Hunter Gloves` on a ranged unit and confirm the unit sheet shows the extra ranged attack range while melee units do not get that same range bonus.
85. Equip leg armor such as `Sandals`, `Iron Boots`, or `Felt Boots` and confirm it only fits `Legs`, updates derived move speed or armor correctly, and can appear in rewards/market according to region weighting.
86. Equip `Felt Boots` and confirm the unit sheet shows both the movement bonus and the extra `+10%` dodge chance.
87. Equip head armor such as `Cloth Hood`, `Mail Coif`, or `Barbute` and confirm it only fits `Head`, updates derived armor or dodge correctly, and can appear in rewards/market according to region weighting.
88. Equip `Cloth Hood` and confirm the unit sheet shows the extra `+5%` dodge chance despite the item having no armor.
89. Fill the equipment inventory with enough items to exceed the modal height and confirm the unit sheet and available-item section can scroll without clipping content.
90. Press `H` in camp and confirm a debug modal opens with manual battle/service/event launch buttons plus `Level Up Player` and `Level Up Units`.
91. Use the camp debug modal to open `Market`, `Camp Works`, and `Training`, then confirm each opens without consuming the currently selected route.

## Camp Layout Checks

1. Confirm the camp summary row keeps the player-level / XP counters on the left and the action buttons grouped on the right with tighter spacing.
2. Confirm the mission-selection panel fills the full width of the top camp stage.
3. Confirm the main camp layout no longer reserves a selected unit/skill details panel.
4. Confirm the unit sheet follows the character-sheet layout with compact details on the upper left, a silhouette-style equipment block on the upper right, passives on the lower left, and inventory on the lower right.
5. Confirm all unit attributes fit inside the upper attributes section of the unit-sheet details area without overflow.
6. Confirm all derived unit details fit inside the lower unit-info section without overflow, tab switching, or excessive empty vertical space.
7. Confirm camp unit-slot cards now show only the unit name, use centered text, and fit cleanly at the smaller height.
8. Confirm skill details are now inspected through hover tooltips and the tooltip typography looks consistent.
9. Confirm unit passive entries fit inside the dedicated unit-sheet passive panel without breaking the fixed camp layout.

## Gold, Market, And Slot Unlocks

1. Win the first battle of a fresh run and confirm the reward summary includes gold plus the normal item choice.
2. Confirm the first mission's stage-gold contribution starts at `12`.
3. Confirm the total victory gold increases when the same battle is won faster and when more supply is spared at the end of the battle.
4. Compare a short clean win against a dragged-out win at the same stage and confirm the faster victory earns more pace gold.
5. Across multiple battles, confirm occasional enemy kills add extra rare bounty gold to the victory summary.
6. Return to the main menu and back to camp, or refresh the page, and confirm gold remains persisted.
6. Select a reachable `Market` node, open the `Market` modal from the route-action button, and confirm it shows exactly 5 non-repeating item offers plus a sell section for inventory items.
7. Hover a market offer and confirm its tooltip shows the item details while the card itself stays compact and shows only the icon plus price.
8. Buy an offered item and confirm gold decreases, the item is added to inventory, and the sold-out offer is removed instead of being immediately replaced.
9. Sell an unequipped inventory item and confirm gold increases by a fraction of the item's listed market price, with a minimum return of 1 gold.
10. Verify the sell button actually removes the item from inventory and keeps the market modal interactive afterward.
11. Leave the market, revisit another `Market` node, and confirm the stock rerolls fresh on that new visit instead of preserving the old offers forever.
12. After already owning an item, reopen rewards or market offers a few times and confirm that item can still appear but feels less common than unseen items.
13. Progress into later regions and confirm region-locked items only start appearing once their region threshold is reached.
14. Accumulate enough gold to unlock the next active-skill slot and confirm the button appears on the next locked slot only.
15. Unlock the next active-skill slot and confirm camp and battle now treat that slot as unlocked but empty until a skill is equipped.
16. Accumulate enough gold to unlock the next unit slot and confirm the button appears on the next locked unit slot only.
17. Unlock the next unit slot and confirm it immediately receives a random standard melee or ranged player base with starter equipment plus catch-up rank progression that matches the lowest already-unlocked player slot.
18. Confirm that newly unlocked unit slot also receives the expected unspent attribute-point budget and any pending passive milestones implied by that catch-up rank.
19. Start a battle after unlocking that unit slot and confirm the new unit is available as a normal playable spawn slot in battle.

## Camp Repairs And Upgrades

1. Select a reachable `Engineers Guild` node, open the camp-management modal from the route-action button, and confirm it shows a compact player-only view with camp HP, player gold in the upper right, repair buttons, player upgrade cards, and a `Continue March` button.
2. Win a battle where the player camp takes damage but survives, return to camp, and confirm the reduced camp HP persists instead of restoring to full automatically.
3. In the `Camp` modal, use the `Repair 1 HP` button and confirm gold decreases by the shown amount and camp HP rises by 1 without exceeding max HP.
4. In the `Camp` modal, use `Repair 5 HP` and confirm gold decreases by the shown discounted amount and camp HP rises by up to 5 without exceeding max HP.
5. In the `Camp` modal, use `Full Repair` and confirm camp HP reaches max and gold decreases by the shown full-repair cost, which should no longer collapse to an almost-free 1-gold repair in normal damaged-camp states.
6. Buy the max-HP camp upgrade and confirm the player's camp max HP increases immediately in the camp modal.
7. Buy the camp-projectile upgrade, start a battle, and confirm the player camp fires projectiles at nearby enemies.
8. Buy the unit-cooldown upgrade, start a battle, and confirm the affected unit spawn buttons recover faster.
9. Buy the unit-HP or speed upgrade, start a battle, and confirm the affected unit stats feel increased in battle and in unit-sheet derived info.
10. Buy the unit-regeneration upgrade, start a battle, and confirm damaged friendly units slowly recover HP over time.
11. Buy the between-battle auto-repair upgrade, finish a battle with camp damage, return to camp, and confirm some camp HP is restored automatically.
12. Win multiple battles and confirm enemy camp damage never persists between battles even while enemy camp upgrades continue affecting battle strength.

## Campaign Node Resolution

1. Select a reachable `Training` node and confirm the modal lets you buy one targeted attribute point for one unlocked unit slot, then completes that node after purchase.
2. Confirm the Training modal shows both the drill cost and the player's current gold.
3. Reduce gold below the drill cost and confirm the training buttons show a clearly disabled state instead of looking purchasable.
4. Select a reachable `Training` node, choose `Continue March`, and confirm the node completes without giving the reward.
5. Select a reachable `Market` or `Engineers Guild` node, leave without buying anything, and confirm the node still completes and the sibling route is no longer available.
6. Advance through a full region and confirm it generated between 1 and 2 `Market` nodes total.
7. Advance through a full region and confirm it generated between 2 and 6 `Event`-type nodes total.
8. Advance through a full region and confirm it generated at most 1 `Engineers Guild` node.
9. If a region generated no `Engineers Guild`, enter the next region and confirm an engineer appears relatively early in that next map.
10. Select a reachable `Event` node and confirm the modal shows authored choices with success odds plus success and failure summaries.
11. Confirm authored and immediate `Event` modals show current Gold, Level, and XP-to-next-level in the top-right summary strip.
12. Reduce gold below the cost of a gold-spending event option and confirm that choice becomes inactive instead of remaining clickable.
13. Resolve an `Event` node without a battle trigger and confirm the node-complete notification appears before queued reward/level-up modals while naming the concrete gains or losses that were applied.
14. Trigger an event failure that leads to battle and confirm that battle starts immediately instead of returning to camp first.
15. Select a quick-outcome `Event` node, launch it, and confirm the rolled effect is applied immediately and the node completes.
16. Clear enough nodes to reach a region exit, win that exit battle, and confirm the next region becomes active, the next region's entry battle is already selected, and the enemy commander readout changes to that region's assigned profile.
17. On that same region-exit victory, confirm the reward summary includes the extra region-completion bonus on top of the normal battle reward flow, specifically `+3` player run XP and `+2` unit-slot XP to each unlocked unit, and that the player camp is fully repaired.
18. After that region change, start the next battle and confirm the enemy still spawns legally, but the new commander has fully respecced hidden run upgrades, equipped skill, camp upgrades, hidden gold, and slot builds instead of carrying the previous region's exact state unchanged.
19. After that first battle in the new region, confirm replay and AI-log files were written automatically and that their metadata includes the current enemy regional state so the commander transition can be audited later.

## Combat Checks

1. Spawn `Unit 1` from the starting melee base and confirm it walks toward the enemy.
2. Spawn `Unit 2` from the starting ranged base and confirm it follows behind and attacks from longer range.
3. Reach a later mission stage and confirm passive resource ticks increase compared with the early opening battles.
4. Confirm units stop when enemies are in range.
5. Confirm damaged units eventually die and disappear.
5. Confirm surviving units resume marching after their target dies.
6. Confirm every unit shows a readable but non-intrusive health bar while on the battlefield.
7. Confirm ranged units display visible projectiles when attacking.
8. Confirm melee units do not display projectiles.
9. Confirm killing an enemy unit increases the player's resource by that unit's reward amount.
10. Compare a lightly geared low-rank target against a better-equipped or higher-rank target and confirm the richer target grants more resource on kill.
11. Confirm units briefly shake when damaged.
12. Confirm units fade out briefly when killed.
13. Use `Turncoat Order` at level 1 and confirm the most threatening enemy unit switches to the player's faction.
14. Upgrade `Turncoat Order` to level 2 and confirm it can convert 2 enemy units with one cast.
15. Confirm War Drum usage produces a brief battlefield flash.
16. Use the stun skill and confirm the battlefield flashes blue while enemy units stop and blink for 5 seconds.
17. Use the heal skill and confirm friendly units recover up to 10 HP and briefly show a fading red overlay.
18. Confirm using the heal skill does not throw a console error or freeze the match while the overlay plays.
19. Use the cooldown reset skill and confirm current player unit and skill cooldowns are cleared.
20. Use the cooldown-shortening skill and confirm current cooldowns shrink, new cooldowns are shortened while the effect lasts, and the battlefield desaturates during the effect.
21. Use the strength-buff skill and confirm friendly units gradually grow in size for 10 seconds and deal increased damage during the effect.
22. After spending Strength on `Unit 1`, confirm its melee damage increases in battle.
23. After spending Agility on a unit slot, confirm its movement and attack cadence feel faster in battle.
24. After spending Dexterity on `Unit 2`, confirm its ranged damage and range increase in battle.
25. After spending Vitality on a unit slot, confirm its max HP increases in battle.
26. Level the player run up and confirm the camp heals by 25 HP for each player level gained, without exceeding max HP.
26. After unlocking `Ramming`, confirm that unit makes a visible forward burst roughly every 3 seconds while advancing, and that colliding into an enemy slams it for bonus damage plus a stun.
27. After unlocking `Stunning Blows`, confirm that unit occasionally stuns its target on hit.
28. After unlocking `Nimble Footwork`, confirm some incoming hits are ignored through dodge without crashing combat.
29. After unlocking `Iron Guard`, confirm the first incoming hit on a fresh spawned unit is ignored.
30. After unlocking `Battle Recovery`, confirm that damaged unit gradually regenerates life over time.
31. After unlocking `Dulling Aura`, confirm nearby enemy units attack more slowly while within the aura radius.
32. After unlocking `Twin Volley` on a ranged unit, confirm every configured trigger cycle fires extra projectile visuals and deals extra damage.
33. After unlocking `Crushing Combo` on a melee unit, confirm its guaranteed combo hit stuns reliably on the configured cadence.
34. After unlocking `Muster Call` on the player run, confirm every 4th successful player spawn creates a second copy of the same unit without an extra click.
35. Watch repeated attacks from the same build and confirm damage is no longer perfectly fixed, instead landing within a readable min-max range.
36. Stack precision or crit-friendly gear/stats and confirm occasional critical hits land for noticeably higher damage.
37. Equip `Longsword`, `Crossbow`, or `Heavy Crossbow` and confirm attacks ignore some enemy armor through piercing damage.
38. Equip `Mace`, `Morning Star`, `Pickaxe`, or `War Hammer` and confirm the unit gains a noticeable chance to stun on hit.
39. Equip `Spear` and confirm the wielder fights as melee but from a visibly longer reach than `Club`.
40. Swap a unit between melee and ranged weapons and confirm its battlefield role and range update accordingly.
41. Equip an offhand-capable weapon in `Weapon`, note its derived contribution, then move it into `Off Hand` and confirm the item-provided contribution drops to roughly half effectiveness.
42. Equip `Saber` and confirm melee hits can apply bleed that keeps ticking damage once per second while the status lasts.
43. Equip `War Hammer`, bunch enemy units together, and confirm one swing can damage multiple nearby targets instead of only the front unit.
44. Equip `Heavy Crossbow` and confirm one shot can continue through the first enemy into a second target behind it.
45. Equip `Flail` and confirm each attack rolls multiple hit attempts instead of behaving like one clean single hit.
46. Confirm battle and debug readouts show multi-target, line-pierce, repeat-hit, status, crit, and range summaries where relevant.
47. Confirm `Club` and `Throwing Stone` stay starter-only and do not appear in normal reward or market rolls.
48. Compare early and late regions and confirm cheap weapons such as `Dagger`, `Sling`, or `Wooden Shortsword` are more common early while heavier weapons such as `Greatsword`, `War Hammer`, and `Handcannon` become viable later.
49. In region 1 reward/market rolls, confirm heavier outliers such as `Crossbow`, `Heavy Crossbow`, and `Iron Gauntlet` no longer appear at all.
50. Watch for a rare bounty enemy and confirm it has a yellow-gold tint layered over its normal unit color before it drops extra gold on death.
51. March multiple units into the same lane position and confirm stacked marching units darken and lose some opacity so hidden columns remain readable.
52. Verify weapons such as `Wooden Shortsword`, `Scimitar`, `Spear`, `Throwing Axe`, `Shuriken`, `Longbow`, `Heavy Crossbow`, and `Handcannon` can appear in rewards or market offers once their per-region offer chances allow them.
53. Equip `Greatsword` or `Handcannon` and confirm their multi-target splash behavior can hit more than one enemy in a single attack resolution.
54. Compare killing a lightly geared enemy against a unit carrying a heavier weapon such as `War Hammer`, `Great Axe`, or `Heavy Crossbow` and confirm the richer build grants a larger resource reward on kill.

## Camp Damage And Match End

1. Let one or more units reach the enemy camp and confirm the enemy camp HP decreases.
2. Let enemy units reach your camp and confirm your camp HP decreases.
3. Play until one camp reaches `0`.
4. Confirm camp health is shown using battlefield-top health bars rather than HUD cards, with the player bar on the left and the enemy bar on the right.
5. Confirm the enemy camp health bar sits near the right battlefield margin rather than drifting inward.
6. Confirm unit and skill slots are disabled after the match ends.
7. On defeat, confirm only the battlefield dims and a restart menu appears centered on top of the battlefield.
8. On victory, confirm the battlefield dims and a victory variant of the outcome menu appears.
9. Confirm the defeat menu includes `New Run` and `Back To Main Menu`, but not `Back To Camp`.
10. Confirm the victory menu includes `Back To Camp` and `Back To Main Menu`, but not `New Run`.
11. Confirm the outcome overlay does not cover the bottom spawn controls and does not resize the battlefield.
12. Click `New Run` from defeat and confirm the app returns to camp with reset run progression instead of restarting the same battle.
13. From a victory state, use `Back To Camp` and confirm the battle is closed and the camp screen returns.
14. From a defeat state, use `Back To Main Menu` and confirm the battle is closed, the main menu returns, and the run is reset instead of remaining resumable.
15. From a victory state, use `Back To Main Menu` and confirm the battle is closed, the main menu returns, and `Continue Run` remains available.
16. Win a normal battle and confirm the victory handoff does not freeze or throw a pending-node `ReferenceError` before returning control to camp.

## Pause Flow

1. Click the pause button and confirm a pause menu appears over the battlefield.
2. Press `ESC` during battle and confirm the same pause menu can be opened or closed.
3. While paused, confirm units stop progressing and resources stop updating.
4. Confirm the pause menu includes a debug-overlay toggle plus `Abandon Run`, and does not show a separate `Exit To Main Menu` button.
5. Enable the debug overlay from the pause menu and confirm it appears as a centered modal rather than a side panel.
6. Use `Abandon Run` and confirm the game returns to the main menu with the run reset and no `Continue Run` button shown.
7. Press `ESC` again and confirm the battle resumes.
8. Press `H` during battle and confirm the debug overlay toggles on or off.
9. Press `1` to `5` and confirm each key tries to spawn the matching unit slot without clicking the HUD.
10. Press `Q`, `W`, `E`, and `R` and confirm each key tries to trigger the matching active-skill slot without clicking the HUD.
11. Open the debug modal in battle and confirm the battle pauses, then close it and confirm the battle resumes.

## Debug Actions

1. Enable the debug overlay and confirm `Win Battle`, `Lose Battle`, and `Kill All Enemy Units` buttons are present.
2. Confirm the debug overlay now shows enemy passive skills as a separate section.
3. Confirm the debug overlay also shows the current enemy commander profile.
4. Confirm the battle debug overlay no longer shows a `Player Units` section or battle-side player/unit level-up buttons.
5. Confirm the battle debug overlay no longer shows a recent enemy-decision section.
6. Confirm the battle debug overlay no longer shows `Export Replay` or `Export AI Log` buttons.
7. Confirm the enemy unit debug entries clearly show full derived stats, slot attributes, passive skills, equipped gear summaries, and AI tags.
8. Confirm the battle debug overlay explicitly lists the enemy's current camp upgrades and their levels.
9. Confirm opening the battle debug modal does not leave the pause overlay stacked on top of it.
10. Click `Kill All Enemy Units` and confirm current enemy units die without crashing the match.
11. Click `Win Battle` and confirm the normal victory flow is used.
12. Click `Lose Battle` and confirm the normal defeat flow is used.
13. Click `Run Batch Simulation` and confirm a summary report appears in the debug overlay without breaking the current live battle.
14. After winning multiple battles, confirm enemy unit debug entries change over time as the enemy auto-equips hidden reward-pool choices instead of relying on a blind single-item roll.
15. While staying inside one region, confirm enemy debug entries also keep their commander-owned unit passives, camp upgrades, and mirrored stat growth between battles rather than regenerating as a brand-new empty build every match.
16. In early-region battles, confirm enemy ranged slots keep their starter ranged weapon identity instead of auto-equipping melee sidearms into `Off Hand` after the first reward.
17. Start a brand-new run and confirm the first battle's enemy run state stays at the shared starting run level, so opening-battle active skills do not arrive pre-upgraded above the player's starting level.
18. Return to camp, press `H`, use `Level Up Player`, and confirm player run XP/level advanced and a player-upgrade choice can be queued.
19. Return to camp, press `H`, use `Level Up Units`, and confirm each unlocked unit slot ranked up by 1 and queues a unit passive choice when crossing a 3-rank threshold.
20. Finish a battle and confirm replay / AI-log JSON files are written automatically into `reports/` without using any debug export button.
21. Start a brand-new run and confirm old battle-report JSON files are cleared before the new run begins generating fresh ones.
22. Open one fresh replay or AI-log JSON and confirm it now includes battle context, summarized unit/skill definitions, enemy regional metadata, and a decision aggregate block.

## Regression Checks For Content Changes

Run these whenever a new unit, AI rule, lane rule, or balance change is added:

1. Confirm existing units still spawn correctly.
2. Confirm old cooldowns and costs still apply unless intentionally changed.
3. Confirm the AI still produces legal units only.
4. Confirm no unit gets stuck permanently before an enemy or camp.
5. Confirm camp HP never drops below the expected floor in the HUD display.

## Build Verification

1. Run `npm run build`.
2. Run `npm run ai:sim`.
3. Run `npm run campaign:sim`.
3. Confirm the AI harness completes, writes `reports/ai-sim-report.json`, and prints profile summaries plus any scenario failures.
4. Confirm the AI harness spawn breakdown now uses readable enemy slot/build labels rather than only raw internal ids.
5. Confirm the scenario suite includes a support-conversion probe so commander-specific opener behavior is covered by automation instead of only by manual playtests.
6. Optionally rerun `npm run ai:sim -- --baseline=reports/ai-sim-report.json` and confirm the baseline comparison path works without errors.
7. Confirm the build completes successfully.
8. If the output changes because of new assets or bundling, note it in `docs/change-log.md` if it matters to future work.

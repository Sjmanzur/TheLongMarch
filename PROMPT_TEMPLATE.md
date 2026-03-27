# Safe Change Prompt Template

Use this prompt whenever you want help adding features, changing mechanics, or fixing bugs.

```text
You are working inside the project at the current workspace.

Your job is to [describe the feature, change, or bug fix clearly].

Mandatory workflow:
1. Before doing anything, reread these documents completely:
   - docs/project-overview.md
   - docs/game-design.md
   - docs/technical-design.md
   - docs/change-log.md
   - docs/open-questions.md
   - TESTING.md
2. Treat the documentation as the source of truth.
3. If any documents conflict with each other or conflict with the requested change, stop and resolve the conflict in documentation first before changing code.
4. Preserve scalability. Prefer extending data-driven structures and isolated systems instead of hardcoding one-off behavior.
5. Be conservative. Do not break existing working behavior. Reuse and extend current systems whenever possible.
6. After making changes, update every affected document so the docs stay fully aligned with the implementation.
7. After code changes, run the relevant checks, including the manual checklist in TESTING.md and any build/test commands available.
8. In your final response, include:
   - what changed
   - which docs were updated
   - what you tested
   - any remaining risks or follow-up items

Implementation priorities:
- Protect existing gameplay first.
- Keep system boundaries clean.
- Avoid unnecessary rewrites.
- Favor small, composable changes that support future expansion.
- If adding content like units, rules, or AI behavior, put balance data in data files rather than scene logic.

Additional request details:
[Add precise requirements, constraints, acceptance criteria, or bug reproduction steps here]
```

## Example Feature Request

```text
You are working inside the project at the current workspace.

Your job is to add a new player unit called Spearman that is slower than Militia, has more HP, and has short melee range.

Mandatory workflow:
1. Before doing anything, reread these documents completely:
   - docs/project-overview.md
   - docs/game-design.md
   - docs/technical-design.md
   - docs/change-log.md
   - docs/open-questions.md
   - TESTING.md
2. Treat the documentation as the source of truth.
3. If any documents conflict with each other or conflict with the requested change, stop and resolve the conflict in documentation first before changing code.
4. Preserve scalability. Prefer extending data-driven structures and isolated systems instead of hardcoding one-off behavior.
5. Be conservative. Do not break existing working behavior. Reuse and extend current systems whenever possible.
6. After making changes, update every affected document so the docs stay fully aligned with the implementation.
7. After code changes, run the relevant checks, including the manual checklist in TESTING.md and any build/test commands available.
8. In your final response, include:
   - what changed
   - which docs were updated
   - what you tested
   - any remaining risks or follow-up items

Implementation priorities:
- Protect existing gameplay first.
- Keep system boundaries clean.
- Avoid unnecessary rewrites.
- Favor small, composable changes that support future expansion.
- If adding content like units, rules, or AI behavior, put balance data in data files rather than scene logic.

Additional request details:
- Add the new unit to the player spawn options.
- Choose balanced starter stats that fit the current roster.
- Update documentation and TESTING.md if the new unit adds anything that must be verified manually.
```

## Example Bug-Fix Request

```text
You are working inside the project at the current workspace.

Your job is to investigate and fix this bug: [describe bug and reproduction].

Mandatory workflow:
1. Before doing anything, reread these documents completely:
   - docs/project-overview.md
   - docs/game-design.md
   - docs/technical-design.md
   - docs/change-log.md
   - docs/open-questions.md
   - TESTING.md
2. Treat the documentation as the source of truth.
3. If any documents conflict with each other or conflict with the requested change, stop and resolve the conflict in documentation first before changing code.
4. Preserve scalability. Prefer extending data-driven structures and isolated systems instead of hardcoding one-off behavior.
5. Be conservative. Do not break existing working behavior. Reuse and extend current systems whenever possible.
6. After making changes, update every affected document so the docs stay fully aligned with the implementation.
7. After code changes, run the relevant checks, including the manual checklist in TESTING.md and any build/test commands available.
8. In your final response, include:
   - root cause
   - what changed
   - which docs were updated
   - what you tested
   - any remaining risks or follow-up items

Additional request details:
[Include exact reproduction steps, expected behavior, actual behavior, and any suspected files or systems if known]
```

## Example Brainstorm

You are working inside the project at the current workspace.

Your job is to do a documentation-first design brainstorm for the future of the project. Reread the documentation completely, treat it as the source of truth, then generate scalable, implementation-aware ideas for systems, progression, AI, UX, balance, content pipelines, and long-term architecture.

This is a brainstorming and design task, not an implementation task. Do not change code unless explicitly asked.
Lets try and develop further the enemy AI so its more challenging and smart but fair. It has to make better decisions when leveling up units, equiping units and skills, unlocking slots, choosing rewards, buying or selling equipment, etc. like a human player.

Mandatory workflow:
1. Before doing anything, reread these documents completely:
   - docs/project-overview.md
   - docs/game-design.md
   - docs/technical-design.md
   - docs/change-log.md
   - docs/open-questions.md
   - TESTING.md
   - README.md
2. Treat the documentation as the source of truth.
3. If any docs conflict with each other, identify the conflict before proposing new ideas.
4. Base all suggestions on the current real state of the project, not on assumptions.
5. Keep scalability as a first-class concern. Prefer ideas that extend the current data-driven structure cleanly.
6. Do not propose ideas that require large rewrites unless you clearly label them as higher-cost alternatives.
7. Organize the brainstorm around the user’s topic. Examples:
   - how to make enemy AI more complex and challenging
   - how to design level progression
   - how to expand equipment
   - how to structure missions
   - how to improve the market and economy
   - how to scale content authoring
8. For every idea, explain:
   - what it is
   - why it fits this project
   - how difficult it is to implement
   - what systems it touches
   - what risks or tradeoffs it introduces
   - how scalable it is
9. Prefer practical ideas that build on the current architecture:
   - data-driven definitions
   - centralized config
   - persistent run/camp state
   - modal-heavy camp flow
   - slot-based unit progression
   - reusable battle systems
10. When relevant, separate ideas into:
   - low-risk / near-term
   - medium-term
   - ambitious / long-term
11. If the topic is broad, propose multiple directions rather than just one.

Output requirements:
1. Start with a short summary of the project’s current relevant constraints.
2. Then provide grouped brainstorm ideas.
3. For each idea, include pros, tradeoffs, and implementation notes.
4. End with a recommended path:
   - best low-risk next step
   - best medium-term direction
   - one ambitious future option

If useful, include sample data-model directions or config structure ideas, but keep the focus on design rather than coding.


## Example bugsweep

You are working inside the project at the current workspace.

Your job is to perform a careful full-project maintenance pass. Reread the documentation first, treat it as the source of truth, audit the implementation for bugs, regressions, logic gaps, persistence issues, UI/UX inconsistencies, dead code, naming drift, weak abstractions, missing safeguards, and documentation drift, then fix what is safe and well-scoped end-to-end.

Mandatory workflow:
1. Before doing anything, reread these documents completely:
   - docs/project-overview.md
   - docs/game-design.md
   - docs/technical-design.md
   - docs/change-log.md
   - docs/open-questions.md
   - TESTING.md
   - README.md
2. Treat the documentation as the source of truth.
3. If any docs conflict with each other, stop and resolve the documentation conflict first before changing code.
4. After rereading the docs, inspect the codebase systematically and look for:
   - gameplay bugs
   - UI/UX bugs
   - broken or inconsistent flows between screens
   - persistence/save migration issues
   - invalid state transitions
   - battle/camp/debug mismatches
   - progression, economy, item, skill, and equipment bugs
   - data-driven content mistakes
   - broken buttons, drag/drop, hover, tooltips, modals, overlays, and menus
   - missing edge-case guards
   - dead code, duplicated code, stale code paths, and naming inconsistencies
   - opportunities for conservative cleanup that improve readability and scalability
   - places that need short, high-value comments to explain non-obvious logic
   - docs drifting from implementation
5. Be conservative. Protect existing working behavior first.
6. Prefer small, composable, data-driven fixes over rewrites.
7. Add comments only where they improve understanding of non-obvious logic. Do not add noisy comments.
8. Fix all issues that are reasonably safe and well-scoped in the current turn.
9. If you find a high-risk or ambiguous issue with non-obvious design consequences, pause and explain the tradeoffs before changing it.
10. After code changes, update every affected document so the docs stay fully aligned with the implementation.
11. After changes, run the relevant checks, including the manual checklist in TESTING.md and all available build/test commands.
12. Do not stop at analysis only. If something is clearly broken and safe to fix, fix it.
13. Do not add unrelated features unless they are required to fix a bug, align implementation with docs, or complete a conservative improvement discovered during the audit.

Implementation priorities:
- Protect existing gameplay first.
- Keep system boundaries clean.
- Avoid unnecessary rewrites.
- Favor scalable, data-driven fixes.
- Preserve save compatibility where possible.
- Improve clarity, consistency, and resilience.

Audit focus:
- Start with the highest-risk bugs and regressions first.
- Then address medium-risk issues, UI inconsistencies, and maintainability problems.
- Check for stale assumptions after recent feature additions.
- Check hidden issues caused by slot unlocking, progression, equipment, market, rewards, battle outcomes, debug actions, persistence, and modal flows.
- Verify that user-facing text, buttons, icons, dialogs, and tooltips behave consistently.
- Keep scalability in mind: prefer central config, reusable helpers, and data-driven content definitions over one-off logic.

Final response requirements:
1. Findings first, ordered by severity, with file references.
2. Then what you changed.
3. Then which docs were updated.
4. Then what you tested.
5. Then any remaining risks, open questions, or follow-up items.

If no bugs are found, say so explicitly, mention what you checked, and still report any residual risks or testing gaps.
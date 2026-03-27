import { enemyAiBalance } from "../../../data/gameConfig.js";

export function createAISystem(
  matchState,
  profile,
  unitDefinitions,
  spawnUnit,
  useSkill,
  skillDefinitions,
  rules,
  options = {}
) {
  // Some callers, such as the AI harness and the new enemy slot-spawn flow,
  // expose a narrower legal spawn roster than "every enemy definition in state".
  // Accepting explicit spawn ids keeps this system generic without duplicating logic.
  const spawnableUnitIds = Array.isArray(options.spawnableUnitIds) && options.spawnableUnitIds.length
    ? options.spawnableUnitIds.slice()
    : unitDefinitions
        .filter((definition) => definition.faction === "enemy")
        .map((definition) => definition.id);
  const skillIds = skillDefinitions.map((definition) => definition.id);
  const chooseAction = typeof options.chooseAction === "function" ? options.chooseAction : null;
  const onDecision = typeof options.onDecision === "function" ? options.onDecision : null;

  let timeUntilDecision = profile.initialDelayMs;

  return {
    update(deltaMs) {
      if (matchState.isFinished()) {
        return;
      }

      timeUntilDecision -= deltaMs;
      if (timeUntilDecision > 0) {
        return;
      }

      if (spawnableUnitIds.length === 0) {
        return;
      }

      let actionSucceeded = false;
      let decisionMeta = null;

      if (chooseAction) {
        const decision = chooseAction();
        const action = decision?.action ?? decision;
        decisionMeta = decision?.action ? decision : null;
        if (action?.type === "skill" && skillIds.includes(action.id)) {
          actionSucceeded = useSkill(action.id, "enemy");
        } else if (action?.type === "spawn" && spawnableUnitIds.includes(action.id)) {
          actionSucceeded = spawnUnit(action.id);
        } else {
          // Re-evaluate quickly when the scorer prefers waiting so the AI stays responsive to new lane pressure.
          onDecision?.({
            action: null,
            succeeded: false,
            deferred: true,
            analysis: decisionMeta,
            timeSeconds: matchState.getTime?.() ?? 0
          });
          timeUntilDecision = enemyAiBalance.retryDecisionIntervalMs;
          return;
        }

        onDecision?.({
          action,
          succeeded: actionSucceeded,
          deferred: false,
          analysis: decisionMeta,
          timeSeconds: matchState.getTime?.() ?? 0
        });
      } else if (skillIds.length > 0 && Math.random() < 0.25) {
        const skillIndex = Math.floor(Math.random() * skillIds.length);
        actionSucceeded = useSkill(skillIds[skillIndex], "enemy");
      } else {
        const randomIndex = Math.floor(Math.random() * spawnableUnitIds.length);
        actionSucceeded = spawnUnit(spawnableUnitIds[randomIndex]);
      }

      timeUntilDecision = actionSucceeded
        ? rules.aiDecisionIntervalMs
        : enemyAiBalance.failedActionRetryIntervalMs;
    }
  };
}

export function createEconomySystem(matchState, rules) {
  let playerTickTimer = 0;
  let enemyTickTimer = 0;

  return {
    update(deltaSeconds) {
      if (matchState.isFinished()) {
        return;
      }

      matchState.advanceTime(deltaSeconds);
      playerTickTimer += deltaSeconds;
      enemyTickTimer += deltaSeconds;

      const playerBonuses = matchState.getFactionBonuses("player");
      const enemyBonuses = matchState.getFactionBonuses("enemy");
      const playerTickAmount = rules.resourceTickAmount + (playerBonuses.resourceTickAmountBonus ?? 0);
      const enemyTickAmount = rules.enemyResourceTickAmount + (enemyBonuses.resourceTickAmountBonus ?? 0);
      const playerTickInterval = Math.max(
        1,
        rules.resourceTickIntervalSeconds - (playerBonuses.resourceTickIntervalReduction ?? 0)
      );
      const enemyTickInterval = Math.max(
        1,
        rules.enemyResourceTickIntervalSeconds - (enemyBonuses.resourceTickIntervalReduction ?? 0)
      );

      while (playerTickTimer >= playerTickInterval) {
        matchState.addResource("player", playerTickAmount, "income");
        playerTickTimer -= playerTickInterval;
      }

      while (enemyTickTimer >= enemyTickInterval) {
        matchState.addResource("enemy", enemyTickAmount, "income");
        enemyTickTimer -= enemyTickInterval;
      }

      matchState.setIncomeProgress("player", playerTickTimer / playerTickInterval);
      matchState.setIncomeProgress("enemy", enemyTickTimer / enemyTickInterval);
      matchState.tickCooldowns(deltaSeconds);
    }
  };
}

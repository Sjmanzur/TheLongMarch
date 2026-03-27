// Region definitions shape campaign macro-pacing:
// theme copy, commander weighting, reward multiplier, and node-budget rules for the
// Slay-the-Spire-style regional graph generated in campaignState.
export const campaignRegionDefinitions = [
  {
    id: "border-marches",
    name: "Border Marches",
    theme: "Wind-beaten forts and wary sentries define the opening advance.",
    strategyTags: ["frontline", "defense", "sustain"],
    enemyPlanning: {
      runLevelOffset: 0,
      startingGoldMultiplier: 0.95,
      startingGoldFlat: 0,
      rewardDraftBonus: 0,
      campPlanningPassBonus: 0
    },
    commanderProfilePool: [
      { profileId: "bulwark", weight: 5 },
      { profileId: "skirmisher", weight: 2 },
      { profileId: "swarm", weight: 1 },
      { profileId: "executioner", weight: 1 }
    ],
    rewardMultiplier: 1,
    nodeBudgets: {
      market: { min: 1, max: 2 },
      training: { min: 1, max: 2 },
      "engineers-guild": { min: 0, max: 1 },
      eventTotal: { min: 2, max: 3 },
      "random-event": { min: 0, max: 1 }
    },
    pathRules: {
      guaranteedEngineerMaxColumn: 2
    }
  },
  {
    id: "pine-approach",
    name: "Pine Approach",
    theme: "Thick timber lanes reward scouts, ambushes, and quick withdrawals.",
    strategyTags: ["mobility", "ranged", "tempo"],
    enemyPlanning: {
      runLevelOffset: 0,
      startingGoldMultiplier: 1,
      startingGoldFlat: 6,
      rewardDraftBonus: 0,
      campPlanningPassBonus: 0
    },
    commanderProfilePool: [
      { profileId: "skirmisher", weight: 5 },
      { profileId: "bulwark", weight: 2 },
      { profileId: "executioner", weight: 2 },
      { profileId: "swarm", weight: 1 }
    ],
    rewardMultiplier: 1.1,
    nodeBudgets: {
      market: { min: 1, max: 2 },
      training: { min: 1, max: 2 },
      "engineers-guild": { min: 0, max: 1 },
      eventTotal: { min: 2, max: 4 },
      "random-event": { min: 0, max: 1 }
    },
    pathRules: {
      guaranteedEngineerMaxColumn: 2
    }
  },
  {
    id: "ashen-steppe",
    name: "Ashen Steppe",
    theme: "Open killing fields favor decisive attacks, brutal pushes, and costly mistakes.",
    strategyTags: ["offense", "burst", "antiArmor"],
    enemyPlanning: {
      runLevelOffset: 1,
      startingGoldMultiplier: 1.1,
      startingGoldFlat: 10,
      rewardDraftBonus: 1,
      campPlanningPassBonus: 0
    },
    commanderProfilePool: [
      { profileId: "executioner", weight: 5 },
      { profileId: "swarm", weight: 2 },
      { profileId: "skirmisher", weight: 2 },
      { profileId: "bulwark", weight: 1 }
    ],
    rewardMultiplier: 1.2,
    nodeBudgets: {
      market: { min: 1, max: 2 },
      training: { min: 1, max: 2 },
      "engineers-guild": { min: 0, max: 1 },
      eventTotal: { min: 3, max: 5 },
      "random-event": { min: 0, max: 2 }
    },
    pathRules: {
      guaranteedEngineerMaxColumn: 2
    }
  },
  {
    id: "sundered-hostlands",
    name: "Sundered Hostlands",
    theme: "Broken war camps and scattered hosts create chaotic late-run pressure.",
    strategyTags: ["swarm", "tempo", "offense"],
    enemyPlanning: {
      runLevelOffset: 1,
      startingGoldMultiplier: 1.2,
      startingGoldFlat: 16,
      rewardDraftBonus: 1,
      campPlanningPassBonus: 1
    },
    commanderProfilePool: [
      { profileId: "swarm", weight: 5 },
      { profileId: "executioner", weight: 2 },
      { profileId: "bulwark", weight: 2 },
      { profileId: "skirmisher", weight: 1 }
    ],
    rewardMultiplier: 1.35,
    nodeBudgets: {
      market: { min: 1, max: 2 },
      training: { min: 1, max: 2 },
      "engineers-guild": { min: 0, max: 1 },
      eventTotal: { min: 4, max: 6 },
      "random-event": { min: 1, max: 2 }
    },
    pathRules: {
      guaranteedEngineerMaxColumn: 2
    }
  }
];

const campaignRegionDefinitionMap = new Map(
  campaignRegionDefinitions.map((definition) => [definition.id, definition])
);

export function getCampaignRegionDefinition(regionId) {
  return campaignRegionDefinitionMap.get(regionId) ?? null;
}

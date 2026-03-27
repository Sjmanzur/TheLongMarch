// Node definitions are player-facing metadata for the war-path panel.
// They provide labels, descriptions, and high-level tags, while generation rules live in
// region definitions and runtime route state lives in campaignState.
export const campaignNodeDefinitions = [
  {
    id: "battle",
    name: "Battle",
    shortLabel: "Battle",
    actionLabel: "Start Battle",
    description: "March into open conflict to gain rank XP, run XP, gear, and gold.",
    tags: ["combat", "reward", "risk"]
  },
  {
    id: "market",
    name: "Market",
    shortLabel: "Market",
    actionLabel: "Visit Market",
    description: "A wandering market where gear can be bought or sold for gold.",
    tags: ["economy", "gear", "recovery"]
  },
  {
    id: "training",
    name: "Training",
    shortLabel: "Training",
    actionLabel: "Enter Training",
    description: "Spend gold to drill one unit slot and grant it a targeted attribute point.",
    tags: ["growth", "precision", "economy"]
  },
  {
    id: "engineers-guild",
    name: "Engineers Guild",
    shortLabel: "Engineers",
    actionLabel: "Visit Engineers",
    description: "Repair the camp and invest in long-term fortification upgrades.",
    tags: ["defense", "recovery", "economy"]
  },
  {
    id: "event",
    name: "Event",
    shortLabel: "Event",
    actionLabel: "Resolve Event",
    description: "A structured encounter with several choices, success odds, and consequences.",
    tags: ["risk", "choice", "story"]
  },
  {
    id: "random-event",
    name: "Event",
    shortLabel: "Event",
    actionLabel: "Resolve Event",
    description: "A sudden turn on the road that resolves immediately and pushes the march onward.",
    tags: ["swing", "risk", "surprise"]
  }
];

const campaignNodeDefinitionMap = new Map(
  campaignNodeDefinitions.map((definition) => [definition.id, definition])
);

export function getCampaignNodeDefinition(nodeType) {
  return campaignNodeDefinitionMap.get(nodeType) ?? null;
}

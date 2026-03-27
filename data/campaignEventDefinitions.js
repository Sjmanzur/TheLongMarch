// Authored campaign events live here as pure data.
// App flow resolves these effect payloads into shared profile state, so adding new events
// should prefer existing effect keys before introducing new runtime behavior.
export const campaignEventDefinitions = [
  {
    id: "supply-wagon",
    name: "Supply Wagon",
    description: "A battered wagon sits in the mud with nervous teamsters arguing over the next road.",
    choices: [
      {
        id: "seize-the-crates",
        label: "Seize The Crates",
        description: "Force the issue and try to take the cargo before an escort appears.",
        successChance: 0.65,
        successEffects: {
          goldDelta: 22,
          randomItemCount: 1
        },
        failureEffects: {
          campHpDelta: -10
        },
        failureTriggersBattle: true
      },
      {
        id: "pay-for-passage",
        label: "Pay For Passage",
        description: "Buy supplies quietly and avoid a larger fight on the road.",
        successChance: 1,
        successEffects: {
          goldDelta: -12,
          randomItemCount: 1,
          playerRunXp: 1
        }
      },
      {
        id: "let-it-pass",
        label: "Let It Pass",
        description: "Conserve strength and make a cleaner march with your lines intact.",
        successChance: 1,
        successEffects: {
          campHpDelta: 5
        }
      }
    ]
  },
  {
    id: "mercenary-drill",
    name: "Mercenary Drill",
    description: "A band of drilled veterans offers to spar, tutor, or simply take your coin.",
    choices: [
      {
        id: "hire-the-drillmaster",
        label: "Hire The Drillmaster",
        description: "Spend gold for a controlled training session across the warband.",
        successChance: 1,
        successEffects: {
          goldDelta: -18,
          unitSlotXp: 2,
          unitSlotTarget: "all-unlocked"
        }
      },
      {
        id: "spar-for-glory",
        label: "Spar For Glory",
        description: "Push your soldiers harder and hope the bruises are worth it.",
        successChance: 0.55,
        successEffects: {
          playerRunXp: 1,
          goldDelta: 10
        },
        failureEffects: {
          campHpDelta: -8,
          unitSlotXp: 1,
          unitSlotTarget: "all-unlocked"
        }
      },
      {
        id: "march-on",
        label: "March On",
        description: "Decline the offer and keep your formation fresh for the next road.",
        successChance: 1,
        successEffects: {
          campHpDelta: 4
        }
      }
    ]
  },
  {
    id: "bridge-toll",
    name: "Bridge Toll",
    description: "A narrow bridge is held by opportunists who know every army needs a crossing.",
    choices: [
      {
        id: "force-the-crossing",
        label: "Force The Crossing",
        description: "Break the toll line and claim the crossing by strength.",
        successChance: 0.5,
        successEffects: {
          goldDelta: 20,
          playerRunXp: 1
        },
        failureEffects: {
          campHpDelta: -6
        },
        failureTriggersBattle: true
      },
      {
        id: "pay-the-toll",
        label: "Pay The Toll",
        description: "Spend coin, keep the column moving, and save your strength.",
        successChance: 1,
        successEffects: {
          goldDelta: -10,
          campHpDelta: 6
        }
      },
      {
        id: "search-the-ford",
        label: "Search The Ford",
        description: "Try to outflank the bridge and avoid a direct confrontation.",
        successChance: 0.7,
        successEffects: {
          goldDelta: 12
        },
        failureEffects: {
          goldDelta: -8,
          campHpDelta: -4
        }
      }
    ]
  }
];

export const campaignRandomOutcomeDefinitions = [
  {
    id: "buried-cache",
    name: "Buried Cache",
    description: "Your scouts unearth a hidden cache abandoned after an old rout.",
    effects: {
      goldDelta: 18,
      randomItemCount: 1
    }
  },
  {
    id: "sickened-watch",
    name: "Sickened Watch",
    description: "Illness spreads through the camp perimeter and weakens your next march.",
    effects: {
      campHpDelta: -12
    }
  },
  {
    id: "field-salvage",
    name: "Field Salvage",
    description: "Armor scraps and usable tools are recovered from a broken skirmish line.",
    effects: {
      goldDelta: 10,
      playerRunXp: 1
    }
  },
  {
    id: "wayward-packhorse",
    name: "Wayward Packhorse",
    description: "A loose packhorse wanders into your line with trade goods still strapped on.",
    effects: {
      goldDelta: 14
    }
  }
];

const campaignEventDefinitionMap = new Map(
  campaignEventDefinitions.map((definition) => [definition.id, definition])
);
const campaignRandomOutcomeMap = new Map(
  campaignRandomOutcomeDefinitions.map((definition) => [definition.id, definition])
);

export function getCampaignEventDefinition(eventId) {
  return campaignEventDefinitionMap.get(eventId) ?? null;
}

export function getCampaignRandomOutcomeDefinition(outcomeId) {
  return campaignRandomOutcomeMap.get(outcomeId) ?? null;
}

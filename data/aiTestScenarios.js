export const aiTestPlayerLoadouts = [
  {
    id: "tempo-push",
    name: "Tempo Push",
    description: "Fast pressure with cooldown tempo and lane-wide damage.",
    playerSkillIds: ["war-drum", "quickened-rhythm"]
  },
  {
    id: "defensive-control",
    name: "Defensive Control",
    description: "Crowd control and sustain meant to punish reckless pushes.",
    playerSkillIds: ["shock-order", "field-mending"]
  },
  {
    id: "economy-reset",
    name: "Economy Reset",
    description: "Income spikes and cooldown resets create snowball windows.",
    playerSkillIds: ["gold-windfall", "rally-reset"]
  },
  {
    id: "burst-finish",
    name: "Burst Finish",
    description: "Damage spikes and lane pressure punish weak defenses.",
    playerSkillIds: ["battle-fury", "war-drum"]
  }
];

export const aiDecisionScenarios = [
  {
    id: "urgent-defense",
    name: "Urgent Defense",
    description: "Player pressure is already close to the enemy camp.",
    enemyResource: 46,
    playerResource: 40,
    enemyBaseHp: 118,
    playerBaseHp: 300,
    enemySkillIds: ["shock-order", "field-mending", "war-drum"],
    units: [
      { faction: "player", unitId: "melee-base", laneProgress: 0.76, hpRatio: 1 },
      { faction: "player", unitId: "ranged-base", laneProgress: 0.68, hpRatio: 1 },
      { faction: "enemy", unitId: "enemy-melee-base", laneProgress: 0.58, hpRatio: 0.65 }
    ],
    expectations: {
      avoidWait: true,
      preferredTags: ["defense", "control", "frontline"]
    }
  },
  {
    id: "finishing-window",
    name: "Finishing Window",
    description: "The player camp is weak and the enemy already has a push.",
    enemyResource: 58,
    playerResource: 22,
    enemyBaseHp: 260,
    playerBaseHp: 84,
    enemySkillIds: ["battle-fury", "quickened-rhythm", "war-drum"],
    units: [
      { faction: "enemy", unitId: "enemy-melee-base", laneProgress: 0.32, hpRatio: 1 },
      { faction: "enemy", unitId: "enemy-ranged-base", laneProgress: 0.4, hpRatio: 1 },
      { faction: "player", unitId: "melee-base", laneProgress: 0.22, hpRatio: 0.7 }
    ],
    expectations: {
      avoidWait: true,
      preferredTags: ["offense", "burst", "tempo"]
    }
  },
  {
    id: "resource-recovery",
    name: "Resource Recovery",
    description: "The lane is quiet and the enemy is short on supply.",
    enemyResource: 14,
    playerResource: 35,
    enemyBaseHp: 300,
    playerBaseHp: 300,
    enemySkillIds: ["gold-windfall", "war-drum"],
    units: [],
    expectations: {
      avoidWait: true,
      preferredActionIds: ["gold-windfall", "melee-base"]
    }
  },
  {
    id: "ranged-overwhelm",
    name: "Ranged Overwhelm",
    description: "The player has stacked ranged pressure and the enemy lacks a line.",
    enemyResource: 44,
    playerResource: 38,
    enemyBaseHp: 210,
    playerBaseHp: 300,
    enemySkillIds: ["shock-order", "war-drum", "field-mending"],
    units: [
      { faction: "player", unitId: "ranged-base", laneProgress: 0.56, hpRatio: 1 },
      { faction: "player", unitId: "ranged-base", laneProgress: 0.63, hpRatio: 1 },
      { faction: "enemy", unitId: "enemy-ranged-base", laneProgress: 0.46, hpRatio: 1 }
    ],
    expectations: {
      avoidWait: true,
      preferredTags: ["frontline", "defense", "control"]
    }
  },
  {
    id: "support-conversion",
    name: "Support Conversion",
    description: "The enemy already has an anchor and should convert into layered pressure instead of pure frontline spam.",
    enemyResource: 38,
    playerResource: 28,
    enemyBaseHp: 300,
    playerBaseHp: 300,
    enemySkillIds: ["battle-fury", "war-drum"],
    units: [
      { faction: "enemy", unitId: "enemy-melee-base", laneProgress: 0.42, hpRatio: 1 },
      { faction: "player", unitId: "melee-base", laneProgress: 0.3, hpRatio: 1 }
    ],
    expectations: {
      avoidWait: true,
      preferredActionTypes: ["spawn"]
    },
    profileExpectations: {
      executioner: {
        preferredActionIds: ["ranged-base"]
      },
      skirmisher: {
        preferredTags: ["ranged", "poke", "control"]
      }
    }
  }
];

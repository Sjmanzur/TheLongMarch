import { battleBalance } from "./gameConfig.js";

export const baseDefinitions = [
  {
    id: "player-base",
    faction: "player",
    maxHp: battleBalance.baseMaxHp,
    x: 90
  },
  {
    id: "enemy-base",
    faction: "enemy",
    maxHp: battleBalance.baseMaxHp,
    x: 930
  }
];

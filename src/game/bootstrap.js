import Phaser from "phaser";
import { BattleScene } from "./scene/BattleScene.js";
import { createLayout } from "../ui/layout.js";
import { createHudController } from "../ui/hud.js";

export function bootstrapGame(rootTarget, callbacks = {}) {
  const root = typeof rootTarget === "string" ? document.getElementById(rootTarget) : rootTarget;
  const layout = createLayout(root);
  const hud = createHudController({
    topRoot: layout.topHudRoot,
    bottomRoot: layout.bottomHudRoot,
    overlayRoot: layout.overlayRoot,
    debugRoot: layout.debugRoot
  });

  const config = {
    type: Phaser.AUTO,
    width: 1024,
    height: 560,
    parent: layout.canvasRoot,
    backgroundColor: "#0f1726",
    scene: [new BattleScene(hud, callbacks)],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  };

  const game = new Phaser.Game(config);

  return {
    game,
    destroy() {
      hud.destroy?.();
      game.destroy(true);
      root.innerHTML = "";
    }
  };
}

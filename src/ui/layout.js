export function createLayout(root) {
  root.innerHTML = "";

  const workspace = document.createElement("div");
  workspace.className = "workspace";

  const shell = document.createElement("div");
  shell.className = "shell";

  const titleBlock = document.createElement("section");
  titleBlock.className = "title-block";

  const titleRow = document.createElement("div");
  titleRow.className = "title-row";

  const title = document.createElement("h1");
  title.textContent = "The Long March Codex";

  const gamePanel = document.createElement("section");
  gamePanel.className = "game-panel";

  const topHudRoot = document.createElement("div");
  topHudRoot.className = "hud hud-top";

  const battlefieldRoot = document.createElement("div");
  battlefieldRoot.className = "battlefield-shell";

  const canvasRoot = document.createElement("div");
  canvasRoot.className = "canvas-wrap";

  const overlayRoot = document.createElement("div");
  overlayRoot.className = "battlefield-overlay-root";

  const debugRoot = document.createElement("div");
  debugRoot.className = "battle-debug-root";

  const bottomHudRoot = document.createElement("div");
  bottomHudRoot.className = "hud hud-bottom";

  titleRow.append(title, topHudRoot);
  titleBlock.append(titleRow);
  battlefieldRoot.append(canvasRoot, overlayRoot, debugRoot);
  gamePanel.append(battlefieldRoot, bottomHudRoot);
  shell.append(titleBlock, gamePanel);
  workspace.append(shell);
  root.append(workspace);

  return { topHudRoot, bottomHudRoot, canvasRoot, overlayRoot, debugRoot };
}

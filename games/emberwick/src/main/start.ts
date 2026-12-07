import { UI } from "../registry/ui.js";
import { G, saveGame } from "../state.js";
import { SCENE } from "../registry/cutscene.js";
import { boot } from "./boot.js";
import { frame } from "./loop.js";

const saveOnLeave = (): void => {
  if (G.started && !SCENE.active) saveGame(true);
};
addEventListener("visibilitychange", () => {
  if (document.hidden) saveOnLeave();
});
addEventListener("pagehide", saveOnLeave);
requestAnimationFrame(frame);
boot().catch((err: Error) => {
  console.error(err);
  UI.status("Something went wrong while building the valley: " + err.message);
});

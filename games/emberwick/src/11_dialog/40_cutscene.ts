const SCENE: RulesSceneState = { active: false, name: "", movers: [], skip: false };

// A cutscene borrows the dialogue state. A conversation that was already open is left open when it ends.
async function cutscene(
  name: string,
  fn: () => Promise<unknown> | unknown,
  o: { noBars?: boolean } = {},
): Promise<boolean> {
  if (SCENE.active) return false;
  SCENE.active = true;
  SCENE.name = name;
  const conversationWasOpen = DLG.active;
  DLG.active = true;
  stopPlayerMovement();
  if (!o.noBars) UI.letterbox(true);
  try {
    await fn();
  } catch (e: unknown) {
    console.error("cutscene", name, e);
  } finally {
    SCENE.active = false;
    SCENE.name = "";
    CAM.focus = null;
    UI.letterbox(false);
    for (const mover of SCENE.movers) mover.done();
    SCENE.movers.length = 0;
    DLG.active = conversationWasOpen;
    DLG.res = null;
    DLG.choices = null;
    UI.hideDialog();
    if (!conversationWasOpen) {
      CAM.talk = null;
      quietTalkers();
    }
  }
  return true;
}

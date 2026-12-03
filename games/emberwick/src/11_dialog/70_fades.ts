const FADE_SECONDS = 0.6;

async function fadeOut(sec = FADE_SECONDS): Promise<void> {
  UI.fade(1, sec);
  await wait(sec);
}
async function fadeIn(sec = FADE_SECONDS): Promise<void> {
  UI.fade(0, sec);
  await wait(sec);
}

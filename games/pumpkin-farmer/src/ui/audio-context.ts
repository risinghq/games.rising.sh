// The page's one AudioContext. Browsers cap how many a page may open and refuse
// to start any before the first tap or key, so every sound asks here: the answer
// is null until a gesture has happened (or where WebAudio is missing).
import { openAudioContext, wakeAudioContext } from "@rising/audio-kit";

let context: AudioContext | null = null;
let gestured = false;

addEventListener(
  "pointerdown",
  () => {
    gestured = true;
  },
  { capture: true, passive: true },
);
addEventListener(
  "keydown",
  () => {
    gestured = true;
  },
  { capture: true },
);

export function audioContext(): AudioContext | null {
  if (!gestured) return null;
  context ||= openAudioContext();
  if (context) wakeAudioContext(context);
  return context;
}

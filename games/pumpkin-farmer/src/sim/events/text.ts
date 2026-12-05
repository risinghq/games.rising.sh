// What an event says when it fires.
import { own } from "../util.js";
import { LINES } from "../story.js";
import type { State, DirectorEvent } from "../types.js";

// The UI toasts this: the entry's text(s), else its LINES.events line. An entry with quiet: true announces itself.
export function eventText(s: State, ev: DirectorEvent) {
  if (ev.quiet) return null;
  if (ev.text) return ev.text(s);
  const t = own(LINES.events, ev.id);
  return typeof t === "string" ? t : null;
}

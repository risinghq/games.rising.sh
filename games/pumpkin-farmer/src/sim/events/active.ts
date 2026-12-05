// Active events: what is running now.
import type { State } from "../types.js";
import type { EventsActive } from "../state.js";

export const isActive = (s: State, id: string) =>
  s.events.active.some((a) => a.id === id);
export const getActive = (s: State, id: string) =>
  s.events.active.find((a) => a.id === id);
export function activate(s: State, a: EventsActive) {
  s.events.active = s.events.active.filter((x) => x.id !== a.id);
  s.events.active.push(a);
  return a;
}
export function deactivate(s: State, id: string) {
  s.events.active = s.events.active.filter((x) => x.id !== id);
}

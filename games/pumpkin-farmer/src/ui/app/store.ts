// Browser storage and the settings and save it holds. Every write is best effort: private mode or a full disk never throws.
import { SAVE_KEY, deserialize } from '../../sim/save.js';
import type { State } from '../../sim/types.js';
import type { Prefs } from '../../sim/state.js';
import type { SettingKey, Settings } from '../types.js';
import { T } from '../../sim/tuning.js';

const SETTINGS_KEY = 'qsc.settings';
// hurryQuiet: quiet growing days run at 2x (off by default, rulings R10); simpleGestures: close-ups take taps instead of
// drags and rubs (track E)
export const DEFAULT_SETTINGS = { sound: true, haptics: true, captions: false, reduceMotion: false, autoSlowCreaks: true, relaxedRegister: false, textScale: 1,
  hurryQuiet: false, simpleGestures: false };
/** The settings the sim also holds as prefs; they are copied onto a game when it attaches. */
export const SIM_PREFS: readonly (keyof Prefs & SettingKey)[] = ['autoSlowCreaks', 'relaxedRegister'];

export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* storage blocked */ } },
  keys() { try { return Object.keys(localStorage); } catch { return []; } },
};

// Storage full: the farm matters more than the pictures. Drop scrapbook photos (oldest first, the newest last) and the
// carving mask until the write fits; if it never does, put them back. Returns whether it was written.
export function setOrMakeRoom(k: string, v: string) {
  if (store.set(k, v)) return true;
  const spare = store.keys().filter((x) => x.startsWith('qsc.photo.') && x !== k).sort((a, b) => +(a.split('.').pop() ?? '') - +(b.split('.').pop() ?? ''));
  const dropped: [string, string][] = [];
  for (const x of ['qsc.carve', ...spare]) {
    const old = store.get(x);
    if (old == null) continue;
    store.del(x); dropped.push([x, old]);
    if (store.set(k, v)) return true;
  }
  for (const [x, old] of dropped) store.set(x, old);
  return false;
}

export function loadSettings(): Settings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(store.get(SETTINGS_KEY) || '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(settings: Settings) { store.set(SETTINGS_KEY, JSON.stringify(settings)); }

export function readSave(): State | null {
  const raw = store.get(SAVE_KEY);
  if (!raw) return null;
  try { return deserialize(raw); } catch (e) { console.warn('Quarter Sun Cove: the save could not be read', e); return null; }
}
export const hasAnySave = () => !!store.get(SAVE_KEY);

// scrapbook reveal photos live in their own keys so a failed photo write never loses the save (§3.10)
export const photos = {
  save(year: number, url: string) {
    const ok = store.set(`qsc.photo.${year}`, url);   // (never at the save's expense: no making room for a photo)
    for (let y = year - T.winter.scrapbook.keep; y > 0 && store.get(`qsc.photo.${y}`) != null; y--) store.del(`qsc.photo.${y}`);
    return ok;
  },
  load: (year: number) => store.get(`qsc.photo.${year}`),
};

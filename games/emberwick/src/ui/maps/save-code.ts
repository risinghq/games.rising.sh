// ---- the save code: a copyable text form of the save, and the pause menu --------------------------
import { CAM } from "../../systems/camera.js";
import { $ } from "../shared.js";
import { UI } from "../compose.js";
import { G, SAVE_KEY, saveGame } from "../../state.js";

const SAVE_CODE_PREFIX = "EMBERWICK-SAVE-1:";
const SAVE_FORMAT_VERSION = 2;

// UTF-8 bytes as a binary string, base64-encoded, behind the version prefix.
export function mapSaveCodeOf(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++)
    binary += String.fromCharCode(bytes[i]);
  return SAVE_CODE_PREFIX + btoa(binary);
}

function mapAsSaveData(data: { v?: unknown; q?: unknown } | null) {
  return data && data.v === SAVE_FORMAT_VERSION && data.q ? data : null;
}

function mapDecodeSaveCode(text: string) {
  const match = /EMBERWICK-SAVE-1:([A-Za-z0-9+/=\s]+)/.exec(text);
  if (!match) return null;
  try {
    const binary = atob(match[1].replace(/\s+/g, ""));
    const json = new TextDecoder().decode(
      Uint8Array.from(binary, (c) => c.charCodeAt(0)),
    );
    return mapAsSaveData(JSON.parse(json));
  } catch {
    return null;
  }
}

// Accepts a pasted save code, or a save written out as plain JSON; anything else gives null.
export function mapParseSaveCode(code: string) {
  const text = (code || "").trim();
  if (!text.startsWith("{")) return mapDecodeSaveCode(text);
  try {
    return mapAsSaveData(JSON.parse(text));
  } catch {
    return null;
  }
}

function mapStoredSaveJson(live: boolean): string | null {
  let json: string | null = null;
  try {
    json = localStorage.getItem(SAVE_KEY);
  } catch {
    json = null;
  }
  if (!json && live) json = JSON.stringify(G);
  return json;
}

export function mapOpenSaveCode() {
  const live = G.started === true && !CAM.intro;
  UI.closeModals();
  UI.paused = live;
  if (live) saveGame(true);
  const json = mapStoredSaveJson(live);
  $("scBackup").hidden = !json;
  ($("scOut") as HTMLTextAreaElement).value = json ? UI.saveCodeOf(json) : "";
  $("scCopy").textContent = "Copy save code";
  ($("scIn") as HTMLInputElement).value = "";
  $("scMsg").textContent = "";
  $("savecode").hidden = false;
}

export function mapOpenMenu() {
  UI.closeModals();
  UI.paused = true;
  $("menu").hidden = false;
  $("mResume").focus({ preventScroll: true });
}

// ---- editor dialogs: import and delete -----------------------------------------------------------------
import { escH } from "../../core/shared.js";
import { initGlows } from "../../systems/lighting/glows.js";
import { UI } from "../../registry/ui.js";
import type { EditorArea } from "../../areas/types.js";
import { aparse } from "../../areas/text/read/parse.js";
import { fq } from "../../areas/text/write.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import { EDIT } from "../types-state.js";
import { edSetArea } from "../objects/index.js";
import { edCloseModal, edModal } from "./modal.js";

const AREA_LINE = /^area\b/i;
const AREA_NAME_IN_LINE = /^area\s+("(?:[^"\\]|\\.)*"|\S+)/im;
const IMPORTED_AREA_NAME = "Imported";
const IMPORT_FOCUS_DELAY_MS = 30;

// One chunk of text per area line.
function edSplitAreas(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  const chunks: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (AREA_LINE.test(line) && current.some((x) => AREA_LINE.test(x))) {
      chunks.push(current.join("\n"));
      current = [];
    }
    current.push(line);
  }
  if (current.join("").trim()) chunks.push(current.join("\n"));
  return chunks.filter((chunk) => /^area\b/im.test(chunk));
}

// "Name", then "Name (2)", "Name (3)"... until no existing area has it.
function uniqueAreaName(base: string) {
  let name = base;
  let suffix = 2;
  while (AREAS.list.some((a) => a.hdr && a.hdr.name === name))
    name = `${base} (${suffix++})`;
  return name;
}

// Adds one chunk as an area, renaming it when its name is already taken.
function importChunk(text: string) {
  const parsed = aparse(text);
  const base = parsed.hdr ? parsed.hdr.name : IMPORTED_AREA_NAME;
  const name = uniqueAreaName(base);
  if (name !== base) text = text.replace(AREA_NAME_IN_LINE, "area " + fq(name));
  return AREAS.add(text);
}

export function edImport() {
  const body = edModal(
    "Import areas",
    `<p class="ed-mnote">Paste text from an export. Each <code>area</code> line starts a new area; they’re added alongside the ones you have.</p><textarea class="ed-mtext" spellcheck="false" placeholder='area "Somewhere" at 40, 60 radius 24&#10;house cottage at 0, 0'></textarea><div class="ed-btns"><button class="go" data-x="go">Add these areas</button><span class="ed-mmsg"></span></div>`,
  );
  const textarea = body.querySelector<HTMLTextAreaElement>("textarea")!;
  setTimeout(() => textarea.focus(), IMPORT_FOCUS_DELAY_MS);
  body.querySelector('[data-x="go"]')!.addEventListener("click", () => {
    const chunks = edSplitAreas(textarea.value);
    if (!chunks.length) {
      body.querySelector(".ed-mmsg")!.textContent =
        "There’s no line starting with “area” in that.";
      return;
    }
    let last = null;
    for (const chunk of chunks) last = importChunk(chunk);
    initGlows();
    edCloseModal();
    edSetArea(last);
    UI.toast(
      "Imported",
      `${chunks.length} area${chunks.length > 1 ? "s" : ""} added.`,
      "done",
      3,
    );
  });
}

export function edConfirmDelete(a: EditorArea) {
  const body = edModal(
    "Delete this area?",
    `<p class="ed-mnote">“${escH(a.hdr!.name)}” and everything in it (${a.objs.length} things) will be gone from your game. There’s no undo for this — export first if you might want it back.</p><div class="ed-btns"><button class="btn danger" data-x="del">Delete it</button><button class="btn" data-edclose>Keep it</button></div>`,
  );
  body.querySelector('[data-x="del"]')!.addEventListener("click", () => {
    AREAS.remove(a);
    EDIT.hist.delete(a.id);
    edCloseModal();
    edSetArea(AREAS.list[AREAS.list.length - 1] || null, { fly: false });
  });
}

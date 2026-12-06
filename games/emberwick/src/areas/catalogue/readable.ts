// ---- a readable thing: a sign, a notice board, a signpost ----------------------------------------
import { SPOTS } from "../../systems/interaction-state.js";
import { say } from "../../dialog/dialogue.js";
import { converse } from "../../dialog/conversation.js";
import type { EditorHandle, EditorResolved } from "../types.js";

const READ_SPOT_RADIUS = 0.5;
const UNNAMED_READER = "It reads";

export function readSpot(
  h: EditorHandle,
  o: EditorResolved,
  verb: string,
  what: string,
  lines: string[] | undefined,
): void {
  if (!lines || !lines.length) return;
  SPOTS.push({
    id: h.fid,
    x: o.x,
    y: o.y,
    z: o.z,
    r: READ_SPOT_RADIUS,
    verb,
    name: o.name || what,
    title: "",
    act: () =>
      converse(null, async () => {
        for (const line of lines) await say(o.name || UNNAMED_READER, line);
      }),
  });
}

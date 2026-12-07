import type { SlotCodec } from "@rising/account";
import { parseSave, SAVE_VERSION, type Save } from "./save";

export const saveCodec: SlotCodec<Save> = {
  slot: "save",
  version: SAVE_VERSION,
  hasProgress: (save) => save.stats.runs > 0,
  progress: (save) => save.stats.runs,
  read: (remote) => parseSave(JSON.stringify(remote.data)),
};

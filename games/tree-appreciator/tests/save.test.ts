import { pushSlot, type Push, type Sync } from "@rising/account";
import { expect, test } from "vitest";
import { newSave, saveCodec, type HerbEntry } from "../src/game/save";

const entry = (no: number): HerbEntry => ({
  no,
  latin: "Quercus",
  cv: "",
  common: "Oak",
  mood: "calm",
  date: "2026-12-01",
  n: 3,
  misses: 0,
  hints: 0,
  leaves: 3,
  secs: 40,
  pts: 300,
  thumb: "data:image/jpeg;base64,AAAA",
});

function recordingSync() {
  const sent: unknown[] = [];
  const sync = {
    push: async (_slot, _version, data): Promise<Push> => {
      sent.push(data);
      return { status: "saved", updatedAt: 1 };
    },
  } as Sync;
  return { sync, sent };
}

test("the account gets the save without its photographs", async () => {
  const save = { ...newSave(), played: 1, herb: [entry(1)] };
  const { sync, sent } = recordingSync();
  await pushSlot(sync, saveCodec, save);
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent[0])).not.toContain("data:image");
  expect(save.herb[0]?.thumb).toContain("data:image");
});

test("a save from the account fills in what an older one lacked", () => {
  const remote = {
    version: 1,
    updatedAt: 1,
    data: { v: 1, level: 7, played: 6 },
  };
  const save = saveCodec.read(remote);
  expect(save.level).toBe(7);
  expect(save.hints).toBe(3);
  expect(save.herb).toEqual([]);
});

test("a save of another version is not trusted", () => {
  const remote = { version: 9, updatedAt: 1, data: { v: 9, level: 7 } };
  expect(saveCodec.read(remote).level).toBe(1);
});

test("a fresh save holds no progress, a played one does", () => {
  expect(saveCodec.hasProgress(newSave())).toBe(false);
  expect(saveCodec.hasProgress({ ...newSave(), played: 1 })).toBe(true);
});

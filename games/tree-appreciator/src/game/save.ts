import type { SlotCodec } from "@rising/account";

const SAVE_VERSION = 1;

export interface HerbEntry {
  no: number;
  latin: string;
  cv: string;
  common: string;
  mood: string;
  date: string;
  n: number;
  misses: number;
  hints: number;
  leaves: number;
  secs: number;
  pts: number;
  thumb: string | null;
}

export interface Save {
  v: 1;
  runSeed: number;
  level: number;
  score: number;
  best: number;
  hints: number;
  guide: Record<string, number>;
  /** Kinds of the latest levels, so the next level varies them. */
  recent: string[];
  herb: HerbEntry[];
  muted: boolean;
  played: number;
  quizzes: Record<number, 1>;
}
export function newSave(): Save {
  return {
    v: 1,
    runSeed: (Math.random() * 1e9) >>> 0,
    level: 1,
    score: 0,
    best: 0,
    hints: 3,
    guide: {},
    recent: [],
    herb: [],
    muted: false,
    played: 0,
    quizzes: {},
  };
}

/** The save in storage or on the account, kept only if it is this version. */
export function readSave(raw: Partial<Save> | null): Save {
  return raw && raw.v === SAVE_VERSION
    ? Object.assign(newSave(), raw)
    : newSave();
}

/**
 * The save as the account keeps it. Thumbnails are photographs of earlier
 * trees: they stay on the device, so a save stays far below the account's
 * size limit.
 */
export const saveCodec: SlotCodec<Save> = {
  slot: "save",
  version: SAVE_VERSION,
  hasProgress: (save) => save.played > 0 || save.herb.length > 0,
  progress: (save) => save.played,
  read: (remote) => readSave(remote.data as Partial<Save>),
  write: (save) => ({
    ...save,
    herb: save.herb.map((entry) => ({ ...entry, thumb: null })),
  }),
};

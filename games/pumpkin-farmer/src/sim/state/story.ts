// Story state: dialog, goals, the log and replays.
import type { Card } from "../cards.js";
import type { Lapse, MomentItem, Receipt, Target, Vars } from "../types.js";
import type { FirstsCareer } from "./winter.js";

export interface Glide {
  x: number;
  z: number;
  zoom?: number;
}

export interface StoryDialog {
  id: string;
  speaker: string;
  lines: string[];
  /** the beat whose intro this is: it holds the clock and can be replayed */
  beat?: string;
  pause?: boolean;
  glide?: Glide;
  /** the beat this dialog replays */
  replay?: string;
}

export interface StoryGoal {
  id: string;
  text: string;
  target: Target | null;
  /** clock1x when it was set */
  since: number;
  /** the last sim day it is worth doing */
  until: number | null;
  lapse: Lapse;
}

export interface StoryLog {
  year: number;
  day: number;
  id: string;
  score: number;
  vars: Vars;
}

export interface StoryReplay {
  speaker: string;
  lines: string[];
}

export interface Story {
  dialog: StoryDialog[];
  cards: Card[];
  goal: StoryGoal | null;
  beats: Record<string, number>;
  lastIntro1x: number | null;
  log: StoryLog[];
  replay: Record<string, StoryReplay>;
  seq: number;
  moments: MomentItem[];
  receipts: Receipt[];
  receiptDay: number | null;
  /** fresh()'s memory: the entry indices said since each key's bag was refilled */
  said: Record<string, number[]>;
  /** the Giant's receipt lines lately said, oldest first */
  heard: [text: string, year: number][];
  stamps: Record<string, FirstsCareer>;
  alerts: Record<string, [year: number, day: number]>;
  lastChatter1x?: number | null;
}

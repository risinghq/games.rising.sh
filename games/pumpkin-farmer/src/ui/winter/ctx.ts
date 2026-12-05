// Shared winter UI state and small formatters.
import { LINES } from "../../sim/story.js";
import type { Api } from "../types.js";

export const LW = LINES.winter,
  CARVE_KEY = "qsc.carve";
export interface WinterUi {
  api?: Api | null;
  hwStage?: string | null;
  hwInset?: string;
  candy?: HTMLElement | null;
  lot?: string[];
  lotShown?: number;
  lotNode?: HTMLElement;
  wStage?: string | null;
  tab?: string;
  page?: HTMLElement;
}
export const UI: WinterUi = { api: null };
export const ord = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
export const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* full */
    }
  },
};
export const pctText = (p: number | null) =>
  p == null
    ? ""
    : `${p >= 0 ? "+" : "−"}${Math.abs(p * 100).toFixed(1)}% vs chart`;

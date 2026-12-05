// Shared tables and the failed-action result.
import { LINES } from "../story.js";

export const HALLOWEEN_STAGES = ["carve", "treats"];
export const STAGES = ["ledger", "crier", "scrapbook", "hub"];
export const LW = LINES.winter,
  fail = (reason: string) => ({ ok: false, reason });
export const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"];
export const MONTH_LONG: Record<string, string> = {
  Apr: "April",
  May: "May",
  Jun: "June",
  Jul: "July",
  Aug: "August",
  Sep: "September",
  Oct: "October",
};
// story ids that are the weigh-off's own news: the scrapbook's "best moment" is something else that happened
export const RESULT_IDS = new Set([
  "record",
  "doubleCrown",
  "heaviest",
  "second",
  "third",
  "pb",
  "prettiest",
  "exhibition",
  "mustache",
  "vows",
  "auction",
  "raccoonEntry",
  "loan",
  "heartbreak",
  "marlene",
  "carved",
  "candy",
  "arrive",
  "named",
  "crierTold",
  "scouts",
  "fad",
  "trucked",
]);

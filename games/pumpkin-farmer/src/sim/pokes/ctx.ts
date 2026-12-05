// Shared tuning and the failed-action result.
import { T } from "../tuning.js";

export const TP = T.pokes;
export const fail = (reason: string) => ({ ok: false, reason });

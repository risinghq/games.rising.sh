import { UNITS } from "../../sim/balance";
import type { Faction, UnitKind, World } from "../../sim/types";
import type { Chronicle } from "./chronicle";
import { fmtTime, shortK } from "./words";

/** Spectator: one line per commander. */
export function commanderStory(
  c: Chronicle,
  w: World,
  f: Faction,
  label: string,
): string {
  const st = w.factions[f].stats;
  const kinds = Object.entries(c.built[f]).filter(
    ([k]) => k in UNITS && k !== "harvester",
  );
  kinds.sort((a, b) => b[1] - a[1]);
  const top = kinds[0];
  let peak = 0;
  let peakT = 0;
  for (const s of c.samples)
    if ((s.army[f] ?? 0) > peak) {
      peak = s.army[f] ?? 0;
      peakT = s.t;
    }
  const parts = [`${label}`];
  if (top) parts.push(`mostly ${UNITS[top[0] as UnitKind].name}s (${top[1]})`);
  if (peak > 0) parts.push(`peak army ${shortK(peak)} at ${fmtTime(peakT)}`);
  parts.push(
    `${st.buildingsLost} building${st.buildingsLost === 1 ? "" : "s"} lost`,
  );
  return parts.join(" · ");
}

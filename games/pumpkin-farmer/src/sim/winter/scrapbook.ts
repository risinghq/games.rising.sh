// The scrapbook page.
import { own } from "../util.js";
import { yearLog } from "../story.js";
import type { State } from "../types.js";
import type { Scrapbook, StoryLog, WinterEdition } from "../state.js";
import { baseVars, filled, tmplOf, varsOf } from "./crier.js";
import { LW, RESULT_IDS } from "./ctx.js";
import { porchPlant } from "./porch.js";

// ------------------------------------------------------------ the scrapbook page
export function page(s: State, ed: WinterEdition): Scrapbook {
  const p = porchPlant(s) || s.giant,
    res = p?.result,
    H = s.ledger.history.at(-1);
  // the best moment is the year's next-best story: the top one is already the headline above it
  const textOf = (id: string) => own(LW.briefs, id) || tmplOf(id)?.text || null;
  const isHead = (e: StoryLog) => {
    const t = tmplOf(e.id);
    return (
      !!t &&
      filled(t.text, { ...baseVars(s), ...varsOf(e.vars) }) === ed.headline
    );
  };
  const moment = yearLog(s).find(
    (e) => !RESULT_IDS.has(e.id) && textOf(e.id) && !isHead(e),
  );
  const mt = moment && textOf(moment.id),
    mtext =
      moment && mt
        ? filled(mt, { ...baseVars(s), ...varsOf(moment.vars) })
        : null;
  return {
    year: s.clock.year,
    headline: ed.headline,
    name: p?.name || null,
    weight: res?.W ?? null,
    pct: res?.pct ?? null,
    place: res?.place ?? null,
    pretty: res?.pretty ?? null,
    stars: Math.round(s.rep.R * 10) / 10,
    net: H?.net ?? 0,
    moment: mtext,
    split: p?.split === "blowout" ? "blowout" : null,
    exhibition: !!res?.exhibition,
    mustache: !!p?.mustache,
    est: p?.est || null,
  };
}

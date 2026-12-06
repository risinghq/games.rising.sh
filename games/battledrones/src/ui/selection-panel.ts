import "./selection-panel.css";
import { BUILDINGS, GOLIATH, TICK_RATE, UNITS } from "../sim/balance";
import { isTransport, squadAlive, squadSize } from "../sim/infantry";
import { liftedBy } from "../sim/lift";
import { goliathBase } from "../sim/rules";
import type {
  Building,
  Faction,
  QueueItem,
  Unit,
  UnitKind,
  World,
} from "../sim/types";
import { hasBuilding } from "../sim/world";
import { sfx } from "../core/audio";
import { PLAYER, isProducer } from "../core/controller";
import { NAMED_RANK, heroLine, killsLabel, stars } from "../core/heroes";
import { iconUrl } from "../core/side-style";
import { GOLIATH_STRIP, goliathMode, weaponState } from "./goliath-state";
import type { HudApi } from "./hud";

/** A portrait in a side's paint: red's units and buildings show red, whoever is looking. */
const icon = (kind: string, f: Faction) => iconUrl(kind, f);

/** A Condor's seats for the selection panel: a portrait (and robots standing) per squad aboard, dashed empty seats. */
function cargoHtml(c: Unit): string {
  const seats = (c.passengers ?? []).map(
    (p) =>
      `<span class="seat" title="${UNITS[p.kind].name}"><img src="${icon(p.kind, c.faction)}" alt=""/><b>${squadAlive(p)}</b></span>`,
  );
  for (let i = seats.length; i < (UNITS[c.kind].capacity ?? 0); i++)
    seats.push(`<span class="seat empty"></span>`);
  return `<div class="cargo">${seats.join("")}</div>`;
}

/** The panel over the dock that describes the selection: a building, one unit, a Goliath or a group. */
export function createSelectionPanel(
  selEl: HTMLElement,
  api: HudApi,
  w: World,
): { render(): void } {
  let lastSelKey = "";
  /**
   * What ticks between rebuilds, updated in place: a building's or a
   * Goliath's HP, its head queue item's progress bar, a Goliath digging in
   * or packing up.
   */
  let selHpEl: HTMLElement | null = null;
  let selHeadEl: HTMLElement | null = null;
  let selModeEl: HTMLElement | null = null;
  type Live = { hp: string; head: string; mode?: string };
  /** What to show: the DOM, the key that says when to rebuild it, and the parts that tick. */
  type Panel = { key: string; html: string; live: Live | null };

  /** A producer's queue as cancel buttons (`p`: the building's or anchored Goliath's id, on side `f`). */
  const queueHtml = (p: number, q: readonly QueueItem[], f: Faction) =>
    `<div class="queue">${q
      .map(
        (it) =>
          `<button class="qi" data-p="${p}" data-kind="${it.kind}"><img src="${icon(it.kind, f)}" alt=""/><span class="qp" style="height:0%"></span></button>`,
      )
      .join("")}</div>`;
  /** How far the head of a queue is (a CSS height). */
  const headShare = (q: readonly QueueItem[]) => {
    const head = q[0];
    return `${Math.round((head ? 1 - head.remaining / (UNITS[head.kind].buildTime * TICK_RATE) : 0) * 100)}%`;
  };

  /**
   * One Goliath's panel: its mode (and progress), its weapon systems (firing,
   * held on a lift, rebooting or offline), HP and, ours and anchored, its
   * training queue with cancel buttons. Rebuilt only when that structure
   * changes (HP and progress tick in place), so a tap on the queue isn't lost.
   * The enemy's, or any to a spectator: information only.
   */
  function goliathPanel(u: Unit): Panel {
    const g = u.goliath!;
    const st = UNITS[u.kind];
    const own = u.faction === PLAYER && !api.ctrl.spectator;
    const states = GOLIATH_STRIP.map(({ k }) => weaponState(u, k));
    const mode = g.lift ? g.lift.phase : g.mode;
    const key = `g${u.id}:${mode}:${states.join(",")}:${g.queue.map((q) => q.kind).join(",")}:${u.rank}:${u.kills}:${own}`;
    const title = `${st.name}${u.rank ? ` <span class="rank">${stars(u.rank)}</span>` : ""}${u.kills ? ` · ${killsLabel(u.kills)}` : ""}`;
    const said = {
      on: "firing",
      held: "held on the lift",
      boot: "rebooting",
      off: "offline",
    };
    const strip = GOLIATH_STRIP.map(
      ({ k, short }, i) =>
        `<span class="gw ${states[i]}" title="${GOLIATH.weapons[k].name}: ${said[states[i]!]}">${short}</span>`,
    ).join("");
    // ours, anchored: it trains squads, and under Nomads or Goliath Armada Harvesters too (a queue that
    // stopped when it packed up stays cancellable)
    const train = !own
      ? ""
      : g.queue.length > 0
        ? queueHtml(u.id, g.queue, u.faction)
        : g.mode === "anchored" && !g.lift
          ? `<span class="hint">${goliathBase(w) ? "Trains Harvesters and squads" : "Trains squads"} · tap the map to rally</span>`
          : "";
    const live: Live = {
      hp: `${Math.ceil(u.hp)} / ${st.hp}`,
      head: headShare(g.queue),
      mode: goliathMode(u),
    };
    // (short landscape screens put the name and the HP line side by side: style.css)
    const html = `<img class="pi" src="${icon(u.kind, u.faction)}" alt=""/><div class="pt"><div class="ghead"><b>${title}</b>
      <span class="gline"><span class="hp">${live.hp}</span><span class="gmode">${live.mode}</span></span></div>
      <span class="gweap">${strip}</span>${train}</div>`;
    return { key, html, live };
  }

  /** A building's panel. Rebuilt only when the queue changes, so a tap on a queue button (cancel) isn't lost. */
  function buildingPanel(b: Building): Panel {
    const ctrl = api.ctrl;
    const st = BUILDINGS[b.kind];
    // producers say how to set a rally point here; an outpost (built in a Goliath's ring) doesn't count as base
    const note = b.outpost
      ? "Outpost: doesn't extend build range"
      : isProducer(b.kind) && !ctrl.spectator
        ? "Tap the map to set a rally point"
        : st.role;
    return {
      key: `b${b.id}:${b.queue.map((x) => x.kind).join(",")}`,
      live: { hp: `${Math.ceil(b.hp)} / ${st.hp}`, head: headShare(b.queue) },
      html: `<img class="pi" src="${icon(b.kind, b.faction)}" alt=""/><div class="pt"><b>${st.name}${b.outpost ? ' <span class="outpost">· Outpost</span>' : ""}</b>
          <span class="hp">${Math.ceil(b.hp)} / ${st.hp}</span>
          ${b.queue.length ? queueHtml(b.id, b.queue, b.faction) : `<span class="hint">${note}</span>`}</div>`,
    };
  }

  /** The hint under a Condor: who is aboard, what it lifts, or what a squad can do with it. */
  function condorHint(u: Unit, lifting: Unit | null): string {
    const spectator = api.ctrl.spectator;
    if (lifting) {
      if (lifting.goliath!.lift!.phase === "hooking")
        return `<span class="hint">Hooking onto a Goliath</span>`;
      const how = u.faction === PLAYER && !spectator;
      return `<span class="hint">Carrying a Goliath</span>${how ? `<span class="hint">Long-press the map to set it down</span>` : ""}`;
    }
    if (!isTransport(u.kind))
      return `<span class="hint">${UNITS[u.kind].role}</span>`;
    if ((u.passengers?.length ?? 0) > 0 || spectator) return "";
    const canLift =
      hasBuilding(w, PLAYER, "gantry") ||
      [...w.units.values()].some((o) => o.goliath && o.faction === PLAYER);
    return `<span class="hint">Empty: tap a squad to load it</span>${canLift ? `<span class="hint">Select two and tap a Goliath to lift it</span>` : ""}`;
  }

  /** A Condor shows its seats, or the Goliath it carries. */
  function condorHold(u: Unit, lifting: Unit | null): string {
    if (lifting)
      return `<div class="cargo"><span class="seat lift" title="Goliath"><img src="${icon("goliath", u.faction)}" alt=""/></span></div>`;
    return isTransport(u.kind) ? cargoHtml(u) : "";
  }

  /** A veteran earns a callsign: "★★ Viper · Lancer · 9 kills". */
  function unitTitle(u: Unit): string {
    if (u.rank >= NAMED_RANK)
      return heroLine(w, u).replace(/^(★+)/, '<span class="rank">$1</span>');
    return `${UNITS[u.kind].name}${u.rank ? ` <span class="rank">${stars(u.rank)}</span>` : ""}${u.kills ? ` · ${killsLabel(u.kills)}` : ""}`;
  }

  /** One unit that is not a Goliath. `key` is the selection key so far. */
  function unitPanel(u: Unit, key: string): Panel {
    const lifting = liftedBy(w, u);
    const st = UNITS[u.kind];
    // a squad counts its robots still standing ("4/5 robots")
    const n = squadSize(u.kind);
    const robots =
      n > 1
        ? `<span class="robots"> · ${squadAlive(u)}/${n} robots</span>`
        : "";
    return {
      key: `${key}:${Math.round(u.hp)}:${u.rank}:${u.kills}:${(u.passengers ?? []).map((p) => `${p.id}/${squadAlive(p)}`).join(",")}:${lifting?.goliath!.lift!.phase ?? ""}`,
      live: null,
      html: `<img class="pi" src="${icon(u.kind, u.faction)}" alt=""/><div class="pt"><b class="${u.rank >= NAMED_RANK ? "hero" : ""}">${unitTitle(u)}</b>
            <span class="hp">${Math.ceil(u.hp)} / ${st.hp}${robots}</span>${condorHint(u, lifting)}</div>${condorHold(u, lifting)}`,
    };
  }

  /** Several units: a portrait and count per kind, then the squads riding in the selected Condors. */
  function groupHtml(
    counts: Map<UnitKind, number>,
    aboard: Map<UnitKind, number>,
    side: Faction,
  ): string {
    const gi = (k: UnitKind, n: number, cls: string, title: string) =>
      `<span class="${cls}"${title}><img src="${icon(k, side)}" alt=""/><b>${n}</b></span>`;
    return `<div class="group">${[...counts].map(([k, n]) => gi(k, n, "gi", "")).join("")}${[
      ...aboard,
    ]
      .map(([k, n]) => gi(k, n, "gi aboard", ' title="Aboard a Condor"'))
      .join("")}</div>`;
  }

  /** The selected units: one unit's panel, or the group. */
  function unitsPanel(selected: ReadonlySet<number>): Panel {
    const counts = new Map<UnitKind, number>();
    const aboard = new Map<UnitKind, number>();
    // whose they are (a selection is one side's)
    let side: Faction = PLAYER;
    for (const id of selected) {
      const u = w.units.get(id);
      if (!u) continue;
      side = u.faction;
      counts.set(u.kind, (counts.get(u.kind) ?? 0) + 1);
      for (const p of u.passengers ?? [])
        aboard.set(p.kind, (aboard.get(p.kind) ?? 0) + 1);
    }
    const key = `u:${side}:${[...counts].map(([k, n]) => k + n).join(",")}|${[...aboard].map(([k, n]) => k + n).join(",")}`;
    if (selected.size > 1)
      return { key, html: groupHtml(counts, aboard, side), live: null };
    const u = w.units.get([...selected][0]!);
    if (u?.goliath) return goliathPanel(u);
    return u ? unitPanel(u, key) : { key, html: "", live: null };
  }

  /** What the selection looks like right now. */
  function currentPanel(): Panel {
    const ctrl = api.ctrl;
    if (ctrl.selectedBuilding !== null) {
      const b = w.buildings.get(ctrl.selectedBuilding);
      return b ? buildingPanel(b) : { key: "", html: "", live: null };
    }
    if (ctrl.selectedUnits.size > 0) return unitsPanel(ctrl.selectedUnits);
    return { key: "", html: "", live: null };
  }

  /** Replace the panel's DOM, and find the parts that tick. */
  function rebuild(p: Panel): void {
    lastSelKey = p.key;
    selEl.hidden = p.html === "";
    selEl.innerHTML = p.html;
    selHpEl = p.live ? selEl.querySelector<HTMLElement>(".hp") : null;
    selHeadEl = p.live ? selEl.querySelector<HTMLElement>(".qi .qp") : null;
    selModeEl =
      p.live?.mode !== undefined
        ? selEl.querySelector<HTMLElement>(".gmode")
        : null;
    // (each button names its producer: a building, or an anchored Goliath)
    selEl.querySelectorAll<HTMLButtonElement>(".qi").forEach((el) =>
      el.addEventListener("click", () => {
        const ctrl = api.ctrl;
        if (ctrl.spectator) return;
        ctrl.enqueue({
          type: "cancelProduce",
          faction: PLAYER,
          buildingId: Number(el.dataset.p),
          unit: el.dataset.kind as UnitKind,
        });
        sfx.play("sell", 0.5);
      }),
    );
  }

  /** Write the HP, queue progress and mode, each only when it changed. */
  function tickLive(live: Live): void {
    if (selHpEl && selHpEl.textContent !== live.hp)
      selHpEl.textContent = live.hp;
    if (selHeadEl && selHeadEl.style.height !== live.head)
      selHeadEl.style.height = live.head;
    if (
      selModeEl &&
      live.mode !== undefined &&
      selModeEl.textContent !== live.mode
    )
      selModeEl.textContent = live.mode;
  }

  function renderSelection(): void {
    const p = currentPanel();
    if (p.key !== lastSelKey) rebuild(p);
    if (p.live) tickLive(p.live);
  }

  return { render: renderSelection };
}

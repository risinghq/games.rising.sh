import { BUILDINGS, TICK_RATE, UNITS } from "../sim/balance";
import { buildingBlocker, queuesOf, unitBlocker } from "../sim/economy";
import { unitCost } from "../sim/goliath";
import type { BuildingKind, UnitKind, World } from "../sim/types";
import { radioCue } from "../core/announcer";
import { sfx } from "../core/audio";
import { PLAYER, pickProducer, type BuildView } from "../core/controller";
import { iconUrl } from "../core/side-style";
import { markBanned } from "./career";
import type { HudApi } from "./hud";
import type { InfoCard } from "./info-card";

type Tab = "build" | "ground" | "infantry" | "air";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "build", label: "Base", icon: "🏗" },
  { id: "ground", label: "Vehicles", icon: "⛓" },
  { id: "infantry", label: "Infantry", icon: "🤖" },
  { id: "air", label: "Aircraft", icon: "✈" },
];

const BUILDABLE: BuildingKind[] = [
  "fab-plant",
  "airpad",
  "assembly-bay",
  "tech-lab",
  "depot",
  "turret",
  "sam-site",
  "radar",
  "gantry",
];
const GROUND: UnitKind[] = [
  "harvester",
  "stinger",
  "flak-crawler",
  "mortar",
  "mastodon",
  "lancer",
  "goliath",
];
const INFANTRY: UnitKind[] = ["trooper", "rocket-squad", "sniper"];
const AIR: UnitKind[] = [
  "scout",
  "wasp",
  "raptor",
  "hornet",
  "mender",
  "condor",
];
const UNIT_TABS: { tab: Tab; kinds: UnitKind[] }[] = [
  { tab: "ground", kinds: GROUND },
  { tab: "infantry", kinds: INFANTRY },
  { tab: "air", kinds: AIR },
];
const ALL_UNITS = UNIT_TABS.flatMap((t) => t.kinds);
/** The build-bar tab a unit's button sits on. */
const tabOf = (kind: UnitKind): Tab =>
  UNIT_TABS.find((t) => t.kinds.includes(kind))?.tab ?? "ground";

/** Compact labels for the narrow build buttons. */
const SHORT: Partial<Record<UnitKind | BuildingKind, string>> = {
  "fab-plant": "Fab",
  "tech-lab": "Tech",
  "sam-site": "SAM",
  "flak-crawler": "Flak",
  harvester: "Harvester",
  "assembly-bay": "Bay",
  trooper: "Troopers",
  "rocket-squad": "Rockets",
  sniper: "Snipers",
};

export interface BuildBarDeps {
  api: HudApi;
  world: World;
  tabsEl: HTMLElement;
  gridEl: HTMLElement;
  toast(msg: string, onTap?: () => void, cls?: string): void;
  infoCard: InfoCard;
}

export interface BuildBar {
  /** Refresh the buttons, badges and tab from this frame's build state. */
  update(view: BuildView): void;
}

/** The dock: tabs, and a grid of buildings or units to buy, each with its price, lock, progress and queue badge. */
export function createBuildBar(deps: BuildBarDeps): BuildBar {
  const { api, world: w, tabsEl, gridEl, toast, infoCard } = deps;
  const ctrl = api.ctrl;
  const icon = (kind: string) => iconUrl(kind, PLAYER);
  let tab: Tab = "build";
  const buttons = new Map<string, HTMLButtonElement>();
  /** Cached child elements of each build button (no per-frame DOM queries), and the price its label shows. */
  const parts = new Map<
    string,
    {
      prog: HTMLElement;
      lock: HTMLElement;
      badge: HTMLElement;
      cost: HTMLElement;
      price: number;
    }
  >();

  for (const t of TABS) {
    const b = document.createElement("button");
    b.className = "tab";
    b.dataset.tab = t.id;
    b.innerHTML = `<span class="ti">${t.icon}</span><span class="tl2">${t.label}</span><span class="tbadge" hidden></span>`;
    b.addEventListener("click", () => {
      sfx.play("click", 0.5);
      tab = t.id;
      renderGrid();
    });
    tabsEl.appendChild(b);
  }

  const makeButton = (
    key: string,
    kind: string,
    cost: number,
    name: string,
    onTap: () => void,
    onInfo: () => void,
  ) => {
    const b = document.createElement("button");
    b.className = "bb";
    b.dataset.key = key;
    b.innerHTML = `
      <img class="ic" src="${icon(kind)}" alt="" draggable="false" />
      <span class="nm">${name}</span>
      <span class="cost">${cost}</span>
      <span class="badge" hidden></span>
      <span class="prog" hidden></span>
      <span class="lock" hidden>🔒</span>`;
    // long-press (touch) or right-click (mouse) opens the info card
    let timer = 0;
    let longFired = false;
    b.addEventListener("pointerdown", (e) => {
      longFired = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        longFired = true;
        if (navigator.vibrate) navigator.vibrate(8);
        onInfo();
      }, 420);
      if (e.button === 2) {
        window.clearTimeout(timer);
        onInfo();
        longFired = true;
      }
    });
    const clear = () => window.clearTimeout(timer);
    b.addEventListener("pointerup", clear);
    b.addEventListener("pointerleave", clear);
    b.addEventListener("pointercancel", clear);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("click", () => {
      if (longFired) return;
      onTap();
    });
    buttons.set(key, b);
    parts.set(key, {
      prog: b.querySelector<HTMLElement>(".prog")!,
      lock: b.querySelector<HTMLElement>(".lock")!,
      badge: b.querySelector<HTMLElement>(".badge")!,
      cost: b.querySelector<HTMLElement>(".cost")!,
      price: cost,
    });
    return b;
  };

  for (const kind of BUILDABLE)
    makeButton(
      `b:${kind}`,
      kind,
      BUILDINGS[kind].cost,
      SHORT[kind] ?? BUILDINGS[kind].name,
      () => {
        // (a sound duel: orders still on their way count as applied, controller.ts BuildView)
        const view = api.ctrl.view();
        const p = view.pending;
        if (p?.kind === kind && p.ready) {
          api.ctrl.placing = kind;
          api.ctrl.clearSelection();
          sfx.play("click");
          return;
        }
        if (p) {
          toast(
            p.kind === kind
              ? "Under construction…"
              : "Already constructing a building",
          );
          return;
        }
        const why = buildingBlocker(w, PLAYER, kind);
        if (why) return toast(why);
        if (view.scrap < BUILDINGS[kind].cost) {
          radioCue("no-scrap");
          return toast("Not enough scrap");
        }
        api.ctrl.enqueue({
          type: "startBuilding",
          faction: PLAYER,
          building: kind,
        });
        sfx.play("click");
      },
      () => infoCard.show(kind),
    );

  for (const kind of ALL_UNITS)
    makeButton(
      `u:${kind}`,
      kind,
      unitCost(w, PLAYER, kind),
      SHORT[kind] ?? UNITS[kind].name,
      () => {
        const why = unitBlocker(w, PLAYER, kind);
        if (why) return toast(why);
        const view = api.ctrl.view();
        if (view.scrap < unitCost(w, PLAYER, kind)) {
          radioCue("no-scrap");
          return toast("Not enough scrap");
        }
        // (infantry: a selected anchored Goliath first, else the shortest queue, Bays and Goliaths alike)
        const at = pickProducer(w, kind, api.ctrl.selectedUnits, view);
        if (!at)
          return toast(
            kind === "goliath" ? "Gantry busy" : "Production queue full",
          );
        api.ctrl.enqueue({
          type: "produce",
          faction: PLAYER,
          buildingId: at.id,
          unit: kind,
        });
        sfx.play("click");
      },
      () => infoCard.show(kind),
    );

  function renderGrid(): void {
    gridEl.innerHTML = "";
    const keys =
      tab === "build"
        ? BUILDABLE.map((k) => `b:${k}`)
        : UNIT_TABS.find((t) => t.tab === tab)!.kinds.map((k) => `u:${k}`);
    for (const k of keys) gridEl.appendChild(buttons.get(k)!);
    for (const el of tabsEl.children)
      (el as HTMLElement).classList.toggle(
        "on",
        (el as HTMLElement).dataset.tab === tab,
      );
    infoCard.hide();
  }
  renderGrid();

  let lastReady: BuildingKind | null = null;
  /** The anchored Goliaths selected last frame (ids), to open the Infantry tab when one turns up. */
  let lastTrainers = "";

  function update(view: BuildView): void {
    // an anchored Goliath selected (or one selected finishing digging in): the
    // squads it trains are on the Infantry tab
    const trainers = ctrl.spectator
      ? ""
      : ctrl
          .goliathsSelected()
          .filter((g) => g.goliath!.mode === "anchored")
          .map((g) => g.id)
          .join(",");
    if (trainers !== lastTrainers) {
      if (trainers && !lastTrainers && tab !== "infantry") {
        tab = "infantry";
        renderGrid();
      }
      lastTrainers = trainers;
    }

    // building buttons
    const p = view.pending;
    if (p?.ready && lastReady !== p.kind && !ctrl.spectator) {
      lastReady = p.kind;
      sfx.play("ready");
      toast(
        `${BUILDINGS[p.kind].name} ready — tap here to place it`,
        () => {
          // (not once it has been placed: in a sound duel the placement may still be on its way)
          if (ctrl.view().pending?.ready) ctrl.placing = p.kind;
        },
        "good",
      );
      if (tab !== "build") {
        tab = "build";
        renderGrid();
      }
    }
    if (!p) lastReady = null;
    for (const kind of BUILDABLE) {
      const el = buttons.get(`b:${kind}`)!;
      const { prog, lock } = parts.get(`b:${kind}`)!;
      const pendingThis = p?.kind === kind;
      const blocked = buildingBlocker(w, PLAYER, kind);
      el.classList.toggle("locked", !!blocked);
      el.classList.toggle(
        "poor",
        !pendingThis && view.scrap < BUILDINGS[kind].cost,
      );
      el.classList.toggle("busy", !!p && !pendingThis);
      el.classList.toggle("ready", !!(pendingThis && p.ready));
      el.classList.toggle("placing", ctrl.placing === kind);
      lock.hidden = !blocked;
      markBanned(lock, w, kind); // mutators: ⛔ instead of 🔒
      if (pendingThis && !p.ready) {
        prog.hidden = false;
        const total = BUILDINGS[kind].buildTime * TICK_RATE;
        prog.style.height = `${(1 - p.remaining / total) * 100}%`;
      } else prog.hidden = true;
    }
    // unit buttons
    const tabQ: Record<Tab, number> = {
      build: 0,
      ground: 0,
      infantry: 0,
      air: 0,
    };
    for (const kind of ALL_UNITS) {
      const el = buttons.get(`u:${kind}`)!;
      const pt = parts.get(`u:${kind}`)!;
      const { prog, lock, badge } = pt;
      // (Goliaths' training queues count with the Assembly Bays', paused ones too)
      let queued = 0;
      let headProg = -1;
      for (const p of queuesOf(w, PLAYER, kind)) {
        p.queue.forEach((q, i) => {
          if (q.kind !== kind) return;
          queued++;
          if (i === 0)
            headProg = Math.max(
              headProg,
              1 - q.remaining / (UNITS[kind].buildTime * TICK_RATE),
            );
        });
        queued += view.extra(p.id, kind);
      }
      queued = Math.max(0, queued);
      tabQ[tabOf(kind)] += queued;
      const blocked = unitBlocker(w, PLAYER, kind);
      // the live price (a Goliath's climbs with each one you have)
      const cost = unitCost(w, PLAYER, kind);
      if (pt.price !== cost) pt.cost.textContent = String((pt.price = cost));
      el.classList.toggle("locked", !!blocked);
      el.classList.toggle("poor", view.scrap < cost);
      lock.hidden = !blocked;
      markBanned(lock, w, kind); // mutators: ⛔ instead of 🔒
      badge.hidden = queued === 0;
      if (badge.textContent !== String(queued))
        badge.textContent = String(queued);
      prog.hidden = headProg < 0;
      if (headProg >= 0) prog.style.height = `${headProg * 100}%`;
    }
    for (const el of tabsEl.children) {
      const t = (el as HTMLElement).dataset.tab as Tab;
      const n = t === "build" ? (p ? 1 : 0) : tabQ[t];
      const badge = el.querySelector<HTMLElement>(".tbadge")!;
      badge.hidden = n === 0 || t === tab;
      badge.textContent = t === "build" ? (p?.ready ? "!" : "•") : String(n);
      badge.classList.toggle("hot", t === "build" && !!p?.ready);
    }
  }

  return { update };
}

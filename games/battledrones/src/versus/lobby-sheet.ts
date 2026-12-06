import qrcode from "qrcode-generator";
import { RIG_ADVICE } from "../link/rig";
import { BUILDINGS, UNITS } from "../sim/balance";
import { mapById } from "../sim/maps";
import { OPENERS, type OpenerId } from "../sim/openers";
import { MUTATORS, type MutatorId } from "../sim/rules";
import type { Faction, UnitKind } from "../sim/types";
import { NOTHING_HEARD_MESSAGE } from "./pairing";
import type { LobbyView } from "./lobby-machine";

const esc = (s: string): string =>
  s.replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!,
  );

/**
 * The 30 s tips: the sound's, with band Low (Advanced) only where Advanced
 * is offered (not in a rematch, which keeps its band); a practice link has
 * no sound to turn up, only the other page (the relay) or the page itself.
 */
export function tipsText(
  v: Pick<LobbyView, "practice" | "rematch"> &
    Partial<Pick<LobbyView, "online" | "role">>,
): string {
  if (v.online)
    return v.rematch
      ? "Still nothing? Your friend may have gone back to the menu: tap Cancel and send a new link."
      : v.role === "host"
        ? "Still nothing? Check that your friend got the link and opened it. Leave this page open meanwhile."
        : "Still nothing? Ask your friend to keep the game open on their screen, or to send a new link.";
  if (v.practice === "loop")
    return "Still nothing? Reload the page and tap Duel again.";
  if (v.practice === "relay")
    return "Still nothing? Check that the other page is in the lobby and the relay connects the two.";
  const sound =
    "Still nothing? Turn the volume up and the silent switch off. Unplug headphones and turn Bluetooth off. Keep the phones 10–30 cm apart.";
  return v.rematch ? sound : `${sound} Or try band Low on the host (Advanced).`;
}
/**
 * The route warning. Band Low is advice only where it can be taken: not in a
 * rematch (it keeps its band, and has no Advanced), and not where this phone
 * hosts on band Low already.
 */
export function routeText(
  v: Pick<LobbyView, "rematch" | "role" | "prefs">,
): string {
  const head =
    "This phone can't hear its own signal: sound may be going to the earpiece or Bluetooth, or it can't play this band.";
  return v.rematch || (v.role === "host" && v.prefs.plan === "low")
    ? `${head} Unplug headphones or turn the volume up.`
    : `${head} Unplug headphones, turn the volume up, or switch the host to band Low.`;
}
const QUIET_TEXT =
  "Your friend's phone has gone quiet. Bring the phones closer, or tap Cancel if your friend left.";
const QUIET_ONLINE =
  "Your friend's connection has gone quiet. Wait a moment, or tap Cancel if your friend left.";
const PLACEMENT =
  "Lay both phones flat, 10–30 cm apart. Turn the volume to about 75%, silent switch off. On an iPhone the sound may come from the earpiece at the top: turn the phones until both bars below are full.";

/** Above every step of a sound link (not a practice link, which plays none), before any of it is heard. */
export const NOISE_WARNING =
  "⚠️ <b>Warning: unpleasant noise.</b> The sound link plays a constant high-pitched noise for the whole match. Many people find it unpleasant, and it may even cause headaches. Stop if it bothers you.";

const iconUrl = (kind: string, side: Faction): string =>
  `assets/icons/${side === "red" ? "red/" : ""}${kind}.webp`;

/** The map as the paired view names it: a built-in map's name, a generated one's name and code. */
function mapLine(mapId: string, mutators: readonly MutatorId[]): string {
  const def = mapById(mapId);
  const name = def.random
    ? `${esc(def.name)} <span class="duel-code">#${esc(def.random.code)}</span>`
    : esc(def.name);
  const muts = mutators.length
    ? mutators
        .map(
          (id) =>
            `<span class="duel-mut" title="${esc(MUTATORS[id].desc)}">${MUTATORS[id].icon} ${esc(MUTATORS[id].name)}</span>`,
        )
        .join("")
    : `<span class="duel-mut none">No mutators</span>`;
  return `<p class="duel-map"><b>🗺 ${name}</b></p><p class="duel-muts">${muts}</p>`;
}

/**
 * What an opener gives, as the single-player picker's pills say it
 * (src/ui/openers.ts), from the same data (OPENERS, and the building and unit
 * names): "Fab Plant · 3 Stingers · 2 Harvesters · −100 scrap".
 */
export function openerGives(id: OpenerId): string {
  const o = OPENERS[id];
  const parts = [BUILDINGS[o.building].name];
  const counts = new Map<UnitKind, number>();
  for (const k of o.units) counts.set(k, (counts.get(k) ?? 0) + 1);
  for (const [k, n] of counts) parts.push(`${n} ${UNITS[k].name}s`);
  parts.push(`${o.harvesters} Harvesters`);
  if (o.scrap > 0) parts.push(`+${o.scrap} scrap`);
  if (o.scrap < 0) parts.push(`−${-o.scrap} scrap`);
  return parts.join(" · ");
}

function openerCard(id: OpenerId, side: Faction, picked: boolean): string {
  const o = OPENERS[id];
  const unit = o.units[0] ?? "harvester";
  const n = o.units.length || o.harvesters;
  return `<button class="op-card op-${id}${picked ? " picked" : ""}" data-act="pick" data-id="${id}">
      <div class="op-art"><img class="op-b" src="${iconUrl(o.building, side)}" alt="" draggable="false"/><img class="op-u" src="${iconUrl(unit, side)}" alt="" draggable="false"/><span class="op-n">×${n}</span></div>
      <div class="op-text"><b class="op-name">${esc(o.name)}</b><span class="op-tag">${esc(o.tagline)}</span><span class="op-gives">${openerGives(
        id,
      )
        .split(" · ")
        .map((part) => `<span>${esc(part)}</span>`)
        .join(" · ")}</span></div>
    </button>`;
}

const bar = (q: number | null): string => {
  const cls = q === null ? "" : q >= 5 ? "good" : q >= 2 ? "fair" : "poor";
  return `<span class="dm-bar ${cls}"><i style="width:${q === null ? 0 : Math.round((q / 7) * 100)}%"></i></span>`;
};

function meterHtml(v: LobbyView): string {
  const m = v.meter;
  if (!m) return "";
  // (online the bars would say nothing: the relay delivers or it doesn't)
  if (v.online)
    return `<div class="duel-meter"><p class="dm-rtt" data-m="rtt"></p></div>`;
  if (v.step === "self-test")
    return `<div class="duel-meter"><div class="dm-row"><span class="dm-l">This phone hears itself</span>${bar(m.rxq)}<span class="dm-v" data-m="rx"></span></div></div>`;
  return `<div class="duel-meter">
      <div class="dm-row"><span class="dm-l">You hear your friend</span>${bar(m.rxq)}<span class="dm-v" data-m="rx"></span></div>
      <div class="dm-row"><span class="dm-l">Your friend hears you</span>${bar(m.peerRxq)}<span class="dm-v" data-m="tx"></span></div>
      <p class="dm-rtt" data-m="rtt"></p>
    </div>`;
}

/**
 * The meter's last line: the round trip, except on the loop, whose friend
 * holds the lobby's packets to force &delay (loop-peer.ts), so its round trip
 * can read seconds and says nothing of the match: it names the input delay
 * the pairing agreed instead.
 */
export function rttLine(
  v: Pick<LobbyView, "practice" | "pairing" | "meter">,
): string {
  if (v.practice === "loop") {
    const d = v.pairing?.config?.delay;
    return d === undefined
      ? "Practice link"
      : `Practice link · input delay ${d * 100} ms`;
  }
  const rtt = v.meter?.rttMs ?? null;
  return rtt === null
    ? "Round trip: measuring…"
    : `Round trip ${Math.round(rtt)} ms`;
}

/** The meter's numbers and bars, every frame. */
export function fillMeter(root: HTMLElement, v: LobbyView): void {
  const m = v.meter;
  if (!m) return;
  const set = (k: string, text: string) => {
    const el = root.querySelector<HTMLElement>(`[data-m="${k}"]`);
    if (el && el.textContent !== text) el.textContent = text;
  };
  set(
    "rx",
    `${m.snrDb === null ? "–" : `${Math.round(m.snrDb)} dB`} · ${m.good} good`,
  );
  set("tx", m.peerRxq === null ? "–" : `${m.peerRxq * 3}+ dB`);
  set("rtt", rttLine(v));
  const bars = root.querySelectorAll<HTMLElement>(".dm-bar");
  const qs = v.step === "self-test" ? [m.rxq] : [m.rxq, m.peerRxq];
  bars.forEach((b, i) => {
    const q = qs[i] ?? null;
    const w = `${q === null ? 0 : Math.round((q / 7) * 100)}%`;
    const fill = b.querySelector<HTMLElement>("i");
    if (fill && fill.style.width !== w) fill.style.width = w;
    b.classList.toggle("good", q !== null && q >= 5);
    b.classList.toggle("fair", q !== null && q >= 2 && q < 5);
    b.classList.toggle("poor", q !== null && q < 2);
  });
}

/** What the sheet shows for a state: rebuilt only when this changes. */
export function layoutKey(v: LobbyView): string {
  const p = v.pairing;
  return [
    v.step,
    v.role,
    v.error?.kind,
    v.lost,
    v.switchRole,
    v.tips,
    v.quiet,
    v.route,
    v.loud,
    v.canBack,
    v.prefs.plan,
    v.prefs.micMode,
    p?.phase,
    p?.pick,
    p?.picked,
    p?.offered.join(","),
    p?.config?.mapId,
    p?.side,
  ].join("|");
}

type Sheet = { body: string; actions: string };

const CANCEL = `<button class="cta alt" data-act="cancel">Cancel</button>`;

/** Warnings shown above a step's own content. */
function notesHtml(v: LobbyView): string {
  const notes: string[] = [];
  if (v.noWakeLock && (v.step === "choose" || v.step === "pairing"))
    notes.push(
      `<p class="sh-note">Set Auto-Lock to Never: this phone can't keep its screen on by itself.</p>`,
    );
  if (v.lost && v.step !== "error")
    notes.push(
      `<div class="duel-warn"><p>The sound link stopped.</p><button class="cta" data-act="tap">Tap to reconnect the sound link</button></div>`,
    );
  if (v.route) notes.push(`<p class="duel-warn">${routeText(v)}</p>`);
  if (v.loud)
    notes.push(
      `<p class="sh-note">Your own signal is loud here: this phone now sends a little quieter.</p>`,
    );
  return notes.join("");
}

/** The Advanced fold of the role choice: band, and (not in practice) microphone and self-test. */
function advancedHtml(v: LobbyView, advOpen: boolean): string {
  const plan = v.prefs.plan;
  const mic = v.prefs.micMode;
  return `<details class="duel-adv"${advOpen ? " open" : ""}><summary>Advanced</summary>
          <p class="duel-lbl">Band <small>(host only)</small></p>
          <div class="seg"><button data-act="plan" data-v="high" class="${plan === "high" ? "on" : ""}">High · quiet</button><button data-act="plan" data-v="low" class="${plan === "low" ? "on" : ""}">Low · audible</button></div>
          ${
            v.practice
              ? ""
              : `<p class="duel-lbl">Microphone</p>
          <div class="seg"><button data-act="mic" data-v="raw" class="${mic === "raw" ? "on" : ""}">Raw</button><button data-act="mic" data-v="ec" class="${mic === "ec" ? "on" : ""}">Echo cancel</button></div>
          <button class="cta alt" data-act="selftest">Self-test: this phone hears itself</button>`
          }
        </details>`;
}

function chooseHtml(v: LobbyView, advOpen: boolean, notes: string): Sheet {
  const adv = advancedHtml(v, advOpen);
  return {
    body: `<p class="sh-sub duel-place">${PLACEMENT}</p>
          <div class="duel-roles">
            <button class="duel-role" data-act="host"><b>📡 Host</b><small>Your map and mutators</small></button>
            <button class="duel-role" data-act="join"><b>📲 Join</b><small>Your friend hosts</small></button>
          </div>
          ${notes}${adv}`,
    actions: CANCEL,
  };
}

function pairingStatus(v: LobbyView): string {
  if (v.pairing?.phase === "linking")
    return "Your friend's phone is there. Linking…";
  if (v.rematch) return "Waiting for your friend to tap Rematch…";
  return v.role === "host"
    ? "Hosting. Waiting for your friend to tap Join…"
    : "Listening for your friend's phone (the host)…";
}

function pairingHtml(v: LobbyView, quiet: string, notes: string): string {
  const hint = v.switchRole
    ? `<div class="duel-hint"><p>${NOTHING_HEARD_MESSAGE}.</p><button class="cta alt" data-act="switch">Switch to ${v.role === "host" ? "Join" : "Host"}</button></div>`
    : "";
  const tips = v.tips ? `<p class="duel-hint">${tipsText(v)}</p>` : "";
  return `<p class="sh-sub duel-place">${PLACEMENT}</p><p class="duel-status">${pairingStatus(v)}</p>${quiet}${meterHtml(v)}${hint}${tips}${notes}`;
}

/** Opener cards to pick from, or (waiting) the one picked. */
function pickingHtml(v: LobbyView, quiet: string, notes: string): string {
  const p = v.pairing;
  const side = p?.side ?? "blue";
  const offered = p?.offered ?? [];
  const picked = v.step === "waiting";
  const cards = offered.length
    ? `<div class="duel-cards${picked ? " chosen" : ""}">${offered.map((id) => openerCard(id, side, picked && p?.pick === id)).join("")}</div>`
    : `<p class="duel-status">No opener is allowed under these rules.</p>`;
  const head = picked
    ? `<p class="duel-status">Waiting for your friend to pick…</p>`
    : `<h3>Pick your opener <small data-m="pickleft"></small></h3>`;
  return `<p class="duel-paired">✓ Paired · you play <b class="duel-side ${side}">${side}</b></p>${p?.config ? mapLine(p.config.mapId, p.config.mutators) : ""}${head}${quiet}${cards}${meterHtml(v)}${notes}`;
}

/** The steps that only say what is happening. */
const STATUS: Partial<Record<LobbyView["step"], string>> = {
  opening: `<p class="duel-status">Starting the microphone… Allow it if asked.</p>`,
  "tap-to-start": `<button class="cta big duel-tap" data-act="tap">Tap to start sound</button>`,
  connecting: `<p class="duel-status">Starting the sound link…</p>`,
};

export function bodyHtml(v: LobbyView, advOpen: boolean): Sheet {
  const back = v.canBack
    ? `<button class="cta alt" data-act="back">Back</button>`
    : "";
  const notes = notesHtml(v);
  const quiet = v.quiet
    ? `<p class="duel-hint">${v.online ? QUIET_ONLINE : QUIET_TEXT}</p>`
    : "";
  if (v.online && (v.step === "connecting" || v.step === "pairing"))
    return onlinePairingHtml(v, quiet, notes, back + CANCEL);
  const status = STATUS[v.step];
  if (status !== undefined) return { body: status, actions: CANCEL };
  switch (v.step) {
    case "choose":
      return chooseHtml(v, advOpen, notes);
    case "self-test":
      return {
        body: `<p class="duel-status">Self-test: this phone listens to its own signal. Good packets mean the whole link works here.</p>${meterHtml(v)}${notes}`,
        actions: back + CANCEL,
      };
    case "pairing":
      return { body: pairingHtml(v, quiet, notes), actions: back + CANCEL };
    case "picking":
    case "waiting":
      return { body: pickingHtml(v, quiet, notes), actions: back + CANCEL };
    case "go":
      return {
        body: `<p class="duel-go">GO!</p><p class="duel-status">Waiting for your friend…</p>${quiet}${meterHtml(v)}${notes}`,
        actions: CANCEL,
      };
    case "loading":
      return {
        body: `<p class="duel-go">GO!</p><p class="duel-status">Starting the match…</p>${meterHtml(v)}${notes}`,
        actions: CANCEL,
      };
    case "error":
      return errorHtml(v);
    default:
      return { body: "", actions: "" };
  }
}

/**
 * Online, before the opener cards: the host's invite link (Share where the
 * browser has a share sheet, and Copy), the guest's "Joining…", and the
 * relay's round trip once the pairing measures it.
 */
function onlinePairingHtml(
  v: LobbyView,
  quiet: string,
  notes: string,
  actions: string,
): { body: string; actions: string } {
  const room = v.online!;
  const heard = v.pairing?.phase === "linking";
  if (v.step === "connecting")
    return {
      body: `<p class="duel-status">Connecting to the relay…</p>`,
      actions: `<button class="cta alt" data-act="cancel">Cancel</button>`,
    };
  const status = heard
    ? "Your friend is here. Linking…"
    : v.rematch
      ? "Waiting for your friend to tap Rematch…"
      : v.role === "host"
        ? "Waiting for your friend to open the link…"
        : "Joining your friend's battle…";
  const invite =
    v.role === "host" && !v.rematch && !heard
      ? `<p class="sh-sub">Your friend scans this with their phone's camera, or opens the link you send them. Keep this page open: the battle starts when they do.</p>
        <div class="duel-qr" aria-label="QR code of the invite link">${qrSvg(room.invite)}</div>
        <div class="duel-invite"><input class="duel-invite-url" readonly value="${esc(room.invite)}" aria-label="Invite link" /></div>
        <div class="duel-invite-acts">${canShare() ? `<button class="cta" data-act="share">📤 Share link</button>` : ""}<button class="cta${canShare() ? " alt" : ""}" data-act="copy">📋 Copy link</button></div>`
      : "";
  const tips = v.tips ? `<p class="duel-hint">${tipsText(v)}</p>` : "";
  return {
    body: `${invite}<p class="duel-status">${status}</p>${quiet}${meterHtml(v)}${tips}${notes}`,
    actions,
  };
}

/** A QR code of `text`, as an SVG that scales to its box (the Wi-Fi duel's way: origin/webrtc-duel's wifi-sheet.ts). */
function qrSvg(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text, "Byte");
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}

const canShare = (): boolean =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";

/** The share sheet with the invite (a dismissed sheet is no error). */
export async function shareInvite(
  url: string,
  btn: HTMLElement,
): Promise<void> {
  try {
    await navigator.share({
      title: "Battle Drones",
      text: "Duel me in Battle Drones!",
      url,
    });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") return;
    await copyInvite(url, btn);
  }
}

/** The invite on the clipboard; the button says so for a moment. Where the clipboard is refused, the link is selected to copy by hand. */
export async function copyInvite(url: string, btn: HTMLElement): Promise<void> {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(url);
    btn.textContent = "✓ Copied";
  } catch {
    const input = btn
      .closest(".duel-body")
      ?.querySelector<HTMLInputElement>(".duel-invite-url");
    input?.focus();
    input?.select();
    btn.textContent = "Select and copy the link";
  }
  setTimeout(() => {
    if (btn.isConnected) btn.textContent = label;
  }, 2000);
}

/**
 * Online there is no rig to hold a screen wake lock: keep one while the duel
 * is on, asking again whenever the page comes back (the browser lets it go
 * while hidden). Returns its release. Quietly nothing where unsupported.
 */
export function keepScreenOn(
  doc: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >,
  nav: {
    wakeLock?: {
      request(type: "screen"): Promise<{ release(): Promise<void> }>;
    };
  },
): () => void {
  const wl = nav.wakeLock;
  if (!wl) return () => undefined;
  let lock: { release(): Promise<void> } | null = null;
  let done = false;
  const ask = () => {
    if (done || doc.visibilityState !== "visible") return;
    wl.request("screen").then(
      (l) => {
        if (done) void l.release().catch(() => undefined);
        else lock = l;
      },
      () => undefined,
    );
  };
  doc.addEventListener("visibilitychange", ask);
  ask();
  return () => {
    if (done) return;
    done = true;
    doc.removeEventListener("visibilitychange", ask);
    void lock?.release().catch(() => undefined);
    lock = null;
  };
}

function errorHtml(v: LobbyView): { body: string; actions: string } {
  const e = v.error;
  const close = `<button class="cta alt" data-act="cancel">Close</button>`;
  if (!e) return { body: "", actions: close };
  const reload = `<button class="cta" data-act="reload">Reload</button>`;
  switch (e.kind) {
    case "failed":
      return {
        body: `<button class="cta big duel-tap" data-act="retry">${esc(e.message)}</button>`,
        actions: `<button class="cta alt" data-act="cancel">Cancel</button>`,
      };
    case "version": {
      const who =
        e.older === "this"
          ? "This phone has the older version."
          : e.older === "friend"
            ? "Your friend's phone has the older version."
            : "";
      return {
        body: `<p class="duel-err">${esc(e.message)}</p>${who ? `<p class="sh-note">${who}</p>` : ""}`,
        actions: close + reload,
      };
    }
    case "rig": {
      const advice = e.reason ? (RIG_ADVICE[e.reason] ?? "") : "";
      return {
        body: `<p class="duel-err">${esc(e.message)}</p>${advice ? `<p class="sh-note">${advice}</p>` : ""}`,
        actions: e.reason === "update" ? close + reload : close,
      };
    }
    case "relay":
      return {
        body: `<p class="duel-err">${esc(e.message)}</p><p class="sh-note">The page has no window.__duelOut: connect it with the relay harness.</p>`,
        actions: close,
      };
    case "left":
      return {
        body: `<p class="duel-err">${esc(e.message)}.</p>`,
        actions: close,
      };
    case "online":
      return {
        body: `<p class="duel-err">${esc(e.message)}.</p><p class="sh-note">Close, then start the online duel again.</p>`,
        actions: close,
      };
    case "modem":
      return {
        body: `<p class="duel-err">The sound link stopped working.</p><p class="sh-note">Close, then tap Duel to start it again. (${esc(e.message)})</p>`,
        actions: close + reload,
      };
    default:
      return {
        body: `<p class="duel-err">Something went wrong: ${esc(e.message)}</p>`,
        actions: close,
      };
  }
}

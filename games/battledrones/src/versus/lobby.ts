/**
 * The sound duel's lobby (SOUND-DUEL.md "The lobby", "Getting into a duel",
 * "Rematch", "Dev and test modes"): the sheet between the menu's Duel tap and
 * the match. It places the phones, takes Host or Join, shows the link both
 * ways while the two phones pair, offers the opener cards, and once both said
 * GO and the microphone has had its 1.5 s of gap-free capture, builds the
 * VersusFeed and hands it to the menu's start (boot/match.ts startGame). The
 * lazily loaded duel chunk starts here: menu/duel-entry.ts reaches src/versus
 * and src/link only through `import("../versus/lobby")`.
 *
 *   the Duel tap (menu/duel-entry.ts, synchronously):  const t = duel.tapPlan(); sfx.unlock()
 *     const rig = t.practice ? null : duel.openRig({ micMode: t.micMode })
 *     t.practice || sfx.setLinkGuard("high"); music.stop()
 *     rig ? rig.ready.then(() => fullscreen.enterOnGesture()) : void fullscreen.enter()
 *     duel.showLobby({ host: menu, rig, shownMap, mutators, start, onClose })
 *   the rematch's reconnect tap: the same with tapPlan(true), then duel.reconnect({ … })
 *
 * The lobby's logic is LobbyMachine (no DOM: a clock, a link factory and the
 * rig come in through LobbyEnv, so tests drive it over PacketAir); the sheet
 * renders its state() every frame and sends it the taps.
 *
 * Online duels (every build; relay/README.md): the menu's "Duel a friend
 * online" opens the lobby as host, which makes a room code and shows its
 * invite link (`#vs=<code>`: a QR code, Share and Copy) while it waits; the link's
 * "Join the battle" opens it as guest in that room. Each pairs at once in
 * its seat over a NetTransport (net-transport.ts), as a relay seat does,
 * with no rig, no guard and no sound copy; its rematch meets in the same
 * room (the stored rematch's `room`). It keeps the win/loss record, keeps
 * the screen awake itself (keepScreenOn: there is no rig to), and the host
 * asks for full screen only once paired, as the share sheet comes first.
 *
 * Practice links (every build): `?duel=loop` pairs with an in-page friend
 * over PacketAir (loop-peer.ts), `?duel=relay&seat=host|guest` through the
 * page functions __duelOut / __duelIn (relay-transport.ts). Neither opens the
 * rig or the guard, and both expose window.__duel = { state, tick, delay,
 * trail(), trails(from), hash(), result } for test harnesses (delay and
 * trails beyond the spec: the smoke's checks follow D, and compare the trail
 * at every tick).
 *
 * Where the spec is silent:
 *  - the lobby keeps its own settings (localStorage battledrones.duelprefs):
 *    the host's band plan and the mic mode. The Duel tap needs the mic mode
 *    before the sheet exists (openRig comes first), so tapPlan() reads it;
 *  - Advanced is offered before Host or Join only, and Back (before GO)
 *    returns there: the route check's advice ("switch the host to band Low")
 *    is one Back away. A rematch keeps its band and has no Advanced, so its
 *    route warning leaves that advice out, as it does where this phone hosts
 *    on band Low already. Self-test is a host session whose receiver listens
 *    to its own band; it is not offered on practice links;
 *  - a Join's link starts in the high plan's guest band (rx "detect"), or the
 *    low plan's when the context's rate can't carry the high one; the guard
 *    follows the plan the link locks on. A host's guard follows its plan;
 *  - the route check counts ownSnrDb below 10 dB for 3 s, where no reading
 *    (the self-monitor hasn't locked) counts from one superframe (2.05 s)
 *    after the link started, the time it needs to hear its own first sync.
 *    Practice links have no own signal and skip it;
 *  - loud own signal: it is this phone's own signal that matters, so a stats
 *    report counts as loud only when its microphone peak is above −6 dBFS
 *    while the self-monitor hears the own signal (ownSnrDb ≥ 10 dB, where the
 *    route check says it does), and only an unbroken run of them for 2 s acts
 *    (a clap, a knock or a word is over by then). Not "heard well": an own
 *    signal that clips the microphone reads lower the harder it clips (own
 *    output looped back and hard-clipped at ±1: 34–42 dB at 2× full scale,
 *    21–24 dB at 3×, 15–18 dB at 4×, 11–16 dB at 5–6×), while a loud sound
 *    of another kind either leaves it as it was or buries it (a full-scale
 *    burst read −4 to 6 dB, steady noise 0 dB) and doesn't last 2 s in a row
 *    above 10. (Past about 8× the clipped own signal dips under 10 dB, 6–10
 *    at 15–40×: there neither rule acts for sure, and the route check may
 *    speak instead.) Then the transmit gain drops by 3 dB, at most once a
 *    second, down to 0.5 (−6 dB: what brings a peak just over −6 dBFS well
 *    under it, while the friend still hears this phone within 6 dB of its
 *    usual).
 *    Once 5 s pass with no loud report it climbs back by 1 dB every 2 s to
 *    the gain the lobby chose, 1 (the modem is offered up to 1.1). The note
 *    shows while the gain is below 1, never with the route warning, which
 *    says the opposite. The gain the lobby leaves at GO goes into the match;
 *  - "nothing heard": the pairing's own 8 s hint offers the one-tap role
 *    switch (not in a rematch or on a relay seat: roles are fixed there);
 *    after 30 s since the role was tapped with still nothing of the other
 *    role heard, tips;
 *  - a rematch pairs at once in its stored role and plan (the guest receives
 *    the stored plan's host band, no detection) and falls back to the menu
 *    (onClose("fallback")) after 60 s from the tap with nothing heard;
 *  - Cancel, Back and a closed error say the end to a friend that may have
 *    started (Session.leave), keep the link on until the session is
 *    closable, then close the rig, turn the guard off and call onClose
 *    (the menu resumes its music). A RigError releases the audio at once
 *    and leaves its message up until it is closed;
 *  - a friend that left once this phone said GO ("Your friend left",
 *    status().peerEnded: it started on this phone's GO, which this phone
 *    never heard it answer, or this phone waits for its capture) stops the
 *    lobby there: no match is loaded;
 *  - a friend heard and then silent for 8 s (QUIET_MS) gets a line under the
 *    status ("Your friend's phone has gone quiet"), from pairing to GO: the
 *    pairing has no timeout of its own after GO, and a friend that went Back
 *    before it heard this phone's pick has nothing to say. Its next tap of
 *    Host or Join finds this phone again (the pairing lets the friend's next
 *    incarnation take over), so the lobby waits on; Cancel is the way out;
 *  - the meter shows only what is current: this phone's SNR of the friend
 *    while packets arrive (RX_SILENT_MS, as the session's rxq), and the
 *    friend's rxq of this phone while its frames do (PEER_HEARD_MS);
 *  - a retry ("Pairing failed: tap to retry") starts the tips' 30 s and a
 *    rematch's 60 s again, as the pairing starts its 8 s hint again;
 *  - the tips leave band Low (Advanced) out of a rematch, which keeps its
 *    band and has no Advanced, and on a practice link speak of the page and
 *    the relay instead of the volume, the silent switch and Bluetooth;
 *  - on the loop the meter's round trip would be the friend's hold, which
 *    forces &delay (seconds, at a long one): its line names the input delay
 *    the pairing agreed instead. The relay's round trip is the relay's own;
 *  - the opener cards say what each opener gives, as the single-player
 *    picker's pills do, from the same data (openerGives);
 *  - the guard is put on this machine's plan whenever a link starts, not
 *    trusted to be as the tap left it (menu/duel-entry.ts takes no Duel or Rematch tap
 *    while a lobby is open or still saying the end, so two lobbies never
 *    share it);
 *  - a version error names the older phone when the protocols differ;
 *  - the page going away while the lobby holds the rig (its Reload, the
 *    player's own reload, a navigation) closes the rig at once, with no end
 *    said (closeRigOnPageGone): the rig puts iOS's audio session back to
 *    "auto", which Safari would otherwise keep as play-and-record for the
 *    next page in the tab. From the match on, VersusFeed's pagehide does it;
 *  - window.__duel.state is the lobby's step (LobbyStep) until the feed is
 *    built, then the session's phase; result is null until the match begins,
 *    then the lockstep's end, decision and end check;
 *  - the modem's errors (the link's onError) are all logged. One after which
 *    the modem no longer reports (it stopped, or never started: its stats go
 *    stale at once) ends the lobby as a RigError does, "The sound link
 *    stopped working" over the modem's own words, the audio let go at once:
 *    Close and a new Duel tap build a new modem. Without this the route
 *    check would read the silent modem as a phone that can't hear itself,
 *    and give the wrong advice. A message the modem refused (it runs on) is
 *    only logged, as is anything from a link the lobby let go or, once the
 *    match began, from the match's: there the rig, which hears a stopped
 *    modem after the lobby has (RigLink.onStopped), takes it as a lost link,
 *    and the match's reconnect cover rebuilds the modem.
 */
import "./lobby.css";
import { sfx } from "../core/audio";
import { gameMode } from "../core/mode";
import { RigError, type Rig } from "../link/rig";
import { worldHash } from "../sim/checksum";
import type { OpenerId } from "../sim/openers";
import type { MutatorId } from "../sim/rules";
import type { Faction } from "../sim/types";
import { fullscreen } from "../ui/fullscreen";
import { VersusFeed } from "./feed";
import {
  LobbyMachine,
  type LobbyEnd,
  type LobbyEnv,
  type OnlineRoom,
} from "./lobby-machine";
import {
  cryptoRandom,
  duelBuild,
  loadPrefs,
  parseDuelParams,
  readDuelRematch,
  savePrefs,
  type DuelRematch,
} from "./lobby-settings";
import {
  NOISE_WARNING,
  bodyHtml,
  copyInvite,
  fillMeter,
  keepScreenOn,
  layoutKey,
  shareInvite,
} from "./lobby-sheet";
import { LoopLink } from "./loop-peer";
import { NetTransport, inviteUrl, roomCode } from "./net-transport";
import { RelayTransport } from "./relay-transport";

export { openRig } from "../link/rig";
export { DUEL_KEY, REMATCH_DUEL, REMATCH_KEY, parseRematch } from "./records";
export { tapPlan } from "./lobby-settings";

export interface LobbyOptions {
  /** Where the sheet goes (the menu). */
  host: HTMLElement;
  /** The rig the Duel tap opened; null on a practice link. */
  rig: Rig | null;
  /** The menu's shownMap() and activeMutators() at the tap: what a host offers. */
  shownMap: string;
  mutators: MutatorId[];
  /** menu/launcher.ts: begin(false, () => duelSetup(feed.config), feed). */
  start: (feed: VersusFeed) => void;
  /** The duel's audio was let go with no match (Cancel, an error, the rematch's fallback): the menu's music comes back. */
  onClose: (why: LobbyEnd) => void;
  /**
   * An online duel through the relay (rig null): the host's (a new room code
   * is made here) or the guest's, who came by the invite link with `code`.
   * A rematch of one needs none: the stored rematch has the room.
   */
  online?: { seat: "host" } | { seat: "guest"; code: string } | null;
}

/**
 * Until the match takes the rig over (VersusFeed has its own pagehide) or the
 * lobby lets it go: the page going away, not into the back-forward cache,
 * closes the rig, putting iOS's audio session back to "auto" (the
 * microphone and the context would go with the page anyway; the session
 * type would not). Returns the listener's removal.
 */
export function closeRigOnPageGone(
  win: Pick<Window, "addEventListener" | "removeEventListener">,
  rig: Pick<Rig, "close">,
): () => void {
  const gone = (e: Event) => {
    if (!(e as PageTransitionEvent).persisted) rig.close();
  };
  win.addEventListener("pagehide", gone);
  return () => win.removeEventListener("pagehide", gone);
}

/** The lobby, after the Duel tap. */
export function showLobby(o: LobbyOptions): void {
  run(o, null);
}

/** The rematch's "Tap to reconnect": the lobby, pairing at once with the stored role and plan. */
export function reconnect(o: LobbyOptions): void {
  run(o, readDuelRematch(true));
}

/** The relay and online smokes' window into the duel (practice links and online duels only). */
export interface DuelProbe {
  readonly state: string;
  readonly tick: number;
  /** The input delay D the pairing agreed (null before the match). */
  readonly delay: number | null;
  trail(): number | null;
  /** The hash trail after every tick stepped from `from` on: [tick, trail] (VersusFeed.trails). */
  trails(from: number): [number, number][];
  hash(): string | null;
  readonly result: {
    end: string;
    winner: Faction | "draw" | null;
    resigned: Faction | null;
    tick: number | null;
    endCheck: string;
    desync: boolean;
  } | null;
}

declare global {
  interface Window {
    __duel?: DuelProbe;
    __duelOut?: (base64: string, nbits: number) => void;
    __duelIn?: (base64: string, nbits: number) => void;
  }
}

class RelayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RelayError";
  }
}

/** The sheet: the machine, its env in the browser, the frame loop, the taps. */
function run(o: LobbyOptions, rematch: DuelRematch | null): void {
  const params = parseDuelParams(location.search);
  // an online duel: a new one (its seat from the tap, the host's code made now), or its rematch (the stored room)
  const code = rematch
    ? (rematch.room ?? null)
    : o.online
      ? o.online.seat === "guest"
        ? o.online.code
        : roomCode()
      : null;
  const online: OnlineRoom | null = code
    ? { code, invite: inviteUrl(location, code) }
    : null;
  const practice = online || params.mode === "sound" ? null : params.mode;
  const build = duelBuild();
  let loop: LoopLink | null = null;
  let relay: RelayTransport | null = null;
  let net: NetTransport | null = null;
  let disarmFullscreen: (() => void) | null = null;
  const offWake = online ? keepScreenOn(document, navigator) : () => undefined;
  let feed: VersusFeed | null = null;
  let machine: LobbyMachine | null = null;
  let timer = 0;
  let raf = 0;
  let stopped = false;

  o.host.querySelector(".duel-wrap")?.remove();
  const wrap = document.createElement("div");
  wrap.className = "sheet-wrap duel-wrap";
  wrap.innerHTML = `<div class="sheet duelsheet" role="dialog" aria-label="Duel a friend">
      <h2>${online ? "🌐" : "🔊"} ${rematch ? "Rematch" : online ? "Duel a friend online" : "Duel a friend"}</h2>
      ${
        online
          ? ""
          : practice
            ? `<p class="duel-practice">Practice link (no sound): ${practice === "loop" ? "an in-page friend" : "the relay"}</p>`
            : `<p class="duel-noise" role="note">${NOISE_WARNING}</p>`
      }
      <div class="duel-body"></div>
      <div class="sh-actions duel-actions"></div>
    </div>`;
  o.host.appendChild(wrap);
  const offPageGone = o.rig
    ? closeRigOnPageGone(window, o.rig)
    : () => undefined;
  const body = wrap.querySelector<HTMLElement>(".duel-body")!;
  const actions = wrap.querySelector<HTMLElement>(".duel-actions")!;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    cancelAnimationFrame(raf);
  };
  const closeSheet = () => {
    stop();
    wrap.remove();
  };
  const dropPractice = () => {
    loop?.close();
    relay?.close();
    net?.close();
    loop = null;
    relay = null;
    net = null;
  };

  const prefs = loadPrefs();
  const env: LobbyEnv = {
    now: () => performance.now(),
    build,
    random: cryptoRandom,
    rig: o.rig,
    practice,
    rematch,
    seat: online
      ? (o.online?.seat ?? null)
      : practice === "relay"
        ? params.seat
        : null,
    online,
    prefs,
    savePrefs,
    offer: {
      map: o.shownMap,
      mutators: o.mutators,
      hostSide: practice ? params.side : "blue",
    },
    link: async (cfg, offer) => {
      if (practice === "loop") {
        dropPractice();
        const friendOffer = rematch
          ? offer
          : {
              ...offer,
              hostSide:
                cfg.tx === "host"
                  ? params.side
                  : params.side === "blue"
                    ? "red"
                    : "blue",
            };
        loop = new LoopLink({
          params: params.loop,
          role: cfg.tx,
          offer: friendOffer,
          build,
          seed: (cryptoRandom() * 4294967296) >>> 0,
        });
        return loop.page;
      }
      if (online) {
        dropPractice();
        const t = (net = new NetTransport({ code: online.code, role: cfg.tx }));
        await t.opened;
        return t;
      }
      if (practice === "relay") {
        dropPractice();
        const r = new RelayTransport({ role: cfg.tx, win: window });
        if (!r.connected()) {
          r.close();
          throw new RelayError("Relay not connected");
        }
        relay = r;
        return r;
      }
      if (!o.rig) throw new RigError("no-audio");
      return o.rig.createLink(cfg);
    },
    guard: (plan) => {
      if (practice || online) return;
      try {
        sfx.setLinkGuard(plan);
      } catch (e) {
        console.warn("link guard:", e);
      }
    },
    begin: (session) => {
      const onFrame = loop
        ? () => loop?.pump()
        : relay
          ? () => relay?.tick()
          : net
            ? () => net?.tick()
            : undefined;
      let exited = false;
      const f = new VersusFeed({
        session,
        rig: o.rig,
        practice: practice !== null,
        room: online?.code ?? null,
        onExit: () => {
          if (exited) return;
          exited = true;
          dropPractice();
          offWake();
          o.rig?.close();
          if (!practice && !online) sfx.setLinkGuard(null);
        },
        ...(onFrame ? { onFrame } : {}),
      });
      feed = f;
      offPageGone();
      closeSheet();
      o.start(f);
      if (f.world.mapId !== gameMode.mapId)
        console.error(
          `sound duel: the feed's map ${f.world.mapId} isn't the game's ${gameMode.mapId}`,
        );
    },
    released: (why) => {
      offPageGone();
      dropPractice();
      offWake();
      disarmFullscreen?.();
      o.onClose(why);
    },
  };

  // (online too: tools/online-smoke.mjs reads it)
  if (practice || online)
    exposeProbe(
      () => machine,
      () => feed,
    );
  const m = (machine = new LobbyMachine(env));

  let key = "";
  let advOpen = false;
  const render = () => {
    const v = m.state();
    if (v.step === "closed" || v.step === "started") return;
    const k = layoutKey(v);
    if (k !== key) {
      key = k;
      const html = bodyHtml(v, advOpen);
      body.innerHTML = html.body;
      actions.innerHTML = html.actions;
      body
        .querySelector<HTMLDetailsElement>(".duel-adv")
        ?.addEventListener(
          "toggle",
          (e) => (advOpen = (e.target as HTMLDetailsElement).open),
        );
    }
    fillMeter(body, v);
    const left = body.querySelector<HTMLElement>(`[data-m="pickleft"]`);
    const ms = v.pairing?.pickLeftMs;
    if (left)
      left.textContent =
        ms === null || ms === undefined ? "" : `${Math.ceil(ms / 1000)} s`;
  };
  const frame = () => {
    if (stopped) return;
    loop?.pump();
    m.update();
    const v = m.state();
    if (m.done) {
      // (an error stays up until it's closed; otherwise the sheet goes)
      if (v.step === "error") render();
      else closeSheet();
      stop();
      return;
    }
    // (cancelled: the sheet is gone, and the link says the end until the session may close)
    if (v.step === "closed") return void wrap.remove();
    // (online, the tap asked for no full screen, for the share sheet's sake: the opener's tap does, once paired)
    if (
      online &&
      !disarmFullscreen &&
      (v.step === "picking" || v.step === "waiting")
    )
      disarmFullscreen = fullscreen.enterOnGesture();
    render();
  };
  const loopFrame = () => {
    frame();
    if (!stopped) raf = requestAnimationFrame(loopFrame);
  };
  raf = requestAnimationFrame(loopFrame);
  // (a hidden page gets no frames, and the link must go on)
  timer = window.setInterval(frame, 50);

  wrap.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
    if (!el || !wrap.contains(el)) return;
    switch (el.dataset.act) {
      case "host":
        return m.host();
      case "join":
        return m.join();
      case "selftest":
        return m.startSelfTest();
      case "switch":
        return m.switchRole();
      case "back":
        return m.back();
      case "retry":
        return m.retry();
      case "tap":
        return m.tapToStart();
      case "plan":
        m.setPlan(el.dataset.v === "low" ? "low" : "high");
        return render();
      case "mic":
        m.setMicMode(el.dataset.v === "ec" ? "ec" : "raw");
        return render();
      case "pick":
        if (el.dataset.id && m.pick(el.dataset.id as OpenerId))
          sfx.play("click", 0.5);
        return;
      case "reload":
        return fullscreen.reload();
      case "share":
        if (online) void shareInvite(online.invite, el);
        return;
      case "copy":
        if (online) void copyInvite(online.invite, el);
        return;
      case "cancel":
        m.cancel();
        // (the frame loop goes on until the session may close, if it must say the end first)
        if (m.done) closeSheet();
        else wrap.remove();
        return;
    }
  });
}

/** window.__duel for the relay and loop harnesses. */
function exposeProbe(
  machine: () => LobbyMachine | null,
  feed: () => VersusFeed | null,
): void {
  const probe: DuelProbe = {
    get state() {
      const f = feed();
      return f ? f.session.phase : (machine()?.state().step ?? "opening");
    },
    get tick() {
      return feed()?.world.tick ?? -1;
    },
    get delay() {
      return feed()?.result.delay ?? null;
    },
    trail: () => feed()?.session.lockstep?.trail() ?? null,
    trails: (from) => feed()?.trails(from) ?? [],
    hash: () => {
      const f = feed();
      return f ? worldHash(f.world) : null;
    },
    get result() {
      const ls = feed()?.session.lockstep;
      if (!ls) return null;
      const st = ls.status();
      return {
        end: st.end,
        winner: st.decided?.winner ?? null,
        resigned: st.decided?.resigned ?? null,
        tick: st.decided?.tick ?? null,
        endCheck: st.endCheck,
        desync: st.desync,
      };
    },
  };
  window.__duel = probe;
}

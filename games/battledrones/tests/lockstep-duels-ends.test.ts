import { describe, expect, it } from "vitest";
import { hqOf } from "../src/sim/world";
import { CHECKPOINT_EVERY } from "../src/versus/lockstep";
import {
  duel,
  firstDiff,
  expectReplays,
  FIVE_MINUTES,
} from "./lockstep-duel-rig";

describe("two phones in lockstep over PacketAir, an AI on each: ends and desyncs", () => {
  it(
    "end on the same tick when a side resigns, check the end, and the record replays",
    { timeout: 120_000 },
    () => {
      const r = duel({
        map: "riverlands",
        seed: 42,
        ticks: FIVE_MINUTES,
        afterStep: (p, t) => {
          if (p.side === "red" && t === 900)
            p.extra.push({ type: "resign", faction: "red" });
        },
        until: (r) =>
          [r.blue, r.red].every((p) => p.ls.status().endCheck !== "pending"),
      });
      const [sb, sr] = [r.blue.ls.status(), r.red.ls.status()];
      expect(sb.decided!.tick).toBe(sr.decided!.tick);
      expect(sb.decided!.tick).toBeGreaterThanOrEqual(900 + 5);
      expect(sb.decided).toEqual({
        winner: "blue",
        resigned: "red",
        tick: sb.decided!.tick,
      });
      expect([sb.endCheck, sr.endCheck]).toEqual(["ok", "ok"]);
      for (const p of [r.blue, r.red])
        expect([p.w.winner, p.w.resigned, p.w.tick]).toEqual([
          "blue",
          "red",
          sb.decided!.tick + 1,
        ]);
      expect(firstDiff(r, sb.decided!.tick + 1)).toBe(-1);
      expectReplays(r, r.blue);
    },
  );

  it(
    "catch a desync injected into one world at the next checkpoint",
    { timeout: 120_000 },
    () => {
      const r = duel({
        map: "riverlands",
        seed: 42,
        ticks: 1400,
        afterStep: (p, t) => {
          if (p.side === "blue" && t === 1230) p.w.factions.blue.scrap += 7;
        },
      });
      expect(firstDiff(r, 1400)).toBe(1231);
      for (const p of [r.blue, r.red]) {
        expect(p.ls.status().desync).toBe(true);
        expect(p.desyncAt!).toBeGreaterThan(1250);
        expect(p.desyncAt!).toBeLessThanOrEqual(1250 + 2 * 5 + 2);
      }
      expect([
        r.blue.ls.status().desyncReason,
        r.red.ls.status().desyncReason,
      ]).toContain("checkpoint");
      expect(CHECKPOINT_EVERY).toBe(50);
    },
  );

  it(
    "catch a desync after the last checkpoint at the end check",
    { timeout: 120_000 },
    () => {
      const r = duel({
        map: "riverlands",
        seed: 42,
        ticks: 1400,
        afterStep: (p, t) => {
          if (p.side === "blue" && t === 1210)
            p.extra.push({ type: "resign", faction: "blue" });
          if (p.side === "red" && t === 1205) p.w.factions.red.scrap += 3;
        },
        until: (r) =>
          [r.blue, r.red].every((p) => p.ls.over() && p.ls.status().desync),
      });
      const T =
        r.blue.ls.status().decided?.tick ?? r.red.ls.status().decided!.tick;
      const reasons = [
        r.blue.ls.status().desyncReason,
        r.red.ls.status().desyncReason,
      ];
      // (the resign normally lands before tick 1250; if a burst held it back, checkpoint 1250 catches the drift instead)
      expect(reasons).toContain(T < 1250 ? "end" : "checkpoint");
      for (const p of [r.blue, r.red]) expect(p.ls.status().desync).toBe(true);
    },
  );

  it("catch a world decided on one phone only", { timeout: 120_000 }, () => {
    const r = duel({
      map: "riverlands",
      seed: 42,
      ticks: 1000,
      afterStep: (p, t) => {
        if (p.side === "blue" && t === 700) hqOf(p.w, "blue")!.hp = 0; // (blue's HQ falls on this phone alone: decided on the next step)
      },
      until: (r) => r.blue.ls.status().desync && r.red.ls.status().desync,
    });
    // (and the decided phone's report says out of sync, not "Checking sync…" and then "Not verified")
    expect(r.blue.ls.status()).toMatchObject({
      desync: true,
      desyncReason: "peer",
      decided: { tick: 701 },
      endCheck: "mismatch",
    });
    expect(r.red.ls.status()).toMatchObject({
      desync: true,
      desyncReason: "end",
      decided: null,
      endCheck: "mismatch",
    });
  });

  it(
    "tell the other phone when one leaves or aborts",
    { timeout: 60_000 },
    () => {
      for (const reason of ["left", "desync"] as const) {
        let leftAt = -1;
        const r = duel({
          map: "riverlands",
          seed: 42,
          ticks: 600,
          afterStep: (p, t, run) => {
            if (p.side === "blue" && t === 300) {
              p.ls.leave(reason);
              leftAt = run.air.now();
            }
          },
          until: (r) => r.red.ls.over(),
        });
        const s = r.red.ls.status();
        expect(s.peerEnd).toBe(reason);
        expect(s.desync).toBe(reason === "desync");
        // within a packet period and the latency (plus a frame each side)
        expect(r.air.now() - leftAt).toBeLessThanOrEqual(100 + 250 + 40);
        expect(r.red.w.tick).toBeLessThanOrEqual(301 + 5);
      }
    },
  );

  it(
    'say "Not verified" when the peer\'s end report never arrives',
    { timeout: 120_000 },
    () => {
      let cut = false;
      const r = duel({
        map: "riverlands",
        seed: 42,
        ticks: FIVE_MINUTES,
        afterStep: (p, t) => {
          if (p.side === "red" && t === 600)
            p.extra.push({ type: "resign", faction: "red" });
        },
        every: (r) => {
          // blue stops hearing red the moment blue's world is decided
          if (!cut && r.blue.ls.status().end === "decided") {
            cut = true;
            r.air.outage(30_000, "ba");
          }
        },
        until: (r) =>
          r.blue.ls.status().endCheck !== "pending" &&
          r.red.ls.status().endCheck !== "pending",
      });
      expect(r.blue.ls.status().endCheck).toBe("unverified");
      expect(r.red.ls.status().endCheck).toBe("ok");
    },
  );
});

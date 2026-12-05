import { describe, expect, it } from "vitest";
import type { PacketAirOptions } from "../src/link/packet-air";
import { worldHash } from "../src/sim/checksum";
import type {} from "../src/versus/lockstep";
import type { Phone, Run } from "./lockstep-duel-rig";
import {
  duel,
  firstDiff,
  expectReplays,
  FIVE_MINUTES,
} from "./lockstep-duel-rig";

describe("two phones in lockstep over PacketAir, an AI on each: hash trails and rotation", () => {
  it(
    "keep identical hash trails at 0% loss, and the battle record replays",
    { timeout: 120_000 },
    () => {
      const r = duel({ map: "riverlands", seed: 42, ticks: FIVE_MINUTES });
      expect(firstDiff(r, FIVE_MINUTES)).toBe(-1);
      for (const p of [r.blue, r.red]) {
        const s = p.ls.status();
        expect(p.w.tick).toBe(FIVE_MINUTES);
        expect(s.stallMs).toBeLessThanOrEqual(300);
        expect(s.framesBad).toBe(0);
        expect(s.desync).toBe(false);
        expect(p.maxFrame).toBeLessThanOrEqual(188);
      }
      expect(worldHash(r.blue.w)).toBe(worldHash(r.red.w));
      expect(r.blue.ls.turns()).toEqual(r.red.ls.turns());
      expect(r.blue.ls.turns().length).toBeGreaterThan(200);
      expectReplays(r, r.red);
    },
  );

  for (const [loss, map, seed, mutators, strategies, delay, stall] of [
    [0.1, "archipelago", 7, ["airborne"], ["airswarm", "boom"], 5, 3_000],
    [0.3, "ashlands", 3, ["nomads"], ["ironclad", "balanced"], 6, 12_000],
  ] as const)
    it(
      `keep identical hash trails at ${loss * 100}% loss`,
      { timeout: 120_000 },
      () => {
        const r = duel({
          map,
          seed,
          mutators: [...mutators],
          strategies: [...strategies],
          delay,
          ticks: FIVE_MINUTES,
          air: { loss },
        });
        expect(firstDiff(r, FIVE_MINUTES)).toBe(-1);
        for (const p of [r.blue, r.red]) {
          expect(p.w.tick).toBe(FIVE_MINUTES);
          expect(p.ls.status().stallMs).toBeLessThanOrEqual(stall);
          expect(p.ls.status().desync).toBe(false);
        }
      },
    );

  it(
    "keep identical hash trails through 3 s dropouts and burst loss",
    { timeout: 120_000 },
    () => {
      const cuts: [number, "both" | "ab" | "ba"][] = [
        [60_000, "both"],
        [150_000, "ab"],
        [240_000, "ba"],
      ];
      const r = duel({
        map: "random-volcanic-k3x9a",
        seed: 9,
        mutators: ["veterans", "goldrush"],
        strategies: ["rush", "boom"],
        ticks: FIVE_MINUTES,
        air: { burst: { pGoodToBad: 0.02, pBadToGood: 0.3 } },
        every: (r) => {
          while (cuts.length && r.air.now() >= cuts[0]![0])
            r.air.outage(3000, cuts.shift()![1]);
        },
      });
      expect(firstDiff(r, FIVE_MINUTES)).toBe(-1);
      expect([r.blue.w.tick, r.red.w.tick]).toEqual([
        FIVE_MINUTES,
        FIVE_MINUTES,
      ]);
      const stalls = [r.blue, r.red].map((p) => p.ls.status().stallMs);
      expect(Math.max(...stalls)).toBeGreaterThan(2500); // (the dropouts really stalled the match)
      for (const s of stalls) expect(s).toBeLessThanOrEqual(25_000);
    },
  );

  it(
    "rotate segments at no cost in stall against K = 1 at 0% loss, fast and robust",
    { timeout: 180_000 },
    () => {
      const pair = (delay: number, air: PacketAirOptions) =>
        [undefined, 1].map((segmentsMax) =>
          duel({
            map: "riverlands",
            seed: 42,
            ticks: FIVE_MINUTES,
            delay,
            air,
            segmentsMax,
          }),
        ) as [Run, Run];
      // where D leaves room the slack gate lets bursts out in segments, and neither phone stalls longer for it (at 250 ms
      // pairing picks D = 4; robust packets take 200 ms, so no robust link carries one in less)
      for (const [delay, air] of [
        [6, { mode: "fast" }],
        [8, { mode: "robust", latencyMs: 300 }],
      ] as const) {
        const [k, one] = pair(delay, air);
        const label = `D ${delay}, ${air.mode}`;
        expect(
          Math.max(k.blue.maxSegments, k.red.maxSegments),
          label,
        ).toBeGreaterThan(1);
        for (const side of ["blue", "red"] as const) {
          expect(
            k[side].ls.status().stallMs,
            `${label}, ${side}`,
          ).toBeLessThanOrEqual(one[side].ls.status().stallMs);
          expect(one[side].maxSegments).toBe(1);
        }
        expect(firstDiff(k, Math.min(k.blue.w.tick, k.red.w.tick)), label).toBe(
          -1,
        );
      }
      // where it leaves none (D = 5 at 250 ms, robust: a packet every two ticks), it keeps one segment: the same match
      const [k, one] = pair(5, { mode: "robust" });
      expect([k.blue.maxSegments, k.red.maxSegments]).toEqual([1, 1]);
      expect(k.blue.ls.turns()).toEqual(one.blue.ls.turns());
      expect([k.blue.ls.status().stallMs, k.red.ls.status().stallMs]).toEqual([
        one.blue.ls.status().stallMs,
        one.red.ls.status().stallMs,
      ]);
    },
  );

  it(
    "keep the slack gate shut at the D pairing picks in robust mode, pauses and all: the same match as K = 1",
    { timeout: 180_000 },
    () => {
      // archipelago with airborne: the AIs' tick-0 orders overflow one turn. Read off the peer's first two frames, whose
      // slack (D − 1) latency hadn't eaten yet, the gate opened, and the opening seconds stalled: 256 and 48 ms against
      // K = 1's 48 and 0 at 500 ms. Reading the slack of a phone that had just played on after a pause (high for
      // seconds, while it catches up), it stalled the two phones 8400 and 5484 ms against 8032 and 5004.
      const pausing = (): ((r: Run) => void) => {
        const pauses: [number, "blue" | "red", number][] = [
          [60_000, "blue", 5_000],
          [150_000, "red", 8_000],
        ];
        let paused: [Phone, number] | null = null;
        return (r) => {
          const now = r.air.now();
          if (!paused && pauses.length && now >= pauses[0]![0]) {
            const [, side, ms] = pauses.shift()!;
            paused = [r[side], now + ms];
            r[side].paused = true;
            r[side].ls.setPaused(true);
          } else if (paused && now >= paused[1]) {
            const p = paused[0];
            p.paused = false;
            p.ls.setPaused(false);
            // (what the player ordered while paused: select all, a-move)
            const army = [...p.w.units.values()]
              .filter((u) => u.faction === p.side)
              .map((u) => u.id);
            p.extra.push({
              type: "attackMove",
              faction: p.side,
              unitIds: army,
              x: 10.3,
              y: 20.7,
            });
            paused = null;
          }
        };
      };
      for (const [delay, latencyMs, pauses] of [
        [7, 500, false],
        [8, 600, false],
        [7, 500, true],
      ] as const) {
        const [k, one] = [undefined, 1].map((segmentsMax) =>
          duel({
            map: "archipelago",
            seed: 7,
            mutators: ["airborne"],
            strategies: ["airswarm", "boom"],
            delay,
            ticks: FIVE_MINUTES,
            segmentsMax,
            air: { mode: "robust", latencyMs, phaseMs: [5, 55] },
            every: pauses ? pausing() : undefined,
          }),
        ) as [Run, Run];
        const label = `${latencyMs} ms, D ${delay}${pauses ? ", pauses" : ""}`;
        expect([k.blue.maxSegments, k.red.maxSegments], label).toEqual([1, 1]);
        expect(k.blue.ls.turns(), label).toEqual(one.blue.ls.turns());
        expect(
          [k.blue.ls.status().stallMs, k.red.ls.status().stallMs],
          label,
        ).toEqual([one.blue.ls.status().stallMs, one.red.ls.status().stallMs]);
        expect(firstDiff(k, FIVE_MINUTES), label).toBe(-1);
      }
    },
  );

  it(
    "stop rotating for the match once the peer stalls in a rotation: burst loss costs little more than with K = 1",
    { timeout: 120_000 },
    () => {
      // at 250 ms pairing picks D = 4; at 7 the gate opens. A lost packet costs the newest turns a whole rotation, and
      // the gate can't see loss coming: rotating on regardless, the two phones stalled 512 and 600 ms longer than with
      // K = 1 over these five minutes (now 96 and 120)
      const [k, one] = [undefined, 1].map((segmentsMax) =>
        duel({
          map: "riverlands",
          seed: 42,
          delay: 7,
          ticks: FIVE_MINUTES,
          segmentsMax,
          air: {
            latencyMs: 250,
            phaseMs: [5, 55],
            burst: { pGoodToBad: 0.02, pBadToGood: 0.3 },
          },
        }),
      ) as [Run, Run];
      expect(Math.max(k.blue.maxSegments, k.red.maxSegments)).toBeGreaterThan(
        1,
      );
      for (const side of ["blue", "red"] as const) {
        expect(one[side].ls.status().stallMs).toBeGreaterThan(2_000); // (the loss really stalled the match)
        expect(k[side].ls.status().stallMs, side).toBeLessThanOrEqual(
          one[side].ls.status().stallMs + 300,
        );
      }
      expect(firstDiff(k, FIVE_MINUTES)).toBe(-1);
    },
  );

  it(
    "rotate at each phone's own packet period when the two directions run different modes",
    { timeout: 120_000 },
    () => {
      // blue sends fast and red robust (modes are per direction), each giving its Lockstep the period it sends at, at
      // 300 ms with D = 8: room for the gate to open, and a 30-unit select-all order from each side every 10 s. Read off
      // the peer's arrivals instead, each phone's period was the other's: red took 100 ms and opened three segments (at
      // its own 200 ms, two at most), and blue stalled 48 ms where K = 1 stalled neither phone
      const bursts = (p: Phone, t: number) => {
        if (t % 100 !== 50 || t > FIVE_MINUTES - 300) return;
        const mine = [...p.w.units.values()]
          .filter((u) => u.faction === p.side)
          .map((u) => u.id);
        const ids = [
          ...mine,
          ...Array.from({ length: 30 }, (_, i) => 5000 + 40 * t + 37 * i),
        ].slice(0, 30);
        p.extra.push({
          type: "move",
          faction: p.side,
          unitIds: ids,
          x: 10 + (t % 37),
          y: 20.3,
        });
      };
      const [k, one] = [undefined, 1].map((segmentsMax) =>
        duel({
          map: "riverlands",
          seed: 7,
          ticks: FIVE_MINUTES,
          delay: 8,
          segmentsMax,
          air: { latencyMs: 300 },
          modes: ["fast", "robust"],
          packetMs: true,
          afterStep: bursts,
        }),
      ) as [Run, Run];
      expect(k.blue.maxSegments).toBeGreaterThan(1);
      for (const side of ["blue", "red"] as const) {
        expect(k[side].ls.status().stallMs, side).toBeLessThanOrEqual(
          one[side].ls.status().stallMs,
        );
        expect(one[side].maxSegments).toBe(1);
      }
      // (the fast sender's bursts land sooner for its rotation: 20 ticks on average against K = 1's 37)
      expect(k.blue.ls.status().orderDelay!).toBeLessThan(
        one.blue.ls.status().orderDelay!,
      );
      expect(firstDiff(k, FIVE_MINUTES)).toBe(-1);
      expect(firstDiff(one, FIVE_MINUTES)).toBe(-1);
    },
  );
});

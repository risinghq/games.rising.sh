import { describe, expect, it } from "vitest";
import type { Command, Faction } from "../src/sim/types";
import { spawnUnit } from "../src/sim/world";
import { C_MAX, commandBits } from "../src/versus/codec";
import { perSide } from "../src/sim/sides";
import type { Phone } from "./lockstep-duel-rig";
import { duel, firstDiff, FIVE_MINUTES } from "./lockstep-duel-rig";
import { MAP } from "./lockstep-helpers";

describe("two phones in lockstep over PacketAir, an AI on each: orders and pauses", () => {
  it(
    "keep identical hash trails with bursts of 30-unit orders",
    { timeout: 120_000 },
    () => {
      // burst n's orders go to cells of their own: tile column n, at the 1/16-tile rows MOVE_ROW and ATTACK_ROW
      const MOVE_ROW = Math.floor((20 + Math.E / 7) * 16);
      const ATTACK_ROW = Math.floor(41.0001 * 16);
      const bursts: Record<Faction, { at: number; ids: number[] }[]> = perSide(
        () => [],
      );
      const cellOf = (c: Command) =>
        "x" in c && c.x !== undefined && c.y !== undefined
          ? { n: Math.floor(c.x), row: Math.floor(c.y * 16) }
          : null;
      const r = duel({
        map: "riverlands",
        seed: 8,
        strategies: ["balanced", "balanced"],
        delay: 4,
        ticks: FIVE_MINUTES,
        afterStep: (p, t) => {
          if (t % 100 !== 50 || t > FIVE_MINUTES - 300) return;
          // a select-all order: every unit of this side, padded with ids nobody owns (sparse, as a long match's
          // ids are: wrecks, crates and effects share the counter), raw float coordinates
          const mine = [...p.w.units.values()]
            .filter((u) => u.faction === p.side)
            .map((u) => u.id);
          const ids = [
            ...mine,
            ...Array.from({ length: 30 }, (_, i) => 5000 + 40 * t + 37 * i),
          ]
            .slice(0, 30)
            .reverse();
          const n = bursts[p.side].length;
          bursts[p.side].push({ at: t, ids });
          // (an attackMove, which the move right after it replaces in the queue, then the move)
          p.extra.push({
            type: "attackMove",
            faction: p.side,
            unitIds: ids,
            x: n + 0.37,
            y: 41.0001,
          });
          p.extra.push({
            type: "move",
            faction: p.side,
            unitIds: ids,
            x: n + Math.PI / 10,
            y: 20 + Math.E / 7,
          });
        },
      });
      expect(bursts.blue.length + bursts.red.length).toBeGreaterThan(40);
      expect(firstDiff(r, FIVE_MINUTES)).toBe(-1);
      for (const p of [r.blue, r.red]) {
        const s = p.ls.status();
        expect(p.w.tick).toBe(FIVE_MINUTES);
        expect(p.maxFrame).toBeLessThanOrEqual(188);
        expect(s.queued).toBe(0); // (every burst went out)
        expect(s.stallMs).toBeLessThanOrEqual(3_000);
        const stepped = p.ls
          .turns()
          .filter(([, side]) => side === p.side)
          .flatMap(([t, , cmds]) => cmds.map((c) => [t, c] as const));
        let split = 0;
        bursts[p.side].forEach(({ at, ids }, n) => {
          const pieces = stepped
            .filter(
              ([, c]) =>
                c.type === "move" &&
                cellOf(c)?.n === n &&
                cellOf(c)?.row === MOVE_ROW,
            )
            .map(([, c]) => c as Extract<Command, { type: "move" }>);
          if (pieces.length > 1) split++;
          for (const c of pieces)
            expect(commandBits(c, MAP)).toBeLessThanOrEqual(C_MAX);
          const got = new Set(pieces.flatMap((c) => c.unitIds));
          // the attackMove never went out: the move replaced it before either was sealed
          expect(
            stepped.some(
              ([, c]) =>
                c.type === "attackMove" &&
                cellOf(c)?.n === n &&
                cellOf(c)?.row === ATTACK_ROW,
            ),
          ).toBe(false);
          // every unit got this order, or a newer move or attackMove replaced it in the queue (padding ids: never)
          for (const id of ids)
            if (!got.has(id))
              expect(
                stepped.some(
                  ([t, c]) =>
                    t > at &&
                    (c.type === "move" || c.type === "attackMove") &&
                    c.unitIds.includes(id),
                ),
                `burst ${n} id ${id}`,
              ).toBe(true);
          for (const id of ids) if (id >= 5000) expect(got.has(id)).toBe(true);
        });
        expect(split).toBeGreaterThan(5);
      }
    },
  );

  for (const every of [10, 20])
    it(
      `keep a player's orders flowing when they re-order a 30-unit army every ${every / 10} s`,
      { timeout: 120_000 },
      () => {
        // blue is a player with no AI: from tick 100 to 1300 they select their whole army and a-move it every 1 or
        // 2 s, as often as or more often than the window rule lets one such order out; order n goes to its own cell
        // (column n % 50, row n / 50), so each landed piece says which order it was
        const orders: { at: number; ids: number[] }[] = [];
        const TICKS = 1500;
        const r = duel({
          map: "riverlands",
          seed: 8,
          strategies: [null, "balanced"],
          delay: 5,
          ticks: TICKS,
          prepare: (w) => {
            // (ids 10 apart, as in a long match: red's spare scouts take the ones between)
            for (let i = 0; i < 30; i++) {
              spawnUnit(
                w,
                "stinger",
                "blue",
                8 + (i % 6),
                40 + Math.floor(i / 6),
              );
              for (let j = 0; j < 9; j++) spawnUnit(w, "scout", "red", 48, 8);
            }
          },
          afterStep: (p, t) => {
            if (p.side !== "blue" || t < 100 || t > 1300 || t % every) return;
            const army = [...p.w.units.values()]
              .filter((u) => u.faction === "blue" && u.kind === "stinger")
              .map((u) => u.id);
            const n = orders.length;
            orders.push({ at: t, ids: army });
            p.extra.push({
              type: "attackMove",
              faction: "blue",
              unitIds: army,
              x: 0.5 + (n % 50),
              y: 0.5 + Math.floor(n / 50),
            });
          },
        });
        // (the army may well win: then both phones end on the same tick)
        const end = r.blue.w.tick;
        expect(r.red.w.tick).toBe(end);
        expect(end === TICKS || r.blue.w.winner !== null).toBe(true);
        expect(firstDiff(r, end)).toBe(-1);
        // when each unit's orders landed: [tick, order]
        const landed = new Map<number, [number, number][]>();
        for (const [t, side, cmds] of r.red.ls.turns())
          for (const c of cmds)
            if (side === "blue" && c.type === "attackMove")
              for (const id of c.unitIds)
                landed.set(id, [
                  ...(landed.get(id) ?? []),
                  [t, Math.floor(c.y) * 50 + Math.floor(c.x)],
                ]);
        // every unit hears an order at least as new as each one given within 6 s, none waiting for ever behind the
        // rest (in plain FIFO order the queue grew for as long as the orders kept coming: 20–40 s behind at 2 s)
        let worst = 0;
        const checked = orders.filter(({ at }) => at + 50 <= end);
        expect(checked.length).toBeGreaterThan(400 / every);
        for (const [n, { at, ids }] of checked.entries())
          for (const id of ids) {
            const first = landed.get(id)?.find(([, m]) => m >= n);
            expect(first, `order ${n}, unit ${id}`).toBeDefined();
            worst = Math.max(worst, first![0] - at);
          }
        expect(worst).toBeLessThanOrEqual(60);
        const s = r.blue.ls.status();
        if (end === TICKS) expect(s.queued).toBe(0);
        expect(r.blue.maxQueued).toBeLessThanOrEqual(10);
        expect(r.blue.maxQueuedTicks).toBeLessThanOrEqual(50);
        expect(s.stallMs).toBeLessThanOrEqual(1_000);
      },
    );

  it(
    "keep identical hash trails with pauses on both phones",
    { timeout: 120_000 },
    () => {
      const pauses: [number, "blue" | "red", number][] = [
        [50_000, "red", 8_000],
        [120_000, "blue", 2_000],
      ];
      let sealedAtPause = -1;
      let pausedPhone: Phone | null = null;
      let until = 0;
      const r = duel({
        map: "proving-grounds",
        seed: 4,
        strategies: ["boom", "ironclad"],
        delay: 4,
        ticks: 2000,
        air: { latencyMs: 150 },
        every: (r) => {
          const now = r.air.now();
          if (!pausedPhone && pauses.length && now >= pauses[0]![0]) {
            const [, side, ms] = pauses.shift()!;
            pausedPhone = r[side];
            pausedPhone.paused = true;
            pausedPhone.ls.setPaused(true);
            sealedAtPause = pausedPhone.ls.status().newestSealed;
            until = now + ms;
          } else if (pausedPhone && now >= until) {
            // nothing was sealed while paused, and the other phone got no further than D + 1 ticks ahead
            expect(pausedPhone.ls.status().newestSealed).toBe(sealedAtPause);
            const other = pausedPhone === r.blue ? r.red : r.blue;
            expect(other.w.tick - pausedPhone.w.tick).toBeLessThanOrEqual(
              4 + 1,
            );
            pausedPhone.paused = false;
            pausedPhone.ls.setPaused(false);
            pausedPhone = null;
          }
        },
      });
      expect(pauses).toEqual([]);
      expect([r.blue.w.tick, r.red.w.tick]).toEqual([2000, 2000]);
      expect(firstDiff(r, 2000)).toBe(-1);
      // each saw "Friend paused" once it stalled
      expect([r.blue.sawPeerPaused, r.red.sawPeerPaused]).toEqual([true, true]);
    },
  );
});

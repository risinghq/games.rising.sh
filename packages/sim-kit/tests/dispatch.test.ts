import { describe, expect, it } from "vitest";
import { dispatch, type Handlers } from "../src/dispatch";

type Ev =
  | { type: "hit"; amount: number }
  | { type: "heal"; amount: number }
  | { type: "noop" };

describe("dispatch", () => {
  it("calls the handler for the event's type with the event and the extra arguments", () => {
    const seen: string[] = [];
    const handlers: Handlers<Ev, [string]> = {
      hit: (e, who) => seen.push(`${who} hit ${e.amount}`),
      heal: (e, who) => seen.push(`${who} healed ${e.amount}`),
    };
    dispatch(handlers, { type: "hit", amount: 3 }, "ann");
    dispatch(handlers, { type: "heal", amount: 2 }, "bob");
    expect(seen).toEqual(["ann hit 3", "bob healed 2"]);
    expect(dispatch(handlers, { type: "hit", amount: 1 }, "cy")).toBe(true);
  });

  it("ignores a type with no handler", () => {
    const seen: string[] = [];
    const ran = dispatch<Ev, []>(
      { hit: () => seen.push("hit") },
      { type: "noop" },
    );
    expect(seen).toEqual([]);
    expect(ran).toBe(false);
  });
});

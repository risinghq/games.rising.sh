import type { Producer } from "../../sim/economy";
import type { Building, Faction, World } from "../../sim/types";
import type { Frame } from "../frame";
import { idOf } from "./args";
import { refuse } from "./refusal";

export function ownProducer(w: World, side: Faction, v: unknown): Producer {
  const id = idOf(v);
  const b = id === null ? undefined : w.buildings.get(id);
  if (b?.faction === side) return { id: b.id, queue: b.queue, goliath: null };
  const g = id === null ? undefined : w.units.get(id);
  if (g?.faction === side && g.goliath)
    return { id: g.id, queue: g.goliath.queue, goliath: g };
  return refuse(
    `${JSON.stringify(v)} is not one of your buildings or Goliaths`,
  );
}

export function producerLabel(w: World, id: number): string {
  return `${w.buildings.get(id)?.kind ?? "goliath"} #${id}`;
}

export function producerPos(w: World, fr: Frame, p: Producer): number {
  if (!p.goliath) return pos(fr, w.buildings.get(p.id)!);
  const [x, y] = fr.tile(p.goliath.x, p.goliath.y);
  return y * 4096 + x;
}

const pos = (fr: Frame, b: Building) => {
  const [x, y] = fr.topLeft(b.kind, b.tx, b.ty);
  return y * 4096 + x;
};

// light emitters (lamps, hearths, candles...) — a fixed pool of real point
// lights is assigned each frame to the most relevant emitters
interface CoreEmitterOpts {
  color?: THREE.ColorRepresentation; int?: number; range?: number; flick?: number; night?: number;
  b?: Building | null; f?: number; glow?: number; grp?: FadeGroup | null; prio?: number;
  ug?: boolean; zone?: string | null; day?: number;
}
interface CoreEmitter {
  p: THREE.Vector3; color: THREE.Color; int: number; range: number; flick: number; night: number;
  b: Building | null; f: number; glow: number; grp: FadeGroup | null; seed: number; on: number;
  outdoor: boolean; prio: number; ug: boolean; zone: string | null; day: number; dynamic?: boolean;
}
const emitters: CoreEmitter[] = [];
function addEmitter(x: number, y: number, z: number, o: CoreEmitterOpts = {}): CoreEmitter {
  const p = B.wp(x, y, z);
  const e: CoreEmitter = {
    p, color: col(o.color ?? 0xffa548).clone(), int: o.int ?? 6, range: o.range ?? 7,
    flick: o.flick ?? 0.12, night: o.night ?? 0, b: o.b || null, f: o.f ?? 0,
    glow: o.glow ?? 1.0, grp: o.grp || null, seed: rnd(0, 100), on: 1, outdoor: !o.b, prio: o.prio || 0,
    ug: o.ug ?? !!CTX.ug, zone: o.zone ?? CTX.zone ?? null, day: o.day ?? 0,
  };
  emitters.push(e);
  return e;
}

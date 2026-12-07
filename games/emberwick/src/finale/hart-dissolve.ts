// The Hart comes apart at midnight: into dark motes when the village holds the heart, into green
// and gold when the heart is given back. updateHartDissolve runs every frame.
import { clamp, pick, rnd } from "../core/shared.js";
import { PS, _pc } from "../systems/particles.js";
import type { StoryHart } from "../world/shared-types-helpers.js";
import { STORY } from "../world/shared-types-helpers.js";

const HART_DISSOLVE_SECONDS = 3;
const HART_MOTES_PER_FRAME = 6;
const HEALED_MOTE_COLORS = [0x7affa0, 0xd8ffb0, 0xffe08a];
const DARK_MOTE_COLORS = [0x140c1c, 0x24183a];

export function dissolveHart(healed: boolean): void {
  const hart = STORY.hart;
  if (!hart || !hart.g.visible) return;
  hart.dissolve = { t: 0, healed };
}

export function updateHartDissolve(dt: number): void {
  const hart = STORY.hart;
  if (!hart || !hart.dissolve) return;

  const dissolve = hart.dissolve;
  dissolve.t += dt;
  const progress = clamp(dissolve.t / HART_DISSOLVE_SECONDS, 0, 1);
  hart.fade = 1 - progress;
  if (dissolve.healed) hart.heal = Math.max(hart.heal, 1);
  hart.mat.uniforms.uFade!.value = 1 - progress;

  for (let i = 0; i < HART_MOTES_PER_FRAME; i++)
    spawnHartMote(hart, dissolve.healed);

  if (progress >= 1) {
    hart.g.visible = false;
    hart.dissolve = null;
  }
}

// One mote drifting off the Hart. The draw order keeps the seeded sequence stable.
function spawnHartMote(hart: StoryHart, healed: boolean): void {
  const color: number = healed
    ? pick(HEALED_MOTE_COLORS)
    : pick(DARK_MOTE_COLORS);
  const system = healed ? PS.a : PS.n;
  const position = hart.g.position;
  system.spawn(
    position.x + rnd(-2, 2),
    position.y + rnd(1, 7),
    position.z + rnd(-2.5, 2.5),
    rnd(0.5, 2.5),
    rnd(0.5, 2),
    rnd(-3, -0.8),
    rnd(2, 4),
    healed ? 0.18 : 0.4,
    0.05,
    _pc.set(color),
    healed ? 1.2 : 0.7,
    0,
    { shape: healed ? 2 : 0, drag: 0.3 },
  );
}

import type { ObjectiveEnv } from "./env";
import { MINIMAP_OWNER } from "./look";

/** Uplink diamonds and blinking crate marks, drawn on the HUD minimap (k = px per tile). */
export function drawMinimap(
  env: ObjectiveEnv,
  ctx: CanvasRenderingContext2D,
  k: number,
): void {
  drawUplinkMarks(env, ctx, k);
  drawCrateMarks(env, ctx, k);
}

function drawUplinkMarks(
  env: ObjectiveEnv,
  ctx: CanvasRenderingContext2D,
  k: number,
): void {
  const { opts } = env;
  for (const l of env.world.objectives.uplinks) {
    if (opts.charted && !opts.charted(l.x, l.y)) continue;
    const x = l.x * k;
    const y = l.y * k;
    const d = 7;
    ctx.beginPath();
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
    ctx.fillStyle = l.owner ? MINIMAP_OWNER[l.owner] : "#6b6450";
    // held, but no troops on it (the enemy's only while we can see it)
    if (
      l.infantryOnly &&
      l.owner &&
      !l.crewed &&
      (opts.spectator || l.owner === opts.player || opts.visibleAt(l.x, l.y))
    )
      ctx.globalAlpha = 0.4;
    ctx.fill();
    ctx.globalAlpha = 1;
    const busy = l.pushing || l.contested;
    ctx.lineWidth = busy ? 2.5 : 1.6;
    ctx.strokeStyle =
      busy && Math.sin(env.time * 0.012) > 0 ? "#ffa040" : "#f4ecd8";
    ctx.stroke();
  }
}

function drawCrateMarks(
  env: ObjectiveEnv,
  ctx: CanvasRenderingContext2D,
  k: number,
): void {
  const blink = Math.sin(env.time * 0.01) > -0.2;
  for (const c of env.world.objectives.crates) {
    const x = c.x * k;
    const y = c.y * k;
    if (env.world.tick < c.landTick) {
      ctx.strokeStyle = blink ? "#ffd66e" : "rgba(255,214,110,0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (blink) {
      ctx.fillStyle = "#ffd66e";
      ctx.strokeStyle = "#1b1306";
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.strokeRect(x - 4, y - 4, 8, 8);
    }
  }
}

// ---- frame: clock, sun/moon arc and day label -----------------------------------------------------------------------------------
import { PI, clamp } from "../../core/shared.js";
import { PARTY } from "../../chars/population/placement.js";
import { TIME } from "../../systems/lighting/time-keys.js";
import { $ } from "../shared.js";
import { UI } from "../compose.js";
import { G } from "../../state.js";

const FRAME_SUNRISE_HOUR = 5.6,
  FRAME_SUNSET_HOUR = 18.9,
  FRAME_DAY_HOURS = 13.3,
  FRAME_NIGHT_HOURS = 10.7,
  FRAME_MIDNIGHT_FROM = 23.5,
  FRAME_MIDNIGHT_UNTIL = 5,
  FRAME_ARC_CENTER_X = 32,
  FRAME_ARC_BASE_Y = 28,
  FRAME_ARC_RADIUS_X = 28,
  FRAME_ARC_RADIUS_Y = 24,
  FRAME_SUN_COLOR = "#f0a541",
  FRAME_MOON_COLOR = "#c8d8ff";

function frameIsNight(hour: number): boolean {
  return hour < FRAME_SUNRISE_HOUR || hour > FRAME_SUNSET_HOUR;
}

function frameClockText(hour: number): string {
  const whole = Math.floor(hour),
    minutes = Math.floor((hour - whole) * 60);
  return `${String(whole).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

// How far the sun (by day) or moon (by night) has travelled along its arc, 0 to 1.
function frameArcProgress(hour: number): number {
  if (!frameIsNight(hour))
    return clamp((hour - FRAME_SUNRISE_HOUR) / FRAME_DAY_HOURS, 0, 1);
  const sinceSunset = (hour < 12 ? hour + 24 : hour) - FRAME_SUNSET_HOUR;
  return sinceSunset / FRAME_NIGHT_HOURS;
}

function frameDayLabel(hour: number): string {
  if (G.ending) return "The morning after";
  if (hour < FRAME_MIDNIGHT_UNTIL || hour > FRAME_MIDNIGHT_FROM)
    return "Midnight";
  return frameIsNight(hour) ? "Harvest Night" : "Harvest Eve";
}

export function frameUpdateClock() {
  const hour = TIME.h,
    progress = frameArcProgress(hour),
    dot = $("arcDot");
  $("clockTime").textContent = frameClockText(hour);
  dot.setAttribute(
    "cx",
    (FRAME_ARC_CENTER_X - Math.cos(progress * PI) * FRAME_ARC_RADIUS_X).toFixed(
      1,
    ),
  );
  dot.setAttribute(
    "cy",
    (FRAME_ARC_BASE_Y - Math.sin(progress * PI) * FRAME_ARC_RADIUS_Y).toFixed(
      1,
    ),
  );
  dot.setAttribute(
    "fill",
    frameIsNight(hour) ? FRAME_MOON_COLOR : FRAME_SUN_COLOR,
  );
}

export function frameUpdateDayLabel() {
  const label = frameDayLabel(TIME.h);
  if (UI._dl === label) return;
  $("dayLabel").textContent = label;
  UI._dl = label;
}

// Party portraits (after the player's own) hide while that member is away.
export function frameUpdatePartyPortraits() {
  const portraits = $("party").children;
  for (let i = 1; i < PARTY.length && i < portraits.length; i++) {
    const away = !!PARTY[i]!.away,
      portrait = portraits[i] as HTMLElement;
    if (portrait.hidden !== away) portrait.hidden = away;
  }
}

// T: every gameplay number in docs/design-v1.md, one section per file, so the balance sims can sweep them.
// Comments cite the design section (§n). Dates are 'Mon D' strings; convert with cal.dayOf().
// Slices own their sections and may extend them; keep edits inside your own section.
import { calendar } from "./calendar.js";
import { clock } from "./clock.js";
import { weather } from "./weather.js";
import { story } from "./story.js";
import { moments } from "./moments.js";
import { events } from "./events.js";
import { economy } from "./economy.js";
import { shop } from "./shop.js";
import { hires } from "./hires.js";
import { varieties } from "./varieties.js";
import { patch } from "./patch.js";
import { giant } from "./giant.js";
import { genetics } from "./genetics.js";
import { season } from "./season.js";
import { species } from "./species.js";
import { weighoff } from "./weighoff.js";
import { rivals } from "./rivals.js";
import { prizes } from "./prizes.js";
import { winter } from "./winter.js";
import { ui } from "./ui.js";
import { lane } from "./lane.js";
import { mischief } from "./mischief.js";
import { pokes } from "./pokes.js";
import { firsts, road, crawl, hands } from "./tracks.js";

export const T = {
  calendar,
  clock,
  weather,
  story,
  moments,
  events,
  economy,
  shop,
  hires,
  varieties,
  patch,
  giant,
  genetics,
  season,
  species,
  weighoff,
  rivals,
  prizes,
  winter,
  ui,
  lane,
  mischief,
  pokes,
  firsts,
  road,
  crawl,
  hands,
};

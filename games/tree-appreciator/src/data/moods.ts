import type { Season } from "../types.js";
import type { Particles } from "./seasons.js";

export interface Mood {
  label: string;
  adj: string;
  epithets: string[];
  locality: string;
  sky: { top: string; mid: string; hor: string; bot: string };
  cloud: string;
  clouds: number;
  /** `elev` and `az` are degrees. */
  sun: { color: string; int: number; elev: number; az: number };
  hemi: { sky: string; ground: string; int: number };
  fog: { color: string; near: number; far: number };
  frame: string;
  ink: string;
  exposure: number;
  translucency: number;
  particles: Particles | null;
  groundFog?: number;
  stars?: number;
  moon?: boolean;
}

export const MOODS: Record<string, Mood> = {
  golden: {
    label: "golden hour",
    adj: "Golden",
    epithets: ["aurea", "aurata"],
    locality: "A low hill at golden hour",
    sky: { top: "#4a6fb3", mid: "#94acd8", hor: "#f8c48a", bot: "#c99d74" },
    cloud: "#fff0da",
    clouds: 0.45,
    sun: { color: "#ffd29a", int: 2.9, elev: 15, az: -62 },
    hemi: { sky: "#aec2de", ground: "#6b5a3a", int: 0.95 },
    fog: { color: "#efcc9f", near: 50, far: 330 },
    frame: "#211c1f",
    ink: "#2457d6",
    exposure: 1.1,
    translucency: 1.0,
    particles: "motes",
  },
  noon: {
    label: "midday",
    adj: "Midday",
    epithets: ["meridiana", "aestiva"],
    locality: "An open meadow at midday",
    sky: { top: "#3d78cf", mid: "#79a8e3", hor: "#c9e2f2", bot: "#a0bb8c" },
    cloud: "#ffffff",
    clouds: 0.38,
    sun: { color: "#fff4e0", int: 2.05, elev: 56, az: -34 },
    hemi: { sky: "#b9d6ff", ground: "#53723a", int: 0.78 },
    fog: { color: "#d2e6f3", near: 55, far: 360 },
    frame: "#14211f",
    ink: "#e4412c",
    exposure: 1.0,
    translucency: 0.45,
    particles: null,
  },
  dawn: {
    label: "first light",
    adj: "Dawn",
    epithets: ["matutina", "aurorae"],
    locality: "The edge of an orchard at first light",
    sky: { top: "#7f99cf", mid: "#c6c3dd", hor: "#f6cfc5", bot: "#d9c3bb" },
    cloud: "#fff2ee",
    clouds: 0.32,
    sun: { color: "#ffd8c0", int: 2.0, elev: 10, az: 58 },
    hemi: { sky: "#c8cde8", ground: "#7b8a5a", int: 0.95 },
    fog: { color: "#f0d7d1", near: 32, far: 230 },
    frame: "#221d26",
    ink: "#1f5fc9",
    exposure: 1.02,
    translucency: 0.8,
    particles: null,
  },
  dusk: {
    label: "dusk",
    adj: "Evening",
    epithets: ["vespertina", "crepuscularis"],
    locality: "A rise above the valley at dusk",
    sky: { top: "#27315e", mid: "#6b5b8b", hor: "#f08d6a", bot: "#4a3550" },
    cloud: "#f5b59d",
    clouds: 0.42,
    sun: { color: "#ffa472", int: 2.7, elev: 9, az: -52 },
    hemi: { sky: "#9aa0d0", ground: "#5a4652", int: 1.55 },
    fog: { color: "#bb7f8b", near: 42, far: 270 },
    frame: "#1a1726",
    ink: "#ffcf4a",
    exposure: 1.3,
    translucency: 1.0,
    particles: "motes",
    groundFog: 0.12,
  },
  night: {
    label: "moonlight",
    adj: "Moonlit",
    epithets: ["nocturna", "lunaris"],
    locality: "A clearing under the moon",
    sky: { top: "#0c1532", mid: "#1e2d58", hor: "#3c5282", bot: "#121a2e" },
    cloud: "#3a4d78",
    clouds: 0.16,
    sun: { color: "#cddcff", int: 1.35, elev: 38, az: 42 },
    hemi: { sky: "#5c77b2", ground: "#1e2636", int: 1.25 },
    fog: { color: "#2b3e68", near: 36, far: 230 },
    frame: "#0d1222",
    ink: "#ffd34d",
    exposure: 1.18,
    translucency: 0.35,
    particles: "fireflies",
    stars: 1,
    moon: true,
  },
  winter: {
    label: "snowfall",
    adj: "Snowbound",
    epithets: ["hiemalis", "nivalis"],
    locality: "A snowfield in the quiet hours",
    sky: { top: "#8f9db3", mid: "#c3cad6", hor: "#e7eaef", bot: "#d7dce3" },
    cloud: "#f2f4f7",
    clouds: 0.75,
    sun: { color: "#f4f1ea", int: 1.15, elev: 26, az: -40 },
    hemi: { sky: "#e1e8f2", ground: "#a6acb4", int: 1.35 },
    fog: { color: "#dde2e9", near: 28, far: 180 },
    frame: "#1b2028",
    ink: "#d23a3a",
    exposure: 1.0,
    translucency: 0.2,
    particles: "snow",
  },
  autumn: {
    label: "late afternoon",
    adj: "Autumn",
    epithets: ["autumnalis", "rufescens"],
    locality: "A country lane in late afternoon",
    sky: { top: "#6f93c6", mid: "#a9bfdc", hor: "#f1dcb3", bot: "#c8b48e" },
    cloud: "#fff6e6",
    clouds: 0.36,
    sun: { color: "#ffe0ac", int: 2.35, elev: 26, az: -50 },
    hemi: { sky: "#b9c9e0", ground: "#7a6440", int: 0.85 },
    fog: { color: "#eddcbd", near: 48, far: 310 },
    frame: "#211d1a",
    ink: "#2a5fd0",
    exposure: 1.0,
    translucency: 0.7,
    particles: "leaves",
  },
  savanna: {
    label: "sundown",
    adj: "Sundown",
    epithets: ["arida", "solaris"],
    locality: "An open plain at sundown",
    sky: { top: "#344a87", mid: "#9c7a93", hor: "#ffa45d", bot: "#b77a4b" },
    cloud: "#ffd2a8",
    clouds: 0.3,
    sun: { color: "#ffb36e", int: 2.5, elev: 8, az: -58 },
    hemi: { sky: "#9a8fb5", ground: "#6e4a2c", int: 0.9 },
    fog: { color: "#e6a274", near: 45, far: 290 },
    frame: "#24191a",
    ink: "#1e5fd6",
    exposure: 1.02,
    translucency: 0.9,
    particles: "motes",
  },
  misty: {
    label: "morning fog",
    adj: "Misty",
    epithets: ["nebulosa", "pallida"],
    locality: "A riverbank in morning fog",
    sky: { top: "#9fb3c7", mid: "#c8d3dc", hor: "#e2e6e3", bot: "#cfd6d2" },
    cloud: "#f3f5f4",
    clouds: 0.25,
    sun: { color: "#fff1d8", int: 1.6, elev: 16, az: 50 },
    hemi: { sky: "#d5e0e8", ground: "#7d8b6c", int: 1.15 },
    fog: { color: "#dfe4e1", near: 22, far: 125 },
    frame: "#1a2024",
    ink: "#d8432e",
    exposure: 1.0,
    translucency: 0.5,
    particles: "pollen",
    groundFog: 0.32,
  },
};

export const SEASON_MOODS: Record<Season, string[]> = {
  spring: ["dawn", "noon", "misty", "golden"],
  summer: ["noon", "golden", "dusk", "night", "misty"],
  autumn: ["autumn", "golden", "dusk", "misty"],
  winter: ["winter", "night", "dawn"],
  dry: ["savanna", "golden", "noon"],
  evergreen: ["golden", "dusk", "misty", "noon", "night"],
};

/* Difference kinds: the Field Guide. cat = chapter. */

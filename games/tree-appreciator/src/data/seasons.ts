import type { Season } from "../types.js";

export type Particles = "pollen" | "motes" | "leaves" | "snow" | "fireflies";

interface SeasonLook {
  ground: string;
  grass: string[];
  leaves: boolean;
  particles: Particles;
  snow?: boolean;
  sparseGrass?: boolean;
}

export const SEASONS: Record<Season, SeasonLook> = {
  spring: {
    ground: "#86a957",
    grass: ["#93b85e", "#a3c46a", "#7fa64e"],
    leaves: true,
    particles: "pollen",
  },
  summer: {
    ground: "#58903b",
    grass: ["#5f9a3d", "#6ba446", "#538a34"],
    leaves: true,
    particles: "pollen",
  },
  autumn: {
    ground: "#8c8443",
    grass: ["#9a9047", "#a89a52", "#8a7f3e"],
    leaves: true,
    particles: "leaves",
  },
  winter: {
    ground: "#eef2f6",
    grass: ["#b9a77e", "#a89870", "#c4b38c"],
    leaves: false,
    snow: true,
    particles: "snow",
    sparseGrass: true,
  },
  dry: {
    ground: "#b39654",
    grass: ["#c2a65e", "#b0944f", "#d0b46a"],
    leaves: true,
    particles: "motes",
  },
  evergreen: {
    ground: "#6a8f45",
    grass: ["#73984c", "#80a456", "#668a42"],
    leaves: true,
    particles: "pollen",
  },
};

/* Moods: sky + light. az: 0 = toward the starting camera (+z), degrees */

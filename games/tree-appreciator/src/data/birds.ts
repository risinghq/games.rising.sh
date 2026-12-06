export const BIRDS = [
  {
    name: "robin",
    body: "#7a5a43",
    breast: "#e0703a",
    wing: "#5e4433",
    head: "#7a5a43",
  },
  {
    name: "blue tit",
    body: "#7d9a6a",
    breast: "#f0d34a",
    wing: "#4c7ec4",
    head: "#3f73c8",
  },
  {
    name: "cardinal",
    body: "#c3262d",
    breast: "#d43a35",
    wing: "#a11e26",
    head: "#c3262d",
    crest: true,
  },
  {
    name: "goldfinch",
    body: "#e8c33a",
    breast: "#f2d65a",
    wing: "#2a2a2a",
    head: "#c9302c",
  },
  {
    name: "wren",
    body: "#8a6646",
    breast: "#b98c62",
    wing: "#6d4f36",
    head: "#8a6646",
    tailUp: true,
  },
  {
    name: "bluebird",
    body: "#3f6fd0",
    breast: "#df8a4c",
    wing: "#2f5bb8",
    head: "#3f6fd0",
  },
  {
    name: "magpie",
    body: "#1f2328",
    breast: "#f4f4f2",
    wing: "#2b3a5c",
    head: "#1f2328",
  },
];

export type Bird = (typeof BIRDS)[number];

/* Fixed opening sequence: species, season, mood. Later specimens are random. */

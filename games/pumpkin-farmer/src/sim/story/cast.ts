// The cast: portrait keys for the UI, species and farm names.

// ------------------------------------------------------------ the cast (portrait keys for the UI)
// species: null means "the player's species" (Gran is family). portrait: the renderer's portrait key when it
// differs from the speaker id.
export const SPEAKERS = {
  gran: {
    name: "Gran",
    species: null,
    role: "Your grandmother",
    accent: "#d9782d",
  },
  moss: {
    name: "Old Moss",
    species: "possum",
    role: "The Pumpkin Whisperer",
    accent: "#8a9a7b",
  },
  hal: {
    name: "Howlin' Hal",
    species: "coyote",
    role: "KQSC 46.0 · The Ridge",
    accent: "#c9553a",
  },
  mayor: {
    name: "Mayor Percival Pouch",
    species: "pelican",
    role: "Mayor of Quarter Sun Cove",
    accent: "#e5c66b",
  },
  edna: {
    name: "Edna Hootley",
    species: "owl",
    role: "Editor, the Quarter Sun Crier",
    accent: "#7d6a58",
  },
  sasha: {
    name: "Sasha",
    species: "fox",
    role: "Barista and judge",
    accent: "#c4532a",
  },
  weighmaster: {
    name: "The Weighmaster",
    species: "weighmaster",
    role: "Q.S.C. Official Scale",
    accent: "#34445a",
  },
  vance: {
    name: "Augustus Vance",
    species: "beaver",
    role: "Vance Family Pumpkins, est. 1952",
    accent: "#8a5a4a",
  },
  dez: {
    name: "Dez",
    species: "raccoon",
    role: "Cashier (mostly)",
    accent: "#8f8b86",
  },
  bea: { name: "Bea", species: "beaver", role: "Farmhand", accent: "#9b8774" },
  howie: {
    name: "Howie",
    species: "coyote",
    role: "Parking attendant",
    accent: "#c79a62",
  },
  mavis: {
    name: "Officer Mavis",
    species: "possum",
    role: "Playin' Possum Pumpkins",
    accent: "#a9a8ad",
  },
  ladybug: {
    name: "Ladybug Lady",
    species: "fox",
    role: "Pest patrol",
    accent: "#b5543f",
  },
  possumMom: {
    name: "A possum mom",
    species: "possum",
    role: "Visitor",
    accent: "#e9a3a7",
  },
  tom: {
    name: "Big Tom",
    species: "coyote",
    role: "Big Tom's Pumpkin Ranch",
    accent: "#a6574a",
    portrait: "bigtom",
  },
  hoot: {
    name: "Prof. Hoot",
    species: "owl",
    role: "Hootenanny Hollow",
    accent: "#5d6168",
  },
  vale: {
    name: "Sienna Vale",
    species: "fox",
    role: "Gourdgeous",
    accent: "#e2a68f",
  },
  ingrid: {
    name: "Ingrid Lindqvist",
    species: "skunk",
    role: "Visiting legend",
    accent: "#2a2a30",
    portrait: "lindqvist",
  },
  raccoons: {
    name: "The Parking Lot Patch",
    species: "raccoon",
    role: "Definitely one grower",
    accent: "#3c3836",
    portrait: "raccoon",
  },
  // [foundation] the growing year's new voices (plan §2.5). Grandpa is a note in his hand, never a character: no portrait.
  owlets: {
    name: "Edna's nephews",
    species: "owl",
    role: "The Crier, junior desk",
    accent: "#9a8466",
  },
  grandpa: {
    name: "Grandpa",
    species: null,
    role: "A note in his hand",
    accent: "#a4794a",
    portrait: false,
  },
  kits: {
    name: "The raccoon kits",
    species: "raccoon",
    role: "Two kits, one trench coat",
    accent: "#6d6a66",
    portrait: "raccoon",
  },
};
export const SPECIES = {
  possum: { one: "possum", many: "possums" },
  skunk: { one: "skunk", many: "skunks" },
  raccoon: { one: "raccoon", many: "raccoons" },
  beaver: { one: "beaver", many: "beavers" },
  coyote: { one: "coyote", many: "coyotes" },
  fox: { one: "fox", many: "foxes" },
  owl: { one: "owl", many: "owls" },
  pelican: { one: "pelican", many: "pelicans" },
  otter: { one: "sea otter", many: "sea otters" },
  seal: { one: "harbor seal", many: "harbor seals" },
};
export const SURNAMES = [
  "Okafor",
  "Haverford",
  "Moreno",
  "Lindgren",
  "Tanaka",
  "Abernathy",
  "Kowalski",
  "Delacroix",
  "Nakamura",
  "Fairweather",
  "Oyelaran",
  "Brightwater",
];
export const DEFAULT_FARM = "Quarter Sun Cove Pumpkins";

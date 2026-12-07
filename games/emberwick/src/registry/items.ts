// ---- spark names, hats and carried items ------------------------------------------------------------
import type { StoryItem } from "../story/types-and-helpers.js";

export const SPARK_NAMES: Record<string, string> = {
  hilda: "Hilda’s forge-spark",
  mira: "Mira’s oven-spark",
  marta: "the Goose’s hearth-spark",
  agnes: "the chapel’s candle-spark",
  wil: "Wil’s hearth-spark",
  twins: "Pip and Nell’s sparkler",
  rook: "the watch-fire’s spark",
  hesk: "Hesk’s cauldron-spark",
  bess: "Bess’s hearth-spark",
  troll: "Grumblethorn’s belly-ember",
};

export const HATS: StoryItem[] = [
  {
    id: "thinking",
    name: "The Thinking Hat",
    note: "smells faintly of worry and toast",
  },
  {
    id: "invisible",
    name: "The Invisible Hat",
    note: "only there if you look properly",
  },
  {
    id: "camping",
    name: "The Camping Hat",
    note: "a pocket for biscuits; no biscuits",
  },
  {
    id: "visiting",
    name: "The Visiting Hat",
    note: "for calling on the dead politely",
  },
  {
    id: "garden",
    name: "The Gardening Hat",
    note: "Gerald the scarecrow looks colder without it",
  },
  {
    id: "disguise",
    name: "The Disguise Hat",
    note: "a false beard is sewn inside",
  },
  { id: "diplomacy", name: "The Hat of Diplomacy", note: "it has tooth marks" },
  {
    id: "worry1",
    name: "The First Hat of Worry",
    note: "still cold from the Hollow",
  },
  { id: "worry2", name: "The Second Hat of Worry", note: "even colder" },
  {
    id: "worry3",
    name: "The Third Hat of Worry",
    note: "never trust a man with more than three hats",
  },
];

export const ITEMS: Record<string, StoryItem> = {
  toad: { name: "Bartholomew", note: "a toad of enormous dignity" },
  cat: { name: "Smudge", note: "purring like a kettle" },
  sack: { name: "Nettle’s sack", note: "clinks; best not to ask" },
  heart: {
    name: "The heart of the Wood",
    note: "it beats, very slowly, in your lantern",
  },
};

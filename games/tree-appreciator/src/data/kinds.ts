export const KIND_CATS = [
  ["wood", "Of the Wood"],
  ["leaf", "Of Leaf and Fruit"],
  ["visitor", "Visitors"],
  ["human", "Human Traces"],
  ["root", "At the Roots"],
];

interface KindInfo {
  id: string;
  cat: string;
  name: string;
  line: string;
}

export const KINDS: KindInfo[] = [
  {
    id: "absent",
    cat: "wood",
    name: "The Absent Bough",
    line: "One tree let a branch go. The other kept it.",
  },
  {
    id: "wayward",
    cat: "wood",
    name: "The Wayward Branch",
    line: "Same branch, a different opinion about where the light is.",
  },
  {
    id: "snapped",
    cat: "wood",
    name: "The Snapped Limb",
    line: "A storm took the end of it. Pale wood shows at the break.",
  },
  {
    id: "knothole",
    cat: "wood",
    name: "The Knothole",
    line: "An old branch fell here and the trunk healed around the gap.",
  },
  {
    id: "burl",
    cat: "wood",
    name: "The Burl",
    line: "A slow swirl of grain, bulging out of the trunk.",
  },
  {
    id: "lichen",
    cat: "wood",
    name: "Lichen",
    line: "A fungus and an alga sharing a home, a millimetre a year.",
  },
  {
    id: "heart",
    cat: "wood",
    name: "The Carved Heart",
    line: "Two people were here once, with a pocketknife.",
  },
  {
    id: "shaken",
    cat: "wood",
    name: "The Shaken Bough",
    line: "Something landed here and knocked the snow off.",
  },
  {
    id: "bare",
    cat: "leaf",
    name: "The Bare Twig",
    line: "A small spray dropped its leaves before the rest.",
  },
  {
    id: "turn",
    cat: "leaf",
    name: "The Early Turn",
    line: "One bough has started autumn ahead of the others.",
  },
  {
    id: "fruit",
    cat: "leaf",
    name: "The Odd Fruit",
    line: "One apple ripened in its own direction.",
  },
  {
    id: "extrafruit",
    cat: "leaf",
    name: "The Extra Apple",
    line: "Count them. One tree is a fruit richer.",
  },
  {
    id: "blossom",
    cat: "leaf",
    name: "The Early Blossom",
    line: "One spray flowered before anyone told it to.",
  },
  {
    id: "mistletoe",
    cat: "leaf",
    name: "Mistletoe",
    line: "It lives on the tree and stays green all winter.",
  },
  {
    id: "bird",
    cat: "visitor",
    name: "The Visitor",
    line: "A bird has picked one tree over the other.",
  },
  {
    id: "nest",
    cat: "visitor",
    name: "The Nest",
    line: "Woven from grass and patience. Three pale blue eggs.",
  },
  {
    id: "owl",
    cat: "visitor",
    name: "The Owl",
    line: "Awake whenever it likes.",
  },
  {
    id: "squirrel",
    cat: "visitor",
    name: "The Squirrel",
    line: "Halfway through an errand.",
  },
  {
    id: "butterfly",
    cat: "visitor",
    name: "The Butterfly",
    line: "Here, then not quite here.",
  },
  {
    id: "snail",
    cat: "visitor",
    name: "The Snail",
    line: "Taking the long way up the trunk.",
  },
  {
    id: "web",
    cat: "visitor",
    name: "The Web",
    line: "Better at catching dew than flies this morning.",
  },
  {
    id: "kite",
    cat: "human",
    name: "The Lost Kite",
    line: "Somebody's afternoon ended up here.",
  },
  {
    id: "swing",
    cat: "human",
    name: "The Swing",
    line: "Hung from the one branch that was right for it.",
  },
  {
    id: "lantern",
    cat: "human",
    name: "The Lantern",
    line: "Hung for a party, or for the walk home.",
  },
  {
    id: "birdhouse",
    cat: "human",
    name: "The Birdhouse",
    line: "Rent free. The view is excellent.",
  },
  {
    id: "ribbon",
    cat: "human",
    name: "The Wish Ribbon",
    line: "Tied on with a wish. It is not telling which.",
  },
  {
    id: "chime",
    cat: "human",
    name: "The Wind Chime",
    line: "In one tree the wind has something to say.",
  },
  {
    id: "door",
    cat: "root",
    name: "The Very Small Door",
    line: "Nobody knows who lives there. Knock softly.",
  },
  {
    id: "mushrooms",
    cat: "root",
    name: "Fly Agarics",
    line: "Red caps, white flecks, a ring in the making.",
  },
  {
    id: "flowers",
    cat: "root",
    name: "Wildflowers",
    line: "A few seeds found the sunny side.",
  },
  {
    id: "root",
    cat: "root",
    name: "The Wandering Root",
    line: "A root came up for a look around.",
  },
];

export const KIND: Record<string, KindInfo> = Object.fromEntries(
  KINDS.map((k) => [k.id, k]),
);

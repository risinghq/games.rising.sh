// What the tapped things say.

export const POKES_LINES = {
  // Grandpa's notes, in his hand (speaker 'grandpa': a note, never a face). Note 3 says what fog does to bees and never what
  // to do about it (rulings R5: the dawn card's only hint is "Count the bees").
  notes: [
    "If you're reading this, Biscuit found my biscuit tin. Good dog. Talk to her every morning. —G",
    "Rows drink before they droop. Water early. Dry days cost you October. —G",
    "A foggy dawn, the bees sleep in. So did I. Your Gran never once let me. —G",
    "Squash bugs come late July. Squish 'em young. Your Gran says paws. She's right. —G",
    "Late August she'll creak. Ease off the water and she heals. Or don't. I never did. —G",
    "'87. Vance Sr. won with 1,612. I came fourth. Never been prouder. Don't tell Vance. —G",
  ],
  // how each note got to you (a toast with the note); the dig's own words are track A's
  carrier: {
    dig: null,
    sowing:
      "Biscuit ran the new row with a note from the biscuit tin in his mouth. Not a biscuit.",
    bottle: "There's a bottle in the kelp. It's Grandpa's handwriting.",
    fetch:
      "Biscuit fetched a note from the biscuit tin instead of a stick. Good dog.",
    bramble:
      "Biscuit dug in the bramble and came up with another of Grandpa's notes.",
    porch:
      "Biscuit left a note from the biscuit tin by the stand. He looks very pleased with himself.",
    // note 1 on the porch: the tin itself still has to turn up (rulings R15: BISCUITS (NOT THE DOG), never "Grandpa's tin")
    porch1:
      "Biscuit dug up an old tin marked BISCUITS (NOT THE DOG). Inside: a note from Grandpa.",
  },
};

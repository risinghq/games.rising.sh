function clearWalk(x0: number, z0: number, x1: number, z1: number, y: number) {   // can someone walk straight from one point to the other?
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.4)), p = { x: 0, z: 0 };
  for (let i = 1; i <= n; i++) {
    const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n);
    p.x = x; p.z = z; pushOut(p, 0.34, y + 0.3, y + 1.5);
    if (Math.hypot(p.x - x, p.z - z) > 0.04) return false;
    const g = groundAt(x, z, y + 0.5);
    if (g.blocked || g.water || Math.abs(g.h - y) > 0.5) return false;
  }
  return true;
}
// a fresh area: a comment that explains the format, and a place to start
function areaTemplate(name: string, x: number, z: number) {
  return `${aheader({ name, x: Math.round(x), z: Math.round(z), r: 24, title: '' })}
# Each line is one thing: what it is, then where it goes and how it looks.
#   at 4, -2   means 4 m east and 2 m north of the middle (south is +).
#   rot 90     turns it: its front faces south at 0, east at 90.
# Pick things from the list on the left and click to place them,
# or type them here. Indented lines carry on the line above.
`;
}
const AREA_EXAMPLE = (x: number, z: number) => `${aheader({ name: 'Hollyhock Green', x: Math.round(x), z: Math.round(z), r: 26, title: 'a hamlet of your own' })}
# A small example to take apart. Try changing a number.
clear radius 18
house cottage "Rose Cottage" at -6, -4 rot 0 hearth lit
house timber "The Crooked Mug" at 9, -6 rot 0 size 10x7 inside tavern
well at 2, 3
path width 2.2 points -6,0 2,3 9,-2 16,6
npc "Old Tam" at 4, 5 rot 200 look farmer title "Retired ploughman"
  say "Fine evening for it."
  reply "Is it always this quiet?"
  say "Quiet? Wait till the geese start."
chickens at -9, 6 count 5 radius 3
fence color #9a7a52 points -13,3 -13,9 -5,9 -5,4
lamppost at 0, -1
lamppost at 12, 2
campfire "the green fire" at 4, 10 lit
bench at 4, 12 rot 180
tree oak at -16, -8 scale 1.2
tree birch at 18, -14
grove mixed at -2, -18 radius 7 count 6
wayfire "Hollyhock Green" at 14, 10 unlit
`;

export const API = {
  areas: AREAS,
  kinds: AK as Readonly<Record<string, EditorKind>>,
  aliases: AKA as Readonly<Record<string, string>>,
  categories: ACATS,
  parse: aparse,
  serialize: aserialize,
  header: aheader,
  props: aprops,
  example: AREA_EXAMPLE,
  template: areaTemplate,
  release,
  disposeGroup,
  tokenize: atokenize,
  formatNumber: fnum,
  colors: AC_NAMES,
  quote: fq,
} as const;
}

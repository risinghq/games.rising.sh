export const ED_NAMES = [
  "Maud",
  "Edwin",
  "Rosalind",
  "Aldous",
  "Wynn",
  "Hester",
  "Bram",
  "Tilda",
  "Osric",
  "Mabel",
  "Cuthbert",
  "Agatha",
  "Godfrey",
  "Elsie",
  "Rufus",
  "Ivy",
  "Barnaby",
  "Petra",
  "Gideon",
  "Nettle",
  "Hob",
  "Winifred",
  "Jory",
  "Alys",
];
const ED_ICONS: Record<string, string> = {
  house: '<path d="M3 10 10 4l7 6M5 9v7h10V9"/><path d="M8.5 16v-4h3v4"/>',
  stall: '<path d="M3 8h14l-1.5-4h-11zM4.5 8v8M15.5 8v8M4.5 12h11"/>',
  well: '<path d="M4 11h12v5H4zM5 11V5h10v6M3 5h14"/>',
  tent: '<path d="M2 16 10 4l8 12zM10 4v12"/>',
  prop: '<path d="M6 4h8c1 3 1 9 0 12H6c-1-3-1-9 0-12zM5.5 8h9M5.5 12h9"/>',
  sign: '<path d="M10 17V9M4 4h12v5H4z"/>',
  flag: '<path d="M5 17V3M5 4h10l-2 3 2 3H5"/>',
  pumpkin:
    '<path d="M10 6c-4 0-6 2.5-6 5.5S6 17 10 17s6-2.5 6-5.5S14 6 10 6zM10 6V3.5M10 6v11"/>',
  tree: '<circle cx="10" cy="8" r="5"/><path d="M10 13v5"/>',
  bush: '<path d="M3 15c0-3 2-5 4-5 0-2 2-4 4-3 2-1 5 1 5 4 1 1 1 3 1 4z"/>',
  rock: '<path d="M3 15l2-6 4-3 5 2 3 7z"/>',
  reeds: '<path d="M6 17C6 11 5 7 4 4M10 17V3M14 17c0-6 1-10 2-13"/>',
  shroom: '<path d="M4 10a6 5 0 0 1 12 0zM8.5 10v6h3v-6"/>',
  flower:
    '<path d="M10 17v-7"/><circle cx="10" cy="7" r="3"/><circle cx="10" cy="7" r=".8"/>',
  grove:
    '<circle cx="7" cy="8" r="4"/><circle cx="14" cy="9" r="3.5"/><path d="M7 12v5M14 12.5V17"/>',
  fire: '<path d="M10 17c-3 0-5-2-5-4.5 0-3 3-4 3-7 2 1 3 3 3 4.5 1-1 1.5-2 1.5-3 2 1.5 2.5 3.5 2.5 5.5 0 2.5-2 4.5-5 4.5z"/>',
  wayfire:
    '<path d="M7 17h6M8 17V9h4v8M6.5 9h7M10 7c-1 0-1.5-.8-1.5-1.6 0-1 1.5-1.5 1.5-3 1 .6 1.5 1.6 1.5 2.6S11 7 10 7z"/>',
  lamp: '<path d="M8 17h4M10 17V5M10 5h4v3M12.5 8h3v3h-3z"/>',
  torch:
    '<path d="M10 17V9M8 9h4l-1-2H9zM10 7c-1 0-1.6-.8-1.6-1.7C8.4 4 10 3.5 10 2c1 .6 1.6 1.7 1.6 2.8S11 7 10 7z"/>',
  candle: '<path d="M6 17v-6h3v6M11 17V9h3v8M7.5 11V9.5M12.5 9V7.5"/>',
  light:
    '<circle cx="10" cy="10" r="3"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2 2M13.7 13.7l2 2M4.3 15.7l2-2M13.7 6.3l2-2"/>',
  lanterns:
    '<path d="M3 17V5M17 17V5M3 6q7 5 14 0"/><circle cx="7" cy="8.6" r="1.3"/><circle cx="10" cy="9.3" r="1.3"/><circle cx="13" cy="8.6" r="1.3"/>',
  person:
    '<circle cx="10" cy="5.5" r="2.5"/><path d="M5 17c0-4 2-7 5-7s5 3 5 7"/>',
  chicken:
    '<path d="M5 9c0 4 2 7 6 7s5-3 4-6l-3-1V5a2 2 0 0 0-4 0v3z"/><path d="M8 6.5H6"/>',
  sheep:
    '<path d="M4 13c-1-3 1-6 4-6 1-1 4-1 5 0 3 0 4 3 3 6zM6 13v3M14 13v3"/>',
  duck: '<path d="M3 13c0 3 3 4 7 4s7-1 7-4l-6 .5V9a2.5 2.5 0 0 0-5 0v2"/>',
  cat: '<path d="M4 16c0-4 2-7 6-7s6 3 6 7zM7 9 6 5l3 3M13 9l1-4-3 3"/>',
  bat: '<path d="M2 8c3 0 4 2 5 4 1-1 2-1 3-1s2 0 3 1c1-2 2-4 5-4-1 3-3 6-8 6S3 11 2 8z"/>',
  path: '<path d="M5 17c0-4 3-5 3-8S6 5 7 3M15 17c0-4-3-5-3-8s2-4 1-6"/>',
  fence:
    '<path d="M4 17V6l1.5-2L7 6v11M13 17V6l1.5-2L16 6v11M4 9h12M4 14h12"/>',
  wall: '<path d="M2 15h16M2 11h16M2 15v-4M6 11v4M10 11v4M14 11v4M18 11v4M4 11V7h12v4M8 7v4M12 7v4"/>',
  hedge:
    '<path d="M2 15c0-3 2-4 3-4 0-2 2-3 3-2 1-2 4-2 5 0 1-1 3 0 3 2 1 0 2 1 2 4z"/>',
  flatten: '<path d="M2 14h16M5 14l2-6h6l2 6"/>',
  water: '<path d="M2 9q2-2 4 0t4 0 4 0 4 0M2 13q2-2 4 0t4 0 4 0 4 0"/>',
  barrel: '<path d="M6 4h8c1 3 1 9 0 12H6c-1-3-1-9 0-12zM5.5 8h9M5.5 12h9"/>',
  crate: '<path d="M4 6h12v10H4zM4 6l12 10M16 6 4 16"/>',
  sack: '<path d="M7 5h6l-1 2c3 1 4 4 4 6 0 3-2 4-6 4s-6-1-6-4c0-2 1-5 4-6z"/>',
  chest: '<path d="M3 9h14v7H3zM3 9c0-3 3-4 7-4s7 1 7 4M9 11h2v2H9z"/>',
  bench: '<path d="M2 9h16M3 9v6M17 9v6M4 12h12"/>',
  table: '<path d="M2 8h16M4 8v8M16 8v8"/>',
  chair: '<path d="M6 3v14M6 10h8v7"/>',
  stool: '<path d="M5 8h10M7 8l-2 9M13 8l2 9M10 8v9"/>',
  haybale: '<path d="M3 7h14v9H3zM7 7v9M13 7v9"/>',
  woodpile:
    '<circle cx="6" cy="13.5" r="2.2"/><circle cx="10.5" cy="13.5" r="2.2"/><circle cx="15" cy="13.5" r="2.2"/><circle cx="8.2" cy="9.3" r="2.2"/><circle cx="12.8" cy="9.3" r="2.2"/>',
  cart: '<path d="M2 7h13v5H2zM15 9h3"/><circle cx="6.5" cy="15" r="2.3"/>',
  scarecrow:
    '<circle cx="10" cy="4.5" r="2"/><path d="M10 6.5V18M3 9h14M7 9v5h6V9"/>',
  plantpot:
    '<path d="M6 11h8l-1 6H7zM10 11V7M10 8c-2-3-5-2-5-1 2 1 4 1 5 1M10 8c1-3 4-3 5-2-1 2-3 2-5 2"/>',
  anvil: '<path d="M3 6h13c0 2-2 3-4 3v3h2v3H6v-3h2V9C5 9 3 8 3 6z"/>',
  grindstone:
    '<circle cx="10" cy="9" r="5"/><circle cx="10" cy="9" r="1"/><path d="M6 17l2-4M14 17l-2-4"/>',
  cauldron:
    '<path d="M4 8h12c0 5-2 8-6 8s-6-3-6-8zM6 16l-1 2M14 16l1 2M7 5q1-2 2 0t2 0"/>',
  gravestone: '<path d="M6 17V8a4 4 0 0 1 8 0v9zM4 17h12M10 9v4M8.5 10.5h3"/>',
  weaponrack:
    '<path d="M3 17h14M4 17V5M16 17V5M3 7h14M7 15V4M10 15V3M13 15V4"/>',
  armorstand:
    '<circle cx="10" cy="4" r="2"/><path d="M6 7h8l-1 6H7zM10 13v4M7 17h6"/>',
  telescope: '<path d="M3 9l11-5 2 4-11 5zM9 11l-3 7M9 11l3 7"/>',
  lectern: '<path d="M5 6l10-2v4L5 10zM10 9v8M7 17h6"/>',
  standingstone: '<path d="M7 18 6 8l2-5h4l2 5-1 10z"/>',
  noticeboard:
    '<path d="M3 4h14v9H3zM5 13v5M15 13v5M6 6h4v3H6zM11 7h4v4h-4z"/>',
  signpost: '<path d="M10 18V3M10 5h6l2 2-2 2h-6M10 10H4l-2 2 2 2h6"/>',
  clear:
    '<circle cx="10" cy="10" r="7" stroke-dasharray="2 2"/><path d="M7 7l6 6M13 7l-6 6"/>',
  area: '<path d="M10 18s-5-5.5-5-9a5 5 0 0 1 10 0c0 3.5-5 9-5 9z"/><circle cx="10" cy="9" r="1.8"/>',
  gloam:
    '<circle cx="10" cy="10" r="7" stroke-dasharray="2 2"/><circle cx="8" cy="9" r="1"/><circle cx="12" cy="9" r="1"/><path d="M8 13q2 1 4 0"/>',
};
export const edIcon = (k: string): string =>
  `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ED_ICONS[k] || ED_ICONS.prop}</svg>`;

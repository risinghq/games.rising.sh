
// ------------------------------------------------------------ §4 the commercial patch
export const varieties = {
  // Large rows yield 25% more than the design table (Classic 80 -> 100 ...): with the design's yields every field ran ~25%
  // short of the crowd every year, so the season always ended on bare rows and supply was the only constraint that bound.
  classic: { unlock: 1, seed: 60, dtm: 88, fruit: 100, prime: 10, soft: 5, price: 8, mildew: 1.0, large: true },
  // Mini: 300 a row at $2 (design 200 at $2.50). Kids want ~1.5 minis a family, so one 200-fruit row sold out by W3 of
  // year 1 for every plan and the season ended on bare rows; 300 lets one row carry a year-1 farm's kids.
  mini: { unlock: 1, seed: 40, dtm: 78, fruit: 300, prime: 16, soft: 5, price: 2, mildew: 0.7, large: false },
  white: { unlock: 2, seed: 90, dtm: 82, fruit: 62, prime: 7, soft: 4, price: 13, mildew: 1.5, large: true },
  warty: { unlock: 2, seed: 90, dtm: 92, fruit: 68, prime: 13, soft: 6, price: 12, mildew: 0.7, large: true },
  cinderella: { unlock: 3, seed: 110, dtm: 96, fruit: 56, prime: 10, soft: 5, price: 15, mildew: 1.1, large: true },
  blue: { unlock: 3, seed: 120, dtm: 104, fruit: 56, prime: 22, soft: 7, price: 15, mildew: 0.4, large: true, lastPlant: 'Jun 5' },
};

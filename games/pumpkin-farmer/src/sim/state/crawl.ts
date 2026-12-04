// Crawl state: the rivals' picks and the tape.


export type CrawlRival = 'vance' | 'tom';
export type CrawlPick = 'under' | 'mid' | 'over';

export interface CrawlGuesse {
  who: CrawlRival;
  n: number;
}

export type CrawlTapeGreen = Record<CrawlRival, boolean>;

export interface CrawlTape {
  ott: number;
  est: number;
  green: CrawlTapeGreen;
}

export interface Crawl {
  year: number;
  step: 'guess' | 'taped' | 'done' | null;
  guesses: CrawlGuesse[];
  pick: CrawlPick | null;
  review: null;
  ribbons: unknown[];
  gags: unknown[];
  tape?: CrawlTape | null;
  range?: [number, number];
  right?: boolean | null;
  closest?: string | null;
}

/** A camera move: centre on (x, z), at zoom if given. */

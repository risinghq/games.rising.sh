// Mischief state: pins, visits, pokes and what the player has met.

export interface MischiefPin {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  until1x: number;
}

export interface MischiefVisit {
  id: string;
  x: number;
  z: number;
  day: number;
  tin?: boolean;
  coat?: string;
  spot?: string;
  row?: number | null;
  until?: number;
  rest?: boolean;
  told?: boolean;
}

export interface MischiefMetBiscuitDig {
  y: number;
  n: number;
  first: number;
}

export interface MischiefMetSwarm {
  y: number;
  n: number;
}

/** A visitor id to how often (n) and when (y: the year) you last met it; first is the year of the first meeting. */
export type MischiefMet = Record<
  string,
  MischiefMetBiscuitDig | MischiefMetSwarm
>;

export interface MischiefLook {
  id: string;
  x: number;
  y: number;
  z: number;
  day: number;
}

export interface MischiefPorch {
  day: number;
  tin: boolean;
}

export interface MischiefPamelaVisit {
  spot: string;
  row: number | null;
  x: number;
  z: number;
  day: number;
  days: number;
  choice: string | null;
  drift: number | null;
}

export interface MischiefPamela {
  visit: MischiefPamelaVisit | null;
  goatDays: Record<string, number>;
  escapes: number;
  fullUntil: number;
  shawl: boolean;
}

export interface Mischief {
  pin: MischiefPin | null;
  visit: MischiefVisit | null;
  met: MischiefMet;
  coats: string[];
  clips: unknown[];
  skunkedUntil: number;
  iou: number;
  look: MischiefLook | null;
  porch: MischiefPorch | null;
  pamela: MischiefPamela;
}

export interface PokesNote {
  n: number;
  y: number;
  d: number;
  via: string;
  read: number | null;
}

/** How often a thing was poked on day d. */
export interface PokesCount {
  d: number;
  n: number;
}

export interface Pokes {
  counts: Record<string, PokesCount>;
  noticed: Record<string, unknown>;
  finds: unknown[];
  notes: PokesNote[];
  pile: number[];
  digNext: number;
}

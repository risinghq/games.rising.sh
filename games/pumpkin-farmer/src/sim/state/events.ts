// Events state: what is active, the log, delights and slots.


export interface EventsLast {
  y: number;
  d: number;
  t: number;
}

/** What an active event carries: the swarm's spot, a lost joey's family and timers, a proposal's row. Which fields are set depends on the event id. */
export interface EventsActiveData {
  spot?: string;
  y?: number;
  fam?: number;
  end?: number;
  bark?: number;
  posing?: boolean;
  row?: number;
}

export interface EventsActive {
  id: string;
  until: number;
  x?: number;
  z?: number;
  data?: EventsActiveData | null;
}

export interface EventsLog {
  y: number;
  d: number;
  m: number;
  t: number;
  id: string;
  cls: string;
}

export interface EventsLogbook {
  whales?: number;
}

export interface EventsDelight {
  id: string;
  d: number;
  t: number;
  cause: string | null;
  slot: SlotKey | null;
  fallback: boolean;
}

/** Year 1's delight slots (T.lane.y1.slots). */
export type SlotKey = 'A' | 'B' | 'C' | 'E' | 'F';
/** A slot's outcome: its delight fired (or a fallback), an earlier delight filled it, it was skipped, or one is queued. */
export type EventsSlot =
  | { id: string; d: number; fallback: boolean }
  | { id: string; d: number; filled: true }
  | { skipped: true; d: number }
  | { pending: number };
export type EventsSlots = Partial<Record<SlotKey, EventsSlot>>;

export interface Events {
  last: Record<string, EventsLast>;
  count: Record<string, number>;
  year: Record<string, number>;
  season: Record<string, number>;
  byYear: Record<string, Record<string, number>>;
  notables: number;
  lastNotable1x: number | null;
  active: EventsActive[];
  log: EventsLog[];
  logbook: EventsLogbook;
  lastDelight1x: number;
  delights: EventsDelight[];
  slots: EventsSlots;
}

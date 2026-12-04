/** Sample rings are written twice (at i and i + RING), so any span up to RING long reads contiguously. */
export const RING = 1 << 17;
export const MASK = RING - 1;
/** Frames one endpoint renders or captures at a time. */
export const BLOCK = 128;

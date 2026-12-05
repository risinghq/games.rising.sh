const seen = new Set<string>();

/** A bug in one slice's UI must not stop the frame loop: log it once and carry on. */
export function guard<T>(where: string, fn: () => T): T | undefined {
  try {
    return fn();
  } catch (e) {
    const k = `${where}: ${e instanceof Error ? e.message : e}`;
    if (!seen.has(k)) {
      seen.add(k);
      console.error(`[ui] ${k}`, e);
    }
  }
}

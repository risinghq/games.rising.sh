// localStorage that never throws. Private mode, a full disk and blocked storage
// all make the browser's own calls throw; a game keeps running on its in-memory
// state, so every helper here answers with a fallback instead.

export function readItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns whether the value was stored. */
export function writeItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing stored that we could remove.
  }
}

export function itemKeys(): string[] {
  try {
    return Object.keys(localStorage);
  } catch {
    return [];
  }
}

/** The stored JSON, or `fallback` when it is missing, unreadable or blocked. */
export function readJson<T>(key: string, fallback: T): T {
  const raw = readItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Returns whether the value was stored. */
export function writeJson(key: string, value: unknown): boolean {
  return writeItem(key, JSON.stringify(value));
}

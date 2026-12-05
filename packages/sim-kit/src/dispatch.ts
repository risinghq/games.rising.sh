/** A tagged union: every member carries its own `type`. */
interface Tagged {
  readonly type: string;
}

/**
 * One handler per member of a tagged union, keyed by `type`. Each handler
 * receives its member already narrowed. A type with no handler is ignored.
 */
export type Handlers<E extends Tagged, A extends unknown[] = []> = {
  [K in E["type"]]?: (event: Extract<E, { type: K }>, ...args: A) => void;
};

/**
 * Route `event` to the handler for its `type`. This replaces a `switch` that
 * grows a branch per event: each case becomes a named function that can be
 * read, and tested, alone. Returns whether a handler ran, so a caller can fall
 * back to a default for the types it does not handle.
 */
export function dispatch<E extends Tagged, A extends unknown[]>(
  handlers: Handlers<E, A>,
  event: E,
  ...args: A
): boolean {
  const handle = handlers[event.type as E["type"]] as
    | ((event: E, ...args: A) => void)
    | undefined;
  if (!handle) return false;
  handle(event, ...args);
  return true;
}

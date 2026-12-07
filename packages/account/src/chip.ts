import { currentAccount } from "./session.ts";
import { ACCOUNT_PATH, type Fetcher } from "./shared.ts";

const STYLE = `
a {
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  max-width: 12rem;
  min-height: 2rem;
  padding: 0 0.875em;
  border-radius: 999px;
  background: rgb(20 24 32 / 0.62);
  color: #fff;
  font: 600 0.8125rem/1 ui-sans-serif, system-ui, sans-serif;
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  transition: background-color 150ms, transform 160ms;
}
a:hover { background: rgb(20 24 32 / 0.85); }
a:active { transform: scale(0.97); }
a:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { a { transition: none; } }
`;

/**
 * Shows who is signed in, or a way to sign in, in the top-right corner of a
 * game. The chip lives in a shadow root so a game's CSS cannot reach it, and
 * it sits above the game's own screens. Returns the host element.
 */
export function mountAccountChip(
  options: { fetcher?: Fetcher; parent?: HTMLElement } = {},
): HTMLElement {
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;top:max(0.5rem,env(safe-area-inset-top));right:max(0.5rem,env(safe-area-inset-right));z-index:2147483000";
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  const link = document.createElement("a");
  link.href = ACCOUNT_PATH;
  link.textContent = "Sign in";
  root.append(style, link);
  (options.parent ?? document.body).append(host);
  void currentAccount(options.fetcher).then((account) => {
    if (!account) return;
    link.textContent = account.name;
    link.setAttribute("aria-label", `Account: ${account.name}`);
  });
  return host;
}

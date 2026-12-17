import { origin } from "./crawl.ts";
import type { Game } from "./games.ts";

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function renderCard(game: Game): string {
  return `        <li class="card">
          <img class="art" src="/thumbs/${escapeHtml(game.name)}.webp" alt="" width="640" height="360" loading="lazy" />
          <div class="body">
            <h2><a href="/${escapeHtml(game.name)}/">${escapeHtml(game.title)}</a></h2>
            <p>${escapeHtml(game.blurb)}</p>
            <span class="play" aria-hidden="true">Play</span>
          </div>
        </li>`;
}

export function renderPage(games: Game[], css: string): string {
  const cards = games.map(renderCard).join("\n");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Games · rising.sh</title>
    <meta
      name="description"
      content="Open-source browser games with seeded simulations and batch playtests."
    />
    <link rel="canonical" href="${origin}/" />
    <!-- No icon links: browsers fetch /favicon.ico and /apple-touch-icon.png
         from public/ on their own, and the page loads nothing else. -->
    <meta property="og:title" content="Games · rising.sh" />
    <meta
      property="og:description"
      content="Open-source browser games with seeded simulations and batch playtests."
    />
    <meta property="og:url" content="https://games.rising.sh/" />
    <meta property="og:image" content="https://games.rising.sh/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <style>
${css}
    </style>
  </head>
  <body>
    <header class="bar">
      <div class="bar-inner">
        <a class="mark" href="/">rising<span>.sh</span></a>
        <nav aria-label="Primary">
          <a class="pill pill-solid" href="/account">Account</a>
        </nav>
      </div>
    </header>
    <main>
      <h1>Games</h1>
      <p class="intro">
        Open-source browser games with seeded simulations and batch playtests.
      </p>
      <ul class="grid">
${cards}
      </ul>
    </main>
    <footer>
      <a href="https://github.com/risinghq/games.rising.sh">Source on GitHub</a>
    </footer>
  </body>
</html>
`;
}

import type { Game } from "./games.ts";

export const origin = "https://games.rising.sh";

/** The front page and each game's own page, at the URL its canonical names. */
export function renderSitemap(games: Game[]): string {
  const paths = ["/", ...games.map((game) => `/${game.name}/`)];
  const urls = paths.map((path) => `  <url><loc>${origin}${path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

export function renderRobots(): string {
  return `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;
}

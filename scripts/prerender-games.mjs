// Pre-render one static HTML per game slug so shared links (Discord, social)
// show proper <title>, Open Graph and Twitter cards before the SPA hydrates.
// Reads src/data/games.json (same source as the client fallback) and writes
// dist/games/<slug>/index.html based on dist/index.html.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://orbslingers.github.io';
const games = JSON.parse(readFileSync(join(root, 'src/data/games.json'), 'utf8'));
const template = readFileSync(join(root, 'dist/index.html'), 'utf8');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const loc = (t, lang = 'en') => (t?.[lang] ?? t?.en ?? t?.id ?? '');

function meta(html, name, attr, content) {
  // Replace existing <meta {attr}="{name|property}" content="..."> or inject before </head>.
  const re = new RegExp(`<meta ${attr}="${name}" content="[^"]*"\\s*/?>`, 'i');
  const tag = `<meta ${attr}="${name}" content="${esc(content)}" />`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace('</head>', `    ${tag}\n  </head>`);
}

for (const g of games) {
  const url = `${SITE}/games/${g.slug}`;
  const title = `${g.title}${g.edition ? ` — ${g.edition}` : ''} | OrbSlingers™`;
  const desc = loc(g.description, 'en') || loc(g.tagline, 'en') || `${g.title} — OrbSlingers mod & originals.`;
  const image = g.og || g.cover || g.banner || `${SITE}/favicon.svg`;
  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = meta(html, 'description', 'name', desc);
  html = meta(html, 'og:title', 'property', `${g.title}${g.edition ? ` — ${g.edition}` : ''}`);
  html = meta(html, 'og:description', 'property', desc);
  html = meta(html, 'og:url', 'property', url);
  html = meta(html, 'og:image', 'property', image);
  html = meta(html, 'twitter:card', 'name', 'summary_large_image');
  html = meta(html, 'twitter:title', 'name', `${g.title}${g.edition ? ` — ${g.edition}` : ''}`);
  html = meta(html, 'twitter:description', 'name', desc);
  html = meta(html, 'twitter:image', 'name', image);

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: `${g.title}${g.edition ? ` ${g.edition}` : ''}`,
    description: desc,
    url,
    image,
    gamePlatform: g.platform ?? ['Windows'],
    applicationCategory: 'Game',
    operatingSystem: 'Windows',
    offers: (g.links ?? []).map((l) => ({ '@type': 'Offer', name: l.label, url: l.url })),
  };
  html = html.replace('</head>', `    <script type="application/ld+json">${JSON.stringify(ld)}</script>\n  </head>`);

  const dir = join(root, 'dist/games', g.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  console.log(`prerendered /games/${g.slug}`);
}

// Append per-slug game URLs to the sitemap (public/sitemap.xml is the base).
const base = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
const extra = games
  .map((g) => `  <url><loc>${SITE}/games/${g.slug}</loc><changefreq>weekly</changefreq></url>`)
  .join('\n');
writeFileSync(join(root, 'dist/sitemap.xml'), base.replace('</urlset>', `${extra}\n</urlset>`));
console.log('sitemap.xml updated with game URLs');

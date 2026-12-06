# Changelog

## Website 1.0.0 (2026-12-11)

First official release of the OrbSlingers website — soft-launched as `site-v1.0.0`.

### Features

- **Mods & Originals** — games section reframed as fan-made mods and original
  projects, with Mod/Original badges, base-game requirements, distribution
  info, credits, and a coming-soon slot (Blitz Orb) with Follow.
- **Workshop (beta)** — community mod catalog with search, filters, ratings,
  comments, favorites, reports, and one-click install via the launcher.
- **Accounts** — Google sign-in, profiles, Follow/unfollow with web-push
  notifications.
- **Multilingual** — 7 languages (English, Indonesian, Spanish, Portuguese,
  Russian, Chinese, Japanese) with full fallback coverage.
- **Music** — ambient background player with per-track "original soundtrack"
  flag, persisted preferences.
- **Admin** — moderation checklist, games/content/music/legal editors,
  site settings (announcement, launcher status, maintenance mode),
  broadcast, stats, JSON backup export, test-data cleanup, error log viewer.
- **Legal & trust** — Privacy, Terms, Copyright report pages; per-game
  fan-mod disclaimers; SHA-256 verified downloads.
- **SEO** — prerendered game pages with Open Graph + JSON-LD, sitemap,
  robots.txt, `/status` page.

### Known limitations

- **Workshop is Beta** — expect rough edges; report issues via Contact.
- **Launcher is not released yet** — install CTAs reflect the configured
  launcher status (coming soon / beta / released) from Admin settings.
- Non-game SPA routes return HTTP 404 on GitHub Pages (render correctly
  client-side; a known hosting limitation).
- Game artwork/screenshots are placeholders until original assets are
  uploaded via Admin.

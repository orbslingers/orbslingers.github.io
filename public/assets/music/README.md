# Music placeholders

Files in this folder are placeholders for background music.

- Replace `placeholder-1.mp3` / `placeholder-2.mp3` (or add your own tracks)
  with original compositions. Recommended: royalty-free lo-fi / ambient /
  instrumental tracks, ~2–4 minutes each, encoded as MP3 or OGG.
- Update the playlist in **Admin → Music** (stored in Firestore
  `settings/site.musicPlaylist`) or in `src/settings.tsx` defaults.
- Keep file names stable or update the playlist paths accordingly.
- Large audio files are served with long cache headers; keep each track
  under ~8 MB for fast loading.

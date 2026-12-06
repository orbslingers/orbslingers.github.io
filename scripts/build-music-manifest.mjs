// Scans public/assets/music/ and writes public/assets/music/manifest.json
// listing audio files (mp3/ogg/wav/m4a/flac/opus) for the admin Music tab.
// Run: node scripts/build-music-manifest.mjs
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'music');
const AUDIO = /\.(mp3|ogg|wav|m4a|flac|opus)$/i;

let files = [];
try {
  files = readdirSync(root).filter((f) => AUDIO.test(f)).sort();
} catch { /* folder missing — write empty manifest */ }
mkdirSync(root, { recursive: true });
writeFileSync(join(root, 'manifest.json'), JSON.stringify({ files }, null, 2) + '\n');
console.log(`manifest.json: ${files.length} audio file(s)`);
files.forEach((f) => console.log(' -', f));

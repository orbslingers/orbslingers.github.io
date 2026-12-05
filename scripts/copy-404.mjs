// GitHub Pages serves 404.html for unknown paths — copying index.html there
// lets the client-side router handle deep links (/workshop, /about, ...).
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'dist/404.html');
console.log('dist/404.html created');

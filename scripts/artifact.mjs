// Turns the single-file Vite build into an Artifact page: no <html>/<head>/<body>
// (the host adds its own skeleton), the title first, fonts from Google Fonts, and
// React from cdnjs ahead of the inlined app bundle.
//
// Writes two files to dist-artifact/:
//   adaptive-fading-ai.html  the page to publish
//   preview.html             the same page in a full document, for local checks

import { readFileSync, writeFileSync } from 'node:fs';

const built = readFileSync('dist-artifact/index.html', 'utf8');

const styles = [...built.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
const scripts = [...built.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim());
if (styles.length !== 1 || scripts.length !== 1) {
  throw new Error(`Expected one inlined style and one script, found ${styles.length} and ${scripts.length}`);
}
const js = scripts[0];
if (/<\/script/i.test(js)) throw new Error('Bundle contains </script and would end the tag early');
if (js.includes('react.production') || js.includes('__SECRET_INTERNALS')) {
  throw new Error('React got bundled; it should come from cdnjs');
}

const fonts =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600&display=swap';

const page = `<title>Adaptive Fading AI</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fonts}">
<style>${styles[0]}</style>
<div id="root"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>
<script>${js}</script>
`;

writeFileSync('dist-artifact/adaptive-fading-ai.html', page);
writeFileSync(
  'dist-artifact/preview.html',
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>\n${page}</body></html>\n`,
);
console.log(`adaptive-fading-ai.html  ${(page.length / 1024).toFixed(1)} kB (title in first ${page.indexOf('</title>')} bytes)`);

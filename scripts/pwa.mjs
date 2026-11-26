#!/usr/bin/env node
/**
 * Post-export step for the web build (`npm run build:web`): turns dist/ into an installable PWA with the
 * shared modern-website pwa.py (manifest, offline service worker, head tags, install script).
 *
 * Expo-specific steps around it:
 * 1. Expo Router loads each screen's JS chunk on demand, and pwa.py precaches only the scripts index.html
 *    references. So this adds <link rel="prefetch"> for every chunk first, which puts every chunk in the precache.
 * 2. pwa.py's service worker is written for multi-page static sites. It is patched for a single-page app:
 *    - scripts, styles and fonts are served from the precache when the runtime cache misses (otherwise the app
 *      opens blank offline after a first visit or a deploy, and in Safari, which ignores prefetch links);
 *    - every navigation falls back offline to the precached app shell ("/"), since all routes share one
 *      index.html and a stale per-URL copy can point at chunks a later deploy removed;
 *    - an HTML response is never cached or served for a .js/.css URL (Workers answers unknown paths with index.html);
 *    - the pages cache is versioned so old copies are deleted with the rest.
 * 3. The app is dark, so the iOS status bar style is switched from pwa.py's "default" (white) to "black".
 *
 * Icons come from public/icons (made by scripts/make-app-mark.py); the offline page from public/offline.
 * Set PWA_PY or PYTHON to override where pwa.py and Python are found.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const pwaPy = process.env.PWA_PY ?? join(homedir(), '.claude', 'skills', 'modern-website', 'scripts', 'pwa.py');
const python = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');

const fail = (msg) => {
  console.error(`pwa: ${msg}`);
  process.exit(1);
};
if (!existsSync(join(dist, 'index.html'))) fail('dist/index.html not found. Run `expo export --platform web` first.');
if (!existsSync(pwaPy)) fail(`pwa.py not found at ${pwaPy}. Set PWA_PY to its path.`);
for (const icon of ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png']) {
  if (!existsSync(join(dist, 'icons', icon))) fail(`dist/icons/${icon} missing. Run \`python scripts/make-app-mark.py\`.`);
}

// 1. Prefetch every JS chunk so the service worker precaches all screens.
const indexPath = join(dist, 'index.html');
const jsDir = join(dist, '_expo', 'static', 'js', 'web');
let html = readFileSync(indexPath, 'utf8').replace(/<!-- chunks -->[\s\S]*?<!-- \/chunks -->\n?/, '');
const chunks = readdirSync(jsDir)
  .filter((f) => f.endsWith('.js'))
  .map((f) => `/_expo/static/js/web/${f}`)
  .filter((src) => !html.includes(`"${src}"`));
const links = chunks.map((src) => `<link rel="prefetch" href="${src}" as="script">`).join('\n');
html = html.replace('</head>', `<!-- chunks -->\n${links}\n<!-- /chunks -->\n</head>`);
writeFileSync(indexPath, html);

// 2. Manifest, service worker, offline page, head tags and install script.
const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
const theme = app.web?.themeColor ?? '#0B120F';
execFileSync(
  python,
  [
    pwaPy,
    dist,
    '--name', app.name,
    '--short', app.name,
    '--desc', 'The Bible, explained for real life: honest questions answered with verified Scripture.',
    '--theme', theme,
    '--bg', app.web?.backgroundColor ?? theme,
    '--shortcut', 'Explore=/explore',
    '--shortcut', 'Saved=/saved',
  ],
  { stdio: 'inherit' },
);

// 2b. Patch the generated service worker for a single-page app (see the header comment).
const swPath = join(dist, 'sw.js');
let sw = readFileSync(swPath, 'utf8').replace(/\r\n/g, '\n'); // Python on Windows writes CRLF
const patch = (from, to, what) => {
  if (!sw.includes(from)) fail(`sw.js patch "${what}" no longer matches pwa.py's output. Update scripts/pwa.mjs.`);
  sw = sw.replace(from, to);
};
const version = sw.match(/const CORE = "core-([^"]+)"/)?.[1];
if (!version) fail('could not find the CORE cache version in sw.js.');
patch('PAGES = "pages"', `PAGES = "pages-${version}"`, 'versioned pages cache');

const fontFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ttf|otf|woff2?)$/i.test(entry.name)) fontFiles.push('/' + full.slice(dist.length + 1).split(/[\\/]/).join('/'));
  }
};
if (existsSync(join(dist, 'assets'))) walk(join(dist, 'assets'));
const precacheLine = sw.match(/const PRECACHE = (\[.*\]);/);
if (!precacheLine) fail('could not find PRECACHE in sw.js.');
const precache = [...JSON.parse(precacheLine[1]), ...fontFiles];
patch(precacheLine[0], `const PRECACHE = ${JSON.stringify(precache)};`, 'precache fonts');

patch(
  'return (await c.match(keyOf(req.url))) || (await caches.match(keyOf(req.url))) || (await caches.match("/offline/")) || Response.error();',
  '// Single-page app: every route renders from the precached shell, which matches this version\'s chunks.\n    return (await caches.match("/", { cacheName: CORE })) || (await caches.match("/offline/")) || Response.error();',
  'offline navigations use the app shell',
);
patch(
  'const c = await caches.open(ASSETS), hit = await c.match(e.request);\n  const net = fetch(e.request).then((res) => { if (res.ok || res.type === "opaque") c.put(e.request, res.clone()); return res; }).catch(() => hit);',
  [
    'const c = await caches.open(ASSETS), hit = (await c.match(e.request)) || (await caches.match(e.request, { cacheName: CORE }));',
    '  // Workers answers a missing file with index.html (200); never cache or run that as a script or stylesheet.',
    '  const html = (res) => /\\.(m?js|css)$/i.test(new URL(e.request.url).pathname) && (res.headers.get("content-type") || "").includes("text/html");',
    '  const net = fetch(e.request).then((res) => { if (html(res)) return hit || Response.error(); if (res.ok || res.type === "opaque") c.put(e.request, res.clone()); return res; }).catch(() => hit || Response.error());',
  ].join('\n'),
  'assets fall back to the precache',
);
sw = sw.replace('Do not edit; re-run pwa.py.', 'Do not edit; re-run `npm run build:web` (scripts/pwa.mjs patches it for this single-page app).');
writeFileSync(swPath, sw);

// 3. Dark status bar on iOS home-screen launches.
for (const page of [indexPath, join(dist, 'offline', 'index.html')]) {
  const text = readFileSync(page, 'utf8');
  writeFileSync(page, text.replace('name="apple-mobile-web-app-status-bar-style" content="default"', 'name="apple-mobile-web-app-status-bar-style" content="black"'));
}
console.log(`pwa: ${chunks.length} screen chunks and ${fontFiles.length} fonts precached; service worker patched for a single-page app`);

import { isLocalReview, serveReview } from './server/legal-review.mjs';
import account from './api/account.mjs';
import blackLight from './api/black-light.mjs';
import safariPage from './api/safari-page.mjs';
import safariMist from './api/safari-mist.mjs';
import { mistCatalog, foggedThumbnail } from './server/safari-mist.mjs';
import { wallpaperAssets } from './app/appearance.js';
import usernameSignup from './api/username-signup.mjs';
import tracerStatus from './api/tracer-status.mjs';
import http from 'node:http';
import { access, readFile } from 'node:fs/promises';
import { bundleApp, supabaseConfig } from './scripts/bundle-app.mjs';

const appRoot = new URL('./app/', import.meta.url);
const labRoot = new URL('./prototype/', import.meta.url);
const types = { '.pdf': 'application/pdf', '.wasm': 'application/wasm', '.tflite': 'application/octet-stream', '.mjs': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const fogged = new Map([...mistCatalog.values()].map(entry => [entry.path, entry.file]));
const appFiles = new Set([
  'privacy.html', 'user-agreement.html', 'legal.css', 'policy-links.css',
  ...fogged.keys(),
  'appearance.css', ...wallpaperAssets,
  'apple-touch-icon-120x120.png', 'apple-touch-icon-152x152.png', 'apple-touch-icon-167x167.png', 'apple-touch-icon.png',
  'manifest.webmanifest', 'assets/apple-touch-icon.png',
  'assets/icon-32.png', 'assets/icon-48.png', 'assets/icon-192.png', 'assets/icon-256.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'assets/icon-maskable-1024.png',
  'index.html', 'app.js', 'style.css', 'profile.css', 'artist-page.css', 'assets/logo.png', 'assets/giraffe-disco.gif', 'assets/giraffe-disco.png',
  'assets/disco-giraffe-0001.webp', 'assets/jungle-cover.jpg', 'assets/jungle-sample.jpg', 'assets/canopy-sample.jpg',
  'assets/collection-trails.svg', 'assets/art-studio.webp', 'assets/color-safari-photo-instructions.pdf',
  'assets/afghan-women.png', 'assets/afghan-women-thumb.webp',
  'assets/jungle-boundaries.png', 'assets/canopy-boundaries.png', 'assets/afghan-women-boundaries.png',
  'community.css', 'safari-mist.css', 'avatar-maker.css', 'coverage.css', 'how-to.css', 'welcome-tour.css', 'assets/disco-detective.png',
  'supplies.css', 'exchange-unlocks.css',
  'assets/supply-all.svg', 'assets/supply-new.svg', 'assets/supply-popular.svg',
  'assets/supply-autumn.svg', 'assets/supply-christmas.svg', 'assets/supply-neon.svg', 'assets/supply-paper.svg', 'assets/supply-previews.svg',
  'exchange.css', 'weekly-wheel.css', 'assets/royal-coin.svg', 'drawing-prices.css', 'assets/safari-tokens.svg',
  'create.css', 'assets/coming-soon-diner.png', 'assets/create-pencil.svg', 'assets/create-teleporter.svg', 'assets/create-bubble.svg',
  'age-tiers.js', 'assets/lion-safari-guide.png', 'assets/lion-age-pairs.png', 'assets/age-lion-pairs.svg', 'assets/age-easel.svg', 'assets/running-giraffe.svg', 'assets/blank-canvas.svg', 'stories.css',
  'assets/studio-palette.webp', 'assets/studio-pencil.webp', 'assets/studio-paint.webp', 'assets/studio-watercolor.webp',
  'studio-palettes.css', 'mixing-slab.css', 'full-screen.css', 'drawing-guides.css',
  'assets/jungle-reference.webp', 'assets/canopy-reference.webp',
  'assets/jungle-numbers.png', 'assets/canopy-numbers.png',
  'assets/studio-pen.webp', 'assets/studio-crayon.webp', 'assets/studio-eraser.webp',
]);
const labFiles = new Set(['index.html', 'app.js', 'style.css']);
const reviewOnly = process.argv.includes('--review-agreements');
const port = reviewOnly ? 5185 : 5173;
const hasDrafts = await access(new URL('./legal-review/v0.5/agreements.json', import.meta.url)).then(() => true, () => false);
const config = reviewOnly ? null : supabaseConfig();
const appBundle = await bundleApp(config, { localReview: hasDrafts });

http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (reviewOnly && pathname.startsWith('/api/')) return res.writeHead(404).end('Offline review');
  if (pathname === '/api/account') return account(req, res);
  if (pathname === '/api/black-light') return blackLight(req, res);
  if (pathname === '/api/safari-mist') return safariMist(req, res);
  if (pathname === '/api/safari-page') return safariPage(req, res);
  if (pathname === '/api/username-signup') return usernameSignup(req, res);
  if (pathname === '/api/tracer-status') return tracerStatus(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  if (pathname.startsWith('/legal-review/')) return serveReview(req, res, pathname);
  if (pathname === '/lab') { res.writeHead(302, { Location: '/lab/' }).end(); return; }
  const isLab = pathname.startsWith('/lab/');
  const policy = pathname === '/privacy' || pathname === '/user-agreement';
  const file = policy ? pathname.slice(1) + '.html' : isLab ? pathname.slice(5) || 'index.html' : pathname.slice(1) || 'index.html';
  if (!(isLab ? labFiles : appFiles).has(file)) { res.writeHead(404).end('Not found'); return; }
  try {
    let data = !isLab && file === 'app.js' ? appBundle
      : fogged.has(file) ? await foggedThumbnail(fogged.get(file))
      : await readFile(new URL(file, isLab ? labRoot : appRoot));
    if (hasDrafts && !isLab && file === 'index.html' && isLocalReview(req)) {
      data = data.toString().replace('</head>', '<link rel="stylesheet" href="/legal-review/reader.css" data-agreement-review></head>');
    }
    const connectSource = !isLab && config ? config.url : "";
    res.writeHead(200, {
      'Content-Type': types[file.slice(file.lastIndexOf('.'))],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${connectSource}; form-action 'none'; object-src 'none'; base-uri 'none'`,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(500).end('Unable to read page'); }
}).listen(port, reviewOnly ? '127.0.0.1' : '0.0.0.0', () => {
  console.log('Color Safari entrance: http://localhost:' + port);
  if (hasDrafts) console.log('Agreement review: http://localhost:' + port + '/legal-review/');
  if (!reviewOnly) console.log('Coloring lab: http://localhost:' + port + '/lab/');
});

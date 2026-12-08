import usernameSignup from './api/username-signup.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { bundleApp, supabaseConfig } from './scripts/bundle-app.mjs';

const appRoot = new URL('./app/', import.meta.url);
const labRoot = new URL('./prototype/', import.meta.url);
const types = { '.webmanifest': 'application/manifest+json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const appFiles = new Set([
  'apple-touch-icon-120x120.png', 'apple-touch-icon-152x152.png', 'apple-touch-icon-167x167.png', 'apple-touch-icon.png',
  'manifest.webmanifest', 'assets/apple-touch-icon.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png',
  'index.html', 'app.js', 'style.css', 'profile.css', 'assets/logo.png', 'assets/giraffe-disco.gif', 'assets/giraffe-disco.png',
  'assets/disco-giraffe-0001.webp', 'assets/jungle-cover.jpg', 'assets/jungle-sample.jpg', 'assets/canopy-sample.jpg',
  'assets/collection-trails.svg', 'assets/art-studio.webp',
  'assets/afghan-women.png', 'assets/afghan-women-thumb.webp',
  'assets/jungle-boundaries.png', 'assets/canopy-boundaries.png', 'assets/afghan-women-boundaries.png',
  'assets/age-easel.svg', 'assets/running-giraffe.svg',
  'assets/studio-palette.webp', 'assets/studio-pencil.webp', 'assets/studio-paint.webp', 'assets/studio-watercolor.webp',
  'studio-palettes.css', 'mixing-slab.css', 'full-screen.css', 'drawing-guides.css',
  'assets/jungle-reference.webp', 'assets/canopy-reference.webp',
  'assets/jungle-numbers.png', 'assets/canopy-numbers.png',
  'assets/studio-pen.webp', 'assets/studio-crayon.webp', 'assets/studio-eraser.webp',
]);
const labFiles = new Set(['index.html', 'app.js', 'style.css']);
const config = supabaseConfig();
const appBundle = await bundleApp(config);

http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname === '/api/username-signup') return usernameSignup(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  if (pathname === '/lab') { res.writeHead(302, { Location: '/lab/' }).end(); return; }
  const isLab = pathname.startsWith('/lab/');
  const file = isLab ? pathname.slice(5) || 'index.html' : pathname.slice(1) || 'index.html';
  if (!(isLab ? labFiles : appFiles).has(file)) { res.writeHead(404).end('Not found'); return; }
  try {
    const data = !isLab && file === 'app.js' ? appBundle : await readFile(new URL(file, isLab ? labRoot : appRoot));
    const connectSource = !isLab && config ? config.url : "";
    res.writeHead(200, {
      'Content-Type': types[file.slice(file.lastIndexOf('.'))],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${connectSource}; form-action 'none'; object-src 'none'; base-uri 'none'`,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(500).end('Unable to read page'); }
}).listen(5173, '0.0.0.0', () => console.log('Color Safari entrance: http://localhost:5173\nColoring lab: http://localhost:5173/lab/'));

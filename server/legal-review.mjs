import { readFile } from 'node:fs/promises';

// These files are intentionally outside app/ and the Vercel output. The dev
// server also serves LAN devices, so require a local connection and local Host.
const folder = new URL('../legal-review/', import.meta.url);
const assets = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['review.js', 'text/javascript'], ['preview.js', 'text/javascript'], ['reader.js', 'text/javascript'],
  ['review.css', 'text/css'], ['reader.css', 'text/css'],
  ['v0.5/agreements.json', 'application/json'],
  ...[
    'A-0.5', 'B-0.5', 'C-0.5',
    'color-safari-preliminary-user-agreements-v0.5-2026-12-09',
    'color-safari-bluebook-memo-user-agreements-v0.5-2026-12-09',
    'color-safari-legal-compliance-matrix-v0.5-2026-12-09',
  ].map(name => ['v0.5/' + name + '.pdf', 'application/pdf']),
]);

export function isLocalReview(req) {
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host ?? '');
}

export async function serveReview(req, res, pathname) {
  const name = pathname.slice('/legal-review/'.length) || 'index.html';
  if (!isLocalReview(req) || !assets.has(name)) return res.writeHead(404).end('Not found');
  try {
    const data = await readFile(new URL(name, folder));
    res.writeHead(200, {
      'Content-Type': assets.get(name),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404).end('Review file unavailable');
  }
}

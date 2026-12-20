import { mistCatalog, previewSpot } from '../server/safari-mist.mjs';

export default async function safariMist(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();
  const params = new URL(req.url, 'http://localhost').searchParams;
  const page = mistCatalog.get(params.get('key'));
  if (!page) return res.writeHead(404).end();
  const x = params.get('x'), y = params.get('y');
  const coordinate = /^(?:0|[1-9]\d{0,2}|1000)$/;
  if (!coordinate.test(x) || !coordinate.test(y)) return res.writeHead(400).end();
  try {
    const fragment = await previewSpot(page.file, Number(x) / 1000, Number(y) / 1000);
    return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(fragment);
  } catch {
    return res.writeHead(503).end();
  }
}

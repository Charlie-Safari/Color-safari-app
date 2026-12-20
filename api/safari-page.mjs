import { access, readFile } from 'node:fs/promises';
import { officialOfferPage } from '../app/coloring-pages.js';

// Only the official edition catalog can name a protected original.
export default async function safariPage(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = code => res.writeHead(code).end();
  if (req.method !== 'POST') return fail(405);
  const authorization = req.headers.authorization ?? '';
  if (!/^Bearer \S+$/.test(authorization)) return fail(401);
  const query = new URL(req.url, 'http://localhost').searchParams;
  const action = query.get('action');
  const index = query.get('page') ?? '';
  const owner = query.get('owner') ?? '';
  if (!/^(0|[1-9][0-9]{0,4})$/.test(index) || !/^[a-f0-9-]{36}$/i.test(owner)
      || !['status', 'rent', 'own', 'png', 'thumbnail'].includes(action)) return fail(400);
  const source = officialOfferPage(query.get('book'), Number(index));
  if (!source || source.free) return fail(404);
  const original = new URL('../server/safari-pages/' + source.page.slug + '.png', import.meta.url);
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const apikey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !apikey) return fail(503);
  try {
    await access(original);
    const image = action === 'png' || action === 'thumbnail';
    const reply = await fetch(url + '/rest/v1/rpc/safari_official_book_access', {
      method: 'POST',
      headers: { apikey, authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_owner: owner, p_key: source.key, p_action: image ? 'status' : action }),
      signal: AbortSignal.timeout(8000),
    });
    if (!reply.ok) return fail([401, 403].includes(reply.status) ? 403 : 503);
    const receipt = await reply.json();
    if (!image) return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(receipt));
    if (!['rented', 'owned'].includes(receipt.access)) return fail(403);
    if (action === 'thumbnail') {
      const thumb = new URL('../server/safari-pages/' + source.page.slug + '.webp', import.meta.url);
      const data = await readFile(thumb);
      return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(data);
    }
    const data = await readFile(original);
    return res.writeHead(200, { 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff' }).end(data);
  } catch (error) {
    return fail(error.code === 'ENOENT' ? 404 : 503);
  }
}

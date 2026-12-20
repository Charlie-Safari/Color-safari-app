import { access, readFile } from 'node:fs/promises';
import { blackLightPages, hasBlackLightAccess } from '../app/black-light-pages.mjs';

// Full-size originals stay outside the static site. Use the artist's own
// bearer token for every RPC, including repeat downloads and saved drafts.
export default async function blackLight(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = code => res.writeHead(code).end();
  if (req.method !== 'POST') return fail(405);
  const authorization = req.headers.authorization;
  if (!/^Bearer \S+$/.test(authorization || '')) return fail(401);
  const params = new URL(req.url, 'http://localhost').searchParams;
  const id = params.get('id');
  const action = params.get('action');
  const owner = params.get('owner');
  if (!blackLightPages.some(page => page.id === id) || !['png', 'pdf', 'thumbnail', 'unlock', 'own'].includes(action) || !owner) return fail(400);
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const apikey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !apikey) return fail(503);
  const file = ext => new URL('../server/black-light/' + id + '.' + ext, import.meta.url);
  const buying = action === 'unlock' || action === 'own';
  try {
    if (buying) await Promise.all([access(file('png')), access(file('pdf'))]);
    const rpc = action === 'own' ? 'safari_buy_black_light' :
      action === 'unlock' ? 'safari_unlock_black_light' : 'safari_black_light_access';
    const result = await fetch(url + '/rest/v1/rpc/' + rpc, {
      method: 'POST', headers: { apikey, authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_owner: owner, ...(buying && { p_page: id }) }),
    });
    if (!result.ok) return fail([401, 403].includes(result.status) ? 403 : 503);
    const data = await result.json();
    if (buying) return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
    if (!Object.hasOwn(data, id) || !hasBlackLightAccess(data[id])) return fail(403);
    if (action === 'thumbnail') {
      const data = await readFile(file('webp'));
      return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(data);
    }
    const buffer = await readFile(file(action));
    return res.writeHead(200, { 'Content-Type': action === 'png' ? 'image/png' : 'application/pdf',
      'Content-Disposition': 'attachment; filename="' + id + '.' + action + '"' }).end(buffer);
  } catch {
    return fail(503);
  }
}

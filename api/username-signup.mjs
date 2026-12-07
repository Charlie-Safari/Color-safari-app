import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { createClient } from '@supabase/supabase-js';
import { normalizeUsername, usernameEmail } from '../app/username-identity.js';

const maxBytes = 2048;
const tiers = new Set(['kinder', 'explorer', 'adventurer', 'seeker']);
const fields = new Set(['username', 'password', 'color', 'tier']);

function reply(res, status, code) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(code ? { code } : {}));
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > maxBytes) return null;
  // Vercel may have parsed JSON already. The local Node server provides a stream.
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    return Buffer.byteLength(raw) <= maxBytes ? JSON.parse(raw) : null;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += Buffer.byteLength(chunk);
    if (size > maxBytes) return null;
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function requestBucket(req, secret) {
  // Vercel supplies the original client address. The local server ignores all forwarding headers.
  const ip = process.env.VERCEL === '1' ? req.headers['x-vercel-forwarded-for'] : req.socket?.remoteAddress;
  if (typeof ip !== 'string' || !isIP(ip)) return null;
  const canonical = isIP(ip) === 6 ? new URL('http://[' + ip + ']').hostname : ip;
  const hour = Math.floor(Date.now() / 3600000);
  // Store a rotating shared counter slot, with no IP address or persistent client identifier.
  return createHmac('sha256', secret).update('safari-signup/' + hour + '/' + canonical).digest().readUIntBE(0, 4) % 1048576;
}

export default async function usernameSignup(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, 'invalid_request');
  }
  if ((req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply(res, 415, 'invalid_request');
  }
  let input;
  try {
    input = await readBody(req);
  } catch {
    return reply(res, 400, 'invalid_request');
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !fields.has(key))) return reply(res, 400, 'invalid_request');
  let display;
  try {
    ({ display } = normalizeUsername(input.username));
  } catch {
    return reply(res, 400, 'invalid_username');
  }
  if (typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128) {
    return reply(res, 400, 'weak_password');
  }
  if (typeof input.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(input.color) || !tiers.has(input.tier)) {
    return reply(res, 400, 'invalid_request');
  }

  try {
    const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
    const secret = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url ?? '') || !secret) return reply(res, 503, 'unavailable');
    const bucket = requestBucket(req, secret);
    if (bucket === null) return reply(res, 503, 'unavailable');
    const admin = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (resource, init) => fetch(resource, { ...init, signal: AbortSignal.timeout(10000) }) },
    });
    const quota = await admin.rpc('safari_consume_signup', { p_bucket: bucket });
    if (quota.error || typeof quota.data !== 'boolean') return reply(res, 503, 'unavailable');
    if (!quota.data) return reply(res, 429, 'rate_limit');
    const alias = await usernameEmail(display);
    const { data, error } = await admin.auth.admin.createUser({
      email: alias,
      password: input.password,
      email_confirm: true,
      app_metadata: { safari_username_alias: alias },
      user_metadata: { username: display, username_color: input.color.toLowerCase(), signup_age_tier: input.tier },
    });
    if (error?.code === 'email_exists' || error?.code === 'user_already_exists') return reply(res, 409, 'username_taken');
    if (error?.code === 'weak_password') return reply(res, 400, 'weak_password');
    if (error?.status === 429) return reply(res, 429, 'rate_limit');
    if (error || !data?.user?.id) return reply(res, 503, 'unavailable');
    return reply(res, 201);
  } catch {
    return reply(res, 503, 'unavailable');
  }
}

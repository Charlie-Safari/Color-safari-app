import { isTeenOrAdultTier } from '../app/age-tiers.js';
import { createClient } from '@supabase/supabase-js';

// Verify the account with Auth. Protected app metadata takes precedence.
// Earlier accounts only have a self-declared user metadata band, which they can edit.
const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(10000) }) },
};
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function reply(res, open) {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ open }));
}

export function makeTracerStatus(env = process.env, clientFactory = createClient) {
  return async function tracerStatus(req, res) {
    // No body is expected or consumed. This endpoint never receives an image.
    if (req.method !== 'GET' || req.headers['transfer-encoding'] ||
        (req.headers['content-length'] && req.headers['content-length'] !== '0')) return reply(res, false);
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const url = env.SUPABASE_URL?.trim().replace(/\/$/, '');
    const secret = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!token || !secret ||
        !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url ?? '')) return reply(res, false);
    try {
      const client = clientFactory(url, secret, options);
      const { data, error } = await client.auth.getUser(token);
      const user = data?.user;
      return reply(res, !error && uuid.test(user?.id ?? '') && user.is_anonymous !== true &&
        isTeenOrAdultTier(user.app_metadata?.signup_age_tier ?? user.user_metadata?.signup_age_tier));
    } catch {
      return reply(res, false);
    }
  };
}

export default function tracerStatus(req, res) {
  return makeTracerStatus()(req, res);
}

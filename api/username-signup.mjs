import { readBody, requestBucket } from '../server/account-request.mjs';
import { createClient } from '@supabase/supabase-js';
import { normalizeUsername, usernameEmail } from '../app/username-identity.js';
import { isChildTier, isTeenOrAdultTier } from '../app/age-tiers.js';

const fields = new Set(['username', 'password', 'color', 'tier', 'exitCode']);

function reply(res, status, code) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(code ? { code } : {}));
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
  if (typeof input.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(input.color) ||
      !(isChildTier(input.tier) || isTeenOrAdultTier(input.tier))) {
    return reply(res, 400, 'invalid_request');
  }

  const wantsExitCode = Object.hasOwn(input, 'exitCode');
  if (wantsExitCode && (!isChildTier(input.tier) ||
      typeof input.exitCode !== 'string' || input.exitCode.length !== 3 || /[^0-9]/.test(input.exitCode))) {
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
    const metadata = { safari_username_alias: alias, signup_age_tier: input.tier };
    if (wantsExitCode) {
      const prep = await admin.rpc('safari_prepare_exit_code', { p_alias: alias, p_code: input.exitCode });
      if (prep.error || typeof prep.data !== 'string' ||
          !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(prep.data)) {
        return reply(res, 503, 'unavailable');
      }
      metadata.safari_exit_setup = prep.data;
    }
    const { data, error } = await admin.auth.admin.createUser({
      email: alias,
      password: input.password,
      email_confirm: true,
      app_metadata: metadata,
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

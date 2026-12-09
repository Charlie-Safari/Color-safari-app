import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { usernameEmail } from '../app/username-identity.js';
import { readBody, requestBucket } from '../server/account-request.mjs';

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (resource, init) => fetch(resource, { ...init, signal: AbortSignal.timeout(10000) }) },
};
const digest = code => createHash('sha256').update(code).digest('hex');

function reply(res, status, code, body = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(code ? { code } : body));
}

function passwordResult(res, result) {
  if (result.error?.code === 'weak_password' || result.error?.code === 'same_password') {
    return reply(res, 400, 'weak_password');
  }
  if (result.error || !result.data?.user) return reply(res, 503, 'unavailable');
  return reply(res, 200);
}

async function recover(req, res, admin, secret, input) {
  const code = typeof input.recoveryCode === 'string' ? input.recoveryCode.toLowerCase().replace(/[\s-]/g, '') : '';
  if (!/^[a-f0-9]{32}$/.test(code)) return reply(res, 400, 'invalid_code');
  let alias;
  try { alias = await usernameEmail(input.username); }
  catch { return reply(res, 400, 'invalid_code'); }
  const bucket = requestBucket(req, secret, 'recovery');
  if (bucket === null) return reply(res, 503, 'unavailable');
  const quota = await admin.rpc('safari_consume_signup', { p_bucket: bucket });
  if (quota.error || typeof quota.data !== 'boolean') return reply(res, 503, 'unavailable');
  if (!quota.data) return reply(res, 429, 'rate_limit');
  const claim = await admin.rpc('safari_claim_recovery', { p_alias: alias, p_digest: digest(code) });
  if (claim.error) return reply(res, 503, 'unavailable');
  if (!claim.data) return reply(res, 400, 'invalid_code');
  // Only the matching account returned by the private claim can be updated.
  const updated = await admin.auth.admin.updateUserById(claim.data, { password: input.newPassword });
  return passwordResult(res, updated);
}

export default async function account(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, 'invalid_request');
  }
  if ((req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply(res, 415, 'invalid_request');
  }
  let input;
  try { input = await readBody(req); }
  catch { return reply(res, 400, 'invalid_request'); }
  const action = input?.action;
  if (!['recover', 'change', 'issue', 'delete'].includes(action)) return reply(res, 400, 'invalid_request');
  if ((action === 'recover' || action === 'change') &&
      (typeof input.newPassword !== 'string' || input.newPassword.length < 8 || input.newPassword.length > 128)) {
    return reply(res, 400, 'weak_password');
  }
  if (action === 'delete' && input.confirmDelete !== true) return reply(res, 400, 'invalid_request');
  try {
    const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
    const secret = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const publishable = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url ?? '') || !secret || !publishable) {
      return reply(res, 503, 'unavailable');
    }
    const admin = createClient(url, secret, clientOptions);
    if (action === 'recover') return await recover(req, res, admin, secret, input);

    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (!token || typeof input.password !== 'string' || !input.password || input.password.length > 256) {
      return reply(res, 401, 'reauthenticate');
    }
    const { data, error } = await admin.auth.getUser(token);
    const user = data?.user;
    if (error || !user?.id || !user.email) return reply(res, 401, 'reauthenticate');
    // Check the password in an isolated client. Never replace the admin session.
    const { auth } = createClient(url, publishable, clientOptions);
    const verified = await auth.signInWithPassword({ email: user.email, password: input.password });
    if (verified.error?.status === 429) return reply(res, 429, 'rate_limit');
    if (verified.error || !verified.data?.session) return reply(res, 401, 'reauthenticate');
    try {
      if (verified.data.user?.id !== user.id) return reply(res, 401, 'reauthenticate');
      if (action === 'change') {
        return passwordResult(res, await auth.updateUser({ password: input.newPassword }));
      }
      if (action === 'delete') {
        const deleted = await admin.auth.admin.deleteUser(user.id);
        if (deleted.error || deleted.data?.user?.id !== user.id) return reply(res, 503, 'unavailable');
        return reply(res, 200);
      }
      if (!user.email.endsWith('@accounts.colorsafari.invalid') || user.app_metadata?.safari_username_alias !== user.email) {
        return reply(res, 400, 'invalid_request');
      }
      const code = randomBytes(16).toString('hex');
      const stored = await admin.rpc('safari_set_recovery', { p_owner: user.id, p_digest: digest(code) });
      if (stored.error || stored.data !== true) return reply(res, 503, 'unavailable');
      return reply(res, 200, null, { recoveryCode: code.match(/.{4}/g).join('-') });
    } finally {
      await auth.signOut({ scope: 'local' }).catch(() => {});
    }
  } catch {
    if (!res.headersSent) return reply(res, 503, 'unavailable');
  }
}

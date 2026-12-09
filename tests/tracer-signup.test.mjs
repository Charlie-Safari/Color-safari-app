import { test } from 'node:test';
import assert from 'node:assert/strict';
import signup from '../api/username-signup.mjs';

test('signup stores declared age band in protected app metadata for later gate checks', async () => {
  const original = { fetch: globalThis.fetch, url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY, vercel: process.env.VERCEL };
  process.env.SUPABASE_URL='https://test.supabase.co'; process.env.SUPABASE_SECRET_KEY='test-secret'; delete process.env.VERCEL;
  let body;
  globalThis.fetch = async (resource, init) => {
    const url = String(resource);
    if (url.includes('/rest/v1/rpc/safari_consume_signup')) return new Response('true', { status:200, headers:{'content-type':'application/json'} });
    if (url.endsWith('/auth/v1/admin/users')) {
      body=JSON.parse(init.body);
      return new Response(JSON.stringify({id:'12345678-1234-4234-8234-123456789012', email:body.email}), {status:200,headers:{'content-type':'application/json'}});
    }
    throw new Error('Unexpected network');
  };
  try {
    let status, result;
    await signup({method:'POST',headers:{'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'},body:{username:'sample',password:'password123',color:'#ff0000',tier:'adventurer'}},
      {writeHead(s){status=s},end(s){result=JSON.parse(s)}});
    assert.equal(status,201,JSON.stringify(result));
    assert.equal(body.app_metadata.signup_age_tier,'adventurer');
    assert.equal(body.user_metadata.signup_age_tier,'adventurer');
    assert.ok(body.app_metadata.safari_username_alias.endsWith('@accounts.colorsafari.invalid'));
  } finally {
    globalThis.fetch=original.fetch;
    for (const [key,val] of [['SUPABASE_URL',original.url],['SUPABASE_SECRET_KEY',original.key],['VERCEL',original.vercel]]) {if(val===undefined)delete process.env[key]; else process.env[key]=val;}
  }
});

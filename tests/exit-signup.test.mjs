import { test } from 'node:test';
import assert from 'node:assert/strict';
import signup from '../api/username-signup.mjs';

const ticket = '27ea9d91-9ca8-40fc-b525-3a15d93a9eb4';
const valid = { username: 'Meadow', password: 'coloring123', color: '#ff0000', tier: 'explorer' };

function mockSignup(t) {
  const savedEnv = Object.fromEntries(['SUPABASE_URL','SUPABASE_SECRET_KEY','VERCEL'].map(key => [key,process.env[key]]));
  process.env.SUPABASE_URL = 'https://exitsettingstest.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'test-secret';
  delete process.env.VERCEL;
  t.after(() => {
    for (const [key,value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const backend = { preparation: ticket, prepareStatus: 200, quota: true, calls: [] };
  t.mock.method(globalThis,'fetch',async (resource,init) => {
    const route = new URL(resource).pathname;
    const body = JSON.parse(init.body);
    backend.calls.push({route, body});
    if (route === '/rest/v1/rpc/safari_consume_signup') return Response.json(backend.quota);
    if (route === '/rest/v1/rpc/safari_prepare_exit_code') return Response.json(backend.preparation,{status:backend.prepareStatus});
    if (route === '/auth/v1/admin/users') return Response.json({id:'7ec357eb-ca9b-49e3-995d-f52813828680', email:body.email});
    throw new Error('Unexpected request to ' + route);
  });
  return {
    backend,
    async run(input) {
      backend.calls.length = 0;
      const result = {};
      await signup({
        method:'POST',headers:{'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'},body:input,
      },{
        writeHead(status,headers) { result.status=status; result.headers=headers; },
        end(body) { result.body=JSON.parse(body); },
      });
      return result;
    },
  };
}

test('declining signup enrollment leaves all five tiers on their ordinary account creation path',async t => {
  const {backend,run} = mockSignup(t);
  for (const tier of ['kinder','explorer','adventurer','seeker','guide']) {
    assert.equal((await run({...valid,tier})).status,201);
    assert.deepEqual(backend.calls.map(c=>c.route),['/rest/v1/rpc/safari_consume_signup','/auth/v1/admin/users']);
    assert.equal(backend.calls[1].body.app_metadata.signup_age_tier,tier);
    assert.equal(backend.calls[1].body.user_metadata.signup_age_tier,tier);
    assert.equal(Object.hasOwn(backend.calls[1].body.app_metadata,'safari_exit_setup'),false);
  }
});

test('child signup gives Auth only an opaque exit setup ticket',async t => {
  const {backend,run} = mockSignup(t);
  for (const [tier,exitCode] of [['kinder','007'],['explorer','111']]) {
    const result = await run({...valid,tier,exitCode});
    assert.equal(result.status,201);
    assert.deepEqual(result.body,{});
    assert.equal(result.headers['Cache-Control'],'no-store');
    assert.deepEqual(backend.calls.map(c=>c.route),[
      '/rest/v1/rpc/safari_consume_signup','/rest/v1/rpc/safari_prepare_exit_code','/auth/v1/admin/users',
    ]);
    const account = backend.calls[2].body;
    assert.deepEqual(backend.calls[1].body,{p_alias:account.email,p_code:exitCode});
    assert.deepEqual(account.app_metadata,{safari_username_alias:account.email,signup_age_tier:tier,safari_exit_setup:ticket});
    assert.deepEqual(account.user_metadata,{username:valid.username,username_color:valid.color,signup_age_tier:tier});
  }
});

test('malformed codes and older-tier opt-ins are rejected before touching account services',async t => {
  const {backend,run} = mockSignup(t);
  for (const input of [
    ...['','12','1234','12x','１２３','123\n',123,null].map(exitCode=>({...valid,exitCode})),
    ...['adventurer','seeker','guide'].map(tier=>({...valid,tier,exitCode:'123'})),
  ]) {
    assert.equal((await run(input)).status,400);
    assert.deepEqual(backend.calls,[]);
  }
});

test('signup fails closed if enrollment is unavailable or returns an unusable ticket',async t => {
  const {backend,run} = mockSignup(t);
  for (const [prepareStatus,preparation] of [[400,{code:'PGRST202'}],[200,null],[200,'not-a-uuid']]) {
    Object.assign(backend,{prepareStatus,preparation});
    const result = await run({...valid,exitCode:'007'});
    assert.equal(result.status,503);
    assert.deepEqual(result.body,{code:'unavailable'});
    assert.deepEqual(backend.calls.map(c=>c.route),['/rest/v1/rpc/safari_consume_signup','/rest/v1/rpc/safari_prepare_exit_code']);
  }
  backend.quota=false;
  assert.equal((await run({...valid,exitCode:'007'})).status,429);
  assert.deepEqual(backend.calls.map(c=>c.route),['/rest/v1/rpc/safari_consume_signup']);
});

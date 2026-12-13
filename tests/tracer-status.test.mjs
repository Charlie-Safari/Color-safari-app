import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeTracerStatus } from '../api/tracer-status.mjs';
const id = '12345678-1234-4234-8234-123456789012';
const base = { SUPABASE_URL:'https://test.supabase.co', SUPABASE_SECRET_KEY:'secret' };
const adult = { id, is_anonymous:false, app_metadata:{ signup_age_tier:'seeker' } };
async function run({env=base,user=adult,method='GET',auth='Bearer valid-token',headers={},fail=false}={}) {
  let called = 0;
  const clientFactory = () => ({ auth:{getUser: async token => { called++; assert.equal(token,'valid-token'); if(fail)throw Error(); return {data:{user},error:null}; }} });
  let status, result, responseHeaders;
  const res = { writeHead(s,h){status=s;responseHeaders=h}, end(json){result=JSON.parse(json)} };
  await makeTracerStatus(env,clientFactory)({method,headers:{authorization:auth,...headers}},res);
  assert.equal(status,200);assert.equal(responseHeaders['Cache-Control'],'no-store');
  return {open:result.open,called};
}
test('allows authenticated accounts with declared age bands of 13+ and prioritizes protected bands', async()=>{
  assert.equal((await run()).open,true);
  for(const tier of ['adventurer','seeker','guide'])
    assert.equal((await run({user:{...adult,app_metadata:{signup_age_tier:tier}}})).open,true);
  for(const tier of ['kinder','explorer'])
    assert.equal((await run({user:{...adult,app_metadata:{signup_age_tier:tier},user_metadata:{signup_age_tier:'seeker'}}})).open,false);
  assert.equal((await run({user:{...adult,app_metadata:{},user_metadata:{signup_age_tier:'adventurer'}}})).open,true);
  assert.equal((await run({user:{...adult,app_metadata:{},user_metadata:{signup_age_tier:'seeker'}}})).open,true);
  assert.equal((await run({user:{...adult,app_metadata:{},user_metadata:{signup_age_tier:'explorer'}}})).open,false);
  assert.equal((await run({user:{...adult,app_metadata:{},user_metadata:{}}})).open,false);
  assert.equal((await run({user:{...adult,is_anonymous:true}})).open,false);
  assert.equal((await run({user:{...adult,id:'not-a-uuid'}})).open,false);
  assert.equal((await run({user:null})).open,false);
});
test('closed on missing configuration or auth failures', async()=>{
  for(const key of ['SUPABASE_URL','SUPABASE_SECRET_KEY']) {
    const env={...base};delete env[key];assert.deepEqual(await run({env}),{open:false,called:0});
  }
  assert.equal((await run({auth:''})).open,false);
  assert.equal((await run({fail:true})).open,false);
});
test('rejects upload methods and requests with a body before contacting Auth', async()=>{
  for(const request of [{method:'POST'}, {headers:{'content-length':'100'}}, {headers:{'transfer-encoding':'chunked'}}]) {
    assert.deepEqual(await run(request),{open:false,called:0});
  }
});

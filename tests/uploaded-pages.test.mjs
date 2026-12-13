import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudArtwork } from '../app/cloud-artwork.js';

const user = '12345678-1234-4123-8123-123456789012';
const page = '98765432-1234-4123-8123-123456789012';
const image = 'data:image/png;base64,iVBORw0KGgo1234567890';
const jpeg = 'data:image/jpeg;base64,/9j/1234567890';
globalThis.Image = class { naturalWidth=100; naturalHeight=200; async decode() {} };
globalThis.document = { createElement() { return {getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: () => jpeg }; } };
function mock() {
  const calls = [];
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: user } } } }) },
    rpc: async (name, args) => { calls.push([name, args]); return { data: [{id:page,page:0,updated:123,revision:1}] }; },
    from: name => ({ select: fields => ({ eq: (key,value) => ({ eq: (key2,value2) => ({
      single: async () => { calls.push([name,fields,key,value,key2,value2]); return { data: {image,width:100,height:200} }; }
    }) }) }) }),
  };
  return { cloud: createCloudArtwork(client), calls };
}
const draft = {id:page,kind:'draft',bookId:'uploaded-'+page,page:0,art:image,coverage:0,drawing:{ink:image,fills:image}};
test('uploads source and first draft in one owner-bound request, then reopens only that owner’s source', async () => {
  const {cloud,calls} = mock(); const owner = 'supabase:' + user;
  const result = await cloud.saveUploadedPage(owner,{id:page,image,width:100,height:200,colorableTemplate:true},draft);
  assert.equal(calls[0][0],'safari_add_uploaded_page');
  assert.equal(calls[0][1].p_owner,user);
  assert.equal(calls[0][1].p_item.bookId,'uploaded-'+page);
  assert.equal(calls[0][1].p_item.id,page);
  assert.equal(calls[0][1].p_item.colorableTemplate,true);
  assert.equal(result[0].revision,1);
  const reopened = await cloud.getUploadedPage(owner,'uploaded-' + page);
  assert.equal(reopened.image,image);
  assert.deepEqual(calls[1].slice(0,4),['safari_uploaded_pages','image,width,height,colorable_template,color_this_post','owner_id',user]);
  await assert.rejects(() => cloud.getUploadedPage('supabase:another','uploaded-' + page));
  await assert.rejects(() => cloud.getUploadedPage(owner,'uploaded-not-a-uuid'));
});
test('rejects unsupported and oversized upload data', async () => {
  const {cloud} = mock(); const owner = 'supabase:' + user;
  await assert.rejects(() => cloud.saveUploadedPage(owner,{id:page,image:'data:image/svg+xml,bad',width:1,height:1},draft));
  await assert.rejects(() => cloud.saveUploadedPage(owner,{id:page,image:image+'x'.repeat(8*1024*1024),width:1,height:1},draft));
});

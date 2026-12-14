import test from 'node:test';
import assert from 'node:assert/strict';
import {createMedia} from '../supabase/functions/plog/storage.mjs';

test('the private bucket is initialized once and media reads support range requests',async()=>{
  const requests=[];
  const fake=async (url,options)=>{
    const req=new Request(url,options);
    requests.push(req);
    assert.equal(req.headers.get('apikey'),'local-test-secret');
    assert.equal(req.headers.get('authorization'),null);
    if(req.url.endsWith('/bucket/canniie-plog'))return Response.json({error:'missing'},{status:404});
    if(req.headers.has('Range'))return new Response('ftyp',{status:206});
    return Response.json({});
  };
  const media=createMedia('https://example.test','local-test-secret',fake);
  await media.put('id/thumb',new Blob(['fake']),'image/jpeg');
  await media.put('id/clip',new Blob(['....ftyp']),'video/mp4');
  assert.equal(requests.length,4);
  assert.equal((await requests[1].json()).public,false);
  assert.equal(requests[2].headers.get('content-type'),'image/jpeg');
  assert.equal(requests[3].headers.get('content-type'),'video/mp4');
  const part=await media.fetch('id/clip','GET','bytes=4-7');
  assert.equal(part.status,206);
  assert.equal(await part.text(),'ftyp');
  assert.equal(requests[4].url,'https://example.test/storage/v1/object/authenticated/canniie-plog/id/clip');
  await media.remove(['id/thumb','id/clip']);
  assert.equal(requests[5].method,'DELETE');
  assert.deepEqual((await requests[5].json()).prefixes,['id/thumb','id/clip']);
});

test('the storage adapter stops on a failure and rejects a missing server credential',async()=>{
  let calls=0;
  const denied=async()=>{calls++;return new Response(null,{status:403})};
  const media=createMedia('https://example.test','local-test-secret',denied);
  await assert.rejects(media.put('id/thumb',new Blob(['test']),'image/jpeg'),/Bucket lookup failed/);
  assert.equal(calls,1);
  const noKey=createMedia('https://example.test',undefined,denied);
  assert.throws(()=>noKey.fetch('id/image','GET'),/Missing server/);
  assert.equal(calls,1);
});

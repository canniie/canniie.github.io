import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {servePlog} from '../supabase/functions/plog/app.mjs';
import {fixture,hash} from './database.mjs';

const owner=randomBytes(32).toString('hex'),guest=randomBytes(32).toString('hex');
const {env,objects,db}=await fixture(owner,guest);
after(()=>db.close());
test('production route and access to private data',async()=>{
  const res=await servePlog(new Request('https://test.test/plog/v1/health'),env);
  assert.equal(res.status,200);
  assert.equal((await res.json()).ready,true);
  await db.exec('set role anon');
  try{await assert.rejects(()=>db.query('select digest from plog.verifiers'),/permission denied/)}
  finally{await db.exec('reset role')}
});
const get=(p,headers={})=>servePlog(new Request('https://test.test/functions/v1/plog/v1/'+p,{headers}),env);
const post=(p,key,f,origin='https://canniie.github.io')=>servePlog(new Request('https://test.test/functions/v1/plog/v1/'+p,{method:'POST',body:f,headers:{Origin:origin,'X-Plog-Key':key}}),env);
const list=async()=>(await (await get('posts')).json()).posts;
const form=()=>{
  const f=new FormData();f.set('thumb',new Blob([new Uint8Array([255,216,255,0])]),'t.jpg');
  f.set('image',new Blob(['GIF89a...']),'pic.gif');return f;
};
test('a stalled upload can be checked and retried without duplicate or overwritten files',async()=>{
  const ticket=randomBytes(32).toString('hex');
  const receipt=(space,t=ticket)=>servePlog(new Request('https://test.test/plog/v1/receipt',{
    method:'POST',headers:{Origin:'https://canniie.github.io'},body:JSON.stringify({space,ticket:t})
  }),env);
  assert.equal((await receipt('guest','bad')).status,400);
  assert.equal((await (await receipt('guest')).json()).post,null);
  const send=async(title,key=guest)=>{
    const f=form();f.set('ticket',ticket);f.set('title',title);
    return post('guest',key,f);
  };
  const [a,b]=await Promise.all([send('First'),send('First')]);
  const item=await a.json();
  assert.equal(a.status,201);assert.equal(b.status,201);
  assert.deepEqual(await b.json(),item);
  assert.equal((await send('Wrong role',owner)).status,403);
  assert.deepEqual(await (await send('Second')).json(),item);
  assert.equal((await list()).length,1);
  assert.equal(objects.size,2);
  assert.deepEqual((await (await receipt('guest')).json()).post,item);
  assert.equal((await (await receipt('owner')).json()).post,null);
  assert.equal(JSON.stringify(await list()).includes(ticket),false);
  await post('remove/'+item.id,owner);
  assert.equal((await (await receipt('guest')).json()).post,null);
  assert.equal(objects.size,0);
});
test('a failed storage write rolls back the ticket and permits a fresh attempt',async()=>{
  const ticket=randomBytes(32).toString('hex');
  const send=()=>{const f=form();f.set('ticket',ticket);return post('owner',owner,f)};
  const put=env.media.put;
  env.media.put=async (k,...args)=>{if(k.endsWith('/image'))throw Error('storage');await put(k,...args)};
  try{assert.equal((await send()).status,503)}finally{env.media.put=put}
  assert.equal(objects.size,0);
  const r=await send();assert.equal(r.status,201);
  await post('remove/'+(await r.json()).id,owner);
});
test('separate credentials, role confinement, format checks and owner removal',async()=>{
  assert.equal((await post('owner',guest,form())).status,403);
  assert.equal((await post('guest',owner,form())).status,403);
  assert.equal((await post('owner',owner,form(),'https://example.org')).status,403);
  const invalid=form();invalid.set('image',new Blob(['<svg/>']),'img.png');
  assert.equal((await post('guest',guest,invalid)).status,415);
  const f=form();f.set('space','owner');f.set('byline','Jay');
  const saved=await post('guest',guest,f);
  assert.equal(saved.status,201);
  const post1=await saved.json();
  assert.equal(post1.space,'guest');assert.equal(post1.kind,'gif');
  assert.equal((await list()).length,1);
  assert.equal((await post('remove/'+post1.id,guest)).status,403);
  assert.equal((await post('remove/'+post1.id,owner)).status,200);
  assert.equal(objects.size,0);
});
test('paired motion, seeking, and deletion of both files',async()=>{
  const f=form();f.set('clip',new Blob(['....ftypisom12345']),'clip.mp4');
  const r=await post('owner',owner,f);assert.equal(r.status,201);
  const {id,kind}=await r.json();assert.equal(kind,'live');
  const path='media/'+id+'/clip';
  const seek=await get(path,{Range:'bytes=4-7'});assert.equal(seek.status,206);
  assert.equal(await seek.text(),'ftyp');assert.equal(seek.headers.get('Content-Type'),'video/mp4');
  assert.equal((await get(path,{Range:'bytes=100-'})).status,416);
  await post('remove/'+id,owner);assert.equal(objects.size,0);assert.equal((await list()).length,0);
});

const a=randomBytes(32).toString('hex'),b=randomBytes(32).toString('hex');
const headers=visitor=>({'X-Plog-Visitor':visitor});
async function action(path,visitor,data,key=''){
  return servePlog(new Request('https://test.test/functions/v1/plog/v1/'+path,{method:'POST',headers:{
    ...headers(visitor),'X-Forwarded-For':'tests','Origin':'https://canniie.github.io',
    'Content-Type':'application/json','X-Plog-Key':key
  },body:JSON.stringify(data)}),env);
}
test('public hearts are independent, idempotent and removable',async()=>{
  const heart=(person,liked)=>action('hearts/portrait',person,{liked}).then(r=>r.json());
  assert.equal((await heart(a,true)).stats.hearts,1);
  assert.equal((await heart(a,true)).stats.hearts,1);
  assert.equal((await heart(b,true)).stats.hearts,2);
  assert.equal((await heart(a,false)).stats.hearts,1);
  const read=async v=>(await (await get('posts',headers(v))).json()).counts.find(row=>row.post==='portrait');
  assert.equal((await read(a)).liked,0);
  assert.equal((await read(b)).liked,1);
  assert.equal((await heart(b,false)).stats.hearts,0);
  assert.equal((await action('hearts/other',a,{liked:true})).status,404);
  assert.equal((await action('hearts/local-0',b,{liked:7})).status,400);
});
test('mobile reads and hearts need no custom headers and share existing visitor state',async()=>{
  const simple=(path,body,origin='https://canniie.github.io')=>servePlog(
    new Request('https://test.test/functions/v1/plog/v1/'+path,{method:'POST',headers:{Origin:origin},body:JSON.stringify(body)}),env);
  const like={visitor:a,liked:true};
  const path='hearts/local-6';
  assert.equal((await simple(path,like,'https://example.org')).status,403);
  assert.equal((await simple(path,{liked:true})).status,400);
  assert.equal((await simple(path,{visitor:a,liked:'false'})).status,400);
  assert.equal((await simple(path,{...like,extra:'x'.repeat(4096)})).status,413);
  assert.equal((await simple('comments/local-6',{visitor:a,role:'owner',message:'Bad'})).status,400);
  assert.equal((await simple('comments/local-6/1/remove',{visitor:a,read:true})).status,400);
  const saved=await simple(path,like);
  assert.equal(saved.status,200);
  assert.equal((await saved.json()).stats.hearts,1);
  assert.equal((await (await simple(path,like)).json()).stats.hearts,1);
  const summary=await (await simple('posts',{visitor:a})).json();
  assert.equal(summary.counts.find(c=>c.post==='local-6').liked,1);
  const thread=await (await simple('comments/local-6',{visitor:b,read:true})).json();
  assert.equal(thread.stats.hearts,1);
  assert.equal(thread.stats.liked,0);
  assert.equal(thread.stats.comments,0);
  assert.equal((await (await get('comments/local-6',headers(a))).json()).stats.liked,1);
  assert.equal((await (await simple(path,{visitor:a,liked:false})).json()).stats.hearts,0);
});
test('both passwords, private visitor identity and separate conversations',async()=>{
  const send=(v,role,key,message='Hi')=>action('comments/local-0',v,{role,message},key);
  assert.equal((await send(a,'guest','')).status,403);
  assert.equal((await send(b,'owner',guest)).status,403);
  assert.equal((await send(a,'guest',owner)).status,403);
  assert.equal((await send(a,'guest',guest,'  ')).status,400);
  const row=await (await send(a,'guest',guest,'嗨 🌙')).json();
  assert.equal(row.item.mine,true);assert.equal(row.item.message,'嗨 🌙');
  await send(b,'guest',guest);
  await send(b,'owner',owner);
  const read=async v=>await (await get('comments/local-0',headers(v))).json();
  const r=await read(a),s=await read(b);
  assert.equal(r.stats.comments,3);
  assert.deepEqual(r.items.map(i=>i.mine),[true,false,false]);
  assert.deepEqual(s.items.map(i=>i.mine),[false,true,true]);
  assert.equal(r.items[0].badge,s.items[0].badge);
  assert.equal(r.items[2].badge,null);
  assert(!JSON.stringify(r).includes(a)&&!JSON.stringify(r).includes(hash('plog-reader-v1:'+a)));
  assert.equal((await (await get('comments/local-1',headers(b))).json()).stats.comments,0);
  const path='comments/local-0/'+row.item.id+'/remove';
  assert.equal((await action(path,b,{role:'guest'},guest)).status,403);
  assert.equal((await action(path,a,{role:'guest'},guest)).status,200);
  assert.equal((await action('comments/local-0/'+r.items[1].id+'/remove',a,{role:'owner'},owner)).status,200);
  assert.equal((await read(b)).stats.comments,1);
});
test('both stacks accept comments, support paging, and clean up deleted posts',async()=>{
  for(const role of ['owner','guest']){
    const {id}=await (await post(role,role==='owner'?owner:guest,form())).json();
    const path='comments/'+id;
    const result=await action(path,a,{role:'guest',message:'Comment'},guest);
    assert.equal(result.status,201);
    for(let i=0;i<31;i++)await action(path,b,{role:'owner',message:'Note '+i},owner);
    await action('hearts/'+id,b,{liked:true});
    const page=await (await get(path,headers(a))).json();
    assert.equal(page.items.length,30);
    assert.equal(page.stats.comments,32);assert.equal(page.older,true);
    const older=await (await get(path+'?before='+page.items[0].id,headers(b))).json();
    assert.equal(older.items.length,2);assert.equal(older.older,false);
    await post('remove/'+id,owner);
    assert.equal((await get(path,headers(a))).status,404);
    const {counts}=await (await get('posts',headers(a))).json();
    assert(!counts.some(row=>row.post===id));
  }
});
test('invalid attempts are limited independently',async()=>{
  for(let i=0;i<8;i++)await post('guest','invalid',form());
  assert.equal((await post('guest','invalid',form())).status,429);
  assert.equal((await post('owner',owner,form())).status,201);
});

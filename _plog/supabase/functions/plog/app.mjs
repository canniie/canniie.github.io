const HOME = 'https://canniie.github.io';
const MB = 1024 * 1024;
const MAX = 20 * MB;
const types = ['thumb','image','clip'];
const uuid = '[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const getFile = new RegExp('^/v1/media/('+uuid+')/(thumb|image|clip)$');
const remove = new RegExp('^/v1/remove/('+uuid+')$');
const cors = {
  'Access-Control-Allow-Origin': HOME,
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Plog-Key, X-Plog-Visitor, Range',
  'Access-Control-Max-Age': '3600',
  'Cross-Origin-Resource-Policy': 'cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer'
};
const json = (body,status=200) => Response.json(body,{status,headers:{...cors,'Cache-Control':'no-store'}});
class Problem extends Error {
  constructor(status,code){super(code);this.status=status}
}
function check(ok,status,code){if(!ok)throw new Problem(status,code)}
async function digest(text){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function matches(value,expected){
  let diff=value.length^expected.length;
  for(let i=0;i<64;i++)diff|=value.charCodeAt(i)^expected.charCodeAt(i);
  return diff===0;
}

function clientAddress(req){
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim()||'unknown';
}

async function count(sql,key,now,seconds,max){
  const [row]=await sql`
    insert into plog.limits as l (key,hits,reset) values (${key},1,${now+seconds})
    on conflict(key) do update set
      hits=case when l.reset<=${now} then 1 else l.hits+1 end,
      reset=case when l.reset<=${now} then excluded.reset else l.reset end
    returning hits`;
  check(row.hits<=max,429,'rate');
}

async function authorize(req,env,space,action='write'){
  const {sql}=env;
  const [config]=await sql`select digest from plog.verifiers where role=${space}`;
  check(config,503,'configuration');
  const key=req.headers.get('X-Plog-Key')||'';
  const now=Math.floor(Date.now()/1000);
  const client=await digest(config.digest+':'+clientAddress(req));
  const bucket='fail:'+client;
  await sql`delete from plog.limits where reset<=${now}`;
  const [locked]=await sql`select hits from plog.limits where key=${bucket}`;
  check(!locked||locked.hits<8,429,'rate');
  if(!/^[a-f0-9]{64}$/.test(key)||!matches(await digest(key),config.digest)){
    await count(sql,bucket,now,600,8);
    throw new Problem(403,'password');
  }
  await count(sql,action+':'+client,now,3600,action==='comment'?120:space==='guest'?24:120);
}

function clean(input,max){
  check(typeof input==='string'&&input.length<=max,400,'text');
  return input.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
}
async function sniff(file,video=false){
  check(file&&file.size>0&&typeof file.slice==='function',400,'file');
  const b=new Uint8Array(await file.slice(0,40).arrayBuffer());
  const str=String.fromCharCode(...b);
  if(video){
    const brand=str.slice(8,12);
    if(str.slice(4,8)==='ftyp'){
      if(brand==='qt  ')return 'video/quicktime';
      if(/^(isom|iso[2-9]|mp4[12]|avc1|M4V |MSNV|dash|3gp[456])$/.test(brand))return 'video/mp4';
    }
    if(str.startsWith('\x1a\x45\xdf\xa3')&&str.includes('webm'))return 'video/webm';
  }else{
    if(str.startsWith('\xff\xd8\xff'))return 'image/jpeg';
    if(str.startsWith('\x89PNG\r\n\x1a\n'))return 'image/png';
    if(/^GIF8[79]a/.test(str))return 'image/gif';
    if(str.startsWith('RIFF')&&str.slice(8,12)==='WEBP')return 'image/webp';
  }
  throw new Problem(415,'format');
}
async function fields(req){
  const content=req.headers.get('Content-Type')||'';
  check(/^multipart\/form-data;/i.test(content),415,'format');
  const limit=MAX+MB;
  const length=req.headers.get('Content-Length');
  check(!length||Number(length)<=limit,413,'size');
  check(req.body,400,'file');
  let body=req;
  if(!length){
    const chunks=[];
    let bytes=0;
    for await(const chunk of req.body){
      bytes+=chunk.byteLength;
      check(bytes<=limit,413,'size');
      chunks.push(chunk);
    }
    body=new Response(new Blob(chunks),{headers:{'Content-Type':content}});
  }
  try{return await body.formData()}catch{throw new Problem(400,'form')}
}
function objects(id){return types.map(k=>id+'/'+k)}
// A random ticket stays with one draft. A replay after a lost response maps
// to the same post, without allowing a caller to choose another post's ID.
async function uploadId(space,ticket){
  check(space==='owner'||space==='guest',400,'role');
  check(typeof ticket==='string'&&/^[a-f0-9]{64}$/.test(ticket),400,'form');
  const h=await digest('plog-upload-v1:'+space+':'+ticket);
  return [h.slice(0,8),h.slice(8,12),'8'+h.slice(13,16),'a'+h.slice(17,20),h.slice(20,32)].join('-');
}
async function published(sql,id){
  const [row]=await sql`select id,space,created::float8 as created,title,caption,byline,kind
    from plog.posts where id=${id}`;
  return row||null;
}

async function upload(req,env,space){
  await authorize(req,env,space);
  const data=await fields(req);
  const title=clean(data.get('title')||'',52);
  const caption=clean(data.get('caption')||'',240);
  const byline=space==='guest'?clean(data.get('byline')||'',32):'Yincan';
  const image=data.get('image'),clip=data.get('clip'),thumb=data.get('thumb');
  check(thumb&&thumb.size<=512*1024&&(image||clip),400,'file');
  const bytes=(image?.size||0)+(clip?.size||0);
  check(bytes<=MAX,413,'size');
  const items=[['thumb',thumb,await sniff(thumb)]];
  check(items[0][2]==='image/jpeg',415,'format');
  let kind='photo';
  if(image){
    const mime=await sniff(image);
    if(mime==='image/gif'||mime==='image/webp'&&data.get('animated')==='yes')kind='gif';
    items.push(['image',image,mime]);
  }
  if(clip){
    kind='live';
    items.push(['clip',clip,await sniff(clip,true)]);
  }
  const id=data.has('ticket')?await uploadId(space,data.get('ticket')):crypto.randomUUID();
  const created=Date.now(),size=bytes+thumb.size;
  const {sql,media}=env;
  // Claim this ticket after the mobile transfer, before touching storage.
  // A simultaneous retry waits for the first transaction to commit or abort.
  const result=await sql.begin(async tx=>{
    const [claim]=await tx`insert into plog.topics(id) values (${id})
      on conflict do nothing returning id`;
    if(!claim){
      const saved=await published(tx,id);
      check(saved&&saved.space===space,409,'storage');
      return saved;
    }
    try{
      for(const [part,file,type] of items)await media.put(id+'/'+part,file,type);
      await tx`select pg_advisory_xact_lock(hashtext(${'canniie.plog.'+space}))`;
      const [usage]=await tx`select count(*)::int as n,coalesce(sum(bytes),0)::int as total
        from plog.posts where space=${space}`;
      check(usage.n<400&&usage.total+size<=(space==='guest'?250:600)*MB,409,'full');
      await tx`insert into plog.posts(id,space,created,title,caption,byline,kind,bytes)
        values (${id},${space},${created},${title},${caption},${byline},${kind},${size})`;
      return {id,space,created,title,caption,byline,kind};
    }catch(e){
      // Clean up only while we own the claim. A lost COMMIT acknowledgement
      // must never remove files from a successfully published post.
      await media.remove(objects(id)).catch(()=>{});
      throw e;
    }
  });
  return json(result,201);
}

async function fetchMedia(req,env,id,part){
  const range=req.headers.get('Range');
  check(!range||/^bytes=(?:\d+-\d*|-\d+)$/.test(range),416,'range');
  const reply=await env.media.fetch(id+'/'+part,req.method,range);
  if(reply.status===416)throw new Problem(416,'range');
  if(!reply.ok)throw new Problem([400,404].includes(reply.status)?404:503,'storage');
  const headers=new Headers({...cors,'Accept-Ranges':'bytes',
    'Cache-Control':'public, max-age=300, must-revalidate',
    'Content-Security-Policy':"default-src 'none'; sandbox"});
  for(const key of ['Content-Type','Content-Length','Content-Range','ETag']){
    const value=reply.headers.get(key);
    if(value)headers.set(key,value);
  }
  return new Response(req.method==='HEAD'?null:reply.body,{headers,status:reply.status});
}

// A browser gets an independent random identity. Sharing an album password
// never makes two guests share a message history, avatar or heart.
const topicPath=new RegExp('^/v1/(comments|hearts)/(local-[0-9]|portrait|finish|'+uuid+')(?:/([1-9][0-9]{0,14})/remove)?$');
const shortBadge=hash=>parseInt(hash.slice(0,6),16);
async function reader(token,optional=false){
  if(!token&&optional)return '';
  check(typeof token==='string'&&/^[0-9a-f]{64}$/.test(token),400,'visitor');
  return digest('plog-reader-v1:'+token);
}
async function summary(sql,visitor){
  return await sql`
    select post,sum(hearts)::int hearts,max(liked)::int liked,sum(comments)::int comments from (
      select post,count(*) hearts,max((visitor=${visitor})::int) liked,0 comments
      from plog.hearts group by post
      union all
      select post,0,0,count(*) from plog.comments group by post
    ) counts group by post`;
}

async function stats(sql,post,visitor){
  const [row]=await sql`select ${post}::text as post,
    (select count(*)::int from plog.comments where post=${post}) as comments,
    (select count(*)::int from plog.hearts where post=${post}) as hearts,
    exists(select 1 from plog.hearts where post=${post} and visitor=${visitor})::int as liked`;
  return row;
}

const contentType=req=>(req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
async function payload(req,format='application/json'){
  check(contentType(req)===format,415,'format');
  check(req.body&&Number(req.headers.get('Content-Length')||0)<=4096,413,'size');
  const parts=[];
  let bytes=0;
  for await(const chunk of req.body){
    bytes+=chunk.byteLength;
    check(bytes<=4096,413,'size');
    parts.push(chunk);
  }
  const data=await new Response(new Blob(parts)).json().catch(()=>null);
  check(data&&typeof data==='object'&&!Array.isArray(data),400,'form');
  return data;
}
function presentComment(row,visitor){
  const {id,role,message,created}=row;
  return {id,role,message,created:Number(created),mine:row.visitor===visitor,
    badge:role==='owner'?null:shortBadge(row.visitor)};
}
async function conversation(req,env,url,match){
  const [,kind,post,removeId]=match;
  const {sql}=env;
  check(req.method==='POST'||(req.method==='GET'&&kind==='comments'&&!removeId),405,'method');
  // A simple text POST carries the visitor without a preflight or a URL
  // parameter. Only reads and password-free hearts use this transport.
  const plain=req.method==='POST'&&contentType(req)==='text/plain';
  const body=plain?await payload(req,'text/plain'):null;
  if(plain&&kind==='comments')check(body.read===true&&!removeId,400,'form');
  const visitor=await reader(plain?body.visitor:req.headers.get('X-Plog-Visitor'));
  const [topic]=await sql`select id from plog.topics where id=${post}`;
  check(topic,404,'missing');
  if(req.method==='GET'||(plain&&kind==='comments')){
    const before=Number(url.searchParams.get('before')||Number.MAX_SAFE_INTEGER);
    check(Number.isSafeInteger(before)&&before>0,400,'cursor');
    const items=await sql`select id,role,visitor,message,created from plog.comments
      where post=${post} and id<${before}::bigint order by id desc limit 31`;
    return json({items:items.slice(0,30).reverse().map(row=>presentComment(row,visitor)),
      older:items.length>30,stats:await stats(sql,post,visitor)});
  }
  const data=body||await payload(req);
  if(kind==='hearts'){
    check(!removeId&&typeof data.liked==='boolean',400,'form');
    const now=Math.floor(Date.now()/1000);
    const client=await digest('hearts:'+clientAddress(req));
    await sql`delete from plog.limits where reset<=${now}`;
    await count(sql,'hearts:'+client,now,600,240);
    if(data.liked){
      await sql`insert into plog.hearts(post,visitor) values (${post},${visitor}) on conflict do nothing`;
    }else await sql`delete from plog.hearts where post=${post} and visitor=${visitor}`;
    return json({stats:await stats(sql,post,visitor)});
  }
  const {role}=data;
  check(role==='owner'||role==='guest',400,'role');
  await authorize(req,env,role,'comment');
  if(removeId){
    const [removed]=await sql`delete from plog.comments where post=${post} and id=${removeId}::bigint
      and (${role}::text='owner' or (visitor=${visitor} and role='guest')) returning id`;
    check(removed,403,'forbidden');
    return json({removed:true,stats:await stats(sql,post,visitor)});
  }
  const message=clean(data.message,320);
  check(message.length>0,400,'text');
  const [row]=await sql`insert into plog.comments(post,visitor,role,message,created)
    values (${post},${visitor},${role},${message},${Date.now()})
    returning id,visitor,role,message,created`;
  return json({item:presentComment(row,visitor),stats:await stats(sql,post,visitor)},201);
}

async function handle(req,env){
  const {sql}=env,url=new URL(req.url);
  const pathname=url.pathname.replace(/^\/(?:functions\/v1\/)?plog(?=\/|$)/,'')||'/';
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method==='POST')check(req.headers.get('Origin')===HOME,403,'origin');
  if(req.method==='GET'&&(pathname==='/'||pathname==='/v1/health')){
    const [row]=await sql`select count(*)::int as n from plog.verifiers`;
    return json({service:'canniie-plog',ready:row.n===2},row.n===2?200:503);
  }
  if((req.method==='GET'||req.method==='POST')&&pathname==='/v1/posts'){
    const visitor=req.method==='POST'
      ?await reader((await payload(req,'text/plain')).visitor)
      :await reader(req.headers.get('X-Plog-Visitor'),true);
    const posts=await sql`select id,space,created::float8 as created,title,caption,byline,kind
      from plog.posts order by created desc,id desc`;
    if(!visitor)return json({posts});
    return json({posts,badge:shortBadge(visitor),counts:await summary(sql,visitor)});
  }
  const thread=topicPath.exec(pathname);
  if(thread)return conversation(req,env,url,thread);
  const file=getFile.exec(pathname);
  if(file&&['GET','HEAD'].includes(req.method))return fetchMedia(req,env,file[1],file[2]);
  if(req.method==='POST'){
    if(pathname==='/v1/receipt'){
      const {space,ticket}=await payload(req,'text/plain');
      return json({post:await published(sql,await uploadId(space,ticket))});
    }
    const post=/^\/v1\/(owner|guest)$/.exec(pathname);
    if(post)return upload(req,env,post[1]);
    const target=remove.exec(pathname);
    if(target){
      await authorize(req,env,'owner');
      const id=target[1];
      await env.media.remove(objects(id));
      await sql`delete from plog.topics where id=${id}`;
      return json({removed:true});
    }
  }
  throw new Problem(404,'missing');
}

export async function servePlog(req,env){
  try{return await handle(req,env)}
  catch(e){
    if(e instanceof Problem)return json({error:e.message},e.status);
    if(e?.code==='23503')return json({error:'missing'},404);
    // Never log request bodies, credentials, IP addresses or SQL parameter values.
    console.error('Plog storage operation failed',e?.name);
    return json({error:'storage'},503);
  }
}

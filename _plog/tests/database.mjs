import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
export const hash=key=>createHash('sha256').update(key).digest('hex');

export async function fixture(owner,guest){
  const db=new PGlite();
  await db.exec('create role anon;create role authenticated;');
  const migration=new URL('../supabase/migrations/20261214000100_plog.sql',import.meta.url);
  await db.exec(readFileSync(migration,'utf8'));
  function connect(conn){
    return async (chunks,...params)=>{
      const query=chunks.reduce((str,next,i)=>str+'$'+i+next);
      const result=await conn.query(query,params);
      return result.rows;
    };
  }
  const sql=connect(db);
  sql.begin=fn=>db.transaction(tx=>fn(connect(tx)));
  await db.query("insert into plog.verifiers(role,digest) values ('owner',$1),('guest',$2)",[hash(owner),hash(guest)]);
  const objects=new Map();
  const media={
    async put(k,file,type){objects.set(k,{type,file})},
    async remove(keys){for(const k of keys)objects.delete(k)},
    async fetch(k,method,range){
      const item=objects.get(k);
      if(!item)return new Response(null,{status:404});
      const file=item.file,headers={'Content-Type':item.type,'Content-Length':String(file.size)};
      if(range){
        const [a,b]=range.slice(6).split('-');
        const start=a?Number(a):Math.max(0,file.size-Number(b));
        const end=a&&b?Math.min(file.size-1,Number(b)):file.size-1;
        if(start>=file.size||end<start)return new Response(null,{status:416});
        headers['Content-Range']='bytes '+start+'-'+end+'/'+file.size;
        headers['Content-Length']=String(end+1-start);
        return new Response(file.slice(start,end+1,item.type),{status:206,headers});
      }
      return new Response(method==='HEAD'?null:file,{headers});
    }
  };
  return {env:{sql,media},objects,db};
}

// Private bucket. Expose only validated post parts via the Plog handler.
const bucket='canniie-plog';
export function createMedia(url,key,send=fetch){
  const base=url+'/storage/v1';
  const auth={apikey:key};
  if(key?.startsWith('eyJ'))auth.Authorization='Bearer '+key;
  function call(path,method,headers={},body){
    if(!key)throw new Error('Missing server storage configuration');
    const signal=method==='GET'&&path.startsWith('/object/')?undefined:AbortSignal.timeout(18000);
    return send(base+path,{method,headers:{...auth,...headers},body,signal,redirect:'error'});
  }
  async function change(path,method,data){
    const response=await call(path,method,{'Content-Type':'application/json'},JSON.stringify(data));
    if(!response.ok)throw new Error('Storage operation failed');
    await response.body?.cancel();
  }
  let ready=false;
  async function ensureBucket(){
    if(ready)return;
    const check=await call('/bucket/'+bucket,'GET');
    await check.body?.cancel();
    if(!check.ok){
      if(check.status!==404&&check.status!==400)throw new Error('Bucket lookup failed');
      try{
        await change('/bucket','POST',{id:bucket,name:bucket,public:false,file_size_limit:20*1024*1024});
      }catch(e){
        // Another worker may have created the bucket concurrently.
        const retry=await call('/bucket/'+bucket,'GET');
        await retry.body?.cancel();
        if(!retry.ok)throw e;
      }
    }
    ready=true;
  }
  return {
    async put(path,file,type){
      await ensureBucket();
      const res=await call('/object/'+bucket+'/'+path,'POST',{'Content-Type':type,'x-upsert':'false'},file);
      if(!res.ok)throw new Error('Storage upload failed');
      await res.body?.cancel();
    },
    remove(prefixes){return change('/object/'+bucket,'DELETE',{prefixes})},
    fetch(path,method,range){
      return call('/object/authenticated/'+bucket+'/'+path,method,range?{Range:range}:{});
    }
  };
}

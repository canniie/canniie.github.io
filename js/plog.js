/* The GitHub page holds no write credentials. Only the media service can
   authorize a post. Photo selection, cover generation and preview stay local. */
const Plog = (() => {
  const local=location.hostname==='127.0.0.1'&&['43117','43118'].includes(location.port);
  const API=local?'/v1/':location.origin==='https://canniie.github.io'
    ?'https://qquccrdtrddokltjzxrf.supabase.co/functions/v1/plog/v1/':null;
  const maxBytes=20*1024*1024;
  const $=s=>document.querySelector(s);
  const $$=s=>[...document.querySelectorAll(s)];
  const messages={
    rate:'Too many tries. Please wait a while before trying again.',
    password:'That password doesn’t match this album. Check the album and try again.',
    size:'Choose files under 20 MB in total.',
    format:'Try a JPG, PNG, GIF, WebP or a short MP4, MOV or WebM clip.',
    full:'This album is full. Yincan can remove older uploads to make space.',
    storage:'The album is unavailable right now. Please try again shortly.',
    connection:'Couldn’t reach the album. Check your connection and try again.'
  };
  function requireThat(condition,message){
    if(!condition)throw new Error(message);
  }
  function entry(data){
    const {id,space,created,title,caption,kind,byline}=data;
    requireThat(/^[a-f0-9-]{36}$/.test(id)&&['owner','guest'].includes(space),'Invalid post.');
    const src=API+'media/'+id+'/';
    const date=new Date(created).toLocaleDateString('en',{year:'numeric',month:'short',day:'numeric'});
    const author=space==='owner'?'Yincan':(byline||'Guest');
    return {id,space,kind,title:title||date,caption,alt:caption||'Photo by '+author,
      credit:author+' · '+date,thumb:src+'thumb',image:src+'image',clip:kind==='live'?src+'clip':null};
  }

  // Match the clip appended to an Android Motion Photo, including those
  // with additional image or gain-map data between the cover and the MP4.
  async function motionPair(file){
    const header=new TextDecoder().decode(await file.slice(0,262144).arrayBuffer());
    if(!/MotionPhoto|MicroVideo|video\/mp4/.test(header))return null;
    const bytes=new Uint8Array(await file.arrayBuffer());
    const view=new DataView(bytes.buffer);
    for(let i=bytes.indexOf(102,32);i!==-1&&i+12<bytes.length;i=bytes.indexOf(102,i+1)){
      if(view.getUint32(i)!==0x66747970)continue;
      const length=view.getUint32(i-4);
      const brand=String.fromCharCode(...bytes.subarray(i+4,i+8));
      if(length>=16&&length<4096&&i+length<bytes.length&&/^(iso.|mp4.|avc1|M4V |3gp.|qt  )$/.test(brand)){
        return [file.slice(0,i-4,file.type),file.slice(i-4,file.size,'video/mp4')];
      }
    }
    return null;
  }
  function raster(source,size,type='image/jpeg',quality=.9){
    const w=source.naturalWidth||source.videoWidth,h=source.naturalHeight||source.videoHeight;
    requireThat(w&&h&&w*h<=66000000,'This photo can’t be read. Try a smaller photo.');
    const scale=Math.min(1,size/Math.max(w,h));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
    const g=c.getContext('2d');
    if(type==='image/jpeg'){g.fillStyle='#fffaf2';g.fillRect(0,0,c.width,c.height)}
    g.drawImage(source,0,0,c.width,c.height);
    return new Promise((resolve,reject)=>c.toBlob(blob=>{
      if(blob)resolve(blob);
      else reject(new Error('Unable to prepare this photo.'));
      c.width=c.height=1;
    },type,quality));
  }
  function loadClip(video,url){
    return new Promise((resolve,reject)=>{
      const end=err=>{
        clearTimeout(timeout);
        video.onerror=video.onloadeddata=video.onloadedmetadata=video.onseeked=null;
        if(err)reject(new Error(err));else resolve();
      };
      const unsupported='Can’t play this clip on your device. Try exporting it as H.264 MP4.';
      const timeout=setTimeout(()=>end(unsupported),15000);
      video.muted=true;video.playsInline=true;video.preload='auto';
      video.onerror=()=>end(unsupported);
      video.onloadedmetadata=()=>{
        if(video.duration>15.1)return end('Choose a motion clip up to 15 seconds long.');
        if(!video.videoWidth)return end(unsupported);
        if(Number.isFinite(video.duration)&&video.duration>.1)video.currentTime=Math.min(.35,video.duration/3);
      };
      video.onseeked=()=>end();
      video.onloadeddata=()=>{if(!video.seeking)end()};
      video.src=url;
      video.load();
    });
  }
  const isVideo=file=>/^video\//.test(file.type)||/\.(mov|mp4|m4v|webm)$/i.test(file.name);
  async function prepare(files){
    let still,clip;
    requireThat(files.length&&files.length<=2,'Choose one photo, one clip, or a photo and its motion clip.');
    for(const file of files){
      if(isVideo(file)){
        requireThat(!clip,'Choose only one clip at a time.');clip=file;
      }else{
        requireThat(!still,'Choose one photo at a time.');still=file;
      }
    }
    requireThat((still?.size||0)+(clip?.size||0)<=maxBytes,messages.size);
    if(still&&!clip){
      const pair=await motionPair(still);
      if(pair)[still,clip]=pair;
    }
    const urls=[];
    const local=file=>{const url=URL.createObjectURL(file);urls.push(url);return url};
    const image=new Image(),video=document.createElement('video');
    try{
      if(clip)await loadClip(video,local(clip));
      let animation=false;
      if(still){
        const data=new Uint8Array(await still.slice(0,64).arrayBuffer());
        const head=String.fromCharCode(...data);
        const gif=/^GIF8[79]a/.test(head);
        const webp=head.slice(8,12)==='WEBP';
        const photo=head.startsWith('\xff\xd8\xff')||head.startsWith('\x89PNG')||head.slice(4,8)==='ftyp';
        requireThat(photo||webp||gif,messages.format);
        animation=gif||(webp&&head.slice(12,16)==='VP8X'&&!!(data[20]&2));
        requireThat(!animation||!clip,'Choose a still photo for the cover of your Live Photo.');
        image.src=local(still);
        try{await image.decode()}catch{
          if(!clip)throw new Error('Cannot open this photo here. Try a JPEG, or save the Live Photo as a video.');
          still=null;
        }
      }
      const source=still?image:video;
      const thumb=await raster(source,540,'image/jpeg',.83);
      // Rasterizing normal photos drops private camera and location tags.
      const png=still?.type==='image/png';
      let full=animation?still:await raster(source,3072,png?'image/png':'image/jpeg',.9);
      if(!animation&&full.size>1600*1024){
        const smaller=await raster(source,2400,png?'image/webp':'image/jpeg',.86);
        if(smaller.size<full.size)full=smaller;
      }
      requireThat(full.size+(clip?.size||0)<=maxBytes,messages.size);
      return {thumb,full,clip,animation};
    }finally{
      image.removeAttribute('src');
      video.removeAttribute('src');video.load();
      urls.forEach(url=>URL.revokeObjectURL(url));
    }
  }

  async function keyFor(space,pass){
    const encode=s=>new TextEncoder().encode(s);
    const key=await crypto.subtle.importKey('raw',encode(pass),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,
      salt:encode('canniie.github.io/plog/v1/'+space)},key,256);
    return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const stopped='Transfer stopped. Your photo and caption are still here.';
  const disconnected=()=>Object.assign(new Error(messages.connection),{retryable:true});
  function write(path,key,data,progress,signal){
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      let stalled,slow;
      const stop=()=>xhr.abort();
      const clean=()=>{
        clearTimeout(stalled);clearTimeout(slow);
        signal.removeEventListener('abort',stop);
      };
      const activity=label=>{
        clearTimeout(slow);clearTimeout(stalled);
        slow=setTimeout(()=>progress(label),6000);
        // Reset on actual bytes transferred so long, moving uploads can finish.
        stalled=setTimeout(stop,18000);
      };
      xhr.open('POST',API+path);
      xhr.setRequestHeader('X-Plog-Key',key);
      xhr.responseType='json';
      xhr.upload.onprogress=e=>{
        const p=e.lengthComputable&&e.total?Math.floor(e.loaded/e.total*100):null;
        progress(p===100?'Saving to the album…':'Sending your files…',p);
        activity(p===100?'Waiting for confirmation…':'Slow connection. Still uploading…');
      };
      xhr.onload=()=>{
        clean();
        if(xhr.status>=200&&xhr.status<300&&xhr.response)return resolve(xhr.response);
        if(xhr.status>=500||xhr.status===408||!xhr.status||xhr.status<300)return reject(disconnected());
        reject(new Error(messages[xhr.response?.error]||(xhr.status===413?messages.size:messages.storage)));
      };
      xhr.onerror=xhr.ontimeout=xhr.onabort=()=>{
        clean();reject(signal.aborted?new Error(stopped):disconnected());
      };
      if(signal.aborted)return reject(new Error(stopped));
      signal.addEventListener('abort',stop,{once:true});
      activity('Waiting for the album…');
      try{xhr.send(data)}catch(e){clean();reject(e)}
    });
  }
  // A failed response may mean the photo was saved but its reply was lost.
  // Only retry automatically when this server supports upload receipts.
  async function receipt(space,ticket,signal){
    const check=new AbortController(),stop=()=>check.abort();
    signal.addEventListener('abort',stop,{once:true});
    const timer=setTimeout(stop,6000);
    try{
      const response=await fetch(API+'receipt',{method:'POST',credentials:'omit',redirect:'error',
        body:JSON.stringify({space,ticket}),signal:check.signal});
      if(!response.ok)return;
      const result=await response.json();
      if(result.post===null||result.post?.space===space)return result.post;
    }catch{
      if(signal.aborted)throw new Error(stopped);
    }finally{
      clearTimeout(timer);signal.removeEventListener('abort',stop);
    }
  }
  async function publish(space,key,body,ticket,progress,signal){
    body.set('ticket',ticket);
    for(let attempt=1;attempt<=2;attempt++){
      progress(attempt===1?'Connecting to the album…':'Trying again…',null);
      try{return await write(space,key,body,progress,signal)}
      catch(error){
        if(!error.retryable||signal.aborted)throw error;
        if(!navigator.onLine)throw new Error('You’re offline. Reconnect and try again with this photo.');
        progress('Checking whether it was saved…',null);
        const saved=await receipt(space,ticket,signal);
        if(saved)return saved;
        if(saved!==null||attempt===2)throw new Error('Couldn’t confirm the upload. Re-enter your password and retry here.');
      }
    }
  }

  function create(changed,conversation){
    const dialog=$('#composer'),form=$('#post-form'),submit=form.querySelector('[type=submit]');
    const password=$('#post-password'),pick=$('#media-file'),pair=$('#motion-file');
    const preview=$('#post-preview'),error=$('#post-error'),status=$('#plog-status');
    const transfer=$('#transfer'),bar=transfer.querySelector('progress'),stop=$('#stop-upload');
    let controller,ticket,noticeTimer;
    stop.onclick=()=>controller?.abort();
    function progress(label,percent){
      $('#transfer-label').textContent=label;
      if(percent===null)bar.removeAttribute('value');
      else if(percent!==undefined)bar.value=percent;
      submit.textContent=percent===100?'Publishing…':percent==null?'Uploading…':'Uploading '+percent+'%';
    }
    const stored={owner:[],guest:[]};
    if(local){
      $('.public-note').textContent='Offline preview · Your posts stay on this Mac.';
      $('.remove-note').textContent='Only Yincan can remove posts from this local preview.';
    }
    let selected='owner',deleting=null,media,original,previewURL,revision=0,busy=false,preparing=false;
    let syncId=0,lastLoad=0;
    function notice(message='',retry=false){
      clearTimeout(noticeTimer);
      status.hidden=!message;
      status.querySelector('span').textContent=message;
      $('#refresh-posts').hidden=!retry;
    }
    async function load(force=false){
      if(!API||(!force&&Date.now()-lastLoad<10000))return;
      const id=++syncId;
      notice('Checking for new photos…');
      try{
        const {posts,counts,badge,started}=await conversation.load();
        requireThat(Array.isArray(posts),messages.storage);
        if(id!==syncId)return;
        conversation.sync(counts,badge,started);
        const all=posts.map(entry);
        // Posts are immutable. An unchanged list needs no new DOM or decodes.
        let refresh=false;
        for(const space of ['owner','guest']){
          const items=all.filter(item=>item.space===space);
          if(items.length!==stored[space].length||items.some((item,i)=>item.id!==stored[space][i].id)){
            stored[space]=items;refresh=true;
          }
        }
        lastLoad=Date.now();notice();
        if(refresh)changed();
      }catch{
        if(id===syncId)notice('New posts are unavailable right now.',true);
      }
    }
    $('#refresh-posts').onclick=()=>load(true);
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden&&!$('.plog').hidden&&!dialog.open)load();
    });
    function setSpace(space){
      if(space!==selected)ticket=null;
      selected=space;
      for(const b of $$('[data-destination]'))b.setAttribute('aria-pressed',b.dataset.destination===space);
      $('#guest-name').hidden=space!=='guest';
      $('#pass-label').textContent=space==='guest'?'Guest password':'Yincan’s password';
      password.value='';error.hidden=true;
    }
    function clearMedia(){
      revision++;
      media=original=ticket=null;preparing=false;
      if(previewURL)URL.revokeObjectURL(previewURL);
      previewURL=null;preview.removeAttribute('src');preview.hidden=true;
      $('#replace-media').hidden=true;$('.choose-label').hidden=false;
      $('#media-kind').textContent='';
      $('#pair-motion').hidden=true;
      pick.value=pair.value='';
    }
    function controls(){
      dialog.setAttribute('aria-busy',String(busy));
      for(const el of dialog.querySelectorAll('button,input,textarea'))el.disabled=busy&&el!==stop;
      transfer.hidden=!busy||!!deleting;
      submit.disabled=busy||preparing;
      submit.textContent=busy?'Checking…':deleting?'Remove post':local?'Save on this Mac':'Publish post';
    }
    function compose(space,item=null){
      if(!API){
        notice('Use the local preview server to try uploading photos.');
        return;
      }
      clearMedia();form.reset();deleting=item;
      setSpace(item?'owner':space);
      $('#composer-title').textContent=item?'Remove post':'New post';
      $('#new-fields').hidden=$('.public-note').hidden=!!item;
      $('.remove-note').hidden=!item;
      $('.live-help').open=false;
      controls();dialog.showModal();dialog.scrollTop=0;
    }
    function warn(message){error.textContent=message;error.hidden=false;error.scrollIntoView({block:'nearest'})}
    async function choose(files){
      if(busy||!files.length)return;
      const id=++revision;
      preparing=true;error.hidden=true;controls();
      $('#media-kind').textContent='Preparing preview…';
      try{
        const result=await prepare(files);
        if(id!==revision)return;
        media=result;ticket=null;
        original=files.find(f=>!isVideo(f));
        if(previewURL)URL.revokeObjectURL(previewURL);
        previewURL=URL.createObjectURL(media.animation?media.full:media.thumb);
        preview.src=previewURL;preview.hidden=false;
        $('.choose-label').hidden=true;$('#replace-media').hidden=false;
        $('#pair-motion').hidden=!original||media.animation;
        $('#pair-motion').textContent=media.clip?'Replace motion clip':'+ Pair a motion clip';
        $('#media-kind').textContent=media.clip?'Live Photo':media.animation?'Animated image':'Still photo';
      }catch(e){
        if(id===revision){clearMedia();warn(e.message)}
      }finally{
        if(id===revision||!preparing){preparing=false;controls()}
      }
    }
    $('#choose-media').onclick=()=>pick.click();
    $('#pair-motion').onclick=()=>pair.click();
    pick.onchange=()=>{choose([...pick.files]);pick.value=''};
    pair.onchange=()=>{if(pair.files[0]&&original)choose([original,pair.files[0]]);pair.value=''};
    for(const b of $$('[data-destination]'))b.onclick=()=>setSpace(b.dataset.destination);
    dialog.oncancel=e=>{if(busy)e.preventDefault()};
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      controller?.abort();clearMedia();form.reset();password.value='';
    });
    form.onsubmit=async e=>{
      e.preventDefault();
      if(busy||preparing)return;
      if(!media&&!deleting)return warn('Choose a photo or a clip first.');
      const pass=password.value;
      controller=new AbortController();
      const {signal}=controller;
      password.value='';error.hidden=true;busy=true;controls();
      if(!deleting){
        progress('Preparing the upload…',null);
        submit.scrollIntoView({block:'nearest'});
      }
      try{
        const key=await keyFor(selected,pass);
        if(signal.aborted)throw new Error(stopped);
        const body=new FormData();
        if(!deleting){
          if(!ticket)ticket=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
          const caption=form.elements.caption.value.trim();
          body.append('title',Array.from(caption.split('\n')[0]).length<=22?caption.split('\n')[0]:'');
          body.append('caption',caption);
          body.append('byline',form.elements.byline.value.trim());
          body.append('thumb',media.thumb,'cover.jpg');
          body.append('image',media.full,'photo');
          if(media.clip)body.append('clip',media.clip,'motion');
          if(media.animation)body.append('animated','yes');
        }
        const result=deleting?await write('remove/'+deleting.id,key,null,()=>{},signal)
          :await publish(selected,key,body,ticket,progress,signal);
        if(signal.aborted||!dialog.open)return;
        ++syncId;
        notice();
        if(deleting){
          const {space,id}=deleting;
          stored[space]=stored[space].filter(item=>item.id!==id);
          $('#viewer').close();
          changed(space);
        }else{
          const newPost=entry(result);
          stored[selected]=[newPost,...stored[selected].filter(p=>p.id!==newPost.id)];
          changed(selected,newPost.id);
          notice('Published to '+(selected==='guest'?'Guests':'Yincan')+'.');
          noticeTimer=setTimeout(()=>notice(),3500);
        }
        dialog.close();
      }catch(e){if(dialog.open)warn(e.message||messages.connection)}
      finally{controller=null;busy=false;controls()}
    };
    return {stored,load,compose};
  }
  return {create,API,keyFor,messages};
})();

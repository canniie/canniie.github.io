// Per-browser attribution is independent of the two shared posting passwords.
const Conversation=(()=>{
  const $=s=>document.querySelector(s);
  const element=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const friends=[['melody','My Melody'],['cinna','Cinnamoroll'],['purin','Pompompurin'],['keroppi','Keroppi'],['baku','Baku']];
  const empty={hearts:0,liked:false,comments:0};
  const icon=(id,view='0 0 24 24')=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#'+id);
    svg.setAttribute('viewBox',view);svg.setAttribute('aria-hidden','true');
    svg.append(use);
    return svg;
  };
  function friend(badge){return friends[badge%friends.length]}
  function avatar(role,badge){
    const id=role==='owner'?'kuromi':friend(badge)[0];
    const face=element('span','face '+id);
    face.append(icon('face-'+id,'0 0 100 90'));
    return face;
  }
  function create({storage,sound,reduced}){
    const viewer=$('#viewer'),heading=$('.thread-heading'),list=$('.message-list');
    const bubbles=$('.bubbles'),blank=$('.no-messages'),earlier=$('.earlier');
    const reply=$('.reply'),text=$('#reply-text'),pass=$('#reply-pass'),lock=$('#lock-reply');
    const send=$('.send-reply'),status=$('.reply-status'),toast=$('.plog-toast');
    const choices=[...reply.querySelectorAll('[data-role]')];
    // Counts are server snapshots. Pending hearts are the visitor's latest
    // choice, kept separately so a slow read can never cancel a tap.
    const counts=new Map(),pending=new Map(),sending=new Set(),confirmedAt=new Map();
    let revision=0;
    let token,post=null,badge=0,role=storage.get('reply-role')==='owner'?'owner':'guest';
    let generation=0,readNumber=0,timer,toastTimer,reading=false,busy=false,verified=null;
    let messages=[],pendingRemoval=null;
    function visitor(){
      if(!token){
        token=storage.get('reader');
        if(!/^[a-f0-9]{64}$/.test(token||'')){
          token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
          storage.set('reader',token);
        }
      }
      return token;
    }
    async function request(path,data,{key,keepalive=false}={}){
      if(!Plog.API)throw new Error('Open the local preview to join the conversation.');
      const started=revision;
      const options={method:'POST',credentials:'omit',redirect:'error',keepalive};
      if(key){
        options.headers={'X-Plog-Visitor':visitor(),'Content-Type':'application/json','X-Plog-Key':key};
        options.body=JSON.stringify(data);
      }else{
        // A string body uses text/plain. Avoid an extra OPTIONS request on
        // mobile networks and keep the visitor identifier out of the URL.
        options.body=JSON.stringify({visitor:visitor(),...(data||{read:true})});
      }
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),12000);
      try{
        const res=await fetch(Plog.API+path,{...options,signal:controller.signal});
        const json=await res.json().catch(()=>null);
        if(!res.ok){
          const reasons={password:'Check the password for this identity.',text:'Write a comment first.',
            missing:'This post has been removed.',forbidden:'This comment cannot be removed with this identity.'};
          const error=new Error(reasons[json?.error]||Plog.messages[json?.error]||'Please try again.');
          error.retryable=res.status>=500||res.status===408;
          throw error;
        }
        if(!json||typeof json!=='object')throw new SyntaxError();
        return {...json,started};
      }catch(e){
        if(e.retryable===undefined){
          const error=new Error('Couldn’t reach the album. Please try again.');
          error.retryable=true;
          throw error;
        }
        throw e;
      }finally{clearTimeout(timeout)}
    }
    function notice(message=''){
      status.textContent=message;status.hidden=!message;
    }
    function explain(id,message){
      (viewer.open?viewer:document.body).append(toast);
      toast.dataset.topic=id;
      clearTimeout(toastTimer);toast.textContent=message;toast.hidden=false;
      toastTimer=setTimeout(()=>toast.hidden=true,3500);
    }
    function visibleStats(id){
      const value=counts.get(id)||empty,choice=pending.get(id);
      if(!choice||choice.liked===!!value.liked)return value;
      return {...value,liked:choice.liked,hearts:Math.max(0,value.hearts+(choice.liked?1:-1))};
    }
    function paint(group,id){
      const value=visibleStats(id);
      const like=group.querySelector('.like-button');
      like.querySelector('span').textContent=value.hearts;
      like.setAttribute('aria-pressed',!!value.liked);
      const choice=pending.get(id);
      if(choice)like.dataset.sync=choice.failures?'waiting':'sending';
      else delete like.dataset.sync;
      const hint=choice?(choice.failures?' · Waiting to sync':' · Saving'):'';
      like.setAttribute('aria-label',(value.liked?'Unlike':'Like')+' this post · '+value.hearts+hint);
      const chat=group.querySelector('.comment-button');
      if(chat){
        chat.querySelector('span').textContent=value.comments;
        chat.setAttribute('aria-label','Comments · '+value.comments);
      }else $('#thread-count').textContent=value.comments;
    }
    function repaint(id){
      for(const el of document.querySelectorAll('.print-actions[data-topic="'+id+'"]'))paint(el,id);
      if(post===id)paint(heading,id);
    }
    function update(id,value,started){
      if((confirmedAt.get(id)||0)>started){
        const prior=counts.get(id)||empty;
        value={...value,hearts:prior.hearts,liked:prior.liked};
      }
      counts.set(id,value);
      repaint(id);
    }
    function sync(rows,number,started){
      if(!Array.isArray(rows))return;
      badge=number||0;
      const fresh=new Map(rows.map(row=>[row.post,row]));
      for(const id of new Set([...counts.keys(),...fresh.keys()])){
        if(post!==id&&(confirmedAt.get(id)||0)<=started)counts.set(id,fresh.get(id)||empty);
      }
      for(const el of document.querySelectorAll('.print-actions'))paint(el,el.dataset.topic);
      rememberHearts();
      drawIdentities();
      resumeHearts();
    }
    // Replay the desired state even when a previous response was lost.
    // The cache contains no passwords or comment text.
    function rememberHearts(){
      const rows=[];
      for(const id of new Set([...counts.keys(),...pending.keys()])){
        const value=counts.get(id)||empty;
        if(value.liked||pending.has(id))rows.push([id,value.hearts,!!value.liked,pending.get(id)?.liked]);
      }
      storage.set('hearts',JSON.stringify({visitor:visitor(),rows}));
    }
    function restoreHearts(){
      if(!Plog.API)return;
      try{
        const saved=JSON.parse(storage.get('hearts'));
        if(!saved||saved.visitor!==visitor())return;
        for(const [id,hearts,liked,desired] of saved.rows){
          if(!/^(portrait|finish|local-[0-9]|[a-f0-9-]{36})$/.test(id)||!Number.isSafeInteger(hearts))continue;
          counts.set(id,{...empty,hearts,liked});
          if(typeof desired==='boolean')pending.set(id,{liked:desired,failures:1});
        }
      }catch{/* Ignore damaged browser storage. */}
    }
    async function sendHeart(id){
      const choice=pending.get(id);
      if(!choice||sending.has(id))return;
      clearTimeout(choice.timer);
      sending.add(id);
      try{
        const {stats}=await request('hearts/'+id,{liked:choice.liked},{keepalive:!choice.failures});
        if(stats?.post!==id||!!stats.liked!==choice.liked)throw new Error('Please try again.');
        confirmedAt.set(id,++revision);
        counts.set(id,stats);
        if(pending.get(id)?.liked===choice.liked)pending.delete(id);
        if(toast.dataset.topic===id)toast.hidden=true;
      }catch(e){
        if(choice!==pending.get(id))return;
        if(e.retryable){
          choice.failures++;
          if(choice.failures===1)explain(id,'Heart pending. It will sync when the album is reachable.');
          const delay=Math.min(120000,2000*2**Math.min(choice.failures-1,6));
          choice.timer=setTimeout(()=>{if(!document.hidden&&navigator.onLine!==false)sendHeart(id)},delay);
        }else{
          pending.delete(id);
          explain(id,e.message);
        }
      }finally{
        sending.delete(id);
        rememberHearts();
        repaint(id);
        if(pending.has(id)&&choice!==pending.get(id))sendHeart(id);
      }
    }
    function resumeHearts(){
      if(!document.hidden&&navigator.onLine!==false)for(const id of pending.keys())sendHeart(id);
    }
    restoreHearts();
    window.addEventListener('online',resumeHearts);
    window.addEventListener('pageshow',resumeHearts);
    document.addEventListener('visibilitychange',resumeHearts);
    function toggle(id,button){
      if(!id)return;
      if(!Plog.API)return explain(id,'Open the published album to like a photo.');
      const liked=!visibleStats(id).liked;
      clearTimeout(pending.get(id)?.timer);
      pending.set(id,{liked,failures:0});
      rememberHearts();
      repaint(id);
      sendHeart(id);
      if(liked&&!reduced)button.querySelector('svg').animate?.(
        [{transform:'scale(.84)'},{transform:'scale(1.34)'},{transform:'scale(1)'}],{duration:310});
      if(liked)sound('tap');
    }
    function actions(item,show){
      const group=element('div','print-actions');
      group.dataset.topic=item.id;
      for(const type of ['like','comment']){
        const button=element('button',type+'-button');
        button.type='button';
        button.append(icon(type==='like'?'like-icon':'chat-icon'),element('span'));
        button.onclick=type==='like'?()=>toggle(item.id,button):show;
        group.append(button);
      }
      paint(group,item.id);
      return group;
    }
    const headerLike=heading.querySelector('.like-button');
    headerLike.onclick=()=>toggle(post,headerLike);
    const expand=$('#expand-photo');
    function enlarged(value){
      viewer.classList.toggle('enlarged',value);
      expand.setAttribute('aria-pressed',value);
      expand.setAttribute('aria-label',value?'Back to comments':'View larger');
    }
    expand.onclick=()=>enlarged(!viewer.classList.contains('enlarged'));
    function drawIdentities(){
      for(const choice of choices){
        choice.setAttribute('aria-pressed',choice.dataset.role===role);
        choice.querySelector('.face-slot').replaceChildren(avatar(choice.dataset.role,badge));
      }
      pass.placeholder=role==='owner'?'Yincan’s password':'Guest password';
      pass.setAttribute('aria-label',pass.placeholder);
      pass.hidden=!!verified;pass.required=!verified;lock.hidden=!verified;
    }
    function controls(){
      for(const button of [...choices,pass,lock,text,send])button.disabled=busy;
      send.disabled=busy||(!pendingRemoval&&!text.value.trim());
      send.setAttribute('aria-label',pendingRemoval?'Confirm removal':'Send comment');
      reply.classList.toggle('removing',!!pendingRemoval);
    }
    function cancelRemoval(){
      pendingRemoval=null;text.readOnly=false;text.placeholder='Write a comment…';
      notice();controls();
    }
    function identity(next){
      if(busy)return;
      verified=null;role=next;pass.value='';
      cancelRemoval();drawIdentities();render();
    }
    for(const choice of choices)choice.onclick=()=>identity(choice.dataset.role);
    lock.onclick=()=>identity(role);

    function bubble(row){
      const owner=row.role==='owner';
      const mine=row.role===role&&(row.mine||owner&&!!verified);
      const li=element('li','bubble'+(mine?' mine':''));
      const body=element('div','bubble-body'),meta=element('div','bubble-meta');
      const name=owner?'Yincan':friend(row.badge)[1]+' · '+String(row.badge%1000).padStart(3,'0');
      const label=element('span','sender',mine?'You':name);
      label.title=name;
      const time=element('time','',new Date(row.created).toLocaleTimeString('en',{hour:'numeric',minute:'2-digit'}));
      time.dateTime=new Date(row.created).toISOString();
      time.title=new Date(row.created).toLocaleString();
      meta.append(label,time);
      if(mine||role==='owner'){
        const remove=element('button','erase');
        remove.type='button';remove.setAttribute('aria-label','Remove comment');
        remove.title='Remove comment';
        remove.append(icon('cross'));
        remove.onclick=()=>{
          if(busy)return;
          pendingRemoval=row.id;text.readOnly=true;controls();
          status.hidden=false;
          const undo=element('button','undo','Cancel');
          undo.type='button';undo.onclick=cancelRemoval;
          status.replaceChildren(document.createTextNode('Remove this comment? '),undo);
          if(!verified)pass.focus();else send.focus();
        };
        meta.append(remove);
      }
      const copy=element('p','message',row.message);
      copy.dir='auto';body.append(meta,copy);
      li.append(avatar(row.role,row.badge),body);
      return li;
    }
    function render(){
      bubbles.replaceChildren(...messages.map(bubble));
      blank.hidden=messages.length!==0||reading;
    }

    async function read(mode='first'){
      if(!post||!Plog.API||busy||reading)return;
      const number=++readNumber,id=post;
      const cursor=mode==='older'?messages[0]?.id:null;
      const before=cursor?'?before='+cursor:'';
      reading=true;earlier.disabled=true;
      if(mode==='first'){blank.hidden=true;list.setAttribute('aria-busy','true')}
      try{
        const data=await request('comments/'+id+before);
        if(readNumber!==number||id!==post)return;
        update(id,data.stats,data.started);
        const height=list.scrollHeight,top=list.scrollTop;
        const atEnd=height-top-list.clientHeight<45;
        const recovering=status.querySelector('.retry');
        if(recovering)notice();
        if(!recovering&&mode==='refresh'&&messages.length===data.stats.comments&&
          messages.at(-1)?.id===data.items.at(-1)?.id)return;
        if(cursor){
          messages=[...data.items,...messages];
        }else if(mode==='refresh'&&messages.length>30&&data.items.length&&
                 messages.length<=data.stats.comments&&messages.some(m=>m.id===data.items[0].id)){
          messages=[...messages.filter(row=>row.id<data.items[0].id),...data.items];
        }else messages=data.items;
        earlier.hidden=messages.length>=data.stats.comments||!data.older;
        reading=false;
        render();
        if(cursor)list.scrollTop=top+list.scrollHeight-height;
        else if(mode==='first'||atEnd)list.scrollTop=list.scrollHeight;
        else list.scrollTop=top;
      }catch(e){
        if(number===readNumber&&mode!=='refresh'){
          notice(e.retryable?'Comments couldn’t load.':e.message);
          const retry=element('button','retry','Retry');
          retry.type='button';
          retry.onclick=()=>{notice();read(mode)};
          status.append(' ',retry);
        }
      }finally{
        if(number===readNumber){
          reading=false;earlier.disabled=false;
          list.removeAttribute('aria-busy');
        }
      }
    }
    earlier.onclick=()=>read('older');
    function schedule(){
      clearInterval(timer);
      if(post&&!document.hidden)timer=setInterval(()=>read('refresh'),20000);
    }
    document.addEventListener('visibilitychange',()=>{
      schedule();
      if(post&&!document.hidden)read('refresh');
    });
    window.addEventListener('online',()=>{if(post&&!document.hidden)read('refresh')});
    function resetThread(){
      generation++;readNumber++;
      clearInterval(timer);
      reading=busy=false;pendingRemoval=null;
      messages=[];bubbles.replaceChildren();
      blank.hidden=earlier.hidden=true;
      list.removeAttribute('aria-busy');
      text.value=pass.value='';text.readOnly=false;
      notice();controls();
    }
    function open(id,focus){
      resetThread();
      post=id;
      heading.querySelector('h3').firstChild.textContent=id==='finish'?'Volcano Run chat ':'Comments ';
      drawIdentities();paint(heading,id);enlarged(false);
      viewer.scrollTop=0;
      if(!Plog.API){notice('Use the local preview server to join the conversation.');return}
      read();schedule();
      if(focus)text.focus({preventScroll:true});
    }
    function close(){
      resetThread();verified=null;post=null;enlarged(false);
    }
    text.oninput=controls;
    text.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
        e.preventDefault();if(!send.disabled)reply.requestSubmit();
      }
    };
    reply.onsubmit=async e=>{
      e.preventDefault();
      if(busy||!post||(!pendingRemoval&&!text.value.trim()))return;
      const current=generation,id=post,removing=pendingRemoval,identity=role,secret=pass.value;
      const value=text.value.trim();
      busy=true;controls();notice();pass.value='';
      try{
        const key=verified||await Plog.keyFor(identity,secret);
        if(current!==generation)return;
        const endpoint='comments/'+id+(removing?'/'+removing+'/remove':'');
        const result=await request(endpoint,removing?{role:identity}:{role:identity,message:value},{key});
        update(id,result.stats,result.started);
        if(current!==generation)return;
        verified=key;storage.set('reply-role',role);
        drawIdentities();
        if(removing){
          messages=messages.filter(m=>m.id!==removing);
          cancelRemoval();
        }else{
          messages.push(result.item);
          text.value='';
        }
        render();
        if(!removing){
          list.scrollTop=list.scrollHeight;
          if(!reduced)bubbles.lastElementChild.querySelector('.message').animate(
            [{transform:'translateY(6px)',opacity:.25},{transform:'none',opacity:1}],{duration:180});
          sound('tap');
        }
      }catch(err){
        if(current!==generation)return;
        verified=null;drawIdentities();
        if(removing)cancelRemoval();
        notice(err.message);
      }finally{
        if(current===generation){busy=false;controls()}
      }
    };
    return {load:()=>request('posts'),sync,actions,open,close};
  }
  return {create};
})();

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
    const counts=new Map(),pending=new Set();
    let token,post=null,badge=0,role=storage.get('reply-role')==='owner'?'owner':'guest';
    let generation=0,readNumber=0,timer,toastTimer,reading=false,busy=false,verified=null;
    let messages=[],pendingRemoval=null;
    function headers(){
      if(!token){
        token=storage.get('reader');
        if(!/^[a-f0-9]{64}$/.test(token||'')){
          token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
          storage.set('reader',token);
        }
      }
      return {'X-Plog-Visitor':token};
    }
    async function request(path,data,key){
      if(!Plog.API)throw new Error('Open the local preview to join the conversation.');
      const options={headers:headers(),credentials:'omit',cache:'no-store',redirect:'error'};
      if(data){
        options.method='POST';options.headers['Content-Type']='application/json';
        if(key)options.headers['X-Plog-Key']=key;
        options.body=JSON.stringify(data);
      }
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),12000);
      try{
        const res=await fetch(Plog.API+path,{...options,signal:controller.signal});
        const json=await res.json();
        if(!res.ok){
          const reasons={password:'Check the password for this identity.',text:'Write a comment first.',
            missing:'This post has been removed.',forbidden:'This comment cannot be removed with this identity.'};
          throw new Error(reasons[json.error]||Plog.messages[json.error]||'Please try again.');
        }
        return json;
      }catch(e){
        if(e instanceof TypeError||e.name==='AbortError'||e instanceof SyntaxError)throw new Error('Couldn’t reach the album. Please try again.');
        throw e;
      }finally{clearTimeout(timeout)}
    }
    function notice(message=''){
      status.textContent=message;status.hidden=!message;
    }
    function explain(message){
      if(viewer.open)return notice(message);
      clearTimeout(toastTimer);toast.textContent=message;toast.hidden=false;
      toastTimer=setTimeout(()=>toast.hidden=true,3500);
    }
    function paint(group,id){
      const value=counts.get(id)||empty;
      const like=group.querySelector('.like-button');
      like.querySelector('span').textContent=value.hearts;
      like.setAttribute('aria-pressed',!!value.liked);
      like.setAttribute('aria-label',(value.liked?'Unlike':'Like')+' this post · '+value.hearts);
      const chat=group.querySelector('.comment-button');
      if(chat){
        chat.querySelector('span').textContent=value.comments;
        chat.setAttribute('aria-label','Comments · '+value.comments);
      }else $('#thread-count').textContent=value.comments;
    }
    function update(id,value){
      counts.set(id,value);
      for(const el of document.querySelectorAll('.print-actions[data-topic="'+id+'"]'))paint(el,id);
      if(post===id)paint(heading,id);
    }
    function sync(rows,number){
      if(!Array.isArray(rows))return;
      badge=number||0;
      const fresh=new Map(rows.map(row=>[row.post,row]));
      for(const id of new Set([...counts.keys(),...fresh.keys()])){
        if(!pending.has(id)&&post!==id)counts.set(id,fresh.get(id)||empty);
      }
      for(const el of document.querySelectorAll('.print-actions'))paint(el,el.dataset.topic);
      drawIdentities();
    }
    async function toggle(id,button){
      if(!id||pending.has(id))return;
      pending.add(id);
      const prev=counts.get(id)||empty,liked=!prev.liked;
      update(id,{...prev,liked,hearts:prev.hearts+(liked?1:-1)});
      if(liked&&!reduced)button.querySelector('svg').animate(
        [{transform:'scale(.84)'},{transform:'scale(1.34)'},{transform:'scale(1)'}],{duration:310});
      try{
        const result=await request('hearts/'+id,{liked});
        update(id,result.stats);
        if(liked)sound('tap');
      }catch(e){update(id,prev);explain(e.message)}
      finally{pending.delete(id)}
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
        if(!pending.has(id))update(id,data.stats);
        const height=list.scrollHeight,top=list.scrollTop;
        const atEnd=height-top-list.clientHeight<45;
        if(mode==='refresh'&&messages.length===data.stats.comments&&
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
          notice(e.message);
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
        const result=await request(endpoint,removing?{role:identity}:{role:identity,message:value},key);
        update(id,result.stats);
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
    return {headers,sync,actions,open,close};
  }
  return {create};
})();

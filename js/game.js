// Volcano Run is a second camera framing of the homepage. World distances
// are independent of viewport size. Two jumps, a grace period at a cliff,
// and input buffering make the same course playable on touch and keyboard.
const Game=(()=>{
  const {min,max,abs}=Math;
  const lava=261,goal=3328,dt=1/120;
  const floors=[
    [0,218,213],[244,197,118],[408,168,107],[568,205,146],
    [768,172,108],[921,197,187],[1163,156,109],[1329,185,97],
    [1490,214,128],[1660,175,152],[1874,138,98],[2033,171,109],
    [2201,200,178],[2432,162,106],[2608,197,91],[2754,155,120],
    [2931,189,112],[3097,164,97],[3242,192,286]
  ].map(([x,y,w],i)=>({x,y,w,index:i,checkpoint:[0,5,9,12,15].includes(i)}));
  const keys={ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',
    ArrowUp:'jump',w:'jump',W:'jump',' ':'jump'};
  function create({storage,sound,reduced}){
    const $=q=>document.querySelector(q),stage=$('#game'),pause=$('#pause');
    const held=new Set(),note=$('.game-note'),progress=$('.progress span');
    const state={mode:'home',amount:0,stageWidth:504,clock:0,camera:0,blast:-5,
      items:[],stones:[],sparks:[],vent:{x:346,y:80},floors,lava,goal};
    let checkpoint,noticeUntil,next,acc=0,last;
    function message(text,seconds=1.1){
      note.textContent=text;note.hidden=false;
      noticeUntil=state.clock+seconds;
    }
    function updateHUD(){
      $('#lives').setAttribute('aria-label',state.lives+(state.lives===1?' life left':' lives left'));
      [...$('#lives').children].forEach((el,i)=>el.classList.toggle('empty',i>=state.lives));
      $('#cakes b').textContent=state.score+' / '+state.items.length;
    }
    function releaseAll(){
      held.clear();
      document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('pressed'));
    }
    function setMode(mode) {
      releaseAll();
      const resume=state.mode==='paused'||state.mode==='lost'||state.mode==='won'||state.mode==='waiting';
      state.mode=mode;
      const playing=mode==='playing'||mode==='waiting';
      const overlay=['paused','won','lost'].includes(mode);
      stage.hidden=mode==='home';
      $('.game-cover').hidden=!overlay;
      $('.game-note').hidden=true;
      $('.key-guide').hidden=mode!=='waiting';
      $('.touch').hidden=!playing;
      pause.disabled=!playing&&mode!=='paused';
      pause.setAttribute('aria-label',mode==='paused'?'Resume game':'Pause game');
      pause.querySelector('use').setAttribute('href',mode==='paused'?'#play':'#pause-icon');
      $('#prize-print').hidden=mode!=='won';
      if(overlay){
        const total=state.items.length;
        const record=max(state.score,Number(storage.get('best'))||0);
        const copy={
          paused:['Paused','A little cake break by the volcano.','Resume'],
          lost:['Out of hearts','You found '+state.score+' of '+total+' cakes. Watch for the red marks where rocks will land.','Try again'],
          won:['You made it!','You brought home '+state.score+' of '+total+' cakes. Best run · '+record+' cakes.','Play again']
        }[mode];
        $('.game-cover h2').textContent=copy[0];$('.game-cover p').textContent=copy[1];
        $('#start').textContent=copy[2];$('#start').focus({preventScroll:true});
      }else if(playing)stage.focus({preventScroll:true});
      if(resume&&playing)stage.dispatchEvent(new Event('runresume'));
    }
    function updateCamera(){
      const w=state.stageWidth;
      state.camera=min(max(0,goal-w*.71),max(0,state.runner.x-min(134,w*.266)));
    }
    function respawn(hit){
      state.runner={x:checkpoint.x+45,y:checkpoint.y,vx:0,vy:0,face:1,ground:true,jumps:2,
        grace:.09,queue:0,invincible:hit?1.7:0};
      if(hit){state.stones=[];next=state.clock+2.55;state.warning=0;state.blast=-5}
      updateCamera();
    }
    function reset(){
      Object.assign(state,{clock:0,camera:0,lives:3,score:0,stones:[],sparks:[],warning:0,blast:-5});
      acc=0;checkpoint=floors[0];next=3.2;noticeUntil=0;
      state.items=floors.slice(1,-1).map(p=>({x:p.x+p.w/2,y:p.y-30,picked:false}));
      respawn(false);updateHUD();
      progress.style.transform='scaleX(0)';
    }
    function homeInert(value){
      document.body.classList.toggle('in-game',value);
      for(const el of document.querySelectorAll('.site-header, .intro, .island-actions, .education, footer'))el.inert=value;
    }
    function enter(){
      if(state.mode!=='home')return;
      last=document.activeElement;
      window.scrollTo({top:0,behavior:'instant'});
      reset();homeInert(true);setMode('waiting');sound('hi');
      stage.dispatchEvent(new Event('runstart'));
    }
    function leave(immediate=false){
      if(state.mode==='home')return;
      setMode('home');homeInert(false);
      if(immediate)state.amount=0;
      if(last&&last.focus)last.focus({preventScroll:true});
      stage.dispatchEvent(new Event('runend'));
    }
    function toggle(){
      if(state.mode==='playing'||state.mode==='waiting'){
        state.resumeMode=state.mode;setMode('paused');
      }else if(state.mode==='paused')setMode(state.resumeMode);
    }
    function restart(){reset();setMode('waiting');sound('hi')}
    function scatter(x,y,strong=false) {
      for(let j=0;j<(strong?22:10);j++)
        state.sparks.push({x,y,vx:(Math.random()-.5)*105,vy:-Math.random()*99,life:.33+Math.random()*.39,color:['#fff9dc','#ffb832','#ff6266','#ffed8a'][j%4]});
    }
    function damage(pit){
      const p=state.runner;
      if(p.invincible>0&&!pit)return;
      state.lives--;updateHUD();sound('hit');scatter(p.x,p.y-14,true);
      if(state.lives<=0){sound('over');setMode('lost');return}
      if(pit){respawn(true);message('Back to the flag!')}
      else{p.invincible=1.7;p.vy=-142;p.jumps=1;p.ground=false}
    }
    function eruption(){
      const p=state.runner,{x,y}=state.vent;
      state.blast=state.clock;state.warning=0;sound('boom');
      const targets=[p.x+p.vx*.24,p.x+141];
      if(p.x>1590)targets.push(p.x+230);
      targets.forEach((aim,i)=>{
        const place=floors.find(platform=>aim>=platform.x&&aim<platform.x+platform.w);
        state.stones.push({from:x+state.camera,to:aim,x:x+state.camera,y,startY:y,
          ground:place?place.y:lava,age:0,duration:1.32+i*.25});
      });
    }
    function step(){
      if(state.mode!=='playing')return;
      const p=state.runner;state.clock+=dt;
      if(noticeUntil&&state.clock>=noticeUntil){note.hidden=true;noticeUntil=0}
      p.invincible=max(0,p.invincible-dt);
      const dir=Number(held.has('right'))-Number(held.has('left'));
      const change=(dir?820:1120)*dt;
      p.vx+=max(-change,min(change,dir*139-p.vx));
      if(dir)p.face=dir;
      p.grace=p.ground ? .09 : max(0,p.grace-dt);
      if(!p.grace&&p.jumps===2)p.jumps=1;
      if(p.queue>0&&p.jumps>0){
        p.queue=0;p.jumps--;p.vy=p.jumps?-294:-269;
        p.ground=false;p.grace=0;sound('jump');scatter(p.x,p.y);
      }
      p.queue-=dt;
      const oldY=p.y;
      p.x=max(11,min(goal+32,p.x+p.vx*dt));
      p.vy=min(475,p.vy+dt*(p.vy<0&&!held.has('jump')?1030:792));
      p.y+=p.vy*dt;p.ground=false;
      if(p.vy>=0)for(const floor of floors){
        if(p.x+7<floor.x||p.x-7>floor.x+floor.w||oldY>floor.y+.01||p.y<floor.y)continue;
        p.y=floor.y;p.vy=0;p.ground=true;p.jumps=2;
        if(floor.checkpoint&&floor.x>checkpoint.x){
          checkpoint=floor;
          const refill=state.lives<3;
          if(refill){state.lives++;updateHUD()}
          sound('hi');message(refill?'Checkpoint! +1 heart':'Checkpoint!');
        }
        break;
      }
      if(p.y>lava+1){damage(true);return}
      for(const item of state.items){
        if(!item.picked&&abs(item.x-p.x)<18&&p.y>=item.y-9&&p.y-28<=item.y+8){
          item.picked=true;state.score++;sound('cake');scatter(item.x,item.y);updateHUD();
        }
      }
      if(p.x>=goal&&p.ground){
        p.invincible=0;state.stones=[];state.warning=0;
        storage.set('flag','yes');
        storage.set('best',max(state.score,Number(storage.get('best'))||0));setMode('won');sound('win');return;
      }
      updateCamera();
      if(state.clock>next-1&&!state.warning){
        state.warning=1;sound('warning');message('Eruption!',1);
      }
      if(state.clock>=next){eruption();next=state.clock+(p.x>1590?3.25:3.9)}
      for(const rock of state.stones){
        rock.age+=dt;
        const q=min(1,rock.age/rock.duration);
        rock.x=rock.from+(rock.to-rock.from)*q;
        rock.y=rock.startY+(rock.ground-rock.startY)*q-386*q*(1-q);
        if(abs(p.x-rock.x)<14&&abs((p.y-15)-rock.y)<18){damage(false);rock.hit=true}
        if(q===1||rock.hit){scatter(rock.x,rock.y,true);rock.hit=true}
      }
      state.stones=state.stones.filter(r=>!r.hit);
      for(const dot of state.sparks){dot.life-=dt;dot.vy+=320*dt;dot.x+=dot.vx*dt;dot.y+=dot.vy*dt}
      state.sparks=state.sparks.filter(a=>a.life>0);
    }
    function tick(elapsed,width){
      state.stageWidth=width;
      state.amount=Studio.clamp(state.amount+(state.mode==='home'?-1:1)*(reduced?1:elapsed/.98));
      if(state.amount===1&&state.mode==='playing'){
        acc+=min(.085,elapsed);
        while(acc>=dt){step();acc-=dt}
        progress.style.transform='scaleX('+min(1,state.runner.x/goal)+')';
      }
    }
    function press(key){
      if(state.mode==='waiting')setMode('playing');
      if(state.mode!=='playing')return;
      if(key==='jump')state.runner.queue=.12;
      held.add(key);
    }
    window.addEventListener('keydown',e=>{
      if(state.mode==='home'||e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.key==='Escape'){leave();return}
      if(e.key==='p'||e.key==='P'){if(!e.repeat)toggle();return}
      if(!keys[e.key]||(e.target.tagName==='BUTTON'&&e.key===' '))return;
      e.preventDefault();if(!e.repeat)press(keys[e.key]);
    });
    window.addEventListener('keyup',e=>held.delete(keys[e.key]));
    for(const btn of stage.querySelectorAll('[data-key]')){
      const key=btn.dataset.key;
      btn.addEventListener('pointerdown',e=>{
        e.preventDefault();btn.setPointerCapture(e.pointerId);press(key);btn.classList.add('pressed');
      });
      const up=()=>{btn.classList.remove('pressed');held.delete(key)};
      for(const type of ['lostpointercapture','pointercancel','pointerup'])btn.addEventListener(type,up);
    }
    const freeze=()=>{if(state.mode==='playing')toggle()};
    $('#start').onclick=()=>state.mode==='paused'?toggle():restart();
    $('#restart').onclick=restart;pause.onclick=toggle;
    $('[data-exit]').onclick=()=>leave();
    window.addEventListener('blur',freeze);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)freeze()});
    reset();
    return {state,enter,leave,tick};
  }
  return {create};
})();

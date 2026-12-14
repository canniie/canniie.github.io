// One continuous stage. The browser never swaps scenes or windows to start
// a run. The camera eases back while Kuromi leaps to the first outcrop.
const Volcano=(()=>{
  const mix=(a,b,t)=>a+(b-a)*t;
  // Direct links to the albums and hobbies need no 3D library or GPU context.
  // Request the world scripts together but execute them in document order.
  function loadWorld(){
    return Promise.all([...$('#island-code').content.querySelectorAll('script')].map(source=>
      new Promise((resolve,reject)=>{
        const tag=document.createElement('script');
        tag.async=false;tag.src=source.getAttribute('src');
        tag.onload=resolve;tag.onerror=reject;
        document.head.append(tag);
      })
    ));
  }
  const {sin,cos,min,max,abs,pow,PI}=Math;
  const $=q=>document.querySelector(q);
  const ui={
    '--ink':[0x33213c,0xfff4e5],'--soft-ink':[0x533950,0xffe8d9],
    '--blue':[0xad384b,0xffb595],'--line':[0x996f88,0xffccd6]
  };
  const skyStars=[[1,45],[34,35],[57,46],[64,67],[58,90],[68,110],[85,116],[97,109],[96,96],[87,91],[45,17],[51,1],[74,5],[20,9]];
  const bonds=[[13,1],[12,10],[11,10],[10,1],[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9]];
  function constellation(c,view,age) {
    const {clamp,smooth}=Studio;
    const {mx,my,mr,narrow,dark}=view;
    const f=smooth((8-age)/1.54)*dark;
    if(f===0)return;
    c.save();c.translate(mx-mr*(narrow?1.8:1.2),my+mr*1.28);
    const scale=mr*.016;
    c.scale(scale,scale);
    c.strokeStyle='#fff2d0';c.lineWidth=1.35;
    for(let i=0;i<bonds.length;i++){
      const v=clamp((age-.27)*9-i*.76);
      if(!v)break;
      const [a,b]=bonds[i],p=skyStars[a],q=skyStars[b];
      c.globalAlpha=f*.86;
      c.beginPath();c.moveTo(...p);c.lineTo(mix(p[0],q[0],v),mix(p[1],q[1],v));c.stroke();
      c.fillStyle=i===5?'#ffb182':'#fffee3';
      c.globalAlpha=f;Sky.glint(c,...p,6.7);Sky.glint(c,...q,5.4);
    }
    c.restore();
  }
  function create(options,game,album){
    const {sound,reduced,storage}=options;
    const stage=$('.landscape'),canvas=$('#world'),sky=$('#shore'),fire=$('#firelight');
    const state=game.state;
    let gfx,island,girl,prize,course,back,fx,vent,from,loc,hit;
    let loading=false,initialized=false;
    let completed=storage.get('flag')==='yes',captured=false;
    function initialize(){
      const {T}=Studio;
      back=sky.getContext('2d');fx=fire.getContext('2d');
      gfx=Studio.create(canvas);
      if(gfx){
        island=Island.create(gfx.scene);
        girl=Kuromi.create(gfx.scene);
      }
      vent=new T.Vector3();from=new T.Vector3();loc=new T.Vector3();hit=new T.Vector3();
      course=Course.create(gfx?.scene,state);
      initialized=true;
    }
    const view={t:0,w:0,h:0,veil:document.createElement('canvas')};
    let target=storage.get('night')==='yes'?1:0,dark=target;
    let frame=0,clock=0,t=0,age=100,since=100,auto=7,charge=0,hover=0;
    let down=-1,burstSize=1,look=0,offset=0,userTurn=0,turn=0,lastTheme=-1,drag,ratio;
    let visible=true,ready=false,drawn=0,releaseTimer;
    const crater=$('#crater'),resident=$('#islander'),moon=$('#sky-moon');
    function paintTheme(){
      if(lastTheme===dark)return;
      lastTheme=dark;
      const night=dark>.55;
      const style=document.documentElement.style;
      style.setProperty('--night',dark.toFixed(3));
      style.setProperty('--film',night?'#ffffff1c':'#fff7ef78');
      style.setProperty('--paper-color',night?'#211934':'#fff5ed');
      for(const [name,[a,b]] of Object.entries(ui)) {
        const end=night?b:a;
        const rgb=[16,8,0].map(k=>Math.round(mix((end>>k)&255,night?255:10,night?1-dark:dark)));
        style.setProperty(name,'rgba('+rgb.join(',')+','+(name === '--line' ? .36 : 1)+')');
      }
      $('meta[name=theme-color]').content=night?'#211934':'#fff0e5';
      for(const el of document.querySelectorAll('[data-light]')){
        const name=night?'Daylight':'Moonlight';
        el.setAttribute('aria-label',name);
        if(el.querySelector('span'))el.querySelector('span').textContent=name;
        if(el.querySelector('use'))el.querySelector('use').setAttribute('href',night?'#sun':'#moon');
      }
    }
    function setNight(light){
      target=light;storage.set('night',light?'yes':'no');sound(light?'moon':'sun');
      if(reduced){dark=target;paintTheme()}
      wake();
    }
    document.querySelectorAll('[data-light]').forEach(el=>el.onclick=()=>setNight(1-target));
    $('#zodiac').onclick=()=>{age=reduced?2:0;setNight(1);sound('stars')};
    function size(){
      const w=view.w=stage.clientWidth,h=view.h=stage.clientHeight;
      if(!w||!h)return;
      view.narrow=matchMedia('(max-width:760px), (max-aspect-ratio:4/5) and (max-width:1050px)').matches;
      view.bottom=$('.intro').offsetTop+$('.intro').offsetHeight;
      const pr=min(devicePixelRatio||1,view.narrow?1.45:1.6,1980/max(w,h),Math.sqrt(1950000/(w*h)));
      if(ratio===pr&&sky.width===Math.round(w*pr)&&sky.height===Math.round(h*pr))return;
      ratio=pr;
      for(const c of [sky,fire]){
        c.width=Math.round(w*pr);c.height=Math.round(h*pr);
        c.getContext('2d').setTransform(pr,0,0,pr,0,0);
      }
      if(gfx)gfx.size(w,h,pr);
    }
    function button(el,x,y,w,h){
      const pixel=i=>Math.round(i)+'px';
      const key=[x,y,w,h].map(pixel).join(' ');
      if(key===el.dataset.box)return;
      el.dataset.box=key;
      Object.assign(el.style,{left:pixel(x),top:pixel(y),width:pixel(w),height:pixel(h)});
    }
    // Capture only this site's canvases. No camera, upload or network access.
    function finishPhoto(){
      const {clamp}=Studio;
      const photo=document.createElement('canvas');
      photo.width=photo.height=760;
      const ctx=photo.getContext('2d');
      const size=min(view.w,view.h);
      const x=clamp((view.w*.583-size*.5)/max(1,view.w-size))*(view.w-size);
      const y=clamp((view.h*.61-size*.5)/max(1,view.h-size))*(view.h-size);
      for(const layer of gfx?[sky,canvas,fire]:[sky,fire]){
        const factor=layer.width/view.w;
        ctx.drawImage(layer,x*factor,y*factor,size*factor,size*factor,0,0,760,760);
      }
      album.finish(photo.toDataURL('image/jpeg',.9));
      sound('shutter');
    }
    function render(delta){
      const {clamp,smooth}=Studio;
      const {w,h,narrow}=view;
      if(!w||!h)return;
      const unit=min(w/(w<h?345:478),h/287);
      game.tick(delta,w/unit);
      const play=smooth(state.amount);
      if(!reduced&&state.mode!=='paused')t+=delta;
      if(!reduced)age+=delta;
      since+=delta;
      if(auto<=0&&state.mode==='home'&&!reduced&&down<0){since=0;auto=12.8;burstSize=.73}
      auto-=delta;
      if(down>=0) {
        charge=clamp((clock-down)/820);
        if(charge===1 && drag && !drag.moved)erupt();
      }
      else charge*=max(0,1-delta*6);
      const burst=state.mode==='home'?since/1.38:(state.clock-state.blast)/1.36;
      const power=burst<1?sin(PI*pow(burst,.62)):0;
      offset+=(look-offset)*min(1,5*delta);
      turn+=((userTurn+offset*.108)-turn)*min(1,6*delta);
      userTurn*=drag?1:max(0,1-1.85*delta);
      dark+=Math.sign(target-dark)*min(abs(target-dark),delta*1.22);
      paintTheme();
      if(drawn!==play){stage.parentElement.style.setProperty('--play',play.toFixed(3));drawn=play}
      const maxHome=narrow?max(.29,(h-view.bottom-20)/728):h/853;
      const homeScale=min(w/(narrow?925:1640),maxHome,1.425);
      const gameScale=min(w/1110,h/1030);
      const s=mix(homeScale,gameScale,play);
      const ground=h*(w < h ? .711 : .759);
      const track=ground-unit*218;
      const xx=mix(narrow?w*.496:min(w*.716,w*.5+434),w*((w < h ? .55 : .654)-state.camera*.000041),play);
      const baseY=mix(narrow?h-193*s:h*.765,ground-(w < h ? .162 : .097)*h,play);
      const waterY=baseY-59*s;
      const mx=mix(narrow?xx-s*294:xx-s*263,w*.226,play)-offset*s*9;
      const my=baseY-s*457;
      const mr=s*(narrow?63:57);
      Object.assign(view,{s,t,state,xx,baseY,mx,my,mr,waterY,play,dark,unit,track,offset,scroll:state.camera});
      Sky.scene(back,view);
      constellation(back,view,age);
      const p=state.runner;
      const jump=(!reduced?sin(play*PI):0);
      const midX=unit*(p.x-state.camera),midY=track+unit*p.y;
      const wave = play ? 0 : max(hover>.5 ? .96 : 0, max(0,sin(t*1.47))**4);
      if(gfx){
        const q=island.root;
        if(completed&&!prize){prize=Studio.group(island.root);Course.souvenir(prize)}
        if(prize)prize.visible=play<.75;
        q.position.set(xx,-baseY,0);q.scale.setScalar(s);
        q.rotation.order='XYZ';q.rotation.x=mix(.264,.194,play);
        q.rotation.y=turn*(1-play)-.08*play;
        island.animate(t,power,dark,charge);
        q.updateMatrixWorld();
        vent.set(...island.opening).applyMatrix4(q.matrixWorld);vent.y=-vent.y;
        from.set(...island.home).applyMatrix4(q.matrixWorld);from.y=-from.y;
      }else{
        vent.set(xx+32*s,baseY-360*s,0);from.set(xx-160*s,baseY-22*s,0);
      }
      if(gfx){
        hit.set(91,1,313).applyMatrix4(island.root.matrixWorld);
        view.foam=[hit.x,-hit.y];
      }else view.foam=null;
      state.vent.x=vent.x/unit;state.vent.y=(vent.y-track)/unit;
      const full=mix(s*1.18,unit*.232,play);
      loc.set(mix(from.x,midX,play),mix(from.y,midY,play)-jump*min(h*.23,218),0);
      view.hero={x:loc.x,y:loc.y,size:full};
      view.vent=vent;view.completed=completed;view.turn=turn;view.burstSize=play?1:burstSize;
      if(gfx){
        const puppet=girl.root;
        puppet.position.set(loc.x,-loc.y,mix(from.z+4*s,777,play));
        puppet.rotation.x=mix(.237,.112,play);puppet.scale.setScalar(full);
        puppet.visible=!play||p.invincible<=0||Math.floor(state.clock*12)%2===0;
        girl.animate(play?state.clock+t*.14:t,play*abs(p.vx)/139,play&&!p.ground?1:jump,p.face,play,wave,offset);
        course.arrange(view);
        gfx.render(xx,baseY-199*s,dark);
      }
      fx.clearRect(0,0,w,h);
      if(!gfx)PaperStage.paint(fx,view);
      Sky.volcano(fx,view,vent,burst,charge);
      course.paint(fx,view,vent);
      if(state.mode==='won'&&!captured){
        completed=captured=true;
        finishPhoto();
      }else if(state.mode!=='won') captured=false;
      if(!play){
        button(crater,xx+32*s,baseY-260*s,417*s,354*s);
        button(resident,xx-158*s,baseY-135*s,184*s,231*s);
        button(moon,mx,my+mr*.36,max(42,2*mr),max(42,mr*1.92));
      }
      ready=true;
    }
    function draw(now){
      frame=0;
      if(!visible||document.hidden)return;
      const delta=clock?min(.12,max(0,(now-clock)/1000)):0;
      const transitioning=state.amount>0&&state.amount<1;
      const delay=state.mode==='playing'||transitioning?0:1/30;
      if(delta>=delay||!ready){clock=now;render(delta)}
      const home=state.mode==='home';
      const moving=state.mode==='playing'||(home?state.amount>0:state.amount<1);
      const ambient=(home||state.mode==='waiting')&&(!reduced||down>=0||since<1.5);
      if(!frame&&(moving||ambient||target!==dark))frame=requestAnimationFrame(draw);
      if(!frame)clock=0;
    }
    function releaseBuffers(){
      releaseTimer=null;
      if(visible||!initialized)return;
      for(const layer of [sky,fire])layer.width=layer.height=1;
      gfx?.size(1,1,1);
      ratio=0;
    }
    function wake(){
      visible=!$('[data-page="about"]').hidden && !document.hidden && stage.getBoundingClientRect().bottom>0;
      if(target!==dark&&!visible){
        dark=target;paintTheme();
      }
      if(!visible){
        cancelAnimationFrame(frame);frame=clock=0;
        if(initialized&&ratio&&!releaseTimer)releaseTimer=setTimeout(releaseBuffers,12000);
        return;
      }
      if(releaseTimer){clearTimeout(releaseTimer);releaseTimer=null}
      if(!initialized){
        if(loading)return;
        if(typeof PaperStage==='undefined'){
          loading=true;
          loadWorld().then(()=>{loading=false;wake()},()=>{
            const retry=document.createElement('button');
            retry.className='circle';retry.textContent='↻';retry.title='Reload the island';
            retry.onclick=()=>location.reload();
            stage.append(retry);
          });
          return;
        }
        initialize();
      }
      size();ready=false;
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function erupt(){
      crater.classList.add('touched');
      if(state.mode!=='home')return;
      burstSize=.98+.26*charge;auto=11.8;since=0;down=-1;sound('boom');wake();
    }
    crater.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      down=performance.now();
      drag={x:e.clientX,moved:false};crater.setPointerCapture(e.pointerId);wake();
    };
    crater.onpointermove=e=>{
      if(!drag||!e.isPrimary)return;
      const dx=e.clientX-drag.x;
      if(abs(dx)>9)drag.moved=true;
      if(drag.moved)crater.classList.add('touched');
      if(drag.moved)userTurn=max(-.66,min(.66,dx/(view.s*307)));
    };
    crater.onpointercancel=()=>{drag=null;down=-1};
    crater.onlostpointercapture=()=>{drag=null;down=-1};
    crater.onpointerup=e=>{
      if(!e.isPrimary)return;
      if(down>=0&&drag&&!drag.moved)erupt();drag=null;down=-1;
    };
    crater.onclick=e=>{if(!e.detail)erupt()};
    resident.onpointerenter=()=>hover=1;resident.onpointerleave=()=>hover=0;
    window.addEventListener('pointermove',e=>{if(!reduced)look=e.clientX/innerWidth*2-1},{passive:true});
    window.addEventListener('resize',wake);
    window.addEventListener('scroll',()=>{
      if(!visible||stage.getBoundingClientRect().bottom<=0)wake();
    },{passive:true});
    document.addEventListener('visibilitychange',wake);
    $('#game').addEventListener('runstart',wake);
    $('#game').addEventListener('runresume',wake);
    $('#game').addEventListener('runend',wake);
    new ResizeObserver(wake).observe(stage);
    document.fonts.ready.then(wake);
    paintTheme();
    return {wake,erupt};
  }
  return {create};
})();

// Each hobby points to its first print. Standalone photographs keep their
// full compositions in the viewer. The illustrations share a contact sheet.
const Journal = (() => {
  const concertIndex = 3;
  const interests = [
    ['Photography', 'Sometimes I point my camera at a window. I love how the rain turns everything behind it into a watercolor.', 2, 0, 0],
    ['Dancing', 'The best part of learning a routine is the moment I stop counting and just dance.', 0, 0, 7],
    ['Scenery', 'Window seat, please. I could spend the entire trip watching the view change.', 2, 1, 4],
    ['Little cakes', 'Small cakes leave room for a second flavor. I always save a blueberry for the last bite.', 0, 1, 6],
    ['Badminton', 'My favorite sound on the court is the steady rhythm of a long rally.', 1, 0, 8],
    ['Matcha', 'Lattes, ice cream, cookies, cake… if there’s matcha in it, I want a bite.', 1, 1, 5],
    ['Cai Xukun', 'One song by 蔡徐坤 is never just one song. I always hit replay.', 'images/kun-thumb.webp', null, concertIndex]
  ];
  const pictures = [
    ['Behind the lens', 'The smiley face comes along for every shot.', 'A black camera on a strap below a little smiley face', 'images/camera.jpg', 'images/camera-thumb.webp'],
    ['Rain in focus', 'I focused on the drops and let the petals go soft.', 'A pale pink flower behind rain-speckled glass', 'images/rain-flower.jpg', 'images/rain-flower-thumb.webp'],
    ['Watercolors', 'A wash of coral and blue, painted by the rain.', 'Coral, lavender and blue light diffused by a wet window', 'images/rain-pastel.jpg', 'images/rain-pastel-thumb.webp'],
    ['KUN', 'Cai Xukun on stage. I love this moment in black and white.', 'Cai Xukun singing on a concert screen beside the letters KUN', 'images/kun-live.jpg'],
    ['A piece of blue', 'One little sail, a whole lot of sea.', 'Sailboat, wildflowers and a blue sea', null],
    ['Matcha hour', 'Even the table matches my matcha.', 'A cup of iced matcha and a wrapped straw on a sunlit green table', 'images/iced-matcha.jpg', 'images/iced-matcha-thumb.webp'],
    ['Saved for last', 'Two forks, three blueberries. Who gets the last one?', 'A pink and green slice of cake topped with three blueberries beside two forks', 'images/blueberry-cake.jpg', 'images/blueberry-cake-thumb.webp'],
    ['On tiptoe', 'Light dancing before anyone else arrives.', 'Slippers in a sunlit dance studio', 0, 2],
    ['One more rally', 'A pause between games.', 'Racket and shuttlecock on a blue court', 1, 2],
    ['Look up', 'If I could keep just one light on, it would be this one.', 'Moon above rose-tinted clouds', 0, 1]
  ];
  const kunIndex = interests.findIndex(item => item[4] === concertIndex);
  const photoLinks = new Map([['photography', 0], ['kun', concertIndex], ['matcha', 5], ['cake', 6]]);

  const $ = q => document.querySelector(q);
  const $$ = q => [...document.querySelectorAll(q)];
  const wrap = (n, length) => (n % length + length) % length;
  const distance = (n, length) => wrap(n + length / 2, length) - length / 2;

  // One turn of the wheel is continuous. The selected item snaps into place
  // when a finger lifts. Vertical gestures remain available for page scrolling.
  function wheel(stage, count, layout, onChange, reduced) {
    let pos = 0, selected = 0, drag, frame, blocked = false;
    const turnTo = (n, instant = false) => {
      cancelAnimationFrame(frame);
      selected = wrap(n, count);
      onChange(selected);
      const from = pos;
      const delta = distance(selected - pos, count);
      const duration = 640 + Math.abs(delta) * 65;
      const start = performance.now();
      function move(now) {
        const t = Math.min(1, (now - start) / duration);
        pos = from + delta * (1 - (1 - t) ** 4);
        layout(pos, selected);
        if (t < 1) frame = requestAnimationFrame(move);
      }
      if (reduced || instant || Math.abs(delta) < .001) {
        pos = selected;
        layout(pos, selected);
      } else frame = requestAnimationFrame(move);
    };
    stage.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || stage.classList.contains('grid')) return;
      blocked = false;
      drag = { x:e.clientX, pos, width:Math.max(115, stage.clientWidth / 4) };
    });
    stage.addEventListener('pointermove', e => {
      if (!drag || !e.isPrimary || !e.buttons) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) < 6 && !blocked) return;
      if (!blocked) {
        stage.setPointerCapture(e.pointerId);
        stage.classList.add('turning');
        blocked = true;
        cancelAnimationFrame(frame);
      }
      pos = drag.pos - dx / drag.width;
      layout(pos, wrap(Math.round(pos), count));
    });
    function release() {
      if (drag && blocked) {
        stage.classList.remove('turning');
        const d = pos - drag.pos;
        const step = Math.abs(d) > .12 ? Math.sign(d) * Math.max(1,Math.round(Math.abs(d))) : 0;
        turnTo(Math.round(drag.pos) + step);
        setTimeout(() => blocked = false, 35);
      }
      drag = null;
    }
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    // A touch can transfer implicit capture from a print to its stage.
    stage.addEventListener('lostpointercapture', e => { if (e.target === stage) release() });
    stage.addEventListener('click', e => {
      if (blocked) { e.preventDefault(); e.stopPropagation() }
    },true);
    return { turnTo, setLength:n=>count=n, step:n=>turnTo(selected+n), refresh:()=>layout(pos,selected), get selected(){return selected} };
  }

  function create({sound, reduced, storage}) {
    const charms = [], dots = [], prints = new Map();
    const stage = $('.carousel'), windowEl = $('.photo-window'), viewer = $('#viewer');
    let active, grid = false, openIndex = 0, pendingPrint = null;
    const toPlog = $('.hobbies .next-link');
    toPlog.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      pendingPrint = interests[hobbyWheel.selected][4];
    });
    interests.forEach(([title, , x, y], i) => {
      const item = document.createElement('button');
      const gem = document.createElement('span');
      item.className = 'charm';
      item.setAttribute('aria-label', title);
      item.title = title;
      if (typeof x === 'string') {
        gem.className = 'portrait';
        gem.style.backgroundImage = 'url(' + JSON.stringify(x) + ')';
      } else {
        gem.style.backgroundPosition = (x * 50) + '% ' + (y * 100) + '%';
      }
      gem.style.animationDelay = -i * .86 + 's';
      item.append(gem);
      item.onclick = () => {
        if (hobbyWheel.selected === i) toPlog.click();
        else hobbyWheel.turnTo(i);
      };
      $('#charms').append(item);
      charms.push(item);

      const dot = document.createElement('button');
      dot.setAttribute('aria-label', 'Show ' + title);
      dot.onclick = () => hobbyWheel.turnTo(i);
      $('.positions').append(dot);
      dots.push(dot);
    });

    function arrangeCharms(pos) {
      const narrow = innerWidth < 690;
      charms.forEach((item,i) => {
        const angle = (i-pos) * Math.PI * 2 / interests.length;
        const z = (Math.cos(angle) + 1) / 2;
        const x = 50 + (narrow ? 39 : 44) * Math.sin(angle) * (.49 + z*.77);
        const y = 18 + 50*z;
        const scale = .33 + .37 * z + .30 * z ** 7;
        item.style.left = x + '%';
        item.style.top = y + '%';
        item.style.transform = 'translate(-50%,-50%) scale('+scale+') rotate('+(Math.sin(angle)*13)+'deg)';
        item.style.zIndex = Math.round(z * 20);

      });
    }
    function changeHobby(i) {
      const [title,note] = interests[i];
      const copy = $('.hobby-copy');
      charms.forEach((charm, index) => {
        const name = interests[index][0];
        charm.title = index === i ? 'See ' + name + ' in my plog' : name;
        charm.setAttribute('aria-label',charm.title);
        charm.setAttribute('aria-pressed', index === i);
      });
      const entry = [...photoLinks].find(([,index]) => index === interests[i][4])?.[0];
      toPlog.setAttribute('href', entry ? '#plog/' + entry : '#plog');
      copy.querySelector('h2').textContent = title;
      copy.querySelector('p').textContent = note;
      dots.forEach((dot,index)=>dot.setAttribute('aria-pressed',i === index));
      if (!reduced) copy.animate([{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:500});
      if (active === 'hobbies') sound('note'+i);
    }
    const hobbyWheel=wheel(stage,interests.length,arrangeCharms,changeHobby,reduced);
    $$('[data-turn]').forEach(b=>b.onclick=()=>hobbyWheel.step(Number(b.dataset.turn)));
    hobbyWheel.turnTo(0,true);

    // Stable IDs keep hobby links and the finish print attached to the
    // same photo when a new upload arrives at the front of the stack.
    const portrait={id:'portrait',title:'Hi, it’s me',caption:'A little time on the other side of the lens.',
      alt:'Yincan in a white sweater, resting her cheek on her hand',label:'Yincan · A portrait',
      image:'images/yincan.jpg',thumb:'images/yincan-thumb.webp'};
    const originals=pictures.map(([title,caption,alt,x,y],i)=>{
      const photo=typeof x==='string';
      return {
        id:'local-'+i,title,caption,alt,
        ...(photo?{image:x,thumb:y}:{x,y}),
        label:i<concertIndex?'My photography · '+(i+1)+' of '+concertIndex:
          i===concertIndex?'On repeat · 蔡徐坤':photo?'A little café break':'An illustrated journal entry'
      };
    });
    const souvenir=src=>({id:'finish',title:'Volcano Run',caption:'Kuromi brought a flag back to the island.',
      alt:'Kuromi at the finish line on Volcano Island',image:src,label:'A souvenir from Volcano Run'});
    const saved=storage.get('finish-photo');
    if(saved&&/^data:image\/(?:png|jpeg|webp);base64,/.test(saved))originals.push(souvenir(saved));

    let space='owner',cards=[],preserve=false,refreshOnClose=false;
    const photos=$('.photographs'),empty=$('.empty-stack');
    const conversation=Conversation.create({storage,sound,reduced});
    const cloud=Plog.create((target,id)=>{
      if(!target&&active!=='plog')return;
      if(!target&&viewer.open){refreshOnClose=true;return}
      if(target){
        history.replaceState(null,'',target==='guest'?'#plog/guests':'#plog');
        space=target;preserve=true;
        rebuild(id||cards[openIndex+1]?.id);
        sound('shutter');
      }else{
        const keep=preserve||filmWheel.selected!==0;
        rebuild(keep?cards[filmWheel.selected]?.id:null);
      }
    },conversation);
    for(const button of $$('[data-compose]'))button.onclick=()=>cloud.compose(space);
    function finish(src) {
      storage.set('finish-photo',src);
      originals[pictures.length]=souvenir(src);
      pendingPrint=pictures.length;
      updateStacks();
    }
    function paintPhoto(el,item) {
      el.setAttribute('aria-label',item.alt);
      const url=item.thumb||item.image;
      const concert=item===originals[concertIndex];
      el.classList.toggle('concert',concert);
      el.classList.toggle('seaside',item.x===null);
      el.style.backgroundImage=url?'url('+JSON.stringify(url)+')':'';
      el.style.backgroundSize=url?(concert?'contain':'cover'):'';
      el.style.backgroundPosition=url||item.x===null?'center':item.x*50+'% '+item.y*50+'%';
    }
    function updateStacks(){
      for(const tab of $$('[data-stack]')){
        const key=tab.dataset.stack;
        const group=key==='owner'?[...cloud.stored.owner,portrait,...originals]:cloud.stored.guest;
        if(key===space)tab.setAttribute('aria-current','page');
        else tab.removeAttribute('aria-current');
        tab.querySelector('small').textContent=group.length+(group.length===1?' post':' posts');
        [...tab.querySelectorAll('i')].reverse().forEach((layer,i)=>{
          const item=group[i],url=item?.thumb||item?.image;
          layer.style.backgroundImage=url?'url('+JSON.stringify(url)+')':'';
          layer.classList.toggle('vacant',!item);
        });
      }
    }
    function addPrint(item,i){
      const card=document.createElement('article'),print=document.createElement('button');
      card.className='print-card';
      const image=document.createElement(item.thumb?'img':'span'),name=document.createElement('span');
      print.className='enlargement';
      print.tabIndex=0;
      image.className='print-photo';
      if(item.thumb){
        image.loading='lazy';image.decoding='async';image.alt=item.alt;image.draggable=false;
        image.src=item.thumb;
      }else{
        image.setAttribute('role','img');
        paintPhoto(image,item);
      }
      name.textContent=item.title;
      print.append(image,name);
      if(item.kind==='live'||item.kind==='gif'){
        const badge=document.createElement('small');badge.className='media-badge';
        badge.textContent=item.kind==='live'?'Live':'GIF';image.after(badge);
      }
      print.onclick=()=>openPicture(i);
      print.onfocus=()=>{
        if(!grid&&print.matches(':focus-visible')&&!viewer.open)filmWheel.turnTo(i);
      };
      card.append(print,conversation.actions(item,()=>openPicture(i,true)));
      photos.append(card);
      prints.set(i,card);
    }
    function rebuild(id,animate=false){
      updateStacks();
      cards=space==='owner'?[...cloud.stored.owner,portrait,...originals]:[...cloud.stored.guest];
      const blank=!cards.length;
      empty.hidden=!blank;
      windowEl.hidden=blank;
      $('.view-options').hidden=blank;
      $('.film-controls').hidden=blank||grid;
      for(const b of $$('[data-film]'))b.disabled=cards.length<2;
      $('.disclosure').hidden=blank;
      photos.replaceChildren();prints.clear();
      if(grid||cards.length<=12)cards.forEach(addPrint);
      filmWheel.setLength(Math.max(1,cards.length));
      filmWheel.turnTo(Math.max(0,cards.findIndex(p=>p.id===id)),true);
      if(animate&&!reduced){
        (blank?empty:photos).animate([{opacity:.25,transform:'translateY(10px) rotate(-1.4deg)'},{opacity:1,transform:'none'}],{duration:430,easing:'ease-out'});
      }
    }
    function spread(pos,selected) {
      if(active!=='plog'||grid||!cards.length)return;
      // Keep just the current photo and its neighbors in the film strip.
      if(cards.length>12){
        const center=Math.round(pos);
        for(const [i,el] of prints){
          if(Math.abs(distance(i-center,cards.length))>4){el.remove();prints.delete(i)}
        }
        for(let d=-4;d<=4;d++){
          const i=wrap(center+d,cards.length);
          if(!prints.has(i))addPrint(cards[i],i);
        }
      }
      const narrow=innerWidth<690;
      const width=photos.firstElementChild.offsetWidth;
      prints.forEach((el,i)=>{
        const d=distance(i-pos,cards.length),k=Math.abs(d);
        const a=Math.min(k,2.5);
        const y=width*.12*Math.sin(d*.97)+width*.031*Math.cos(d*1.82);
        const x=d*width*(narrow?1.045:1.04-.03*a);
        const turn=5.7*Math.cos(d*1.27)-4.7;
        el.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+turn+'deg) scale('+(1-.048*a)+')';
        el.style.visibility=k>3.35?'hidden':'visible';
        el.style.zIndex=12-Math.round(k*3);
        const focus=i===selected;
        if(el.firstElementChild.tabIndex!==(focus?0:-1)){
          for(const action of el.querySelectorAll('button'))action.tabIndex=focus?0:-1;
        }
      });
    }
    function updateCounter(n){
      const item=cards[n];
      $('.counter').textContent=String(n+1).padStart(2,'0')+'   /   '+cards.length;
      $('.disclosure').textContent=grid?(space==='guest'?'Notes from visitors':'Photography, favorites and illustrations'):item?.credit||item?.label||'';
    }
    const filmWheel=wheel(windowEl,1,spread,updateCounter,reduced);
    let lastWheel=0;
    windowEl.addEventListener('wheel',e=>{
      if(grid||cards.length<2||Math.abs(e.deltaX)<Math.abs(e.deltaY)||Math.abs(e.deltaX)<2)return;
      e.preventDefault();
      if(performance.now()-lastWheel>340){
        lastWheel=performance.now();filmWheel.step(Math.sign(e.deltaX));sound('tap');
      }
    },{passive:false});

    const live=$('.live-frame'),video=live.querySelector('video'),play=$('.play-live');
    const playError=live.querySelector('p');
    function stopClip(){
      if(!video.hasAttribute('src'))return;
      video.controls=false;video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();
    }
    function endClip(){
      play.hidden=false;
      video.controls=false;
      video.load();
    }
    function playClip(){
      if(!video.paused)return;
      play.hidden=true;
      video.controls=true;
      video.play().catch(e=>{
        if(e.name==='AbortError')return;
        play.hidden=false;
        playError.hidden=false;
        playError.textContent='Your browser can’t play this motion clip.';
      });
    }
    play.onclick=playClip;
    video.addEventListener('click',()=>{if(!video.controls)playClip()});
    video.addEventListener('ended',endClip);
    viewer.addEventListener('close',()=>{
      if(viewer.open)return;
      stopClip();conversation.close();
      $('#viewer .original').removeAttribute('src');
      if(refreshOnClose){refreshOnClose=false;if(active==='plog')rebuild(cards[openIndex]?.id)}
    });
    $('#remove-post').onclick=()=>cloud.compose('owner',cards[openIndex]);
    function openPicture(n,focusReply=false) {
      if(!cards.length)return;
      const i=openIndex=wrap(n,cards.length),item=cards[i];
      preserve=true;
      stopClip();
      const target=$('#viewer .print-photo'),full=$('#viewer .original');
      live.hidden=!item.clip;
      target.hidden=!!item.image;
      full.hidden=!item.image||!!item.clip;
      if(full.hidden)full.removeAttribute('src');
      if(item.clip){
        play.hidden=false;playError.hidden=true;
        video.controls=false;video.muted=true;
        video.poster=item.image;video.src=item.clip;
      }else if(item.image){
        full.src=item.image;
        full.alt=item.alt;
      }else paintPhoto(target,item);
      $('#caption').textContent=item.title;
      $('.caption-row p').textContent=item.caption===item.title?'':item.caption;
      $('.post-credit').hidden=!item.space;
      $('.post-credit span').textContent=item.credit||'';
      for(const b of $$('[data-film]'))b.disabled=cards.length<2;
      if(!viewer.open)viewer.showModal();
      else if(!reduced)(item.clip?live:item.image?full:target).animate([{opacity:.3},{opacity:1}],{duration:270});
      if(!grid)filmWheel.turnTo(i);
      conversation.open(item.id,focusReply);
      sound('shutter');
    }
    function scrollFilm(d) {
      if(cards.length<2)return;
      if(viewer.open)openPicture(openIndex+d);
      else if(!grid){filmWheel.step(d);sound('tap')}
    }
    $$('[data-film]').forEach(b=>b.onclick=()=>scrollFilm(Number(b.dataset.film)));
    function viewMode(asGrid,refresh=true){
      grid=asGrid;
      windowEl.classList.toggle('grid',grid);
      $('.film-controls').hidden=grid||!cards.length;
      updateCounter(filmWheel.selected);
      $$('[data-view]').forEach(s=>s.setAttribute('aria-pressed',(s.dataset.view==='grid')===grid));
      if(refresh)rebuild(cards[filmWheel.selected]?.id);
    }
    $$('[data-view]').forEach(b=>b.onclick=()=>{
      viewMode(b.dataset.view==='grid');
      if(!reduced)windowEl.animate([{opacity:.25},{opacity:1}],{duration:400});
    });
    let startX;
    viewer.addEventListener('touchstart',e=>{
      startX=e.target.closest('.media-stage')&&!e.target.closest('button,video')?e.touches[0].clientX:null;
    },{passive:true});
    viewer.addEventListener('touchend',e=>{
      if(startX===null)return;
      const dx=e.changedTouches[0].clientX-startX;
      if(Math.abs(dx)>55&&!video.controls)scrollFilm(dx>0?-1:1);
    },{passive:true});

    document.addEventListener('keydown',e=>{
      if(e.target.closest?.('input,textarea,.thread')||!$('#game').hidden||$('#composer').open||e.target===video||!['ArrowLeft','ArrowRight'].includes(e.key)||active==='about')return;
      const d=e.key==='ArrowLeft'?-1:1;
      if(active==='hobbies')hobbyWheel.step(d);
      if(active==='plog')scrollFilm(d);
      e.preventDefault();
    });
    function show(page,entry){
      active=page;
      if(active==='hobbies'){
        if(entry==='kun')hobbyWheel.turnTo(kunIndex,true);
        else hobbyWheel.refresh();
      }
      if(active!=='plog'){
        photos.replaceChildren();prints.clear();
        return;
      }
      if(photoLinks.has(entry))pendingPrint=photoLinks.get(entry);
      const nextSpace=entry==='guests'?'guest':'owner';
      const changed=space!==nextSpace;
      space=nextSpace;
      const target=originals[pendingPrint];
      preserve=!!target;
      pendingPrint=null;
      if(target&&grid)viewMode(false,false);
      rebuild(target?.id,changed);
      if(target){
        if(!reduced)prints.get(filmWheel.selected).querySelector('.print-photo').animate([
          {filter:'brightness(2.2) saturate(.15)',opacity:.28},
          {filter:'brightness(1) saturate(1)',opacity:1}
        ],{duration:1050,easing:'ease-out'});
        sound('shutter');
      }
      cloud.load();
    }
    window.addEventListener('resize',()=>{
      if(active==='hobbies')hobbyWheel.refresh();
      if(active==='plog')filmWheel.refresh();
    });
    return {show,finish};
  }
  return {create};
})();

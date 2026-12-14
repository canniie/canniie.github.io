// Each hobby points to its first print. Standalone photographs keep their
// full compositions in the viewer. The illustrations share a contact sheet.
const Journal = (() => {
  const concertIndex = 3;
  const interests = [
    ['Photography', 'Sometimes I point my camera at a window. I love how the rain turns everything behind it into a watercolor.', 2, 0, 0],
    ['Dancing', 'The best part of learning a routine is the moment I stop counting and just dance.', 0, 0, 7],
    ['Scenery', 'Window seat, please. I could spend the entire trip watching the view change.', 2, 1, 4],
    ['Little cakes', 'Small cakes leave room for a second flavor. I save the strawberry for last.', 0, 1, 6],
    ['Badminton', 'My favorite sound on the court is the steady rhythm of a long rally.', 1, 0, 8],
    ['Matcha', 'Lattes, ice cream, cookies, cake… if there’s matcha in it, I want a bite.', 1, 1, 5],
    ['Cai Xukun', 'One song by 蔡徐坤 is never just one song. I always hit replay.', 'images/kun.webp', null, concertIndex]
  ];
  const pictures = [
    ['Behind the lens', 'The smiley face comes along for every shot.', 'A black camera on a strap below a little smiley face', 'images/camera.jpg'],
    ['Rain in focus', 'I focused on the drops and let the petals go soft.', 'A pale pink flower behind rain-speckled glass', 'images/rain-flower.jpg'],
    ['Watercolors', 'A wash of coral and blue, painted by the rain.', 'Coral, lavender and blue light diffused by a wet window', 'images/rain-pastel.jpg'],
    ['KUN', 'Cai Xukun on stage. I love this moment in black and white.', 'Cai Xukun singing on a concert screen beside the letters KUN', 'images/kun-live.jpg'],
    ['A piece of blue', 'One little sail, a whole lot of sea.', 'Sailboat, wildflowers and a blue sea', null],
    ['Matcha hour', 'Before the first stir.', 'Iced matcha and milk in a sunbeam', 0, 0],
    ['Saved for last', 'The strawberry, of course.', 'Strawberry shortcake', 2, 0],
    ['On tiptoe', 'Light dancing before anyone else arrives.', 'Slippers in a sunlit dance studio', 0, 2],
    ['One more rally', 'A pause between games.', 'Racket and shuttlecock on a blue court', 1, 2],
    ['Look up', 'If I could keep just one light on, it would be this one.', 'Moon above rose-tinted clouds', 0, 1]
  ];
  const kunIndex = interests.findIndex(item => item[4] === concertIndex);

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
    const charms = [], dots = [], prints = [];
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
      toPlog.setAttribute('href', i === kunIndex ? '#plog/kun' : i === 0 ? '#plog/photography' : '#plog');
      copy.querySelector('h2').textContent = title;
      copy.querySelector('p').textContent = note;
      dots.forEach((dot,index)=>dot.setAttribute('aria-pressed',i === index));
      if (!reduced) copy.animate([{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:500});
      if (active === 'hobbies') sound('note'+i);
    }
    const hobbyWheel=wheel(stage,interests.length,arrangeCharms,changeHobby,reduced);
    $$('[data-turn]').forEach(b=>b.onclick=()=>hobbyWheel.step(Number(b.dataset.turn)));
    hobbyWheel.turnTo(0,true);

    function paintPhoto(el,item) {
      const [, , label,x,y] = item;
      el.setAttribute('aria-label',label);
      const individual = typeof x === 'string';
      el.classList.toggle('seaside', x === null);
      el.style.backgroundImage = individual ? 'url(' + JSON.stringify(x) + ')' : '';
      const concert = item === pictures[concertIndex];
      el.classList.toggle('concert', concert);
      el.style.backgroundSize = individual ? (concert ? 'contain' : 'cover') : '';
      el.style.backgroundPosition = individual || x === null ? 'center' : x*50+'% '+y*50+'%';
    }
    function addPrint(item,i){
      const print = document.createElement('button');
      const image = document.createElement('span'), name = document.createElement('span');
      print.className = 'enlargement';
      image.className = 'print-photo';
      image.setAttribute('role','img');
      paintPhoto(image,item);
      name.textContent = item[0];
      print.append(image,name);
      print.onclick = () => openPicture(i);
      print.onfocus = () => {
        if (!grid && print.matches(':focus-visible') && !viewer.open) filmWheel.turnTo(i);
      };
      $('.photographs').append(print);
      prints.push(print);
    }
    const finishIndex=pictures.length;
    const finishImage=storage.get('finish-photo');
    const souvenir=src=>['Volcano Run','Kuromi brought a flag back to the island.','Kuromi at the finish line on Volcano Island',src];
    if(finishImage && /^data:image\/(?:png|jpeg|webp);base64,/.test(finishImage))pictures.push(souvenir(finishImage));
    pictures.forEach(addPrint);
    function finish(src) {
      storage.set('finish-photo',src);
      pictures[finishIndex]=souvenir(src);
      if (prints.length === finishIndex) {
        addPrint(pictures[finishIndex],finishIndex);
        filmWheel.setLength(pictures.length);
      } else paintPhoto(prints[finishIndex].firstChild,pictures[finishIndex]);
      filmWheel.turnTo(finishIndex,true);
      pendingPrint=finishIndex;
    }
    function spread(pos,selected) {
      if (grid) return;
      const narrow=innerWidth<690;
      const width=prints[0].offsetWidth;
      prints.forEach((el,i)=>{
        const d=distance(i-pos,pictures.length),k=Math.abs(d);
        const a=Math.min(k,2.5);
        const y=width*.12*Math.sin(d*.97) + width*.031*Math.cos(d*1.82);
        const x=d * width * (narrow?1.045:1.04-.03*a);
        const turn=5.7*Math.cos(d*1.27)-4.7;
        el.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+turn+'deg) scale('+(1-.048*a)+')';
        el.style.visibility=k > 3.35?'hidden':'visible';
        el.style.zIndex=12-Math.round(k*3);
        el.tabIndex=i===selected?0:-1;
      });
    }
    function updateCounter(n){
      $('.counter').textContent=String(n+1).padStart(2,'0')+'   /   '+pictures.length;
      $('.disclosure').textContent = grid ? 'Photography, favorites and illustrations'
        : n < concertIndex ? 'My photography · ' + (n+1) + ' of ' + concertIndex
        : n === concertIndex ? 'On repeat · 蔡徐坤'
        : n === finishIndex ? 'A souvenir from Volcano Run' : 'An illustrated journal entry';
    }
    const filmWheel=wheel(windowEl,pictures.length,spread,updateCounter,reduced);
    let lastWheel=0;
    windowEl.addEventListener('wheel',e=>{
      if (grid || Math.abs(e.deltaX) < Math.abs(e.deltaY) || Math.abs(e.deltaX) < 2) return;
      e.preventDefault();
      if (performance.now()-lastWheel>340) {
        lastWheel=performance.now();filmWheel.step(Math.sign(e.deltaX));
      }
    },{passive:false});
    filmWheel.turnTo(0,true);
    function openPicture(n) {
      const i = openIndex = wrap(n,pictures.length);
      const target=$('#viewer .print-photo');
      const full=$('#viewer .original');
      const [, ,alt,src]=pictures[i];
      const single=typeof src==='string';
      target.hidden=single;
      full.hidden=!single;
      if(single){
        full.src=src;
        full.alt=alt;
      }else paintPhoto(target,pictures[i]);
      $('#caption').textContent=pictures[i][0];
      $('.caption-row p').textContent=pictures[i][1];
      if (!viewer.open) viewer.showModal();
      else if (!reduced) target.animate([{opacity:.2},{opacity:1}],{duration:360});
      if (!grid) filmWheel.turnTo(i);
      sound('shutter');
    }
    function scrollFilm(d) {
      if (viewer.open) openPicture(openIndex+d);
      else if (!grid) { filmWheel.step(d); sound('tap') }
    }
    $$('[data-film]').forEach(b=>b.onclick=()=>scrollFilm(Number(b.dataset.film)));
    $$('[data-view]').forEach(b=>b.onclick=()=>{
      grid=b.dataset.view==='grid';
      windowEl.classList.toggle('grid',grid);
      $('.film-controls').hidden=grid;
      updateCounter(filmWheel.selected);
      $$('.view-options button').forEach(s=>s.setAttribute('aria-pressed',s===b));
      if(grid)prints.forEach(el=>{el.removeAttribute('style'); el.tabIndex=0});
      else filmWheel.turnTo(filmWheel.selected,true);
      if(!reduced) windowEl.animate([{opacity:.25},{opacity:1}],{duration:400});
    });
    let startX;
    viewer.addEventListener('touchstart', e=>startX=e.touches[0].clientX,{passive:true});
    viewer.addEventListener('touchend', e=>{
      const dx=e.changedTouches[0].clientX-startX;
      if (Math.abs(dx)>55) scrollFilm(dx>0?-1:1);
    },{passive:true});

    document.addEventListener('keydown', e => {
      if (!$('#game').hidden || !['ArrowLeft','ArrowRight'].includes(e.key) || active==='about') return;
      const d=e.key==='ArrowLeft'?-1:1;
      if (active==='hobbies') hobbyWheel.step(d);
      if (active==='plog') scrollFilm(d);
      e.preventDefault();
    });
    function show(page,entry){
      active=page;
      if(active==='hobbies'){
        if(entry==='kun')hobbyWheel.turnTo(kunIndex,true);
        else hobbyWheel.refresh();
      }
      if (active === 'plog') {
        if(entry==='kun')pendingPrint=concertIndex;
        if(entry==='photography')pendingPrint=0;
        if (pendingPrint === null) return filmWheel.refresh();
        const index = pendingPrint;
        pendingPrint = null;
        if (grid) $('[data-view="flow"]').click();
        filmWheel.turnTo(index,true);
        if (!reduced) {
          prints[index].firstChild.animate([
            {filter:'brightness(2.2) saturate(.15)',opacity:.28},
            {filter:'brightness(1) saturate(1)',opacity:1}
          ],{duration:1050,easing:'ease-out'});
        }
        sound('shutter');
      }
    }
    window.addEventListener('resize',()=>show(active));
    return {show,finish};
  }
  return {create};
})();

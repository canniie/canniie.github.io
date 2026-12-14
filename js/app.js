(() => {
  const select=q=>document.querySelector(q);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const storage={
    get(key){try{return localStorage.getItem('yincan-'+key)}catch{return null}},
    set(key,value){try{localStorage.setItem('yincan-'+key,value);return true}catch{/* Some file: readers block storage. */}}
  };
  let audio, soundOn=false, surf;
  // Two filtered noise beds swell at different rates. The noise and all
  // pitched sounds are created locally after an explicit sound gesture.
  function shore(ctx) {
    const master=ctx.createGain();
    master.gain.value=0;
    master.connect(ctx.destination);
    const buffer=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    for (const [freq,period,level] of [[285,8.3,.083],[1250,6.8,.04]]) {
      const source=ctx.createBufferSource(), band=ctx.createBiquadFilter();
      const tide=ctx.createGain(), swell=ctx.createOscillator(), depth=ctx.createGain();
      source.buffer=buffer;source.loop=true;
      band.type='lowpass';band.frequency.value=freq;band.Q.value=.26;
      tide.gain.value=level;swell.frequency.value=1/period;
      depth.gain.value=level*.72;
      swell.connect(depth);depth.connect(tide.gain);
      source.connect(band);band.connect(tide);tide.connect(master);
      source.start(0, freq/400);swell.start();
    }
    return master.gain;
  }
  function syncSound() {
    if(!surf)return;
    const level = !soundOn || document.hidden ? 0 : select('#game').hidden ? 1 : .32;
    surf.setTargetAtTime(level,audio.currentTime,.18);
  }
  document.addEventListener('visibilitychange',syncSound);
  new MutationObserver(syncSound).observe(select('#game'),{attributes:true,attributeFilter:['hidden']});
  const tunes={
    note0:[523,784],note1:[659,988],note2:[784,1047],note3:[880,1318],
    note4:[987,1480],note5:[1175,1568],shutter:[1240,440],stars:[659,988,1175,1568],
    tap:[554,830],hi:[659,988,1318],moon:[440,659,880,1109],sun:[523,659,784],
    jump:[440,659],cake:[784,1047,1319],hit:[220,174,98],boom:[92,65,92,55,65,44],
    win:[523,659,784,1047,784,1047,1318,1568],over:[330,294,262,196],warning:[196,147]
  };
  function sound(name='tap'){
    if(!soundOn||!audio)return;
    const arr=tunes[name], start=audio.currentTime;
    arr.forEach((hz,i)=>{
      const osc=audio.createOscillator(),amp=audio.createGain();
      const delay = name === 'shutter' ? .018 : (name === 'tap' || name === 'jump' ? .052 : .095);
      const at=start+i*delay;
      osc.type=name==='boom'?'sawtooth':'triangle';
      osc.frequency.value=hz; amp.gain.setValueAtTime(.0001,at);
      amp.gain.exponentialRampToValueAtTime(.077,at+.009);
      amp.gain.exponentialRampToValueAtTime(.0001,at+delay+.135);
      osc.connect(amp);amp.connect(audio.destination);
      osc.start(at);osc.stop(at+delay+.15);
    });
  }
  const audioButtons=document.querySelectorAll('#sound,[data-audio]');
  audioButtons.forEach(btn=>btn.onclick=()=>{
    if(!audio){
      audio=new (window.AudioContext||window.webkitAudioContext)();
      surf=shore(audio);
    }
    audio.resume();soundOn=!soundOn;syncSound();
    audioButtons.forEach(b=>{
      b.setAttribute('aria-pressed',soundOn);
      b.title='Turn sound '+(soundOn?'off':'on');b.setAttribute('aria-label',b.title);
    });
    sound('hi');
  });

  const options={sound,reduced,storage};
  const game=Game.create(options);
  const album=Journal.create(options);
  const volcano=Volcano.create(options,game,album);

  const pages=[...document.querySelectorAll('.page')];
  const links=[...document.querySelectorAll('nav a')];
  let active='about';
  function navigate(first=false) {
    const hash=location.hash.slice(1);
    const page=pages.find(el=>el.dataset.page===hash)||pages[0];
    const to=page.dataset.page,changed=to!==active;
    if(!first) sound('tap');
    game.leave(true);
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    active=to;
    pages.forEach(el=>el.hidden=el!==page);
    links.forEach(link=>{
      if (link.hash==='#'+to)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    document.title='Yincan Hong · '+({about:'About me',hobbies:'Hobbies',plog:'Plog'}[to]);
    window.scrollTo({top:hash==='education'?select('#education').offsetTop:0,behavior:changed||first||reduced?'instant':'smooth'});
    if (changed && !reduced) page.animate([{opacity:0,transform:'translateY(11px)'},{opacity:1,transform:'none'}],{duration:490,easing:'cubic-bezier(.2,.8,.3,1)'});
    volcano.wake();
    album.show(to);
  }
  history.scrollRestoration='manual';
  document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    if(location.hash!==a.hash)history.pushState(null,'',a.hash);
    navigate();
  }));
  select('#kuromi').onclick=()=>{
    if (active !== 'about' || location.hash === '#education') select('.brand a').click();
    volcano.erupt();
  };
  document.querySelectorAll('[data-play]').forEach(button=>button.onclick=()=>{
    if(active!=='about'||location.hash==='#education') select('.brand a').click();
    game.enter();
  });
  window.addEventListener('hashchange',()=>navigate());
  select('#prize-print').onclick=()=>select('nav a[href="#plog"]').click();
  select('#top').onclick=()=>{
    if (location.hash==='#education')history.replaceState(null,'','#about');
    window.scrollTo({top:0,behavior:reduced?'instant':'smooth'});
  };
  document.querySelectorAll('dialog').forEach(d=>{
    d.querySelector('[data-close]').onclick=()=>d.close();

    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const rect=d.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
    });
  });
  navigate(true);
})();

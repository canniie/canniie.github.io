(() => {
  const select=q=>document.querySelector(q);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const storage={
    get(key){try{return localStorage.getItem('yincan-'+key)}catch{return null}},
    set(key,value){try{localStorage.setItem('yincan-'+key,value);return true}catch{/* Some file: readers block storage. */}}
  };
  const sound=IslandAudio.create(storage);
  const options={sound,reduced,storage};
  const game=Game.create(options);
  const album=Journal.create(options);
  const volcano=Volcano.create(options,game,album);

  const loadEducation=()=>document.querySelectorAll('.education img[data-src]').forEach(img=>{
    img.src=img.dataset.src;
    img.removeAttribute('data-src');
  });
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      observer.disconnect();
      loadEducation();
    },{rootMargin:'90px'});
    observer.observe(select('.education .print'));
  }else loadEducation();

  const pages=[...document.querySelectorAll('.page')];
  const links=[...document.querySelectorAll('nav a')];
  let active='about';
  function navigate(first=false) {
    const [hash,entry]=location.hash.slice(1).split('/');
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
    album.show(to,entry);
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
    d.querySelector('[data-close]').onclick=()=>{if(d.getAttribute('aria-busy')!=='true')d.close()};

    d.addEventListener('click',e=>{
      if(e.target!==d||d.getAttribute('aria-busy')==='true')return;
      const rect=d.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
    });
  });
  navigate(true);
})();

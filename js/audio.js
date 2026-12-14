const IslandAudio = (() => {
  function shore(ctx,output) {
    const master=ctx.createGain();
    master.gain.value=0;
    master.connect(output);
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
  const tunes={
    note0:[523,784],note1:[659,988],note2:[784,1047],note3:[880,1318],
    note4:[987,1480],note5:[1175,1568],note6:[784,988,1175,1568],
    shutter:[1240,440],stars:[659,988,1175,1568],
    tap:[554,830],hi:[659,988,1318],moon:[440,659,880,1109],sun:[523,659,784],
    jump:[440,659],cake:[784,1047,1319],hit:[220,174,98],boom:[92,65,92,55,65,44],
    win:[523,659,784,1047,784,1047,1318,1568],over:[330,294,262,196],warning:[196,147]
  };

  // An original 16-bar loop. Schedule against the audio clock, ahead of
  // the next paint, so a slow frame on the island won't shift the beat.
  function soundtrack(ctx,output) {
    const chords=[
      [48,55,59,64],[47,55,62,67],[45,52,60,64],[41,53,57,64],
      [48,55,59,64],[52,59,62,67],[50,57,60,65],[43,55,59,62]
    ];
    const melody=[
      [76,0,79,0,0,76,74,0],[71,0,0,0,74,0,79,0],
      [81,0,0,79,76,0,72,0],[69,0,72,0,0,0,0,0],
      [67,0,72,0,76,0,79,0],[83,0,0,0,79,0,76,0],
      [77,0,76,74,0,0,72,0],[71,0,0,0,0,0,74,0],
      [76,0,79,0,84,0,83,0],[79,0,0,0,74,0,0,79],
      [81,0,0,79,76,0,72,0],[69,0,72,0,76,0,0,0],
      [74,0,76,0,79,0,76,0],[71,0,0,0,67,0,71,0],
      [69,0,74,0,77,0,76,0],[74,0,0,0,0,71,72,0]
    ];
    const wave=ctx.createPeriodicWave(new Float32Array(5),new Float32Array([0,1,.28,.1,.035]));
    const step=.375;
    let bar=0, next=ctx.currentTime+.025;
    function pluck(key,at,volume,duration) {
      const osc=ctx.createOscillator(),amp=ctx.createGain();
      osc.setPeriodicWave(wave);
      osc.frequency.value=440*2**((key-69)/12);
      amp.gain.setValueAtTime(0,at);
      amp.gain.linearRampToValueAtTime(volume,at+.022);
      amp.gain.exponentialRampToValueAtTime(volume*.24,at+duration*.36);
      amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
      osc.connect(amp);amp.connect(output);
      osc.start(at);osc.stop(at+duration+.01);
    }
    return ()=>{
      const now=ctx.currentTime;
      if(next<now)next=now+.025;
      while(next<now+1.2){
        const chord=chords[bar%chords.length];
        chord.forEach((key,i)=>pluck(key,next+i*step,i===0 ? .075 : .039,2.7));
        pluck(chord[1],next+step*5,.03,1.7);
        melody[bar].forEach((key,i)=>{if(key)pluck(key,next+i*step,.089,1.85)});
        next+=8*step;
        bar=(bar+1)%melody.length;
      }
    };
  }

  function create(storage){
    const buttons=document.querySelectorAll('.audio-switch');
    const game=document.querySelector('#game');
    const Audio=window.AudioContext||window.webkitAudioContext;
    let muted=storage.get('sound')==='off',ctx,output,music,surf,schedule,timer;
    const active=()=>!muted&&!document.hidden&&ctx?.state==='running';

    function update(){
      const playing=active();
      for(const b of buttons){
        b.setAttribute('aria-pressed',playing);
        b.title=playing?'Mute music and effects':'Play music and effects';
        b.setAttribute('aria-label',b.title);
      }
      if(playing&&!timer){
        schedule();
        timer=setInterval(schedule,500);
      }else if(!playing&&timer){
        clearInterval(timer);timer=null;
      }
    }
    function mix(){
      if(!ctx)return;
      surf.setTargetAtTime(game.hidden ? .68 : .23,ctx.currentTime,.2);
      music.gain.setTargetAtTime(game.hidden ? 1 : .52,ctx.currentTime,.2);
    }
    function start(){
      if(!Audio||muted||document.hidden)return;
      try{
        // Request the media playback route where WebKit exposes it.
        if(navigator.audioSession)navigator.audioSession.type='playback';
      }catch{/* Audio sessions are optional. */}
      if(!ctx||ctx.state==='closed'){
        try{ctx=new Audio()}catch{return}
        output=ctx.createGain();output.connect(ctx.destination);
        surf=shore(ctx,output);
        music=ctx.createGain();music.connect(output);
        schedule=soundtrack(ctx,music);
        ctx.onstatechange=update;
        mix();
      }
      // Call resume in the gesture itself, including after an iOS interruption.
      // A rejected or deferred resume leaves the controls available for retry.
      output.gain.setTargetAtTime(1,ctx.currentTime,.01);
      ctx.resume().then(update,update);
      update();
    }
    function stop(){
      if(!ctx)return;
      update();
      output.gain.setValueAtTime(0,ctx.currentTime);
      ctx.suspend().catch(update);
      try{
        if(navigator.audioSession)navigator.audioSession.type='auto';
      }catch{/* Unsupported audio route. */}
    }
    function sound(name='tap'){
      if(!ctx||muted||document.hidden||ctx.state==='closed'||!tunes[name])return;
      if(ctx.state!=='running'&&ctx.currentTime>0)return;
      const start=ctx.currentTime;
      tunes[name].forEach((hz,i)=>{
        const osc=ctx.createOscillator(),amp=ctx.createGain();
        const delay=name==='shutter' ? .018 : (name==='tap'||name==='jump' ? .052 : .095);
        const at=start+i*delay;
        osc.type=name==='boom'?'sawtooth':'triangle';
        osc.frequency.value=hz;
        amp.gain.setValueAtTime(.0001,at);
        amp.gain.exponentialRampToValueAtTime(.104,at+.009);
        amp.gain.exponentialRampToValueAtTime(.0001,at+delay+.135);
        osc.connect(amp);amp.connect(output);
        osc.start(at);osc.stop(at+delay+.15);
      });
    }
    function unlock(e){
      if(!e.isTrusted||muted||active()||e.target.closest?.('.audio-switch'))return;
      if(e.type==='keydown'&&(e.altKey||e.ctrlKey||e.metaKey||!['Enter',' ','ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)||e.repeat))return;
      start();
    }
    // The crater and swipe controls can consume a tap before a click exists.
    for(const type of ['pointerup','touchend','click','keydown']){
      document.addEventListener(type,unlock,{capture:true,passive:true});
    }
    buttons.forEach(b=>b.onclick=()=>{
      muted=!!active();
      storage.set('sound',muted?'off':'on');
      if(muted)stop();
      else{start();sound('hi')}
    });
    function restore(){if(ctx&&!muted)start()}
    document.addEventListener('visibilitychange',()=>document.hidden?stop():restore());
    window.addEventListener('pageshow',restore);
    window.addEventListener('focus',()=>{if(!active())restore()});
    new MutationObserver(mix).observe(game,{attributeFilter:['hidden']});
    update();
    return sound;
  }
  return {create};
})();

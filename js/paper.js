// Lightweight scene for devices with WebGL disabled. The same camera, course,
// eruption timing and controls run with layered canvas shapes.
const PaperStage=(()=>{
  const {PI,sin,cos,max}=Math;
  const {TAU,seed}=Studio;
  function ellipse(c,x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill();
  }
  function path(c,d,col){c.fillStyle=col;c.fill(new Path2D(d))}
  function band(c,y,z,colors){
    const g=c.createLinearGradient(0,y,0,z);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
  }
  function tree(c,x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    c.fillStyle='#553d53';c.fillRect(-4,-24,8,25);
    for(let i=0;i<3;i++){
      c.translate(0,-17);
      path(c,'M-21 0 0 -49 21 0Q0 10 -21 0',band(c,-50,5,['#80b69f','#276673']));
      c.scale(.85,1);
    }
    c.restore();
  }
  function runner(c,t,run,air){
    const ink='#2f233c',rose='#ff9eb2',white='#fff9ee';
    c.save();
    c.translate(0,-3*max(0,sin(16*t)*run));
    path(c,'M8-18Q29 -8 39 -28L34 -29 47 -38 48 -20 43 -23Q30 0 9 -12Z',ink);
    ellipse(c,0,-29,23,25,white);
    for(const d of [-1,1]){
      ellipse(c,d*(14+run*8*sin(t*16)),-8-8*air,12,9,white);
      ellipse(c,d*24,-27-13*air+run*d*8*cos(t*16),8,11,white);
      ellipse(c,d*18,-35,4,4,rose);
    }
    path(c,'M-36 -55H36L18 -33 0 -40 -18 -33Z',ink);
    c.translate(0,-98+sin(3*t));c.rotate(-.09+.08*sin(t*2));
    path(c,'M-22-23 -25-46 -67-69 -60-19 -38-11H38L60-19 67-69 25-46 22-23Z',ink);
    ellipse(c,0,0,56,45,band(c,-43,45,['#53435c',ink]));
    path(c,'M0-1C-44 -25 -66 44 0 42C66 44 44-25 0-1Z',white);
    ellipse(c,0,-20,15,12,rose);
    for(const d of [-1,1]){
      ellipse(c,67*d,-69,6,6,ink);ellipse(c,7*d,-18,3,4,ink);
      ellipse(c,5*d,-8,3,4,rose);
      ellipse(c,23*d,14,6,t%4<.11?1:7,ink);
      ellipse(c,31*d,22,5,2.5,rose);
      c.save();c.scale(d,1);path(c,'M31 2Q28 7 17 10L28 14Z',ink);c.restore();
    }
    ellipse(c,0,21,4,2.6,rose);
    path(c,'M-5 25Q0 30 5 25Q0 34 -5 25',ink);c.restore();
  }
  function paint(c,v){
    const {xx,baseY,s,t,dark,turn,play,state,unit,track,hero,w,h}=v;
    const rng=seed(206);
    c.save();c.translate(xx,baseY);c.scale(s,s);
    for(let j=0;j<9;j++) {
      const f=(j*.112+t*.15)%1;
      ellipse(c,32+f*f*169,-360-205*f,17+37*f,14+27*f,'rgba(255,194,170,'+(.67*(1-f))+')');
    }
    ellipse(c,0,15,385,84,'#58415b');ellipse(c,0,0,378,77,'#9cb278');
    for(let i=0;i<47;i++){
      const a=rng()*PI;
      ellipse(c,377*cos(a),85*sin(a),22+7*rng(),17+rng()*8,i%2?'#614366':'#473454');
    }
    path(c,'M-266 -6Q-97 -161 -54 -357L116 -357Q166 -168 326 -1Q58 55 -266 -6',band(c,-360,20,['#d5786c','#704463','#493756']));
    for(let i=0;i<17;i++){
      c.save();c.translate(32,0);c.scale((i-8)*.115,1);
      path(c,'M80 -353 Q128 -170 277 -3L212 -3 Q117 -149 74-353','#462a4e44');c.restore();
    }
    c.save();c.lineCap='round';
    for(let i=-2;i<=2;i++){
      for(const [n,color] of [[23,'#e52a39'],[15,'#ff7623'],[5,'#ffe470']]){
        c.lineWidth=n;c.strokeStyle=color;c.beginPath();
        const len=i===0?103:i%2?40:70;
        for(let k=0;k<=len;k++){
          const a=k/103;
          c.lineTo(32+i*(33+a*a*75)+a*37+(8+a*8)*sin(k*.172+i*7)+turn*60,-355+k*4);
        }c.stroke();
      }
    }c.restore();
    ellipse(c,32,-355,88,24,'#ff7637');ellipse(c,32,-359,77,16,'#ffda62');
    for(let i=0;i<21;i++)tree(c,(i%2?1:-1)*(263+rng()*70),8+25*rng(),.55+rng()*.87);
    ellipse(c,-160,-21,86,21,'#90ac66');
    if(v.completed){c.fillStyle='#60394b';c.fillRect(204,-129,4,145);c.fillStyle='#f6445b';c.fillRect(208,-128,54,32)}
    c.restore();
    const p=state.runner;
    if(play){
      c.save();c.translate(-state.camera*unit,track+(1-play)**2*.75*h);c.scale(unit,unit);
      for(const f of state.floors){
        c.fillStyle=band(c,f.y,262,['#81506a','#3f2e50']);c.fillRect(f.x,f.y,f.w,144);
        c.fillStyle='#a5c468';c.fillRect(f.x,f.y,f.w,7);
        if(f.checkpoint||f.index===18){
          const x=f.x+(f.index===18?86:11);
          c.fillStyle='#71354e';c.fillRect(x,f.y-43,1.5,43);c.fillStyle='#f15359';c.fillRect(x,f.y-43,19,11);
        }
      }
      for(const item of state.items)if(!item.picked){
        c.fillStyle='#ffc47c';c.fillRect(item.x-9,item.y-3,18,12);
        c.fillStyle='#fff';c.fillRect(item.x-9,item.y-5,18,5);c.fillRect(item.x-9,item.y+3,18,2);
        ellipse(c,item.x,item.y-7,4,4,'#ee3154');
      }
      for(const rock of state.stones){ellipse(c,rock.x,rock.y,9,9,'#ff722e');ellipse(c,rock.x,rock.y,7,7,'#452745')}
      c.restore();
    }
    c.save();c.translate(hero.x,hero.y);c.scale(hero.size*(play?p.face:1),hero.size);
    runner(c,play?state.clock:t,Math.abs(p.vx)/139,+!p.ground);c.restore();
  }
  return {paint};
})();

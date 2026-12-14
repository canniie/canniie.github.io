// The foreground path is assembled from the island's basalt, moss and flowers.
const Course=(()=>{
  const {T,TAU,group,mesh,ball,seed,cylinder,surface,merge,gem,pebble,bead,shade}=Studio;
  const {PI,sin,cos,max,min,abs}=Math;
  function flag(parent,x,y,finish=false) {
    const h=finish?89:44,w=finish?34:20;
    cylinder(parent,'#733b53',x,y+h/2,-8,.95,1.5,h,9);
    ball(parent,'#ffc04c',x,y+h,-8,2.4);
    const g=group(parent,x,y+h-2,-8);
    surface(g,16,3,(u,v)=>{
      const Y=-v*(finish?23:13)+2*sin(7*u);
      return [u*w,Y,3*sin(u*5),finish&&((Math.floor(u*6)+Math.floor(v*4))%2)?'#ffecd8':'#f44357'];
    });
    ball(g,'#fff4cf',w*.52,-6,1.7,2.7,2.7,.9);
  }
  function rock(parent,floor) {
    const {x,y,w,index}=floor,rng=seed(5423+index*73);
    const g=group(parent,x,-y,0);
    const n=Math.ceil(w/10);
    const cols=['#543a60','#372947','#865465','#593c5b','#32294b','#914958','#c64c49'];
    surface(g,n,6,(u,v,i,j)=>{
      const dx=i===0||i===n?0:sin(i*4+j*3)*1.5;
      return [u*w+dx,-[5,7,19,35,58,92,141][j]+rng()*2,9+rng()*4,cols[j]];
    });
    for(let i=5;i<w-3;i+=9+rng()*4){
      const h=10+rng()*24;
      const c=ball(g,cols[1+Math.floor(rng()*3)],i,-h*.97-7,14,6+5*rng(),h,5,gem);
      c.rotation.z=(rng()-.5)*.15;
    }
    const turf=index%3===1?'#93b954':'#85b972';
    for(let i=3;i<w;i+=6){
      const r=3+rng()*3;
      ball(g,turf,i,-3.8,13,r*1.25,r*.8,r*.7,bead);
    }
    mesh(g,new T.BoxGeometry(w,4.6,32),turf,w/2,-2.3,0);
    for(let i=0;i<w*.63;i++){
      const blade=cylinder(g,i%2?'#92b659':'#acc65a',2+rng()*(w-4),.45,rng()*17-9,.037,.93,1.7+2.8*rng(),4);
      blade.rotation.z=(rng()-.5)*.7;
    }
    for(let i=0;i<6;i++){
      const ax=i%2?8+rng()*11:w-8-rng()*12;
      Island.flower(g,ax,-.5,-4,1+rng(),rng()<.5?'#fff4c3':'#ff8f91');
    }
    if(floor.checkpoint)flag(g,13,0);
    if(index===18)flag(g,86,0,true);
    merge(g);return g;
  }
  function treat(parent){
    const g=group(parent);
    cylinder(g,'#fff1de',0,-2.2,0,8.5,8.5,10,23);
    cylinder(g,'#ee8a77',0,-3,0,8.65,8.65,2.4,23);
    cylinder(g,'#f9bc70',0,-6,0,8.6,8.6,2.8,23);
    for(let i=0;i<8;i++)ball(g,'#fffaf3',6*sin(TAU*i/8),2.6,6*cos(TAU*i/8),2.87,2.32,2.87,bead);
    ball(g,'#e42f51',0,5.5,0,3.68,4.1,3.68);
    ball(g,'#378355',1,9,0,2,.81,1.55,bead);
    merge(g);return g;
  }
  function create(scene,state){
    const stage=group(scene),grounds=[],fruit=[],stones=[];
    let shadow;
    function setup(){
      state.floors.forEach(f=>grounds.push(rock(stage,f)));
      for(let i=0;i<state.items.length;i++){
        const cake=i?fruit[0].clone():treat(stage);
        if(i)stage.add(cake);
        fruit.push(cake);
      }
      shadow=shade(stage,0,0,0,18,14,.8);
      for(let i=0;i<4;i++){
        const b=group(stage);
        ball(b,'#451f3c',0,0,0,7.8,8.7,7.5,pebble);
        ball(b,new T.MeshBasicMaterial({color:0xff5d2f}),1,1,-3,8.8,10,8.3,gem);
        stones.push(b);
      }
    }
    function arrange(view){
      const {play,unit,w,h,track}=view;
      stage.visible=play>0;
      if(!stage.visible)return;
      if(!grounds.length)setup();
      stage.scale.setScalar(unit);
      const overshoot=(1-play)**2*(.75*h);
      stage.position.set(-unit*state.camera,-track-overshoot,700);
      state.floors.forEach((p,i)=>{
        grounds[i].visible=p.x<state.camera+w/unit+4&&p.x+p.w>state.camera-4;
        grounds[i].rotation.x=.18;
      });
      fruit.forEach((cake,i)=>{
        const p=state.items[i];
        cake.visible=!p.picked&&p.x>state.camera-20&&p.x<state.camera+w/unit+20;
        if(!cake.visible)return;
        cake.position.set(p.x,-p.y+2.4*sin(i+state.clock*4),11);
        cake.rotation.x=.28;cake.rotation.y=state.clock;
      });
      stones.forEach((b,i)=>{
        const r=state.stones[i];
        b.visible=!!r;
        if(!r)return;
        b.position.set(r.x,-r.y,45);b.rotation.z=r.age*7.4;
      });
      const p=state.runner;
      shadow.visible=p.ground;shadow.rotation.x=-PI*.5+.22;
      shadow.position.set(p.x,-p.y+1.2,4);
    }
    function paint(c,view,vent){
      const {play,w,h,t,track,unit}=view;
      if(play<=.01)return;
      const base=track+unit*state.lava+(1-play)**2*(.75*h);
      c.save();
      c.globalAlpha=play;
      const light=c.createLinearGradient(0,base-20*unit,0,h);
      light.addColorStop(0,'rgba(255,94,18,0)');light.addColorStop(.42,'#ff583b');light.addColorStop(1,'#ac3259');
      c.fillStyle=light;c.fillRect(0,base-20*unit,w,h-base+20*unit);
      for(const [j,col] of ['#fff391','#ff9832','#fa5234'].entries()){
        c.fillStyle=col;c.beginPath();c.moveTo(0,h);
        for(let x=0;x<w+8;x+=6)c.lineTo(x,base+unit*(j*2+1.1*sin(x*.062+t*3+j)+.66*cos(x*.14-t*5)));
        c.lineTo(w,h);c.fill();
      }
      const fill=c.createLinearGradient(0,base+4*unit,0,h);
      fill.addColorStop(0,'#ff782d00');fill.addColorStop(1,'#5b2145');
      c.fillStyle=fill;c.fillRect(0,base,w,h-base);
      const rng=seed(278);
      for(let i=0;i<62;i++){
        const a=rng(),x=(w*rng()+t*unit*3)%w;
        c.fillStyle='rgba(255,205,105,'+(.42+.28*sin(a*26+t*2))+')';
        c.beginPath();c.ellipse(x,base+unit*(5+a*13),2+unit*6*rng(),unit*.8,0,0,TAU);c.fill();
      }
      function mark(x,y){
        c.fillStyle='#ff4355';c.strokeStyle='#fff1d1';c.lineWidth=unit*.8;
        c.beginPath();c.arc(x,y,unit*8,0,TAU);c.fill();c.stroke();
        c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='bold '+unit*13+'px sans-serif';c.fillText('!',x,y+unit);
      }
      if(state.warning)mark(vent.x,vent.y-unit*12);
      for(const r of state.stones){
        const x=(r.to-state.camera)*unit,y=track+unit*r.ground;
        c.fillStyle='#ff3358';
        c.beginPath();c.ellipse(x,y,13*unit,2.5*unit,0,0,TAU);c.fill();
        if(r.age<r.duration-.23){
          const near=Math.abs(state.runner.x-r.to)<22;
          const top=near?min(y-19*unit,track+(state.runner.y-53)*unit):y-19*unit;
          mark(x,top-unit*2*sin(14*t));
        }
        for(let j=1;j<10;j++){
          const q=(r.age-j*.011)/r.duration;
          if(q<0)break;
          const u=(r.from+(r.to-r.from)*q-state.camera)*unit;
          const v=track+unit*(r.startY+(r.ground-r.startY)*q-386*q*(1-q));
          c.fillStyle='rgba(255,'+(42+17*j)+',28,'+(.73-.071*j)+')';
          c.beginPath();c.arc(u,v,(7-.61*j)*unit,0,TAU);c.fill();
        }
        Sky.haze(c,(r.x-state.camera)*unit,track+r.y*unit,17*unit,17*unit,'rgba(255,136,27,.15)','rgba(255,50,0,0)');
      }
      for(const b of state.sparks){
        c.fillStyle=b.color;
        Sky.glint(c,(b.x-state.camera)*unit,track+b.y*unit,unit*max(1.5,8*b.life));
      }
      c.restore();
    }
    return {arrange,paint};
  }
  function souvenir(parent){
    const stand=group(parent,215,46,153);
    flag(stand,0,0);
    stand.scale.setScalar(2.71);
    const slice=treat(parent);
    slice.position.set(-214,85,193);slice.scale.setScalar(2.11);
  }
  return {create,souvenir};
})();

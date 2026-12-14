// Atmospheric perspective. The ridgelines, clouds and water all move at
// different rates as the camera leaves the shore to follow the runner.
const Sky=(()=>{
  const {seed,clamp,mix,TAU}=Studio;
  const {PI,sin,cos,abs,max,min,sqrt,pow}=Math;
  function color(a,b,t,alpha=1) {
    const rgb=[16,8,0].map(k=>Math.round(mix(a>>k&255,b>>k&255,t)));
    return 'rgba('+rgb.join(',')+','+alpha+')';
  }
  function haze(c,x,y,rx,ry,center,outer){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const ramp=c.createRadialGradient(0,0,0,0,0,1);
    ramp.addColorStop(0,center);ramp.addColorStop(1,outer);
    c.fillStyle=ramp;c.fillRect(-1,-1,2,2);c.restore();
  }
  function glint(c,x,y,r) {
    c.beginPath();c.moveTo(x,y-r);
    c.quadraticCurveTo(x,y,x+r*.67,y);c.quadraticCurveTo(x,y,x,y+r);
    c.quadraticCurveTo(x,y,x-r*.67,y);c.quadraticCurveTo(x,y,x,y-r);c.fill();
  }
  const rng=seed(4049);
  const stars=Array.from({length:132},()=>[rng(),rng(),rng(),rng()*9]);
  const ripples=Array.from({length:650},()=>[rng(),rng(),rng(),rng()*8]);
  function moon(c,x,y,r,t,dark) {
    haze(c,x,y,r*3.3,r*3.3,'rgba(255,240,165,.48)','rgba(255,213,104,0)');
    c.save();c.translate(x,y);c.rotate(-.68);
    c.beginPath();c.arc(0,0,r,0,PI);
    c.bezierCurveTo(-r*.67,.42*r,r*.62,.53*r,r,0);
    c.closePath();
    const gold=c.createLinearGradient(0,0,0,r);
    gold.addColorStop(0,'#fffef4');gold.addColorStop(.7,'#fff3bb');gold.addColorStop(1,'#ffca84');
    c.fillStyle=gold;c.shadowColor='#ffcf7c';c.shadowBlur=13;c.fill();
    c.strokeStyle='#fffce1';c.lineWidth=1.55;c.stroke();
    c.restore();
    c.fillStyle='#fffbed';
    glint(c,x-r*.31,y-r*.39,r*(.17+.04*sin(2*t)));
    glint(c,x-.68*r,y-.11*r,r*.067);
    glint(c,x+r*1.25,y+.34*r,r*.115);
  }
  function cloud(c,x,y,w,h,alpha){
    c.save();c.translate(x,y);c.scale(w,h);
    const grad=c.createLinearGradient(0,-1,0,.3);
    grad.addColorStop(0,'rgba(255,252,236,'+alpha+')');grad.addColorStop(1,'rgba(255,242,227,0)');
    c.fillStyle=grad;c.beginPath();c.moveTo(-.8,0);
    c.bezierCurveTo(-.67,-.22,-.48,-.28,-.41,-.2);
    c.bezierCurveTo(-.35,-.92,-.18,-.8,-.125,-.52);
    c.bezierCurveTo(-.04,-1.48,.21,-1.16,.25,-.5);
    c.bezierCurveTo(.45,-.76,.41,-.21,.52,-.24);
    c.quadraticCurveTo(.64,-.33,1,.05);c.lineTo(1,.3);c.lineTo(-.8,.3);c.fill();c.restore();
  }
  function ridge(c,w,h,j,scale,scroll,dark,playing,cache){
    const random=seed(771+j*3);
    const tint=[0xdfb4c7,0xb9a1bf,0x8185a9,0x5c658b],shade=[0x61528c,0x4a3f7a,0x373461,0x232a51];
    c.fillStyle=color(tint[j],shade[j],dark,.76);
    // One pair of vector paths per ridge. Rebuild only when the camera moves.
    const key=[w,h,scale,scroll,playing].join('/');
    if(cache[j]?.key===key){
      for(const path of cache[j].paths)c.fill(path);
      return;
    }
    const paths=[new Path2D()];
    cache[j]={key,paths};
    const coastLine=paths[0];
    const height=(x)=>{
      const a=x+scroll*(.029+j*.06)*scale;
      const coast=(.23+.77*pow(abs(x/w-.43)*1.7,1.2));
      const d=.48+.17*sin(a*.008+j*2)+.14*cos(a*.026+j)+.077*sin(a*.042)+.021*sin(a*.117);
      return h-(.8+playing*.35)*scale*(12+(185-j*52)*(coast+.12)*d+25*max(0,cos(a*.011+j*2)));
    };
    coastLine.moveTo(0,h+2);
    for(let x=0;x<w+4;x+=3)coastLine.lineTo(x,height(x)-random()*3*scale);
    coastLine.lineTo(w+3,h+1);coastLine.closePath();c.fill(coastLine);
    if(j<2)return;
    const trees=new Path2D();
    paths.push(trees);
    for(let x=0;x<w;x+=2.2+random()*3.4){
      const y=height(x),s=scale*(3+random()**2*13);
      trees.moveTo(x-s*.27,y+1);trees.lineTo(x,y-s);trees.lineTo(x+s*.27,y+1);
    }
    c.fill(trees);
  }
  function scene(c,view) {
    const {w,h,baseY,waterY,s,xx,t,dark,play,scroll,mx,my,mr,offset,narrow}=view;
    const horizon=waterY,gradient=c.createLinearGradient(0,0,0,horizon);
    gradient.addColorStop(0,color(0xb6afe2,0x181838,dark));
    gradient.addColorStop(.42,color(0xf2c8d6,0x3a356e,dark));
    gradient.addColorStop(.82,color(0xffd5b2,0x97547c,dark));
    gradient.addColorStop(1,color(0xffedc7,0xed8b79,dark));
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    haze(c,xx,horizon-86*s,596*s,450*s,color(0xffd990,0xf86c57,dark,.59),'rgba(255,215,144,0)');
    for(const [x,y,z,phase] of stars){
      if(dark<.15&&z<.64)continue;
      const u=x*w+sin(t*.12+phase)*5,v=y*horizon+cos(t*.23+phase)*3;
      c.fillStyle=color(0xfffbed,0xfff0be,dark,(.66+sin(phase+t*1.55)*.31)*(.65+dark*.35));
      if(z>.94)glint(c,u,v,3+z*2.6);
      else {c.beginPath();c.arc(u,v,.75+z*.6,0,TAU);c.fill()}
    }
    moon(c,mx,my,mr,t,dark);
    cloud(c,w*.96+sin(t*.08)*36,horizon*.45,159*s,39*s,.67-.43*dark);
    cloud(c,w*.47+cos(t*.12)*20,horizon*.65,115*s,31*s,.55-.4*dark);
    cloud(c,w*.58,horizon*.79,119*s,39*s,.55-.43*dark);
    cloud(c,w*.12+sin(t*.08)*31,horizon*.61,170*s,32*s,.55-.43*dark);
    const camera=play?scroll+offset*25:Math.round(offset*25);
    if(!view.ridges)view.ridges=[];
    for(let j=0;j<4;j++)ridge(c,w,horizon,j,s,camera,dark,play,view.ridges);
    // A calm cove. Bright streaks keep the water aligned with the firelight.
    const water=c.createLinearGradient(0,horizon,0,h);
    water.addColorStop(0,color(0xffdfc3,0x965688,dark));
    water.addColorStop(.23,color(0xd3b7ce,0x4a427d,dark));
    water.addColorStop(.67,color(0x999ac3,0x262753,dark));
    water.addColorStop(1,color(0x808dbb,0x1c1c41,dark));
    c.fillStyle=water;c.fillRect(0,horizon,w,h-horizon);
    haze(c,xx,baseY+43*s,513*s,122*s,color(0x423767,0x171939,dark,.86),'rgba(37,40,82,0)');
    haze(c,xx+67*s,baseY+98*s,82*s,148*s,'rgba(255,118,54,.7)','rgba(255,139,49,0)');
    for(let i=0;i<ripples.length;i++){
      const [u,v,b,phase]=ripples[i],a=v*v;
      const x=(u*w+sin(phase+t*.7)*5-scroll*(.017+.1*a)*s+w*4)%w;
      const y=horizon+a*(h-horizon);
      const lit=max(0,1-abs(x-xx-67*s)/(52*s+54*a));
      const alpha=(.52+.39*sin(t*(.63+b*.6)+phase))*(.08+lit*.76+b*.26);
      c.fillStyle=color(lit>.2?0xffd18d:0xffefd3,lit>.2?0xffa36b:0xbcade0,dark,alpha);
      const l=(.25+b)*s*(2+17*v+11*lit);
      c.beginPath();c.ellipse(x,y,max(.4,l),(.42+a*.9)*max(.7,s),0,0,TAU);c.fill();
    }
    for(let i=0;i<6;i++){
      const v=(i/6+t*.05)%1;
      c.strokeStyle='rgba(255,237,192,'+(.31*sin(v*PI))+')';
      c.lineWidth=1.22;
      c.beginPath();c.ellipse(xx,baseY+5*s,s*(359+158*v),s*(65+55*v),0,.15,3.11);c.stroke();
    }
    // A soft patch of light left in the sky keeps the introduction legible.
    if(play===1)return;
    c.save();c.globalAlpha=1-play;
    function tint(gradient){
      gradient.addColorStop(0,color(0xfff5e9,0x211f41,dark,.98));
      gradient.addColorStop(.57,color(0xfff0df,0x272041,dark,.8));
      gradient.addColorStop(1,color(0xffedda,0x292244,dark,0));
      return gradient;
    }
    if(!narrow){
      // The wash consists entirely of gradients. A tiny cached canvas scales
      // with the viewport without a full-screen intermediate bitmap.
      const {veil}=view;
      if(view.wash!==dark){
        view.wash=dark;
        veil.width=256;veil.height=192;
        const v=veil.getContext('2d');
        v.fillStyle=tint(v.createLinearGradient(256*.12,0,256*.62,0));v.fillRect(0,0,256,192);
        v.globalCompositeOperation='destination-in';
        const fade=v.createLinearGradient(0,192*.56,0,192);
        fade.addColorStop(0,'#fff');fade.addColorStop(.35,'rgba(255,255,255,.9)');fade.addColorStop(.93,'rgba(255,255,255,0)');
        v.fillStyle=fade;v.fillRect(0,0,256,192);
      }
      c.drawImage(veil,0,0,w,h);
    }else{
      c.fillStyle=tint(c.createLinearGradient(0,h*.22,0,baseY-256*s));c.fillRect(0,0,w,h);
    }
    c.restore();
  }
  function volcano(c,view,vent,burst,charge) {
    const {s,t,dark,play}=view;
    const x=vent.x,y=vent.y;
    if(view.foam && play < .6){
      c.save();c.translate(...view.foam);c.scale(s,s);
      c.globalAlpha=1-play/.6;
      haze(c,0,0,58,19,'rgba(255,195,92,.9)','rgba(255,171,81,0)');
      for(let i=0;i<9;i++){
        const p=(t*.61+i/9)%1;
        c.globalAlpha=(1-play/.6)*.83*(1-p)**1.6;
        c.fillStyle='#ffebd7';
        c.beginPath();c.arc(17*sin(18*i)+p*25,-p*(28+13*cos(5*i)),4+p*8,0,TAU);c.fill();
      }
      for(let i=0;i<3;i++){
        const f=(i/3+t*.39)%1;
        c.strokeStyle='#fff7d3';c.lineWidth=1.63;
        c.globalAlpha=(1-play/.6)*(1-f)*.87;
        c.beginPath();c.ellipse(0,0,22+f*46,3+f*9,0,.05,3.05);c.stroke();
      }
      c.restore();
    }
    c.save();c.translate(x,y);c.scale(s,s);
    haze(c,0,-4,173+charge*58,104,'rgba(255,95,47,.49)','rgba(255,75,36,0)');
    haze(c,0,-3,112,30,'rgba(255,252,158,.82)','rgba(255,180,0,0)');
    const rng=seed(431);
    for(let i=0;i<69;i++){
      const phase=rng(),dx=rng()-.5,alt=rng(),k=rng(),warm=rng(),r=rng()*4+.9;
      const q=(t*(.4+.34*k)+phase)%1;
      const height=38+137*alt**2+charge*74;
      const X=dx*(84+q*385),Y=-(height*4*q*(1-q))+q*52;
      c.globalAlpha=min(1,6*(1-q),2-2.34*q+1);
      if(Y>7)continue;
      if(k>.72){
        c.strokeStyle=warm>.44?'#fff5bb':'#ff7339';c.lineWidth=r*.56;
        c.beginPath();c.moveTo(X,Y);
        c.lineTo(X-dx*5,Y+6*(1-2*q));c.stroke();
      }
      c.fillStyle=warm>.79?'#fff4bd':warm<.5?'#ff7638':'#ff4d31';
      c.beginPath();c.arc(X,Y,r*(.8+.58*charge),0,TAU);c.fill();
      if(i%6===0){c.fillStyle='#fff8d8';glint(c,X,Y,r*2)}
    }
    c.restore();
    if(burst<1){
      c.save();c.translate(x,y);c.scale(s,s);
      c.globalAlpha=pow(1-burst,1.5);
      haze(c,0,0,219,218,'#ffcc60','rgba(255,97,52,0)');
      // Stagger the hot streams so the main jet crests before the smaller
      // fragments arc away under gravity.
      const strength=view.burstSize;
      for(let j=0;j<12;j++){
        const vx=(rng()-.5)*424;
        const speed=(560+rng()*541)*strength;
        for(let k=10;k>=0;k--){
          const q=burst-k*.012-j*.009;
          if(q<0||q>.57)continue;
          const x=(j-5)*7+vx*q, y=-speed*q+1280*q*q;
          if(y>5)continue;
          c.globalAlpha=(1-q/.57)*.8;
          c.fillStyle=k>6?'#ff531a':k>2?'#ff981c':'#fff7ad';
          c.beginPath();c.arc(x,y,2+(.57-q)*(20-k),0,TAU);c.fill();
        }
      }
      for(let i=0;i<66;i++){
        const speed=rng(),a=(rng()-.5)*1.88;
        const px=sin(a)*(204+280*speed)*burst*strength,py=-cos(a)*burst*(647+519*speed)*strength+1105*burst*burst;
        const r=2+8*rng();
        if(py>189)continue;
        c.globalAlpha=clamp((1-burst)*2.4);
        c.fillStyle=i%2?'#ff7447':'#ffaf37';
        c.beginPath();c.arc(px,py,r,0,TAU);c.fill();
        if(i%3===1){
          c.fillStyle='#5d365d';c.beginPath();c.arc(px,py,r*.8,0,TAU);c.fill();
        }else{c.fillStyle='#fff7bd';glint(c,px,py,r*1.7)}
      }
      c.restore();
    }
  }
  return {scene,volcano,haze,glint};
})();

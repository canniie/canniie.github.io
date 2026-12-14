// The same caldera, lava channels and forest stay in view during a run.
// Angles start at the camera-facing side of the mountain.
const Island=(()=>{
  const {T,TAU,seed,mix,clamp,group,mesh,ball,cylinder,merge,surface,gem,pebble,bead}=Studio;
  const {sin,cos,abs,pow,PI,max,min}=Math;
  const basalt=['#604363','#483958','#564065','#765573','#90647c','#433855'];
  const greens=['#248886','#3e9180','#60a388','#95b879','#227477'];
  const leaf=['#2c6571','#438980','#6aa48c'];
  const vanilla='#fff2cc';
  const pick=(list,rand)=>list[Math.floor(rand()*list.length)];
  function stone(g,rng,x,y,z,w,h=w,d=w){
    const a=ball(g,pick(basalt,rng),x,y,z,w,h,d,rng()<.54?gem:pebble);
    a.rotation.set(rng()*.53,rng()*PI,(rng()-.5)*.66);return a;
  }
  function fir(g,rng,x,y,z,h,blue=false) {
    const shades=blue?['#254862','#33677a','#4c8990']:leaf;
    const plant=group(g,x,y,z);
    plant.rotation.z=(rng()-.5)*.13;
    cylinder(plant,'#553c53',0,h*.19,0,h*.028,h*.055,h*.38,7);
    for(let j=0;j<3;j++){
      const w=h*(.257-.045*j);
      const a=cylinder(plant,shades[j],0,h*(.38+j*.19),0,1.1,w,h*(.49-j*.024),11);
      a.rotation.y=rng();
      ball(plant,shades[j],0,h*(.146+j*.203),0,w*.998,w*.34,w*.998,bead);
    }
  }
  function bloom(g,rand,x,y,z,h){
    const tree=group(g,x,y,z);
    cylinder(tree,'#744559',0,h*.34,0,h*.035,h*.064,h*.68,8);
    for(let i=0;i<4;i++){
      const a=i*TAU/3+.1,scale=i===3?0:1;
      const xx=scale*sin(a)*h*.26,zz=scale*cos(a)*h*.26;
      const yy=(i===3?.97:.66+rand()*.17)*h;
      Studio.line(tree,'#643f53',[[0,h*.25,0],[xx*.87,yy*.72,zz*.81],[xx,yy,zz]],h*.021);
      ball(tree,'#bf5571',xx,yy,zz,h*.323,h*.216,h*.3,pebble);
      for(let j=0;j<13;j++){
        const b=rand()*TAU,r=h*(.08+rand()*.104);
        const rise=rand()*.27;
        const tint=rise>.14?(j%2?'#ffb19e':'#ffc09e'):(j%2?'#f07883':'#ed637c');
        ball(tree,tint,xx+sin(b)*.22*h,yy+(rise-.04)*h,zz+cos(b)*.207*h,r,r*.93,r,gem);
      }
    }
  }
  function flower(g,x,y,z,r,petal=vanilla) {
    cylinder(g,'#518453',x,y+r*1.1,z,.17*r,.2*r,2.3*r,5);
    for(let i=0;i<5;i++){
      const a=TAU*i/5;
      ball(g,petal,x+r*.72*sin(a),y+r*(2.35+.62*cos(a)),z-r*.36*cos(a),r*.51,r*.5,r*.45,bead);
    }
    ball(g,'#ffae34',x,y+2.49*r,z+.28*r,r*.41,r*.4,r*.43,bead);
  }
  function grove(g,rng,x,y,z,h){
    for(let i=0;i<6;i++){
      const r=(.23+rng()*.31)*h,a=rng()*TAU;
      ball(g,pick(greens,rng),x+.5*h*sin(a),y+.17*h,z+.28*h*cos(a),r*1.26,r,r,pebble);
    }
  }
  function makeLava(){
    return new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{time:{value:0},blast:{value:0}},
      vertexShader:`varying vec2 coord; void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 coord;uniform float time;uniform float blast;
        void main(){
          float u=coord.x*2.-1.,v=coord.y;
          float a=v*5.+time*.73;
          float lane=sin(v*19.+.5*time)*.19+sin(v*7.-.41*time)*.12;
          float f=.075*sin(10.*a+6.*u)+.16*cos(4.*a-5.*u)+.135*sin(12.*u+time+sin(12.*a));
          float edge=1.-smoothstep(.42,1.,abs(u));
          float heat=.42*edge+.45*(1.-smoothstep(.0,.85,abs(u-lane)))+.08*abs(sin(6.*u-2.*a))+f*.71;
          heat+=smoothstep(.76,1.,v)*.36+blast*.28;
          vec3 col=mix(vec3(.85,.055,.19),vec3(1.,.22,.062),smoothstep(.0,.39,heat));
          col=mix(col,vec3(1.,.59,.089),smoothstep(.38,.87,heat));
          col=mix(col,vec3(1.,.967,.62),smoothstep(.83,1.29,heat));
          gl_FragColor=vec4(col,1.);
        }`
    });
  }
  function create(scene){
    const rng=seed(85249),root=group(scene), land=group(root),lava=makeLava();
    const cone=group(land,32,0,-30),flow=group(root,32,0,-30);
    const opening=[32,359,-30],home=[-160,69,175];
    function ridge(a,v) {
      const f=1-v;
      const ribs=sin(9*a+.38*cos(6*v))*.55+.25*sin(17*a+v*4)+.14*sin(35*a+6*v)+.1*cos(50*a-v*6);
      const shoulder=.4*sin(3*a-v)+.23*sin(6*a+1.3);
      const r=85+199*pow(f,1.44)+13*f+(ribs+.71*shoulder)*(5+33*pow(f,.76));
      const y=39+316*v+(v**4)*(3.34*sin(7*a)+2.7*cos(13*a)+1.9*sin(25*a));
      return [r,y,ribs];
    }
    const baseColor=new T.Color('#493557'),dawn=new T.Color('#9d6377'),hot=new T.Color('#fe7657');
    surface(cone,116,25,(u,v,i,j)=>{
      const a=u*TAU;
      const [r,y,ribs]=ridge(a,v);
      const tint=baseColor.clone().lerp(dawn,clamp(.094+.57*v+ribs*.36+.065*sin(19*v+a*7)+.043*cos(37*v+a*7)));
      tint.lerp(hot,.83*pow(v,12)).multiplyScalar(.89+.11*rng());
      return [r*sin(a),y,r*.88*cos(a),tint];
    });
    // Worn flanks and dark broken columns embedded in the lower slope.
    for(let i=0;i<67;i++) {
      const a=TAU*rng(), v=.02+.42*rng();
      const [r,y]=ridge(a,v);
      const s=9+rng()*25;
      const k=stone(cone,rng,(r-10)*sin(a),y-11,(r-10)*.88*cos(a),s*.94,s*(1.1+rng()*1.15),s*.91);
      k.rotation.order='YXZ'; k.rotation.y=a;k.rotation.x=-.6;k.rotation.z=(rng()-.5)*.32;
    }
    // Rounded basalt lip and the open, incandescent lake in the crater.
    for(let i=0;i<55;i++){
      const a=i*TAU/55,[r,y]=ridge(a,1);
      const rock=ball(cone,i%3===2?'#ed5838':'#ff8048',r*sin(a),y-4,r*.88*cos(a),6+rng()*5,5+rng()*5,7,pebble);
      rock.rotation.y=a;
    }
    const melt=new T.MeshBasicMaterial({color:0xff9130});
    ball(flow,melt,0,354,0,85,7,74);
    const lake=ball(flow,new T.MeshBasicMaterial({color:0xffef87}),0,357,0,68,6,56);
    // Sinuous channels share the ridge height function so molten rock hugs
    // the slopes when the island turns. The center of each stream is hotter.
    function channel(angle,run,wide,bend,seed) {
      const path=surface(flow,12,84,(u,v)=>{
        const f=(1-v)*run, t=1-f;
        const wave=(sin(11*f+seed)-sin(seed))*.43+sin(20*f)*.18+sin(6*f)*.86;
        const w=wide*(.76+.27*cos(f*17+seed)+.13*sin(f*26)+.03*cos(f*71)+1.19*pow(v,7));
        const taper=run<.98?min(1,Math.sqrt(v*9)):1;
        const mid=angle+wave*bend;
        const [R]=ridge(mid,t);
        const a=mid+((u-.5)*2*w*taper)/R;
        const [r,h]=ridge(a,t);
        const bulge=3.75+4.3*sin(PI*u)*taper;
        return [(r+bulge)*sin(a),h+bulge*.96+2,(r+bulge)*cos(a)*.88];
      },lava);
      path.castShadow=false;
    }
    for(const [i,args] of [[-.95,.81,11,-.13],[-.53,.89,14,.12],[-.19,.39,7,-.115],
      [.14,1,21,.146],[.55,.72,12,.125],[.88,.86,14,-.116],[1.23,.55,9,.124],
      [1.79,.92,15,.14],[-1.51,.69,14,.115],[-2.6,.93,19,-.125],[2.67,.56,12,.2]].entries())
      channel(...args,i*4.3);
    // Uneven shore with an outer necklace of partially submerged boulders.
    const shore=a=>1+.029*sin(5*a+.7)+.041*cos(7*a)+.025*sin(12*a+.2);
    surface(land,97,5,(u,v,i,j)=>{
      const a=u*TAU,f=shore(a)*[1,.996,.99,.947,.82,0][j];
      return [f*sin(a)*380,[-12,6,22,34,40,43][j]+(j===5?0:sin(5*a)*2),f*cos(a)*268,
        ['#58436a','#87647b','#aa7b75','#9caa69','#83a765','#4a8063'][j]];
    });
    for(let i=0;i<88;i++){
      const a=TAU*(i+rng()*.6)/88,r=shore(a)*(.953+rng()*.06);
      const s=9+pow(rng(),2)*28;
      stone(land,rng,380*r*sin(a),s*.24,268*r*cos(a),s*1.4,s,s);
    }
    for(let i=0;i<21;i++){
      const s=5+pow(rng(),2)*14, a=rng()*TAU;
      stone(land,rng,(392+rng()*33)*sin(a),1,(279+rng()*44)*cos(a),s*1.34,s,s*1.21);
    }
    for(let i=0;i<77;i++){
      const a=TAU*rng(),r=.76+.146*rng();
      const x=r*375*sin(a),z=r*265*cos(a);
      if(z>110 && (x < -75&&x > -249 || x > -51 && x < 159)) continue;
      if(rng()<.5)grove(land,rng,x,34,z,13+24*rng());
      else fir(land,rng,x,33,z,(41+68*rng())*(z>80?.68:1),rng()<.4);
    }
    for(const [x,z,h] of [[-325,15,76],[-298,-34,129],[-255,-63,99],[303,62,127],[336,32,88],[255,125,84],[203,161,53],[-280,115,72],[-79,201,61]]){
      grove(land,rng,x,35,z,34);
      fir(land,rng,x,35,z,h,x>290||x<-275);
    }
    const garden=seed(8315);
    for (const [x,z,h] of [[-244,70,76],[280,158,79],[337,-2,50],[-329,96,44]])bloom(land,garden,x,32,z,h);
    for (let i=0;i<175;i++){
      const a=garden()*TAU,f=.69+garden()*.255,x=365*f*sin(a),z=261*f*cos(a);
      if (x>12&&x<126&&z>126)continue;
      const col=pick(['#d0c463','#789d62','#54976e','#bdba69'],garden);
      const h=3+garden()*12;
      const blade=cylinder(land,col,x,36+h*.39,z,.1,h*.25,h,4);
      blade.rotation.z=(garden()-.5)*.66;
    }
    for(const [x,z,h] of [[-277,90,28],[176,170,45],[139,199,35],[205,170,34],[-290,136,24],[-51,216,32],[250,160,20],[310,98,29]]){
      grove(land,garden,x,35,z,h);
    }
    // A level outcrop on which the visitor first meets Kuromi.
    const ledge=group(land,home[0],0,home[2]);
    surface(ledge,46,5,(u,v,i,j)=>{
      const a=TAU*u,r=[106,99,96,91,81,0][j]*(1+.038*sin(a*6)+.027*cos(a*13));
      const lift=[1,34,49,61,69,69][j]+(j===2?4*sin(12*a):0);
      return [r*sin(a),lift,r*cos(a)*.82,['#553350','#6d4859','#6a7844','#8fad56','#bace7f','#98bb77'][j]];
    });
    for(let i=0;i<29;i++){
      const a=i/29*TAU,r=3+garden()*5;
      ball(ledge,i%3?'#91b762':'#699757',89*sin(a),56+4*sin(6*a),71*cos(a),r*1.5,r,r,pebble);
    }
    for(let i=0;i<20;i++){
      const a=TAU*i/20;
      stone(ledge,rng,93*sin(a),23,76*cos(a),16+rng()*18,14+rng()*17,23);
    }
    for(let i=0;i<13;i++){
      const x=(rng()<.5?-1:1)*(39+rng()*27);
      flower(ledge,x,68,3+23*rng(),2.1+rng()*3,i%2?'#fffbd7':'#ffa6a4');
    }
    for(let i=0;i<35;i++){
      const x=rng()*630-290;
      flower(land,x,39,220*Math.sqrt(max(0,1-(x/345)**2))+15*rng(),1.9+2.5*rng());
    }
    // Last stretch across the shore and into the bay.
    const endAngle=.14+.146*(.43*(sin(11+12.9)-sin(12.9))+.18*sin(20)+.86*sin(6));
    const [endRadius]=ridge(endAngle,0);
    const tipX=(endRadius+7)*sin(endAngle), tipZ=(endRadius+7)*cos(endAngle)*.88;
    const tipW=21*(.76+.27*cos(17+12.9)+.13*sin(26)+.03*cos(71));
    surface(flow,10,22,(u,v)=>{
      const t=1-v;
      const x=tipX+sin(t*5)*8+t*45+(u-.5)*2*mix(tipW,22,t);
      return [x,48-6*t-46*t**5+2*sin(u*PI),mix(tipZ-7,343,t)];
    },lava).castShadow=false;
    const landMesh=merge(land);
    const tidePlane=new T.Plane(new T.Vector3(0,1,0),0);
    landMesh.material=landMesh.material.clone();landMesh.material.clippingPlanes=[tidePlane];
    const fire=new T.PointLight(0xff440c,27000,325,1.75);fire.position.set(32,401,18);root.add(fire);
    const under=new T.PointLight(0xff721e,2400,205,1.65);under.position.set(78,83,312);root.add(under);
    // Soft incandescent steam. It drifts in discrete billows with a renewing core.
    const puffs=[];
    for(let i=0;i<10;i++){
      const g=group(root);
      const mat=new T.MeshStandardMaterial({color:'#ffd4c1',roughness:1,transparent:true,opacity:1,depthWrite:false});
      for(let j=0;j<5;j++){
        const a=j*TAU/5,s=15+rng()*14;
        const puff=ball(g,mat,17*sin(a),14*cos(a),rng()*22,s,s*.93,s,bead);
        puff.castShadow=false;
      }
      puffs.push({g,mat});
    }
    function animate(t,blast,dark,charged) {
      lava.uniforms.time.value=t;
      lava.uniforms.blast.value=blast+charged*.59;
      fire.intensity=(33000+2800*cos(t*7))*(1+blast*2+charged*1.26);
      root.updateMatrixWorld();
      tidePlane.setComponents(0,1,0,-1).applyMatrix4(root.matrixWorld);
      under.intensity=2900+sin(t*4)*500;
      lake.position.y=358+sin(t*5)*1.8+blast*6;
      puffs.forEach(({g,mat},i)=>{
        const a=(t*.138+i*.1)%1;
        const drift=pow(a,1.6)*158+sin(a*13+.72*t)*19+cos(a*27+t*.5)*5;
        g.position.set(32+drift,355+a*221+blast*15,-50+3*i);
        g.scale.setScalar((.46+1.17*a)*(.84+.16*sin(5*a+i)));
        g.rotation.z=a*1.3+i;
        mat.emissive.set('#ff5322').multiplyScalar((1-a)**4);
        mat.color.set('#ff7856').lerp(new T.Color(dark>.5?'#ac81ae':'#ffdece'),min(1,a*2.7));
        mat.opacity=(.79-.37*a)*min(1,(1-a)*3.26,a*14);
      });
    }
    return {root,animate,opening,home};
  }
  return {create,fir,flower,grove,stone};
})();

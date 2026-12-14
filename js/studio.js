// The island and the course use the same orthographic stage. One world unit
// equals one CSS pixel before applying the camera's responsive scale.
const Studio = (() => {
  const T=THREE, {sin,cos,PI,abs,min,max}=Math, TAU=2*PI;
  const clamp=x=>min(1,max(0,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const seed=n=>()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
  function group(parent,x=0,y=0,z=0) {
    const a=new T.Group();
    a.position.set(x,y,z);if(parent)parent.add(a);return a;
  }
  const materials=new Map();
  function pigment(c) {
    if (c && c.isMaterial) return c;
    if (!materials.has(c)) materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.78}));
    return materials.get(c);
  }
  function mesh(parent,g,c,x=0,y=0,z=0) {
    const m=new T.Mesh(g,pigment(c));
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=!m.material.transparent;
    if(parent)parent.add(m);
    return m;
  }
  const marble=new T.SphereGeometry(1,24,16),bead=new T.SphereGeometry(1,10,7);
  const gem=new T.DodecahedronGeometry(1,0), pebble=new T.IcosahedronGeometry(1,1);
  function ball(parent,c,x,y,z,rx,ry=rx,rz=rx,g=marble) {
    const m=mesh(parent,g,c,x,y,z);m.scale.set(rx,ry,rz);return m;
  }
  function cylinder(parent,c,x,y,z,r,R,h,n=16) {
    return mesh(parent,new T.CylinderGeometry(r,R,h,n),c,x,y,z);
  }
  function line(parent,c,points,r=.75) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return mesh(parent,new T.TubeGeometry(path,Math.max(6,points.length*3),r,7,false),c);
  }
  function shade(parent,x,y,z,rx,rz,strength=.4) {
    const g=new T.CircleGeometry(1,28);
    const m=mesh(parent,g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{density:{value:strength}},
      vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;uniform float density;void main(){gl_FragColor=vec4(.125,.065,.205,density*pow(max(0.,1.-dot(p,p)),2.));}'
    }),x,y,z);
    m.scale.set(rx,rz,1);m.rotation.x=-PI/2;return m;
  }
  // Batch the solid parts of a model. The surface normals remain separate at
  // the edges of rocks, but stay smooth over the volcanic ridges and the hood.
  const clay=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide});
  function merge(root) {
    // Keep shared vertices indexed. Allocate the final buffers once, even
    // for the many little basalt blocks and flowers around the crater.
    let vertices=0,indices=0;
    root.updateWorldMatrix(true,true);
    root.traverse(m=>{
      if(!m.isMesh)return;
      const g=m.geometry,n=g.attributes.position.count;
      vertices+=n;indices+=g.index?g.index.count:n;
    });
    const pos=new Float32Array(vertices*3),nor=new Float32Array(vertices*3);
    const col=new Float32Array(vertices*3),tri=vertices>=65535?new Uint32Array(indices):new Uint16Array(indices);
    const inv=new T.Matrix4().copy(root.matrixWorld).invert();
    const mat=new T.Matrix4(),N=new T.Matrix3(),v=new T.Vector3(),c=new T.Color();
    let base=0,cursor=0;
    root.traverse(m=>{
      if(!m.isMesh)return;
      mat.multiplyMatrices(inv,m.matrixWorld);
      N.getNormalMatrix(mat);
      const {attributes:{position,normal,color},index}=m.geometry;
      for(let i=0;i<position.count;i++){
        const offset=(base+i)*3;
        v.fromBufferAttribute(position,i).applyMatrix4(mat).toArray(pos,offset);
        v.fromBufferAttribute(normal,i).applyNormalMatrix(N).toArray(nor,offset);
        if(color)c.fromBufferAttribute(color,i).multiply(m.material.color).toArray(col,offset);
        else m.material.color.toArray(col,offset);
      }
      const count=index?index.count:position.count;
      for(let i=0;i<count;i++)tri[cursor++]=base+(index?index.getX(i):i);
      base+=position.count;
    });
    root.clear();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(nor,3));
    g.setAttribute('color',new T.BufferAttribute(col,3));
    g.setIndex(new T.BufferAttribute(tri,1));
    return mesh(root,g,clay);
  }
  // rows run from bottom to top, columns run clockwise as seen from above
  function surface(parent,cols,rows,point,material=clay) {
    const n=(rows+1)*(cols+1),xyz=new Float32Array(n*3),uv=new Float32Array(n*2);
    const tri=n>=65535?new Uint32Array(cols*rows*6):new Uint16Array(cols*rows*6);
    const g=new T.BufferGeometry(),color=new T.Color();
    let colors,idx=0;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [x,y,z,tint]=point(i/cols,j/rows,i,j);
      const a=i+j*(cols+1),b=a+cols+1;
      xyz[a*3]=x;xyz[a*3+1]=y;xyz[a*3+2]=z;
      uv[a*2]=i/cols;uv[a*2+1]=j/rows;
      if(tint!==undefined){
        if(!colors)colors=new Float32Array(n*3);
        color.set(tint).toArray(colors,a*3);
      }
      if(j<rows&&i<cols){
        tri[idx++]=a;tri[idx++]=a+1;tri[idx++]=b;
        tri[idx++]=a+1;tri[idx++]=b+1;tri[idx++]=b;
      }
    }
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    if(colors)g.setAttribute('color',new T.BufferAttribute(colors,3));
    g.setIndex(new T.BufferAttribute(tri,1));g.computeVertexNormals();
    return mesh(parent,g,material);
  }
  function create(canvas) {
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,0,-1,1,7500);
    camera.position.z=3900;
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})||
                  canvas.getContext('webgl',{alpha:true,antialias:true});
    if(!context)return null;
    const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true});
    renderer.outputColorSpace=T.SRGBColorSpace;
    const fill=new T.HemisphereLight(0xffefff,0xffceed,1.75);
    const key=new T.DirectionalLight(0xffebce,2.35);
    const rim=new T.DirectionalLight(0xffc2b7,2.6);
    const sky=new T.DirectionalLight(0xa1b3ff,.68);
    scene.add(key,rim,sky,key.target,rim.target,sky.target,fill);
    renderer.localClippingEnabled=true;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const shadow=key.shadow;
    const shadowSize=matchMedia('(pointer:coarse)').matches?512:1024;
    key.castShadow=true;shadow.mapSize.set(shadowSize,shadowSize);
    shadow.normalBias=1.05;shadow.bias=-.00018;
    Object.assign(shadow.camera,{left:-550,right:550,bottom:-550,top:550,near:300,far:3100});
    shadow.camera.updateProjectionMatrix();
    let width=0,height=0;
    const light=new T.Color(0xffefff),nightLight=new T.Color(0xbbc5ff);
    function size(w,h,ratio){
      width=w;height=h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      camera.right=w;camera.bottom=-h;camera.updateProjectionMatrix();
    }
    function render(x,y,dark){
      fill.intensity=1.78-dark*.76;
      fill.color.copy(light).lerp(nightLight,dark);
      key.position.set(x-920,-y+1050,840);
      key.target.position.set(x,-y,0);
      key.intensity=2.6-dark*1.22;
      key.color.set(0xffedd4).lerp(nightLight,dark);
      rim.position.set(x+640,-y+430,-800);
      rim.target.position.set(x,-y,0);
      rim.intensity=2.9-dark*.39;
      sky.position.set(x+700,-y+135,210);
      sky.target.position.set(x,-y,0);
      sky.intensity=.61+dark*.32;
      if(width&&height)renderer.render(scene,camera);
    }
    return {scene,camera,renderer,size,render};
  }
  return {T,TAU,clamp,smooth,mix,seed,group,pigment,mesh,ball,cylinder,line,shade,merge,surface,create,bead,marble,pebble,gem};
})();

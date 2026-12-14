// Articulated miniature modeled from Yincan's supplied character reference.
// Her origin is between her feet, both at home and on the running course.
const Kuromi=(()=>{
  const {T,TAU,clamp,group,ball,mesh,line,merge,cylinder,shade,surface}=Studio;
  const {sin,cos,sqrt,PI,abs,max}=Math;
  const ink='#21182e',black='#302838',hood='#393346',pink='#ff8fb4',white='#fff9ef';
  function create(scene) {
    const root=group(scene),doll=group(root),torso=group(doll),head=group(doll,0,99,2);
    const shadow=shade(root,0,1,0,55,30,.58);
    const arms=[],feet=[],eyes=[],ears=[];
    const tail=group(doll,14,22,-12);
    line(tail,black,[[0,2,0],[17,-3,0],[32,0,3],[42,12,5]],3);
    const tip=cylinder(tail,black,44,13,6,.37,7.3,15,4);
    tip.rotation.z=-.69;tip.rotation.y=PI*.25;merge(tail);
    ball(torso,white,0,29,-1,22,27,18);
    // A collar with four pointed lapels.
    surface(torso,66,7,(u,t)=>{
      const a=u*TAU,r=34-16*t;
      return [r*sin(a),45+t*13-(1-t)*(1-cos(6*a))*5.65,.74*r*cos(a)];
    },black);
    for(const d of [-1,1]){
      const foot=group(doll,d*11,17,0);
      ball(foot,white,d*2,-8,5,12,10,15);
      feet.push(foot);
      const arm=group(doll,d*16,41,0);
      ball(arm,white,4*d,-9,0,8.2,12.5,9);
      ball(arm,white,7*d,-16,5,8.4,9,10);
      ball(arm,white,d*3,-14,12,4,4.4,4.1);
      merge(arm); arms.push(arm);
      ball(torso,pink,d*16.8,34.6,21,4.25);
      ball(torso,pink,d*34,34.8,0,4.7);
    }
    merge(torso);
    const mask=group(head);
    ball(mask,hood,0,0,-1,56,45,43,new T.SphereGeometry(1,48,38));
    const front=(x,y)=>43*sqrt(max(.01,1-(x/56)**2-(y/45)**2))-1;
    // The face is a curved white panel nested inside the hood.
    function face(x,y){return front(x,y)+1.7+4*max(0,1-(x/42)**2-((y+20)/25)**2)}
    surface(mask,72,19,(u,v)=>{
      const a=TAU*u, x=41*sin(a)*v;
      const y=-19+(cos(a)>0?(24-8.4*max(0,1-abs(x/19))):23)*cos(a)*v;
      return [x,y,face(x,y)];
    },white);
    // Mold the small skull and its teeth to the dome of the hood.
    surface(mask,44,10,(u,v)=>{
      const a=u*TAU,x=14.6*sin(a)*v,y=21+12.3*cos(a)*v;
      return [x,y,front(x,y)+1.7+1.4*(1-v*v)];
    },pink);
    for(const x of [-4.1,0,4.1])ball(mask,pink,x,9.6,front(x,9.6)+1.6,1.69,3.65,1.8);
    for(const d of [-1,1]){
      ball(mask,hood,7.7*d,18.6,front(7.7,18.6)+2.7,2.84,3.7,1.82).rotation.x=-.35;
      const ear=group(head,34*d,24,-12);
      // Taper the rounded jester points. Their cross sections lean outwards.
      surface(ear,26,15,(u,t)=>{
        const a=u*TAU,r=18.9*(1-t**1.7)+.65;
        return [d*(.2+34*t)+r*sin(a),-6+51*t-d*.56*r*sin(a),-3*t+cos(a)*r*.72];
      },hood);
      ball(ear,hood,34*d,45,-3,6.1);
      merge(ear);ears.push(ear);
      const eye=group(head,24*d,-16,face(24,-16)+.9);
      eye.rotation.order='YXZ';eye.rotation.y=d*.54;eye.rotation.x=.32;eye.rotation.z=-d*.12;
      ball(eye,ink,0,0,0,5.9,7.7,2.4);
      line(eye,ink,[[-5*d,4,.4],[2*d,6,.9],[7*d,8,-.3],[8*d,10,-1]],1.27);
      line(eye,ink,[[3*d,4,.8],[7.4*d,5,-.22],[9*d,7,-.58]],1.04);
      ball(eye,'#fffdfa',-1.7,2.94,2.18,1.46,1.43,.6);
      merge(eye);eyes.push(eye);
      const cheek=ball(mask,'#ffa3b2',29*d,-24,face(29,-24)+.25,5.3,2.62,1.47);
      cheek.rotation.order='YXZ';cheek.rotation.y=.75*d;cheek.rotation.x=.56;
    }
    ball(mask,pink,0,-24.2,face(0,-24.2),3.74,2.27,2.26);
    line(mask,ink,[[-5,-28.5],[-2.7,-30.2],[.4,-30.9],[3.6,-30],[5.5,-28.25]].map(([x,y])=>[x,y,face(x,y)+.74]),.86);
    merge(mask);
    function animate(t,move,air,dir,play,wave,look) {
      const stride=sin(t*16),run=move*(1-air);
      doll.position.y=abs(stride)*run*3+wave*.5;
      doll.rotation.y=play*dir*(.51+move*.48)+(1-play)*(.12+look*.24);
      doll.rotation.z=-dir*move*.093;
      torso.scale.y=1+.018*sin(t*3.3);
      head.position.y=99+1.6*sin(t*3.3)+2*run*cos(t*32);
      head.rotation.z=(.062*sin(t*1.83)-.034)*(1-play)-.054*dir*air+.105*wave;
      head.rotation.x=-.136+.038*sin(t*2.3)+.073*move-.1*air;
      head.rotation.y=.13*look*(1-play)-.14*dir*play;
      tail.rotation.z=.15*cos(t*4)+.14;
      for(let i=0;i<2;i++){
        const d=i?1:-1;
        const phase=d*run*stride;
        feet[i].position.x=d*11+10*phase*dir;
        feet[i].position.y=18+11*max(0,-phase)+air*(6+3*d*dir);
        feet[i].position.z=9*phase+3;
        feet[i].rotation.x=.7*phase-.3*air;
        arms[i].rotation.x=phase-.35-.4*air-(i === 1 ? .6*wave : 0);
        arms[i].rotation.z=d*(.31+air*.81+(d===1?(1.11+.36*sin(t*10))*wave:0))-.37*phase;
        ears[i].rotation.z=d*(.044*cos(t*4.7)+air*.105);
        eyes[i].scale.y=1-.945*max(0,1-abs(t%4.9-.36)/.104);
      }
      shadow.visible=air<.5&&play<.03;
    }
    return {root,animate};
  }
  return {create};
})();

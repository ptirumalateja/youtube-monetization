// The Water You're In (Slow Light Dark). Side-view cutaway of a night sea: dark sky above, deep teal water below the surface
// line, a gold-lit shore off to the right. Two cream stick figures row two little boats; a swell flips both. One can't swim and
// sinks into the deep. The other swims strongly for the shore; a shark's dark shape rises under him and he is gone (no blood:
// a pull under, bubbles). A speedboat roars in from the left, skims straight over the shark's fin (it ducks), and runs up onto
// the lit shore. "Skill matters. So does the water you're in."  The story runs along +x; the camera pans with it. renderAt(t) is pure.
import * as THREE from 'three';
import * as SLD from './sld.js';
const {V,clamp,sstep,lerp,sm5,PAL,rng}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;

const SHORE_X=15.5;
const S=SLD.createStage({W,H,lamp:V(SHORE_X+1.2,6.5,0.6),lampTarget:V(SHORE_X+0.8,0.2,0),cone:0.34,spot:120,beam:0.09,motes:1200,fov:34});
const {scene,cam}=S; cam.near=0.5; cam.far=80; cam.updateProjectionMatrix();
S.refl.visible=false; S.floor.visible=false; scene.fog.density=0.012;
scene.add(new THREE.HemisphereLight(0x3a4a66,0x05080c,0.55));
const moon=new THREE.DirectionalLight(0xb8c8e8,0.9); moon.position.set(-3,8,6); scene.add(moon);

// ---------------------------------------------------------------- sky, sea surface, the underwater cutaway, the shore
{ // night sky: a dark gradient backdrop with stars, far behind everything
  const c=document.createElement('canvas'); c.width=512; c.height=1024; const g=c.getContext('2d'); const gr=g.createLinearGradient(0,0,0,1024);
  gr.addColorStop(0,'#05070d'); gr.addColorStop(0.55,'#0b1220'); gr.addColorStop(1,'#132030'); g.fillStyle=gr; g.fillRect(0,0,512,1024); const Rn=rng(3);
  for(let i=0;i<700;i++){ const a=Rn(); g.fillStyle=`rgba(255,255,255,${0.15+0.6*a*a})`; g.fillRect(Rn()*512,Rn()*900,a>0.95?2:1,a>0.95?2:1); }
  const tx=new THREE.CanvasTexture(c); tx.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(90,40),new THREE.MeshBasicMaterial({map:tx,fog:false})); m.position.set(8,8,-30); scene.add(m); }
// the surface: a band of moving water seen almost edge-on
const ripN=(()=>{ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); const im=g.createImageData(256,256); const Rn=rng(4);
  const hgt=new Float32Array(256*256); for(let k=0;k<40;k++){ const fx=1+Math.floor(Rn()*6), fy=1+Math.floor(Rn()*6), ph=Rn()*6.28, a=1/(fx+fy);
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) hgt[y*256+x]+=a*Math.sin(2*Math.PI*(fx*x+fy*y)/256+ph); }
  for(let y=0;y<256;y++) for(let x=0;x<256;x++){ const i=y*256+x, dx=hgt[y*256+((x+1)&255)]-hgt[i], dy=hgt[((y+1)&255)*256+x]-hgt[i];
    im.data[i*4]=128+dx*90; im.data[i*4+1]=128+dy*90; im.data[i*4+2]=255; im.data[i*4+3]=255; }
  g.putImageData(im,0,0); const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; })();
ripN.repeat.set(16,4);
const surf=new THREE.Mesh(new THREE.PlaneGeometry(60,26),new THREE.MeshStandardMaterial({color:0x10202c,roughness:0.22,metalness:0.2,normalMap:ripN,normalScale:new THREE.Vector2(0.7,0.7)}));
surf.rotation.x=-Math.PI/2; surf.position.set(8,0,-11); scene.add(surf);
// the cutaway: a sheet of deep water in front of everything below the surface (teal at the top, near black at depth), god rays, a bright surface line
const tankU={uT:{value:0}};
const tank=new THREE.Mesh(new THREE.PlaneGeometry(60,8),new THREE.ShaderMaterial({uniforms:tankU,transparent:true,depthWrite:false,fog:false,
  vertexShader:`varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform float uT; varying vec2 vU; varying vec3 vW;
    void main(){ float d=clamp(-vW.y/6.5,0.0,1.0);
      vec3 col=mix(vec3(0.022,0.075,0.1),vec3(0.004,0.012,0.02),pow(d,0.5));
      float rays=0.0; for(int k=0;k<5;k++){ float fk=float(k); float x=vW.x*0.55+fk*1.7+0.15*sin(uT*0.4+fk); rays+=pow(max(0.0,sin(x+vW.y*0.18)),18.0)*(0.5+0.5*sin(uT*0.7+fk*2.0)); }
      col+=vec3(0.12,0.22,0.24)*rays*(1.0-d)*0.35;
      float a=mix(0.42,0.93,pow(d,0.55));
      float line=exp(-pow((vW.y+0.015)/0.02,2.0)); col+=vec3(0.55,0.7,0.78)*line*0.8; a=max(a,line*0.9);
      gl_FragColor=vec4(col,a); }`}));
tank.position.set(8,-4,1.4); tank.renderOrder=10; scene.add(tank);
// a faint seabed far below, and the shore: a sand slope rising out of the water on the right, in the gold light
{ const bed=new THREE.Mesh(new THREE.PlaneGeometry(60,10),new THREE.MeshStandardMaterial({color:0x1a2228,roughness:1})); bed.rotation.x=-Math.PI/2; bed.position.set(8,-6.4,0); scene.add(bed);
  const sh=new THREE.Shape(); sh.moveTo(SHORE_X-4,-6.5); sh.quadraticCurveTo(SHORE_X-1.5,-1.2,SHORE_X-0.2,0.05); sh.quadraticCurveTo(SHORE_X+0.6,0.28,SHORE_X+1.5,0.32); sh.lineTo(SHORE_X+12,0.4); sh.lineTo(SHORE_X+12,-6.5); sh.lineTo(SHORE_X-4,-6.5);
  const g=new THREE.ExtrudeGeometry(sh,{depth:8,bevelEnabled:false}); g.translate(0,0,-7.2);
  const sand=new THREE.Mesh(g,SLD.rimify(new THREE.MeshStandardMaterial({color:0x9a8564,roughness:0.95,map:SLD.noiseTex(256,3,150,60,80,0.1)}),0xfff1d8,0.08,'sand'));
  sand.receiveShadow=true; scene.add(sand); }

// ---------------------------------------------------------------- figures and boats (side view: everything faces +x)
const R=SLD.createRig(scene);
const mk=k=>R.makeFig(PAL.CREAM,k,{rim:0.22,lift:0.05});
const figA=mk('a'), figB=mk('b'), figC=mk('c'); const P0=R.P0;
const xform=(J,m)=>{ const o={}; for(const k in J) o[k]=J[k]&&J[k].isVector3?J[k].clone().applyMatrix4(m):J[k]; return o; };
const wood=SLD.rimify(new THREE.MeshStandardMaterial({color:0x7a5536,roughness:0.75,map:SLD.noiseTex(256,8,140,50,60,0.1),side:THREE.DoubleSide}),0xffe2b0,0.22,'wood');
function rowboat(){ const g=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.SphereGeometry(1,48,20,0,Math.PI*2,Math.PI/2,Math.PI/2),wood); hull.scale.set(0.95,0.32,0.4); hull.castShadow=true; g.add(hull);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1,0.03,8,64),wood); rim.rotation.x=Math.PI/2; rim.scale.set(0.95,0.4,1); g.add(rim);
  const oar=new THREE.Group(); const sh=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.016,1.4,8),wood); sh.position.y=-0.55; oar.add(sh);
  const bl=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.3,0.12),wood); bl.position.y=-1.2; oar.add(bl); oar.position.set(0.05,0.08,0.42); g.add(oar);
  scene.add(g); return {g,oar}; }
const boats=[rowboat(),rowboat()]; const BX=[-0.95,0.95];
const speed=(()=>{ const g=new THREE.Group(); const white=SLD.rimify(new THREE.MeshStandardMaterial({color:0xece8df,roughness:0.3,metalness:0.1}),0xfff1d8,0.25,'sb');
  const hull=new THREE.Mesh(new THREE.SphereGeometry(1,48,20,0,Math.PI*2,Math.PI/2,Math.PI/2),white); hull.scale.set(1.35,0.36,0.55); hull.castShadow=true; g.add(hull);
  const bow=new THREE.Mesh(new THREE.ConeGeometry(0.55,1.2,48,1,true),white); bow.rotation.z=-Math.PI/2; bow.scale.set(1,1,0.36/0.55); bow.position.set(1.85,-0.1,0);
  const bowCut=new THREE.Mesh(new THREE.SphereGeometry(1,32,16,0,Math.PI*2,Math.PI/2,Math.PI/2),white); bowCut.scale.set(1.1,0.36,0.55); bowCut.position.x=0.9; g.add(bowCut);
  const stripe=new THREE.Mesh(new THREE.TorusGeometry(1,0.035,6,64),new THREE.MeshStandardMaterial({color:0xc8372a,roughness:0.5})); stripe.rotation.x=Math.PI/2; stripe.scale.set(1.36,0.56,1); stripe.position.y=-0.1; g.add(stripe);
  const top=new THREE.Mesh(new THREE.TorusGeometry(1,0.04,6,64),white); top.rotation.x=Math.PI/2; top.scale.set(1.35,0.55,1); g.add(top);
  const ws=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.32,0.8),new THREE.MeshStandardMaterial({color:0x9cc4e8,roughness:0.08,metalness:0.5,transparent:true,opacity:0.6})); ws.position.set(0.55,0.2,0); ws.rotation.z=-0.55; g.add(ws);
  const motor=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.4,0.2),new THREE.MeshStandardMaterial({color:0x2a2d33,roughness:0.5})); motor.position.set(-1.38,-0.05,0); g.add(motor);
  scene.add(g); return g; })();
// the shark: a long dark body with dorsal, tail and side fins (seen through the water as a shadow; the dorsal fin cuts the surface)
const sharkMat=SLD.rimify(new THREE.MeshStandardMaterial({color:0x6a7480,roughness:0.45,metalness:0.05,emissive:0x1a2430,emissiveIntensity:0.6}),0xbfd2ee,0.45,'shark');
const shark=(()=>{ const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,40,20),sharkMat); body.scale.set(1.25,0.3,0.32); g.add(body);
  const snout=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),sharkMat); snout.scale.set(0.42,0.2,0.22); snout.position.set(1.05,-0.02,0); g.add(snout);
  const tri=(pts,d=0.04)=>{ const s=new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p=>s.lineTo(...p)); s.lineTo(...pts[0]); const gg=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:0.01,bevelThickness:0.01,bevelSegments:1}); gg.translate(0,0,-d/2); return new THREE.Mesh(gg,sharkMat); };
  const dorsal=tri([[-0.25,0.22],[0.05,0.75],[0.32,0.22]]); g.add(dorsal); g.userData.dorsal=dorsal;
  const tail=tri([[-1.15,0],[-1.65,0.55],[-1.45,0],[-1.65,-0.4]]); g.add(tail); g.userData.tail=tail;
  const pec=tri([[0.2,-0.18],[-0.25,-0.55],[0.45,-0.2]]); pec.rotation.x=0.6; g.add(pec);
  scene.add(g); return g; })();

// ---------------------------------------------------------------- particles: splashes, bubbles, spray (pure functions of t)
const SPL=[[TL.splash,0],[TL.splash+0.03,1],[TL.tug,2],[TL.pass,3],[TL.shore-0.2,4]];
const splashU={uT:{value:0},uH:{value:H},uO:{value:SPL.map(()=>V(0,0,0))}};
{ const Rn=rng(9), N=110, pos=new Float32Array(SPL.length*N*3), sd=new Float32Array(SPL.length*N*4), ev=new Float32Array(SPL.length*N);
  SPL.forEach((e,i)=>{ for(let k=0;k<N;k++){ const j=i*N+k, a=Rn()*6.28, sp=0.3+1.5*Rn(); sd.set([e[0]+0.06*Rn(),Math.cos(a)*sp,1.8+2.8*Rn(),Math.sin(a)*sp*0.5],j*4); ev[j]=i; } });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('sd',new THREE.BufferAttribute(sd,4)); g.setAttribute('ev',new THREE.BufferAttribute(ev,1));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:splashU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:`attribute vec4 sd; attribute float ev; uniform float uT,uH; uniform vec3 uO[${SPL.length}]; varying float vA;
      void main(){ float a=uT-sd.x; vec3 p=uO[int(ev+0.5)]+vec3(sd.y*a, sd.z*a-5.5*a*a, sd.w*a);
        vA=(a>0.0&&p.y>-0.03)?(1.0-smoothstep(0.25,0.95,a)):0.0; vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=vA>0.0?clamp(0.05*uH/(-mv.z),1.0,14.0):0.0; }`,
    fragmentShader:`varying float vA; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vec3(0.85,0.92,0.97)*smoothstep(0.5,0.1,d)*vA,1.0); }`}));
  m.frustumCulled=false; m.renderOrder=12; scene.add(m); }
const BUB=[{},{}]; // 0: A sinking, 1: B taken
const bubU=BUB.map(()=>({uT:{value:0},uH:{value:H},uO:{value:V(0,0,0)},uA:{value:0}}));
bubU.forEach((u,ix)=>{ const Rn=rng(31+ix), N=80, pos=new Float32Array(N*3), sd=new Float32Array(N*2);
  for(let i=0;i<N;i++){ pos.set([(Rn()-0.5)*0.35,0,(Rn()-0.5)*0.2],i*3); sd.set([Rn()*3,0.6+0.8*Rn()],i*2); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('sd',new THREE.BufferAttribute(sd,2));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:`attribute vec2 sd; uniform float uT,uH,uA; uniform vec3 uO; varying float vA; void main(){ float l=mod(uT*sd.y+sd.x,3.0); vec3 p=uO+position+vec3(0.05*sin(uT*6.0+sd.x*9.0),l*1.1,0.0);
      vA=uA*(p.y<0.0?1.0:0.0)*(1.0-l/3.0); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp((0.025+0.02*fract(sd.x*7.0))*uH/(-mv.z),1.5,12.0); }`,
    fragmentShader:`varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float ring=smoothstep(0.5,0.38,d)*(0.35+0.65*smoothstep(0.2,0.45,d)); gl_FragColor=vec4(vec3(0.7,0.88,1.0)*ring*vA,1.0); }`}));
  m.frustumCulled=false; m.renderOrder=11; scene.add(m); });
// speedboat spray: a rooster tail behind the motor and white water at the bow
const sprayU={uT:{value:0},uH:{value:H},uO:{value:V(0,0,0)},uV:{value:0}};
{ const Rn=rng(77), N=500, pos=new Float32Array(N*3), sd=new Float32Array(N*3);
  for(let i=0;i<N;i++){ sd.set([Rn(),Rn(),Rn()],i*3); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('sd',new THREE.BufferAttribute(sd,3));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:sprayU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:`attribute vec3 sd; uniform float uT,uH,uV; uniform vec3 uO; varying float vA;
      void main(){ float life=0.7; float a=mod(uT+sd.x*life,life); vec3 p;
        if(sd.y<0.7){ p=uO+vec3(-1.45-a*uV*0.55, 0.05+a*(1.8+1.2*sd.z)-4.0*a*a, (sd.z-0.5)*0.6); }
        else { p=uO+vec3(1.4-a*uV*0.9, -0.05+a*(0.9+0.8*sd.z)-4.0*a*a, (sd.z>0.5?0.5:-0.5)+(sd.z-0.5)*a*2.0); }
        vA=clamp(uV/6.0,0.0,1.0)*(1.0-a/life)*(p.y>-0.02?1.0:0.0); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(0.06*uH/(-mv.z),1.0,16.0); }`,
    fragmentShader:`varying float vA; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vec3(0.88,0.93,0.97)*smoothstep(0.5,0.05,d)*vA*0.7,1.0); }`}));
  m.frustumCulled=false; m.renderOrder=12; scene.add(m); }

// ---------------------------------------------------------------- motion
const xB=t=>BX[1]+0.4+Math.max(0,Math.min(t,TL.tug)-TL.swim0)*1.05;            // he swims for the shore at about 1 m/s
const boatX=t=>{ const u=clamp((t-TL.boat0)/(TL.shore-TL.boat0)); return lerp(-7,SHORE_X+0.9,1-Math.pow(1-u,2.2)); };
const boatV=t=>(boatX(t+0.02)-boatX(t-0.02))/0.04;
const XPASS=boatX(TL.pass);
function sharkAt(t){ // rises under the swimmer and takes him; then waits near the surface on the boat's path and ducks as it passes over
  if(t<TL.gone+0.5){ const u=sstep(TL.fin0,TL.tug,t), x=lerp(xB(TL.tug)+4.5,xB(TL.tug)+0.5,u)+0.25*Math.sin(t*2.2);
    const y=lerp(-2.6,-0.42,sstep(TL.fin0,TL.fin0+1.0,t))-0.25*Math.sin(Math.PI*sstep(TL.fin0+1.2,TL.tug-0.4,t))+1.6*0-1.4*sstep(TL.tug+0.05,TL.gone+0.4,t);
    return {p:V(x,y,-0.2),yaw:Math.PI,pitch:0.35*sstep(TL.tug-0.3,TL.tug,t)-0.6*sstep(TL.tug+0.05,TL.gone,t)}; }
  const duck=sstep(TL.pass-0.3,TL.pass-0.05,t)*(1-sstep(TL.pass+0.35,TL.pass+0.8,t));
  const y=lerp(-3,-0.42,sstep(TL.boat0-0.4,TL.boat0+0.6,t))-0.75*duck;
  return {p:V(XPASS+0.3+0.18*(t-TL.pass),y,-0.15),yaw:Math.PI,pitch:-0.25*duck}; }
function camAt(t){ let x;
  if(t<TL.headUnder) x=0;
  else if(t<TL.boat0-0.4) x=lerp(0,xB(t)-0.4,sm5(sstep(TL.headUnder,TL.headUnder+1.3,t)));
  else { const u=sm5(sstep(TL.boat0-0.4,TL.boat0+0.6,t)); x=lerp(xB(TL.tug)-0.4,Math.min(boatX(t)+0.9,SHORE_X+0.4),u); }
  const up=sm5(sstep(TL.shore-0.8,TL.card+0.4,t));   // as the boat lands, tilt up so it settles below the end card
  const p=V(x,0.85+0.04*Math.sin(t*0.8)+1.0*up,9.6), l=V(x,-0.3+1.9*up,0); cam.position.copy(p); cam.lookAt(l); }
const M=new THREE.Matrix4();
function rowPose(ph){ const s=Math.sin(ph); return {...R.POSES.sit,p:0.25+0.3*s,aL:1.65,aR:1.65,kL:2.3,kR:2.3,dy:-0.18,sL:1.25+0.5*s,sR:1.15+0.5*s,eL:0.45-0.3*s,eR:0.45-0.3*s}; }
function setT(t){
  const flip=sm5(sstep(TL.flip0,TL.flip1,t)), lift=0.5*Math.sin(Math.PI*sstep(TL.wave0,TL.flip1,t));
  // the boats: rowing, the swell lifts them, they roll over toward us and float hull up
  boats.forEach((b,i)=>{ const bob=0.025*Math.sin(t*1.9+i*1.3); b.g.position.set(BX[i]+0.15*flip,0.2+bob+lift-0.2*flip,i?-0.5:0.4);
    b.g.rotation.set(Math.PI*0.97*flip*(i?1:-1)+0.03*Math.sin(t*1.4+i),0,0.06*Math.sin(t*1.9+i)-0.12*lift);
    const ph=t*3.3+i*0.5; b.oar.rotation.set(0.35,0,0.55*Math.sin(ph)*(1-flip)); });
  // A: rows; is thrown; flails at the surface; sinks into the deep
  { const z=0.45; if(t<TL.flip0+0.04){ R.poseFig(figA,R.skel(rowPose(t*3.3),V(BX[0]-0.05,0.0+0.025*Math.sin(t*1.9)+lift,z),0)); }
    else { const u=sstep(TL.flip0,TL.splash,t), sink=sm5(sstep(TL.sink0+0.6,TL.sink1+1.0,t));
      const root=V(lerp(BX[0],BX[0]-0.5,u),lerp(0.1,-1.3,u)+0.7*Math.sin(Math.PI*u)-2.2*sink+0.1*Math.sin(t*7)*(1-sink),z);
      const f1=Math.sin(t*10), f2=Math.sin(t*10+1.9), k=1-0.7*sstep(TL.headUnder,TL.sink1,t);
      R.poseFig(figA,R.skel({...P0,p:-0.05,tilt:-0.5,sL:2.5+0.55*f1*k,sR:2.4+0.55*f2*k,eL:0.5,eR:0.6,aL:0.35*f1*k,aR:-0.3*f1*k,kL:0.5,kR:0.6},root,0.25)); }
    figA.setAlpha(1-sstep(TL.sink1+0.6,TL.sink1+1.4,t));
    bubU[0].uO.value.set(BX[0]-0.5,-1.0-2.2*sm5(sstep(TL.sink0+0.6,TL.sink1+1.0,t)),z); bubU[0].uA.value=sstep(TL.headUnder-0.5,TL.headUnder,t)*(1-sstep(TL.sink1+1.0,TL.sink1+2.2,t)); bubU[0].uT.value=t; }
  // B: rows; is thrown; swims a strong crawl for the shore; pulled under
  { const z=-0.4;
    if(t<TL.flip0+0.04){ R.poseFig(figB,R.skel(rowPose(t*3.3+0.5),V(BX[1]-0.05,0.0+0.025*Math.sin(t*1.9+1.3)+lift,z),0)); figB.setAlpha(1); }
    else if(t<TL.swim0){ const u=sstep(TL.flip0,TL.splash+0.03,t); R.poseFig(figB,R.skel({...P0,sL:2.2,sR:2.0,eL:0.4,eR:0.4,aL:0.4,kL:0.5},V(lerp(BX[1],BX[1]+0.4,u),lerp(0.1,-1.25,u)+0.7*Math.sin(Math.PI*u),z),0)); figB.setAlpha(1); }
    else { const ph=(t-TL.swim0)*5.5, s=Math.sin(ph), pull=sm5(sstep(TL.tug,TL.gone,t)), jerk=Math.sin(Math.PI*sstep(TL.tug,TL.tug+0.12,t));
      const P={...P0,tilt:0.9+0.2*Math.sin(ph*2),sL:ph%(2*Math.PI),sR:(ph+Math.PI)%(2*Math.PI),eL:0.25,eR:0.25,aL:0.15*s,aR:-0.15*s,kL:0.2,kR:0.2};
      const J=R.skel(P,V(0,0,0),0);
      M.makeTranslation(xB(t)+0.4*pull,-0.1-2.6*pull+0.12*jerk,z).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI/2+0.1+1.2*pull)).multiply(new THREE.Matrix4().makeTranslation(0,-0.95,0));
      R.poseFig(figB,xform(J,M)); figB.setAlpha(1-sstep(TL.gone-0.1,TL.gone+0.5,t)); }
    bubU[1].uO.value.set(xB(TL.tug)+0.4,-2.0,z); bubU[1].uA.value=sstep(TL.tug+0.1,TL.tug+0.3,t)*(1-sstep(TL.gone+0.8,TL.gone+1.8,t)); bubU[1].uT.value=t; }
  // the shark
  { const s=sharkAt(t); shark.visible=t>TL.fin0-0.1; shark.position.copy(s.p); shark.rotation.set(0,s.yaw,s.pitch); shark.userData.tail.rotation.y=0.35*Math.sin(t*5); }
  // C and the speedboat
  { const x=boatX(t), v=boatV(t), on=t>TL.boat0-0.05, ground=sstep(TL.shore-0.4,TL.shore,t);
    speed.visible=on; speed.position.set(x,0.3+0.05*Math.sin(t*13)*clamp(v/8)+0.18*ground,0.1); speed.rotation.set(0.02*Math.sin(t*9),0,0.07*clamp(v/8)+0.05*ground);
    R.poseFig(figC,R.skel({...P0,p:0.12,tilt:-0.05,sL:1.0,sR:0.95,eL:0.75,eR:0.75,aL:0.12,aR:-0.08,kL:0.2,kR:0.25},speed.position.clone().add(V(-0.25,-0.12,0)),0)); figC.setAlpha(on?1:0);
    sprayU.uO.value.copy(speed.position).setY(0); sprayU.uV.value=on?v*(1-ground):0; sprayU.uT.value=t; }
  splashU.uO.value[0].set(BX[0]-0.5,0,0.45); splashU.uO.value[1].set(BX[1]+0.4,0,-0.4); splashU.uO.value[2].set(xB(TL.tug)+0.3,0,-0.3); splashU.uO.value[3].set(XPASS+0.3,0,0); splashU.uO.value[4].set(SHORE_X,0,0.1); splashU.uT.value=t;
  ripN.offset.set(t*0.02,0); tankU.uT.value=t;
  camAt(t);
  S.tick(t,0.3*sstep(TL.shore-0.3,TL.card+0.6,t));
  return {}; }

// ---------------------------------------------------------------- render
const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=(t>TL.flip0-0.1&&t<TL.splash+0.4)||(t>TL.boat0&&t<TL.shore)||(t>TL.tug-0.1&&t<TL.gone)?Math.max(Ksub,5):Ksub;
  actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(K>1?(k/(K-1)-0.5)/60:0),0,DUR-1e-4); setT(tt); S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
window.metaAt=function(t){ setT(t); return {t}; };
window.events={...TL};
window.ready=true;

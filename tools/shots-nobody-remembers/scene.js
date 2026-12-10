// The shots nobody remembers (Slow Light Dark). Frame 0: a ball already in the air, it clanks off the rim. One player alone in a dark
// gym, missing and shooting again. Time-lapse: the shots blur together, missed balls pile up across the court, the light banks come
// on one by one and the stands fill. A packed arena, one last shot in slow motion: in. They saw the moment. He remembers every attempt.
// Court, arena and crowd as in The Doer (NBA half court, metres). renderAt(t) is pure (every ball's path is a function of t).
import * as THREE from 'three';
import * as SLD from './sld.js';
const {V,clamp,sstep,lerp,sm5,PAL,rng}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;

const S=SLD.createStage({W,H,lamp:V(-1.0,11,1.5),lampTarget:V(-1.0,0,-3.8),cone:0.5,spot:160,beam:0.05,motes:6000,moteSpan:20,moteCx:-1,fov:38});
const {scene,cam}=S; cam.near=1.0; cam.far=90; cam.updateProjectionMatrix(); S.scene.fog.density=0.02;
S.spot.shadow.camera.far=24; S.spot.shadow.camera.updateProjectionMatrix();
scene.add(new THREE.HemisphereLight(0x2c3548,0x120d08,0.35));

// ---------------------------------------------------------------- the court: dark wood boards, lines
{ const c=document.createElement('canvas'); c.width=1024; c.height=1024; const g=c.getContext('2d'); const Rn=rng(5);
  for(let i=0;i<16;i++){ const v=70+Rn()*22; g.fillStyle=`rgb(${v*1.25},${v*0.85},${v*0.55})`; g.fillRect(0,i*64,1024,64);
    for(let k=0;k<300;k++){ const w=60+Rn()*40; g.fillStyle=`rgba(${w},${w*0.7},${w*0.45},0.12)`; g.fillRect(Rn()*1024,i*64+Rn()*64,30+Rn()*120,1+Rn()*2); }
    g.fillStyle='rgba(10,6,3,0.7)'; g.fillRect(0,i*64,1024,2); for(let j=0;j<3;j++) g.fillRect(Rn()*1024,i*64,2,64); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(10,10); t.colorSpace=THREE.SRGBColorSpace;
  S.floor.material=new THREE.MeshStandardMaterial({color:0xb08a68,map:t,roughness:0.42,metalness:0,transparent:true,opacity:0.95}); S.floor.receiveShadow=true; }
const lineMat=new THREE.MeshBasicMaterial({color:new THREE.Color(0xede6d6).multiplyScalar(0.5)});

// ---------------------------------------------------------------- one court, one hoop (NBA dimensions, metres); three shooters at three distances
const RIM_Y=3.05, RIM_R=0.23, BALL_R=0.12, RZ=-6.0, BASE=RZ-1.575;
const RIM=V(0,RIM_Y,RZ);
const LANES={ S:{x:-4.6,z:RZ+5.4} };   // the left wing, just behind the 3-point arc
for(const k in LANES){ const L=LANES[k], d=V(RIM.x-L.x,0,RIM.z-L.z); L.dist=d.length(); L.dir=d.normalize(); L.yaw=SLD.yawOf(L.dir); }
const rimOf=k=>RIM.clone();
function hoop(){ const g=new THREE.Group(); g.position.set(0,0,RZ); g.rotation.y=Math.PI/2; scene.add(g);   // built along +x, turned to face the court
  const white=SLD.rimify(new THREE.MeshStandardMaterial({color:0xb4afa4,roughness:0.6}),0xfff1d8,0.1,'board');
  const board=new THREE.Mesh(new THREE.BoxGeometry(0.04,1.05,1.8),white); board.position.set(0.38,RIM_Y+0.42,0); board.castShadow=true; g.add(board);
  const sq=new THREE.Mesh(new THREE.BoxGeometry(0.045,0.45,0.6),new THREE.MeshBasicMaterial({color:0x2a2a2e,wireframe:true})); sq.position.set(0.37,RIM_Y+0.28,0); g.add(sq);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,RIM_Y+0.6,16),new THREE.MeshStandardMaterial({color:0x3a3d44,roughness:0.5,metalness:0.4})); pole.position.set(1.25,(RIM_Y+0.6)/2,0); g.add(pole);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.08,0.08),pole.material); arm.position.set(0.85,RIM_Y+0.5,0); g.add(arm);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(RIM_R,0.018,8,40),new THREE.MeshStandardMaterial({color:0xd0431e,roughness:0.4,metalness:0.3,emissive:0x401206})); rim.rotation.x=Math.PI/2; rim.position.set(0,RIM_Y,0); g.add(rim);
  const net=new THREE.Mesh(new THREE.CylinderGeometry(RIM_R,RIM_R*0.6,0.42,14,4,true),new THREE.MeshBasicMaterial({color:0xe8e4da,wireframe:true,transparent:true,opacity:0.7})); net.position.set(0,RIM_Y-0.21,0); g.add(net);
  g.userData.net=net; return g; }
const theHoop=hoop();
// court markings painted on one canvas: baseline, sidelines, the key (gold tint), free-throw line and circle, restricted arc,
// the 3-point line (corner straights at 6.71 m, arc at 7.24 m), and big zone labels: 1 PT / 2 PTS / 3 PTS
{ const PX=80, CW=15.24, CL=14.3, z0=BASE;                 // canvas px per metre; half court 15.24 m wide from the baseline
  const c=document.createElement('canvas'); c.width=Math.round(CW*PX); c.height=Math.round(CL*PX); const g=c.getContext('2d');
  const X=x=>(x+CW/2)*PX, Z=z=>(z-z0)*PX;                  // world x,z -> canvas
  g.clearRect(0,0,c.width,c.height);
  g.fillStyle='rgba(0,0,0,0.22)'; g.beginPath(); g.moveTo(X(-6.71),Z(BASE)); g.lineTo(X(-6.71),Z(BASE+4.27));   // outside the arc: a touch darker so the 3-point zone reads as its own space
  g.arc(X(0),Z(RZ),7.24*PX,Math.PI-Math.acos(6.71/7.24),Math.acos(6.71/7.24),true); g.lineTo(X(6.71),Z(BASE)); g.lineTo(X(CW/2),Z(BASE)); g.lineTo(X(CW/2),c.height); g.lineTo(0,c.height); g.lineTo(0,Z(BASE)); g.closePath(); g.fill();
  g.fillStyle='rgba(232,184,90,0.30)'; g.fillRect(X(-2.44),Z(BASE),4.88*PX,5.79*PX);   // the key
  g.strokeStyle='rgba(246,242,234,0.95)'; g.lineWidth=0.06*PX;
  g.strokeRect(X(-CW/2)+3,Z(BASE)+3,CW*PX-6,c.height);   // baseline and sidelines
  g.strokeRect(X(-2.44),Z(BASE),4.88*PX,5.79*PX);           // the key
  g.beginPath(); g.arc(X(0),Z(BASE+5.79),1.83*PX,0,Math.PI); g.stroke();                       // free-throw circle (top half solid)
  g.setLineDash([0.3*PX,0.25*PX]); g.beginPath(); g.arc(X(0),Z(BASE+5.79),1.83*PX,Math.PI,2*Math.PI); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(X(0),Z(RZ),1.22*PX,0,Math.PI); g.stroke();                              // restricted area
  g.lineWidth=0.08*PX; g.beginPath(); g.moveTo(X(-6.71),Z(BASE)); g.lineTo(X(-6.71),Z(BASE+4.27));   // the 3-point line: brighter, thicker
  g.arc(X(0),Z(RZ),7.24*PX,Math.PI-Math.acos(6.71/7.24),Math.acos(6.71/7.24),true); g.lineTo(X(6.71),Z(BASE)); g.stroke();
  g.lineWidth=0.06*PX; g.beginPath(); g.moveTo(X(-CW/2),Z(BASE+14.3)-2); g.lineTo(X(CW/2),Z(BASE+14.3)-2); g.stroke();   // half-court line
  // zone labels, laid flat, facing the camera (which looks toward the hoop)
  const lab=(txt,x,z,size,col,rot=0)=>{ g.save(); g.translate(X(x),Z(z)); g.rotate(rot); g.fillStyle=col; g.font=`800 ${size*PX}px sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,0,0); g.restore(); };
  lab('1 PT',0,BASE+5.79+0.9,0.62,'rgba(246,242,234,0.85)');
  lab('2 PTS',-2.4,RZ+2.0,0.75,'rgba(246,242,234,0.7)');
  lab('3 PTS',4.0,RZ+7.6,0.95,'rgba(240,196,120,0.9)',-0.62);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(CW,CL),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2; m.position.set(0,0.004,BASE+CL/2); m.renderOrder=1; scene.add(m); }

// ---------------------------------------------------------------- the arena: dark stands behind the hoop, a row of warm wall lamps,
// strands of string lights overhead. A practice gym at first (only a few lit); through the time-lapse the banks switch on, one after another.
const ARENA=[], STANDS=[];   // {obj, on: switch-on time (null = always), lo: level before}
{ const c=document.createElement('canvas'); c.width=1024; c.height=512; const g=c.getContext('2d'); const Rn=rng(11);
  g.fillStyle='#120b07'; g.fillRect(0,0,1024,512);
  for(let r=0;r<26;r++){ const y=500-r*19; g.fillStyle='rgba(0,0,0,0.6)'; g.fillRect(0,y,1024,3);
    for(let x=(r%2)*8;x<1024;x+=16){ const v=40+Rn()*30; g.fillStyle=`rgb(${v*1.3|0},${v*0.75|0},${v*0.45|0})`; g.fillRect(x,y-12,11,10); } }
  for(const x of [200,512,824]){ g.fillStyle='rgba(0,0,0,0.75)'; g.fillRect(x-10,0,20,512); }   // aisles
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.repeat.set(2,1);
  const st=new THREE.Mesh(new THREE.PlaneGeometry(48,13),new THREE.MeshStandardMaterial({map:t,roughness:0.9,color:0x9a8070,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.35}));
  st.position.set(0,4.6,-15.5); st.rotation.x=-0.62; scene.add(st); STANDS.push(st);
  // a wide arc of stands round the sides too, darker
  for(const sx of [-1,1]){ const m=st.clone(); m.material=st.material.clone(); m.material.color.multiplyScalar(0.6); m.position.set(sx*21,5.2,-4); m.rotation.set(0,-sx*1.15,0); m.rotateX(-0.62); scene.add(m); STANDS.push(m); } }
const glowTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'); const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,240,210,1)'); gr.addColorStop(0.25,'rgba(255,190,110,0.8)'); gr.addColorStop(1,'rgba(255,150,60,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const lightPts=(pts,size,col=0xffc27a)=>{ const geo=new THREE.BufferGeometry().setFromPoints(pts);
  const m=new THREE.Points(geo,new THREE.PointsMaterial({map:glowTex,color:col,size,transparent:true,opacity:1,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  m.frustumCulled=false; scene.add(m); return m; };
{ // wall lamps along the top of the stands, in four banks
  const banks=[[-20,-10],[10,20],[-10,0],[0,10]];
  banks.forEach(([a,b],j)=>{ const pts=[]; for(let x=a+1.25;x<b;x+=2.5) pts.push(V(x,7.4,-19.6)); ARENA.push({obj:lightPts(pts,1.9),on:j<2?null:TL.fill[0]+0.15+j*0.12,lo:0.0}); });
  // string lights: sagging strands across the roof; two lit from the start, the rest switch on through the twenty years
  const strands=[]; for(let j=0;j<8;j++){ const z=-17+j*2.6, y=9.4-0.15*j, sag=1.2+0.2*(j%3); const pts=[];
    for(let i=0;i<=90;i++){ const u=i/90, x=-22+44*u; pts.push(V(x,y-sag*4*u*(1-u)+0.15*Math.sin(u*40+j),z+1.2*Math.sin(u*Math.PI*2+j))); } strands.push(pts); }
  const order=[0,1,5,3,7,2,6,4];
  strands.forEach((pts,j)=>{ const r=order.indexOf(j); ARENA.push({obj:lightPts(pts,0.5),on:r<2?null:TL.fill[0]+(r-2)*(TL.fill[1]-0.3-TL.fill[0])/6,lo:0.0}); }); }
// the crowd: empty seats while they practise; over the twenty years the stands fill, section by section, and phones light up for #30
const CROWD=[];
{ const Rn=rng(21); const geo=(()=>{ const h=new THREE.SphereGeometry(0.16,8,6).toNonIndexed(); h.translate(0,0.62,0); const b=new THREE.CylinderGeometry(0.17,0.22,0.5,8).toNonIndexed(); b.translate(0,0.25,0);
    const pos=new Float32Array(h.attributes.position.count*3+b.attributes.position.count*3); pos.set(h.attributes.position.array,0); pos.set(b.attributes.position.array,h.attributes.position.count*3);
    const nor=new Float32Array(pos.length); nor.set(h.attributes.normal.array,0); nor.set(b.attributes.normal.array,h.attributes.normal.count*3);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,3)); return g; })();
  const seats=[]; STANDS.forEach((st,si)=>{ st.updateMatrixWorld(); for(let v=-6.0;v<6.2;v+=0.5) for(let u=-23.5;u<23.5;u+=0.46){ if(Math.abs(((u+24)%15.5)-7.75)>7.3) continue;   // aisles
      const w=st.localToWorld(V(u+(Rn()-0.5)*0.12,v,0.05)); if(w.y<0.4) continue; seats.push({p:w,si,u,v,r:Rn()}); } });
  const n=seats.length; const mat=SLD.rimify(new THREE.MeshStandardMaterial({color:0x8a7260,roughness:0.85,emissive:0x2a1a10}),0xffd8b0,0.15,'crowd');
  const im=new THREE.InstancedMesh(geo,mat,n); im.frustumCulled=false; scene.add(im);
  // when each seat fills: the middle section behind the hoop first, outward from the court; a few early fans before year 1
  const [y0,y1]=TL.fill; seats.forEach(sd=>{ const centre=sd.si===0?0:0.35, out=Math.min(1,Math.abs(sd.u)/24)*0.4, up=(sd.v+6)/12*0.25;
    sd.on=sd.r<0.015?-1:y0+(y1+1.4-y0)*Math.min(1,centre+out+up+0.3*sd.r); sd.c=new THREE.Color().setHSL(0.06+0.05*sd.r,0.25+0.3*sd.r,0.32+0.25*((sd.r*7.3)%1)); }); seats.forEach((sd,i)=>im.setColorAt(i,sd.c));
  CROWD.push({im,seats});
  // phone flashes: a few hundred seats twinkle once he is shooting
  const fl=seats.filter((_,i)=>i%9===4); const fgeo=new THREE.BufferGeometry().setFromPoints(fl.map(sd=>sd.p.clone().add(V(0,0.9,0.1))));
  const fa=new Float32Array(fl.length); fgeo.setAttribute('a',new THREE.BufferAttribute(fa,1));
  const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{tex:{value:null}},
    vertexShader:'attribute float a; varying float va; void main(){ va=a; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=a*900.0/-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader:'varying float va; void main(){ float d=length(gl_PointCoord-0.5); float g=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vec3(1.0,0.97,0.9)*g*g,g*g*min(1.0,va*4.0)); }'});
  const fp=new THREE.Points(fgeo,fm); fp.frustumCulled=false; scene.add(fp); S.NOREFL.push(fp); CROWD.push({fl,fa,fgeo}); }
const crowdAt=t=>{ const {im,seats}=CROWD[0]; const M=new THREE.Matrix4();
  seats.forEach((sd,i)=>{ const a=sd.on<0?1:sstep(sd.on,sd.on+0.25,t); const bob=a>0.99&&t>TL.fill[1]?0.06*Math.max(0,Math.sin(t*9+sd.r*40)):0;
    M.makeScale(a,a,a); M.setPosition(sd.p.x,sd.p.y+bob-(1-a)*0.3,sd.p.z); im.setMatrixAt(i,M); }); im.instanceMatrix.needsUpdate=true;
  const {fl,fa,fgeo}=CROWD[1]; const on=0.25*sstep(TL.fill[1]-0.5,TL.fill[1],t)+0.75*sstep(TL.final+TL.finalFlight-0.1,TL.final+TL.finalFlight+0.3,t);
  fl.forEach((sd,i)=>{ const ph=((t*0.9+sd.r*13.7)%1); fa[i]=on*(ph<0.12?Math.sin(Math.PI*ph/0.12):0)*0.35; }); fgeo.attributes.a.needsUpdate=true; };
// the big stage: a warm wash over the whole court that comes up with the lights
const wash=new THREE.SpotLight(0xffb870,0,0,0.9,0.9,1.4); wash.position.set(1,16,4); wash.target.position.set(1,0,-4); scene.add(wash,wash.target);
const arenaAt=t=>{ ARENA.forEach(o=>{ const on=o.on===null?1:sstep(o.on,o.on+0.12,t); o.obj.material.opacity=0.85*(o.lo+(1-o.lo)*on)*(o.on===null?0.75+0.25*sstep(TL.fill[0],TL.fill[1],t):1); });
  wash.intensity=90*sstep(TL.fill[0],TL.final+0.3,t); const e=sstep(TL.fill[0],TL.final+0.3,t); STANDS.forEach(m=>m.material.emissiveIntensity=0.3+0.5*e); };

// ---------------------------------------------------------------- figures (C wears a red jersey with 30)

// ---------------------------------------------------------------- the player
const R=SLD.createRig(scene); const P0=R.P0;
const fig=R.makeFig(PAL.CREAM,'s',{rim:0.3,lift:0.06});
const L=LANES.S, SH=TL.shots.map(s=>[...s]); SH.push([TL.final,0]); const NS=SH.length;
const releaseOf=()=>V(L.x,2.45,L.z).addScaledVector(L.dir,0.18);
const flightOf=i=>i===NS-1?TL.finalFlight:0.95;
function ballAt(i,t){ const [tr,err]=SH[i], R0=releaseOf(), T=RIM.clone().addScaledVector(L.dir,err), tf=flightOf(i), a=t-tr;
  if(a<0) return null;
  if(a<tf){ const u=a/tf, apex=1.3+0.12*R0.distanceTo(T); return R0.clone().lerp(T,u).add(V(0,apex*4*u*(1-u),0)); }
  const b=a-tf; const d=L.dir, pr=V(-d.z,0,d.x); let v;
  const h1=((i*0.618)%1), h2=((i*0.377+0.2)%1);
  if(Math.abs(err)<0.05){ const ang=i*2.399; const sp=0.25+2.9*Math.pow(h2,1.4); v=V(Math.cos(ang)*sp,-1.2,Math.sin(ang)*sp); }   // makes drop through and scatter
  else if(err<0) v=pr.clone().multiplyScalar((h1-0.5)*3.0).addScaledVector(d,-(1.6+2.2*h2)).setY(1.8);   // off the front of the rim, back out over the court
  else v=pr.clone().multiplyScalar((h1-0.5)*3.4).addScaledVector(d,-(0.9+1.8*h2)).setY(1.1);              // off the backboard
  let x=T.x,y=T.y,z=T.z,vy=v.y,tt=0,dt=1/90; const end=Math.min(b,4.5);
  while(tt<end){ vy-=9.8*dt; y+=vy*dt; x+=v.x*dt; z+=v.z*dt; if(y<BALL_R){ y=BALL_R; vy=-vy*0.5; v.x*=0.82; v.z*=0.82; } v.x*=0.996; v.z*=0.996; tt+=dt; }
  return V(x,y,z); }
const ballTex=(()=>{ const c=document.createElement('canvas'); c.width=256; c.height=128; const g=c.getContext('2d'); g.fillStyle='#c8602a'; g.fillRect(0,0,256,128);
  const Rn=rng(2); for(let k=0;k<2500;k++){ g.fillStyle=`rgba(90,30,10,${0.15*Rn()})`; g.fillRect(Rn()*256,Rn()*128,1.5,1.5); }
  g.strokeStyle='#2a140a'; g.lineWidth=4; g.beginPath(); g.moveTo(0,64); g.lineTo(256,64); g.stroke(); for(const x of [64,192]){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,128); g.stroke(); }
  g.beginPath(); g.ellipse(128,64,40,64,0,0,Math.PI*2); g.stroke(); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; })();
const balls=new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R,20,14),SLD.rimify(new THREE.MeshStandardMaterial({map:ballTex,roughness:0.65}),0xffd8b0,0.12,'ball'),NS+2);
balls.castShadow=true; balls.frustumCulled=false; scene.add(balls);
const M4=new THREE.Matrix4(), Q=new THREE.Quaternion();
function shootPose(s){ const dip=sstep(-0.42,-0.2,s)*(1-sstep(-0.2,-0.02,s)), up=sstep(-0.2,0.0,s)*(1-sstep(0.25,0.5,s));
  return {...P0,p:0.05+0.12*dip,tilt:-0.25*up,aL:0.25*dip,aR:0.2*dip,kL:0.6*dip+0.04,kR:0.55*dip+0.04,dy:-0.12*dip,sL:lerp(0.95,2.85,up),sR:lerp(0.9,2.75,up),eL:lerp(1.75,0.35,up),eR:lerp(1.75,0.25,up)}; }
const nearest=t=>{ let best=SH[0][0]; for(const [tr] of SH) if(Math.abs(t-tr)<Math.abs(t-best)) best=tr; return best; };
const lapse=t=>sstep(TL.lapse[0]+0.6,TL.lapse[0]+1.6,t)*(1-sstep(TL.lapse[1]-0.3,TL.lapse[1]+0.2,t));
const LANDED=()=>TL.final+TL.finalFlight;
function poseAt(t){ const tr=nearest(t); const base=shootPose(t-tr);
  const blur={...shootPose(0.02),sL:2.7+0.15*Math.sin(t*55),sR:2.6+0.15*Math.sin(t*55+1),eL:0.45+0.25*Math.sin(t*55),eR:0.4+0.25*Math.sin(t*55+1),kL:0.25+0.15*Math.sin(t*28),kR:0.25+0.15*Math.sin(t*28)};
  let P=R.blend(base,blur,lapse(t));
  const cel=sstep(LANDED()+0.05,LANDED()+0.5,t); if(cel>0) P=R.blend(P,{...P0,p:-0.05,tilt:-0.35,sL:2.9,sR:2.9,eL:0.25,eR:0.25,aL:0.12,aR:-0.12},cel);   // both arms up
  return P; }
const jumpAt=t=>{ const tr=nearest(t), s=t-tr; const hop=0.22*Math.max(0,Math.sin(Math.PI*clamp((s+0.15)/0.45)))*(1-lapse(t)*0.8);
  const joy=0.14*Math.abs(Math.sin((t-LANDED())*7))*sstep(LANDED()+0.1,LANDED()+0.3,t)*(1-sstep(LANDED()+1.6,LANDED()+2.2,t)); return Math.max(hop,joy); };

// ---------------------------------------------------------------- camera: on the rim at frame 0, back behind him, up and out over the court, down for the last shot
const PL=V(L.x,0,L.z), BACK=L.dir.clone().negate(), SIDE=V(-L.dir.z,0,L.dir.x);
const KEYS=[ [0.0, V(-1.9,3.35,RZ+2.9), V(-0.1,3.05,RZ)],
             [0.75,V(-1.9,3.35,RZ+2.9), V(-0.1,3.05,RZ)],
             [1.55,PL.clone().addScaledVector(BACK,4.6).addScaledVector(SIDE,0.7).setY(2.9), PL.clone().lerp(RIM,0.55).setY(1.8)],
             [4.1, PL.clone().addScaledVector(BACK,4.0).addScaledVector(SIDE,0.6).setY(2.7), PL.clone().lerp(RIM,0.58).setY(1.8)],
             [6.6, V(-1.0,11.5,13.0), V(-0.6,0.0,-3.2)],
             [8.9, V(1.0,14.5,16.5), V(-0.4,0.0,-3.6)],
             [9.6, PL.clone().addScaledVector(BACK,4.2).addScaledVector(SIDE,0.5).setY(1.7), PL.clone().lerp(RIM,0.6).setY(2.3)],
             [TL.final+TL.finalFlight+0.2, PL.clone().addScaledVector(BACK,4.8).addScaledVector(SIDE,0.4).setY(1.6), PL.clone().lerp(RIM,0.68).setY(2.6)],
             [TL.final+TL.finalFlight+1.8, V(-0.2,9.5,12.5), V(-0.8,0.6,-3.2)],
             [DUR, V(0.2,10.5,14.0), V(-0.8,0.4,-3.4)] ];
function camAt(t){ let k=0; while(k<KEYS.length-2&&t>KEYS[k+1][0]) k++; const [t0,p0,l0]=KEYS[k], [t1,p1,l1]=KEYS[k+1]; const u=sm5(clamp((t-t0)/(t1-t0)));
  const p=p0.clone().lerp(p1,u), l=l0.clone().lerp(l1,u); p.x+=0.06*Math.sin(t*0.5); cam.position.copy(p); cam.lookAt(l); }

let LAST={};
function setT(t){
  const P=poseAt(t), J=R.skel(P,V(L.x,jumpAt(t),L.z),L.yaw); R.poseFig(fig,J);
  let n=0; const hand=J.hL.clone().lerp(J.hR,0.5).add(V(0,0.06,0)).addScaledVector(L.dir,0.08);
  for(let i=0;i<NS;i++){ let p=ballAt(i,t); const age=t-SH[i][0];
    if(!p){ const prev=i>0?SH[i-1][0]:-9; if(t<prev+0.05||t<SH[i][0]-0.9||lapse(t)>0.3) continue; p=hand; }
    Q.setFromAxisAngle(V(0,0,1),-age*9); M4.compose(p,Q,V(1,1,1)); balls.setMatrixAt(n++,M4); }
  for(;n<balls.count;n++){ M4.makeScale(0,0,0); balls.setMatrixAt(n,M4); } balls.instanceMatrix.needsUpdate=true;
  let sw=0; for(let i=0;i<NS;i++){ if(Math.abs(SH[i][1])>=0.05) continue; const b=t-SH[i][0]-flightOf(i); if(b>0&&b<0.4) sw=Math.max(sw,Math.sin(Math.PI*b/0.4)); } theHoop.userData.net.scale.set(1+0.15*sw,1+0.3*sw,1+0.15*sw);
  arenaAt(t); crowdAt(t); camAt(t); S.tick(t,0.15*sstep(LANDED(),LANDED()+0.8,t));
  LAST={J}; return {J}; }
const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=Math.max(Ksub,4); actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(k/(K-1)-0.5)/60,0,DUR-1e-4); setT(tt); S.renderer.shadowMap.needsUpdate=true; S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
window.metaAt=function(t){ setT(t); let shots=0; for(const [tr] of SH) if(t>=tr) shots++; return {t,shots}; };
window.events={...TL,nshots:NS};
window.ready=true;

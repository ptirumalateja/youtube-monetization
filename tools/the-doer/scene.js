// The Doer (Slow Light Dark). A dark gym in the series lamp light. The PERFECTIONIST (back lane) holds the ball and calculates
// (gold arcs flicker), then sinks one perfect shot. The DOER (front lane) just shoots: short, long, off the rim, closer, then
// he starts sinking them (15 shots). The camera pulls back: a third shooter in jersey 30, THE DOER 20 YEARS LATER, far behind
// the three-point line, firing a stream of balls that all drop. "He's not more talented. He's just been the doer for 20 years."
// Court along +x (shooters left, hoops right); lanes in z. renderAt(t) is pure (every ball's path is a function of t).
import * as THREE from 'three';
import * as SLD from './sld.js';
const {V,clamp,sstep,lerp,sm5,PAL,rng}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;

const S=SLD.createStage({W,H,lamp:V(0,9.5,1.2),lampTarget:V(0,0,-1.8),cone:0.46,spot:150,beam:0.05,motes:6000,moteSpan:20,moteCx:-1,fov:38});
const {scene,cam}=S; cam.near=1.0; cam.far=90; cam.updateProjectionMatrix(); S.scene.fog.density=0.02;
S.spot.shadow.camera.far=24; S.spot.shadow.camera.updateProjectionMatrix();
scene.add(new THREE.HemisphereLight(0x2c3548,0x120d08,0.35));
// a second gold light that comes up on the pro's lane at the reveal
const proSpot=new THREE.SpotLight(PAL.GOLD,0,0,0.62,0.8,1.2); proSpot.position.set(4.3,12,1.5); proSpot.target.position.set(4.3,0,-0.8); proSpot.castShadow=true; proSpot.shadow.mapSize.set(1024,1024); scene.add(proSpot,proSpot.target);

// ---------------------------------------------------------------- the court: dark wood boards, lines
{ const c=document.createElement('canvas'); c.width=1024; c.height=1024; const g=c.getContext('2d'); const Rn=rng(5);
  for(let i=0;i<16;i++){ const v=70+Rn()*22; g.fillStyle=`rgb(${v*1.25},${v*0.85},${v*0.55})`; g.fillRect(0,i*64,1024,64);
    for(let k=0;k<300;k++){ const w=60+Rn()*40; g.fillStyle=`rgba(${w},${w*0.7},${w*0.45},0.12)`; g.fillRect(Rn()*1024,i*64+Rn()*64,30+Rn()*120,1+Rn()*2); }
    g.fillStyle='rgba(10,6,3,0.7)'; g.fillRect(0,i*64,1024,2); for(let j=0;j<3;j++) g.fillRect(Rn()*1024,i*64,2,64); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(10,10); t.colorSpace=THREE.SRGBColorSpace;
  S.floor.material=new THREE.MeshStandardMaterial({color:0xb08a68,map:t,roughness:0.42,metalness:0,transparent:true,opacity:0.95}); S.floor.receiveShadow=true; }
const lineMat=new THREE.MeshBasicMaterial({color:new THREE.Color(0xede6d6).multiplyScalar(0.5)});

// ---------------------------------------------------------------- lanes, shooters, hoops
const LANES={ P:{x:-1.1,z:0,hoopZ:-4.2}, D:{x:1.1,z:0,hoopZ:-4.2}, C:{x:4.3,z:3.3,hoopZ:-4.2} };   // shooting away from the camera (-z); C stands 7.5 m out, behind the arc
const RIM_Y=3.05, RIM_R=0.23, BALL_R=0.12;
const rimOf=k=>V(LANES[k].x,RIM_Y,LANES[k].hoopZ);
function hoop(k){ const L=LANES[k], g=new THREE.Group(); g.position.set(L.x,0,L.hoopZ); g.rotation.y=Math.PI/2; scene.add(g);   // built along +x, turned to face the shooters
  const white=SLD.rimify(new THREE.MeshStandardMaterial({color:0xe9e6df,roughness:0.5}),0xfff1d8,0.12,'board');
  const board=new THREE.Mesh(new THREE.BoxGeometry(0.04,1.05,1.8),white); board.position.set(0.38,RIM_Y+0.42,0); board.castShadow=true; g.add(board);
  const sq=new THREE.Mesh(new THREE.BoxGeometry(0.045,0.45,0.6),new THREE.MeshBasicMaterial({color:0x2a2a2e,wireframe:true})); sq.position.set(0.37,RIM_Y+0.28,0); g.add(sq);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,RIM_Y+0.6,16),new THREE.MeshStandardMaterial({color:0x3a3d44,roughness:0.5,metalness:0.4})); pole.position.set(1.25,(RIM_Y+0.6)/2,0); g.add(pole);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.08,0.08),pole.material); arm.position.set(0.85,RIM_Y+0.5,0); g.add(arm);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(RIM_R,0.018,8,40),new THREE.MeshStandardMaterial({color:0xd0431e,roughness:0.4,metalness:0.3,emissive:0x401206})); rim.rotation.x=Math.PI/2; rim.position.set(0,RIM_Y,0); g.add(rim);
  const net=new THREE.Mesh(new THREE.CylinderGeometry(RIM_R,RIM_R*0.6,0.42,14,4,true),new THREE.MeshBasicMaterial({color:0xe8e4da,wireframe:true,transparent:true,opacity:0.7})); net.position.set(0,RIM_Y-0.21,0); g.add(net);
  g.userData.net=net; return g; }
const hoops={D:hoop('D'),P:hoop('P'),C:hoop('C')};
// three-point arc for the pro's lane (7.24 m), a free-throw style line for the two
{ const L=LANES.C, a=new THREE.Mesh(new THREE.RingGeometry(7.2,7.27,128,1,Math.PI*1.5-0.42,0.84),lineMat); a.rotation.x=-Math.PI/2; a.position.set(L.x,0.004,L.hoopZ); scene.add(a);
  for(const k of ['D','P']){ const L2=LANES[k], m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.05),lineMat); m.rotation.x=-Math.PI/2; m.position.set(L2.x,0.004,L2.z-0.35); scene.add(m); } }

// ---------------------------------------------------------------- figures (C wears a red jersey with 30)
const R=SLD.createRig(scene); const P0=R.P0;
const fig={D:R.makeFig(PAL.CREAM,'d',{rim:0.2,lift:0.04}),P:R.makeFig(PAL.CREAM,'p',{rim:0.2,lift:0.04}),C:R.makeFig(PAL.CREAM,'c',{rim:0.3,lift:0.1})};
const jersey=(()=>{ const c=document.createElement('canvas'); c.width=256; c.height=256; const g=c.getContext('2d'); g.fillStyle='#a8222a'; g.fillRect(0,0,256,256);
  g.fillStyle='#f2e6cf'; g.font='bold 150px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('30',128,138); g.strokeStyle='#f2e6cf'; g.lineWidth=10; g.strokeRect(6,6,244,244);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,24,1,true),SLD.rimify(new THREE.MeshStandardMaterial({map:t,roughness:0.6,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.45}),0xffd8b0,0.2,'jersey'));
  m.castShadow=true; scene.add(m); return m; })();
function poseJersey(J){ const a=J.hip.clone().lerp(J.neck,0.06), b=J.neck.clone().lerp(J.hip,0.12), d=b.clone().sub(a); jersey.position.copy(a).add(b).multiplyScalar(0.5);
  jersey.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize()); jersey.rotateY(Math.PI*0.5); jersey.scale.set(0.15,d.length(),0.15); }

// ---------------------------------------------------------------- shots: [lane, release time, error at the rim (m, - short / + long)]
const SHOTS=[];
SHOTS.push(['P',TL.perfRelease,0]);
TL.doerErr.forEach((e,i)=>SHOTS.push(['D',TL.doer0+i*TL.doerGap,e]));
const PRO=[]; { let t=TL.pro0, gap=0.42, k=0; while(t<TL.pro1){ PRO.push(t); SHOTS.push(['C',t,(k%23===11)?0.3:0]); t+=gap; gap=Math.max(0.045,gap*0.86); k++; } }
window.SHOTS=SHOTS;
const releaseOf=(k,t)=>{ const L=LANES[k]; return V(L.x,2.45,L.z-0.18); };   // just above and in front of the head at release
const flightOf=k=>k==='C'?1.05:0.82;
// position of shot i at time t (null = not in the air or on the floor yet)
const FWD3=V(0,0,-1);
function ballAt(i,t){ const [k,tr,err]=SHOTS[i], L=LANES[k], R0=releaseOf(k), T=rimOf(k).add(FWD3.clone().multiplyScalar(err)), tf=flightOf(k), a=t-tr;
  if(a<0) return null;
  if(a<tf){ const u=a/tf, apex=1.25+0.12*R0.distanceTo(T); return R0.clone().lerp(T,u).add(V(0,apex*4*u*(1-u),0)); }
  // after the rim: makes drop through the net; short ones bounce off the front of the rim back toward the shooter; long ones off the backboard
  const b=a-tf; let p=T.clone(), v;
  const side=((i*7)%5-2)*0.12; if(Math.abs(err)<0.05) v=V(side,-1.2,0.25); else if(err<0) v=V(0.4*Math.sign(side+0.01),1.6,1.6); else v=V(-0.5*Math.sign(side+0.01),1.0,err>0.3?2.2:1.1);
  // gravity with floor bounces (restitution 0.55), then roll; at most 5 s
  let y=p.y, vy=v.y, x=p.x, z=p.z, tt=0, dt=1/120; while(tt<b&&tt<5){ vy-=9.8*dt; y+=vy*dt; x+=v.x*dt; z+=v.z*dt; if(y<BALL_R){ y=BALL_R; vy=-vy*0.55; v.x*=0.8; v.z*=0.8; } tt+=dt; }
  return V(x,y,z); }

// ---------------------------------------------------------------- balls: one instanced mesh
const ballTex=(()=>{ const c=document.createElement('canvas'); c.width=256; c.height=128; const g=c.getContext('2d'); g.fillStyle='#c8602a'; g.fillRect(0,0,256,128);
  const Rn=rng(2); for(let k=0;k<2500;k++){ g.fillStyle=`rgba(90,30,10,${0.15*Rn()})`; g.fillRect(Rn()*256,Rn()*128,1.5,1.5); }
  g.strokeStyle='#2a140a'; g.lineWidth=4; g.beginPath(); g.moveTo(0,64); g.lineTo(256,64); g.stroke(); for(const x of [64,192]){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,128); g.stroke(); }
  g.beginPath(); g.ellipse(128,64,40,64,0,0,Math.PI*2); g.stroke(); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; })();
const balls=new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R,24,16),SLD.rimify(new THREE.MeshStandardMaterial({map:ballTex,roughness:0.65}),0xffd8b0,0.12,'ball'),SHOTS.length+2);
balls.castShadow=true; balls.frustumCulled=false; scene.add(balls);
const M4=new THREE.Matrix4(), Q=new THREE.Quaternion();
// the calculating arcs: dotted gold parabolas around the perfectionist's shot, flickering through options
const arcU={uA:{value:0}};
const ARCS=[...Array(6)].map((_,j)=>{ const pts=[]; const L=LANES.P, R0=releaseOf('P'), T=rimOf('P').add(V(0,0,-[-0.5,0.4,-0.2,0.25,-0.1,0][j]));
  for(let u=0;u<=1.001;u+=1/40){ pts.push(R0.clone().lerp(T,u).add(V(0,(1.25+0.12*R0.distanceTo(T)+[0.4,-0.3,0.8,0.1,-0.15,0][j])*4*u*(1-u),0))); }
  const g=new THREE.BufferGeometry().setFromPoints(pts); const m=new THREE.Points(g,new THREE.PointsMaterial({color:PAL.GOLD,size:0.045,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(m); S.NOREFL.push(m); return m; });

// ---------------------------------------------------------------- poses
function shootPose(s){ // s = time relative to the release
  const dip=sstep(-0.42,-0.2,s)*(1-sstep(-0.2,-0.02,s)), up=sstep(-0.2,0.0,s)*(1-sstep(0.25,0.5,s));
  return {...P0,p:0.05+0.12*dip,tilt:-0.25*up,aL:0.25*dip,aR:0.2*dip,kL:0.6*dip+0.04,kR:0.55*dip+0.04,dy:-0.12*dip,
    sL:lerp(0.95,2.85,up),sR:lerp(0.9,2.75,up),eL:lerp(1.75,0.35,up),eR:lerp(1.75,0.25,up)}; }
const hold={...P0,p:0.06,tilt:0.1,sL:0.95,sR:0.9,eL:1.75,eR:1.75};
const lastShot=(k,t)=>{ let best=null; for(const s of SHOTS) if(s[0]===k){ if(best===null||Math.abs(t-s[1])<Math.abs(t-best)) best=s[1]; } return best; };
function poseOf(k,t){
  if(k==='P'){ if(t<TL.perfRelease-0.45){ const th=Math.sin(t*1.3); return {...hold,tilt:0.15+0.12*th,hy:0.15*Math.sin(t*0.7),p:0.08+0.03*th}; } return shootPose(t-TL.perfRelease); }
  if(k==='D'){ const tr=lastShot('D',t); if(t>TL.doer0+TL.doerErr.length*TL.doerGap) { const s=t-tr; return s<0.5?shootPose(s):{...hold}; } return shootPose(t-tr); }
  if(t<TL.pro0-0.45) return {...hold};
  if(t>TL.pro1+0.3) return shootPose(Math.min(t-PRO[PRO.length-1],0.4));
  const tr=lastShot('C',t), gap=(PRO[1]-PRO[0]); const fast=sstep(TL.pro0+0.8,TL.pro0+1.8,t);   // once it's a blur, he just keeps his arms up and flicks
  const base=shootPose(t-tr); const blur={...shootPose(0.02),sL:2.75+0.12*Math.sin(t*60),sR:2.65+0.12*Math.sin(t*60+1),eL:0.4+0.2*Math.sin(t*60),eR:0.35+0.2*Math.sin(t*60+1),kL:0.2+0.12*Math.sin(t*30),kR:0.2+0.12*Math.sin(t*30)};
  return R.blend(base,blur,fast); }
const jumpOf=(k,t)=>{ const tr=lastShot(k,t); if(tr===null) return 0; const s=t-tr; if(k==='C'&&t>TL.pro0+1.8&&t<TL.pro1) return 0.05; return 0.22*Math.max(0,Math.sin(Math.PI*clamp((s+0.15)/0.45))); };

function camAt(t){ const near={p:V(0,3.5,8.8),l:V(0,2.0,-3.2)}, far={p:V(1.55,6.0,21.0),l:V(1.55,2.3,-2.0)};
  const u=sm5(sstep(TL.reveal0,TL.reveal1,t)); const p=near.p.clone().lerp(far.p,u), l=near.l.clone().lerp(far.l,u); p.x+=0.12*Math.sin(t*0.25); cam.position.copy(p); cam.lookAt(l); }

let LAST={};
function setT(t){
  const J={};
  for(const k of ['D','P','C']){ const L=LANES[k]; const root=V(L.x,jumpOf(k,t),L.z); J[k]=R.skel(poseOf(k,t),root,Math.PI/2); R.poseFig(fig[k],J[k]); }
  poseJersey(J.C);
  const showC=sstep(TL.reveal0+0.3,TL.reveal0+0.8,t); fig.C.setAlpha(Math.max(0.001,showC)); jersey.visible=showC>0.02; jersey.material.opacity=1;
  proSpot.intensity=420*sstep(TL.reveal0+0.2,TL.reveal1,t);
  // balls: in hand before release, flying, then on the floor
  let n=0; const handBall=(k,Jk)=>Jk.hL.clone().lerp(Jk.hR,0.5).add(V(0,0.06,-0.08));
  for(let i=0;i<SHOTS.length;i++){ const [k,tr]=SHOTS[i]; let p=ballAt(i,t);
    if(!p){ const prev=SHOTS.filter(s=>s[0]===k&&s[1]<tr).pop(); const inHand=k==='P'?true:(prev?t>prev[1]+0.05:t>(k==='C'?TL.pro0-1.0:0)); if(!inHand||(k==='C'&&showC<0.05)) continue; p=handBall(k,J[k]); }
    const age=t-tr, fade=k==='C'&&age>2.2?0:1; if(!fade) continue;
    Q.setFromAxisAngle(V(0,0,1),-age*9); M4.compose(p,Q,V(1,1,1)); balls.setMatrixAt(n++,M4); }
  for(;n<balls.count;n++){ M4.makeScale(0,0,0); balls.setMatrixAt(n,M4); } balls.instanceMatrix.needsUpdate=true;
  // nets swish when a make drops through
  for(const k of ['D','P','C']){ let sw=0; for(let i=0;i<SHOTS.length;i++){ const s=SHOTS[i]; if(s[0]!==k||Math.abs(s[2])>=0.05) continue; const b=t-s[1]-flightOf(k); if(b>0&&b<0.4) sw=Math.max(sw,Math.sin(Math.PI*b/0.4)); }
    hoops[k].userData.net.scale.set(1+0.15*sw,1+0.25*sw,1+0.15*sw); }
  // calculating arcs: flicker through the options while he thinks, gone once he shoots
  const calc=sstep(0.8,1.4,t)*(1-sstep(TL.perfRelease-0.6,TL.perfRelease-0.3,t));
  ARCS.forEach((m,j)=>{ const on=0.5+0.5*Math.sin(t*3.1+j*1.7); m.material.opacity=calc*(j===5?0.9*sstep(3.6,4.6,t):0.55*on*on); });
  camAt(t); S.tick(t,0.0);
  LAST={J}; return {J}; }

const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=Math.max(Ksub,4);
  actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(k/(K-1)-0.5)/60,0,DUR-1e-4); setT(tt); S.renderer.shadowMap.needsUpdate=true; S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
const proj=v=>{ const p=v.clone().project(cam); return [p.x*0.5+0.5,0.5-p.y*0.5,p.z<1?1:0]; };
window.metaAt=function(t){ const s=setT(t); cam.updateMatrixWorld(); const o={t};
  for(const k of ['D','P','C']) o[k]=proj(s.J[k].head.clone().add(V(0,0.42,0)));
  // the counters: shots taken and baskets made so far (a basket counts when the ball drops through the rim)
  for(const k of ['D','P','C']){ let sh=0, mk=0; for(const [kk,tr,e] of SHOTS){ if(kk!==k) continue; if(t>=tr) sh++; if(Math.abs(e)<0.05&&t>=tr+flightOf(k)) mk++; } o[k+'n']=[sh,mk]; }
  return o; };
window.events={...TL,proTotal:PRO.length};
window.ready=true;

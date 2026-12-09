// Karma v2. One still wide shot: a ring of tall glossy black dominoes (white edges and pips) on a dark floor, and a young man in a
// green tee, jeans and white sneakers sitting on a stool in the one gap. Bored, he pushes the domino beside him; the fall runs all the
// way round the ring and back to him; the last one lands on his shoulder and knocks him off the stool.
// Ring centred at the origin; he sits at the front (+z), facing the camera. renderAt(t) is pure.
import * as THREE from 'three';
import * as SLD from './sld.js';
const {V,clamp,sstep,lerp,sm5,rng,rotY}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;
const S=SLD.createStage({W,H,lamp:V(0,9,1.2),lampTarget:V(0,0,0.6),cone:0.5,spot:150,beam:0.03,motes:2500,fov:36,vig:0.5});
const {scene,cam}=S; cam.near=0.1; cam.far=80; cam.updateProjectionMatrix(); scene.fog.density=0.02;
S.spot.shadow.camera.near=4; S.spot.shadow.camera.far=14; S.spot.shadow.camera.updateProjectionMatrix();
scene.add(new THREE.HemisphereLight(0xd8d4e0,0x1a1410,1.1));
{ const f=new THREE.DirectionalLight(0xfff0dc,1.6); f.position.set(-2.5,6,10); f.castShadow=true; f.shadow.mapSize.set(2048,2048); Object.assign(f.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:30}); f.shadow.bias=-0.0005; scene.add(f); }
const RR=TL.R, NN=TL.n, PHM=Math.PI/2, DH=1.45, DW=0.6, DT=0.14, TH_MAX=1.12;
const tang=ph=>V(-Math.sin(ph),0,Math.cos(ph)), rad=ph=>V(Math.cos(ph),0,Math.sin(ph));
const MAN=rad(PHM).multiplyScalar(RR);

// ---------------------------------------------------------------- floor: dark, with faint chalky strokes swirling round the ring
{ const c=document.createElement('canvas'); c.width=c.height=1024; const g=c.getContext('2d'); const Rn=rng(3); g.fillStyle='#111013'; g.fillRect(0,0,1024,1024);
  for(let k=0;k<5000;k++){ const a=Rn()*Math.PI*2, r=40+Rn()*480, l=6+Rn()*26, x=512+Math.cos(a)*r, y=512+Math.sin(a)*r; g.strokeStyle=`rgba(230,226,218,${0.03+0.06*Rn()})`; g.lineWidth=1+Rn();
    g.beginPath(); g.moveTo(x,y); g.lineTo(x-Math.sin(a)*l,y+Math.cos(a)*l); g.stroke(); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.MeshStandardMaterial({map:t,roughness:0.6,transparent:true,opacity:0.92})); m.rotation.x=-Math.PI/2; m.position.y=0.002; m.receiveShadow=true; scene.add(m);
  S.floor.visible=false; }

// ---------------------------------------------------------------- dominoes: glossy black, white border and pips
const faceTex=(()=>{ const c=document.createElement('canvas'); c.width=256; c.height=512; const g=c.getContext('2d'); g.fillStyle='#0d0d10'; g.fillRect(0,0,256,512);
  g.strokeStyle='#efece4'; g.lineWidth=9; g.strokeRect(8,8,240,496); g.fillStyle='#efece4'; g.fillRect(40,252,176,8);
  const pip=(x,y)=>{ g.beginPath(); g.arc(x,y,17,0,Math.PI*2); g.fill(); };
  [[78,80],[178,180],[128,130],[78,180],[178,80]].forEach(p=>pip(...p)); [[78,330],[178,330],[78,400],[178,400],[78,470],[178,470]].forEach(p=>pip(...p));
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; })();
const edgeTex=(()=>{ const c=document.createElement('canvas'); c.width=64; c.height=512; const g=c.getContext('2d'); g.fillStyle='#0d0d10'; g.fillRect(0,0,64,512);
  g.strokeStyle='#efece4'; g.lineWidth=7; g.strokeRect(5,5,54,502); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; })();
const faceMat=new THREE.MeshStandardMaterial({map:faceTex,roughness:0.28,metalness:0.15});
const sideMat=new THREE.MeshStandardMaterial({map:edgeTex,roughness:0.28,metalness:0.15});
const DOM=new THREE.InstancedMesh(new THREE.BoxGeometry(DT,DH,DW),[faceMat,faceMat,sideMat,sideMat,sideMat,sideMat],NN);
DOM.castShadow=true; DOM.receiveShadow=true; scene.add(DOM);
const PHI=[...Array(NN)].map((_,i)=>PHM+TL.gap+i*(2*Math.PI-2*TL.gap)/(NN-1));
function manFall(t){ return sm5(sstep(TL.hit,TL.hit+0.7,t)); }
const theta=(i,t)=>{ const a=t-TL.fall[i]; if(a<=0) return 0; let th=TH_MAX*Math.min(1,(a/TL.tf[i])**2); if(i===NN-1&&t>=TL.hit) th=lerp(0.3,0.95,manFall(t)); return th; };
const M4=new THREE.Matrix4(), Mq=new THREE.Matrix4(), Mr=new THREE.Matrix4(), Mc=new THREE.Matrix4();
function dominoesAt(t){ for(let i=0;i<NN;i++){ const ph=PHI[i], T=tang(ph), Rd=rad(ph), th=theta(i,t);
    const pivot=Rd.clone().multiplyScalar(RR).addScaledVector(T,DT/2); Mq.makeBasis(T,V(0,1,0),Rd); Mr.makeRotationZ(-th); Mc.makeTranslation(-DT/2,DH/2,0);
    M4.makeTranslation(pivot.x,pivot.y,pivot.z).multiply(Mq).multiply(Mr).multiply(Mc); DOM.setMatrixAt(i,M4); } DOM.instanceMatrix.needsUpdate=true; }

// ---------------------------------------------------------------- the young man: skin, hair, a face, green tee, jeans, white sneakers
const R=SLD.createRig(scene); const P0=R.P0;
const MAT={skin:new THREE.MeshStandardMaterial({color:0xd9a07a,roughness:0.6}),hair:new THREE.MeshStandardMaterial({color:0x1d1612,roughness:0.75}),
  tee:new THREE.MeshStandardMaterial({color:0x1f5a3c,roughness:0.8}),jeans:new THREE.MeshStandardMaterial({color:0x22304a,roughness:0.85}),
  shoe:new THREE.MeshStandardMaterial({color:0xf1eee8,roughness:0.85}),sole:new THREE.MeshStandardMaterial({color:0x9a958c,roughness:0.6}),dark:new THREE.MeshStandardMaterial({color:0x140f0c,roughness:0.4})};
const CYL=new THREE.CylinderGeometry(1,1,1,18,1,true), SPH=new THREE.SphereGeometry(1,24,16);
const mk=(g,m)=>{ const o=new THREE.Mesh(g,m); o.castShadow=true; o.receiveShadow=true; scene.add(o); return o; };
const BODY={}; const part=(name,g,m)=>BODY[name]=mk(g,m);
['torso','thighL','thighR','shinL','shinR','upL','upR','foreL','foreR','sleeveL','sleeveR','neck'].forEach(n=>part(n,CYL,{torso:MAT.tee,sleeveL:MAT.tee,sleeveR:MAT.tee,thighL:MAT.jeans,thighR:MAT.jeans,shinL:MAT.jeans,shinR:MAT.jeans,neck:MAT.skin}[n]||MAT.skin));
['hips','chest','shL','shR','kneeL','kneeR','elL','elR','handL','handR','head'].forEach(n=>part(n,SPH,{hips:MAT.jeans,chest:MAT.tee,shL:MAT.tee,shR:MAT.tee,kneeL:MAT.jeans,kneeR:MAT.jeans}[n]||MAT.skin));
part('hair',new THREE.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI*0.55),MAT.hair); part('fringe',new THREE.SphereGeometry(1,16,10,-0.9,1.8,0.25,0.6),MAT.hair);
['eyeL','eyeR'].forEach(n=>part(n,SPH,MAT.dark)); ['browL','browR'].forEach(n=>part(n,new THREE.BoxGeometry(1,1,1),MAT.hair));
['shoeL','shoeR'].forEach(n=>part(n,new THREE.BoxGeometry(1,1,1),MAT.shoe)); ['soleL','soleR'].forEach(n=>part(n,new THREE.BoxGeometry(1,1,1),MAT.sole));
const seg=(m,a,b,r)=>{ const d=b.clone().sub(a); const l=Math.max(d.length(),1e-4); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(r,l,r); m.quaternion.setFromUnitVectors(V(0,1,0),d.multiplyScalar(1/l)); };
const ball=(m,p,r,s=V(1,1,1))=>{ m.position.copy(p); m.scale.set(r*s.x,r*s.y,r*s.z); };
const orient=(m,fwd,up)=>{ const x=fwd.clone().normalize(), y=up.clone().sub(x.clone().multiplyScalar(up.dot(x))).normalize(), z=x.clone().cross(y); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(z.negate(),y,x)); };
function dress(J,headFwd){ const B=BODY;
  const up=J.neck.clone().sub(J.hip).normalize(), chest=J.hip.clone().lerp(J.neck,0.72);
  seg(B.torso,J.hip.clone().addScaledVector(up,0.02),J.neck.clone().addScaledVector(up,-0.05),0.165); ball(B.chest,chest,0.175,V(1,0.9,0.85)); ball(B.hips,J.hip,0.17,V(1,0.75,0.9));
  seg(B.neck,J.neck.clone().addScaledVector(up,-0.04),J.neck.clone().addScaledVector(up,0.09),0.05);
  for(const s of ['L','R']){ const sh=J['sh'+s].clone().lerp(J.neck,-0.25), el=J['el'+s], hd=J['h'+s];
    ball(B['sh'+s],sh,0.075); seg(B['sleeve'+s],sh,sh.clone().lerp(el,0.6),0.068); seg(B['up'+s],sh.clone().lerp(el,0.5),el,0.045); ball(B['el'+s],el,0.045); seg(B['fore'+s],el,hd,0.042); ball(B['hand'+s],hd,0.055,V(1,1.15,0.8));
    const hp=J['hip'+s], kn=J['k'+s], ft=J['f'+s]; seg(B['thigh'+s],hp,kn,0.085); ball(B['knee'+s],kn,0.08); seg(B['shin'+s],kn,ft.clone().add(V(0,0.06,0)),0.07);
    // sneaker: along the foot's forward direction
    const f=J.fwd.clone().setY(0).normalize(); const sp=ft.clone().addScaledVector(f,0.07).add(V(0,0.035,0)); B['shoe'+s].position.copy(sp); B['shoe'+s].scale.set(0.11,0.08,0.27); orient(B['shoe'+s],f,V(0,1,0));
    B['sole'+s].position.copy(sp).add(V(0,-0.035,0)); B['sole'+s].scale.set(0.115,0.02,0.28); B['sole'+s].quaternion.copy(B['shoe'+s].quaternion); }
  // head, hair and face
  const hup=J.head.clone().sub(J.neck).normalize(), hf=headFwd.clone().sub(hup.clone().multiplyScalar(headFwd.dot(hup))).normalize(), hx=hf.clone().cross(hup);
  ball(B.head,J.head,0.135,V(0.95,1.1,1.0)); orient(B.head,hf,hup);
  B.hair.position.copy(J.head).addScaledVector(hup,0.012).addScaledVector(hf,-0.012); B.hair.scale.set(0.142,0.155,0.145); orient(B.hair,hf,hup);
  B.fringe.position.copy(J.head).addScaledVector(hup,0.03); B.fringe.scale.set(0.145,0.15,0.148); B.fringe.quaternion.copy(B.hair.quaternion);
  for(const [s,sg] of [['L',1],['R',-1]]){ const e=J.head.clone().addScaledVector(hf,0.122).addScaledVector(hx,0.045*sg).addScaledVector(hup,0.012); ball(B['eye'+s],e,0.018,V(1,1.3,1));
    const b=e.clone().addScaledVector(hup,0.04).addScaledVector(hf,0.005); B['brow'+s].position.copy(b); B['brow'+s].scale.set(0.05,0.012,0.012); orient(B['brow'+s],hf,hup); } }
// the stool
const stool=(()=>{ const g=new THREE.Group(); const m=new THREE.MeshStandardMaterial({color:0x5a3d28,roughness:0.65});
  const top=new THREE.Mesh(new THREE.CylinderGeometry(0.21,0.21,0.05,24),m); top.position.y=0.5; g.add(top);
  for(let k=0;k<4;k++){ const a=k*Math.PI/2+0.78, l=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.025,0.5,8),m); l.position.set(Math.cos(a)*0.15,0.25,Math.sin(a)*0.15); l.rotation.set(Math.sin(a)*0.12,0,-Math.cos(a)*0.12); g.add(l); }
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.15,0.012,6,24),m); ring.rotation.x=Math.PI/2; ring.position.y=0.18; g.add(ring);
  g.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); scene.add(g); return g; })();
const YAW=SLD.yawOf(V(0,0,1));
const SIT={...P0,p:0.15,tilt:0.12,aL:1.42,kL:1.45,aR:1.42,kR:1.45,sL:0.35,sR:0.35,eL:0.9,eR:0.9};
function poseMan(t){ const root=MAN.clone().add(V(0,0,0.1));
  const P={...SIT}; const J0=R.skel(SIT,root,YAW); const d0=rad(PHI[0]).multiplyScalar(RR).add(V(0,1.0,0));
  // waits, bored; reaches right and pushes the domino at his side; hands back on his knees
  const reach=sstep(0.55,0.95,t)*(1-sstep(1.3,1.8,t)), push=sstep(0.9,1.1,t);
  const rest=J0.kR.clone().add(V(0,0.06,0.05));
  P.tR=d0.clone().addScaledVector(tang(PHI[0]),0.03+0.2*push).lerp(rest,1-reach); P.wR=1; P.pR=V(0,-0.5,-1);
  P.tL=J0.kL.clone().add(V(0,0.06,0.05)); P.wL=1; P.pL=V(0,-0.5,1); P.ty=-0.3*reach; let hy=-0.45*reach+0.12*Math.sin(t*0.5)*(1-reach);
  // he hears it coming and turns, too late
  const look=sstep(TL.hit-1.5,TL.hit-0.5,t); hy+=0.85*look; P.hy=hy; P.ty+=0.25*look;
  let J=R.skel(P,root,YAW); let hf=rotY(V(0,0,1),hy+P.ty);
  const a=manFall(t); const pv=MAN.clone().add(V(-0.28,0,0)), ang=1.4*a;
  if(a>0){ const fl=sstep(TL.hit,TL.hit+0.25,t);
    J=R.skel({...P,wL:P.wL*(1-fl),wR:P.wR*(1-fl),sL:lerp(0.35,2.4,fl),sR:lerp(0.35,1.6,fl),eL:0.35,eR:0.5,aL:lerp(1.42,1.0,fl),aR:lerp(1.42,1.9,fl),kL:lerp(1.45,0.7,fl),kR:lerp(1.45,0.9,fl)},root,YAW);
    for(const k in J){ if(J[k] instanceof THREE.Vector3&&k!=='fwd') J[k].sub(pv).applyAxisAngle(V(0,0,1),ang).add(pv); }
    J.fwd.applyAxisAngle(V(0,0,1),ang); hf.applyAxisAngle(V(0,0,1),ang); }
  stool.position.copy(MAN); stool.rotation.set(0,0,0); stool.position.sub(pv).applyAxisAngle(V(0,0,1),1.55*a).add(pv); stool.rotation.z=1.55*a;
  return {J,hf}; }

// ---------------------------------------------------------------- one still wide camera
const CAMP=V(0,7.0,RR+14.0), CAML=V(0,0.2,0.4);
let LAST={};
function setT(t){ dominoesAt(t); const {J,hf}=poseMan(t); dress(J,hf); cam.position.copy(CAMP); cam.lookAt(CAML); S.tick(t,0); LAST={J}; return {J}; }
const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=Math.max(Ksub,4); actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(k/(K-1)-0.5)/60,0,DUR-1e-4); setT(tt); S.renderer.shadowMap.needsUpdate=true; S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
window.metaAt=function(t){ setT(t); return {t}; };
window.events={...TL};
window.ready=true;

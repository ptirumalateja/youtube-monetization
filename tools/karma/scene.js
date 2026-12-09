// Karma (Slow Light Dark). The dark, one warm lamp over a ring of tall ivory dominoes; a man sits on a stool in the one gap in the ring.
// Bored, he pushes the domino beside him away. A gold glint runs around the whole ring as they fall, all the way round, and back to him:
// the last one lands on his shoulder and tips him off the stool. Everything you do comes back around.
// Ring centred at the origin; the man sits at the front (angle PI/2, +z, facing the camera). renderAt(t) is pure.
import * as THREE from 'three';
import * as SLD from './sld.js';
const {V,clamp,sstep,lerp,sm5,PAL,rng}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;
const S=SLD.createStage({W,H,lamp:V(0,10,0.6),lampTarget:V(0,0,0.3),cone:0.44,spot:120,beam:0.09,motes:6000,fov:38});
const {scene,cam}=S; cam.near=0.1; cam.far=80; cam.updateProjectionMatrix(); scene.fog.density=0.03;
S.spot.shadow.camera.near=4; S.spot.shadow.camera.far=14; S.spot.shadow.camera.updateProjectionMatrix();
scene.add(new THREE.HemisphereLight(0x3a3240,0x140e08,0.25));
{ const f=new THREE.DirectionalLight(0xffd6a8,0.3); f.position.set(-3,3,8); scene.add(f); }
const RR=TL.R, NN=TL.n, PHM=Math.PI/2, DH=1.6, DW=0.72, DT=0.16, TH_MAX=1.15;
const tang=ph=>V(-Math.sin(ph),0,Math.cos(ph)), rad=ph=>V(Math.cos(ph),0,Math.sin(ph));
const MAN=rad(PHM).multiplyScalar(RR);   // (0,0,R)

// ---------------------------------------------------------------- dominoes: ivory faces with dark pips, one instanced mesh
const pipTex=(()=>{ const c=document.createElement('canvas'); c.width=256; c.height=512; const g=c.getContext('2d'); g.fillStyle='#e9e2d4'; g.fillRect(0,0,256,512);
  g.strokeStyle='#2a241c'; g.lineWidth=10; g.strokeRect(10,10,236,492); g.fillStyle='#2a241c'; g.fillRect(30,250,196,10);
  const pip=(x,y)=>{ g.beginPath(); g.arc(x,y,20,0,Math.PI*2); g.fill(); };
  [[128,128],[70,70],[186,186]].forEach(p=>pip(...p)); [[70,320],[186,320],[70,440],[186,440],[128,380]].forEach(p=>pip(...p));
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; })();
const faceMat=SLD.rimify(new THREE.MeshStandardMaterial({map:pipTex,roughness:0.5}),0xffe8c8,0.18,'dface');
const sideMat=SLD.rimify(new THREE.MeshStandardMaterial({color:0xddd5c6,roughness:0.55}),0xffe8c8,0.18,'dside');
const DOM=new THREE.InstancedMesh(new THREE.BoxGeometry(DT,DH,DW),[faceMat,faceMat,sideMat,sideMat,sideMat,sideMat],NN);
DOM.castShadow=true; DOM.receiveShadow=true; scene.add(DOM);
const PHI=[...Array(NN)].map((_,i)=>PHM+TL.gap+i*(2*Math.PI-2*TL.gap)/(NN-1));   // domino 0 on his right, the last on his left
const theta=(i,t)=>{ const a=t-TL.fall[i]; if(a<=0) return 0; const tf=TL.tf[i]; let th=TH_MAX*Math.min(1,(a/tf)**2);
  if(i===NN-1){ const h=TL.hit; th=t<h?th:lerp(0.32,0.95,manFall(t)); }   // the last one stops on his shoulder, then goes down with him
  return th; };
const M4=new THREE.Matrix4(), Mq=new THREE.Matrix4(), Mr=new THREE.Matrix4(), Mc=new THREE.Matrix4();
const BASE=new THREE.Color(1,1,1);
function dominoesAt(t){ for(let i=0;i<NN;i++){ const ph=PHI[i], T=tang(ph), Rd=rad(ph), th=theta(i,t);
    const pivot=Rd.clone().multiplyScalar(RR).addScaledVector(T,DT/2);
    Mq.makeBasis(T,V(0,1,0),Rd); Mr.makeRotationZ(-th); Mc.makeTranslation(-DT/2,DH/2,0);
    M4.makeTranslation(pivot.x,pivot.y,pivot.z).multiply(Mq).multiply(Mr).multiply(Mc); DOM.setMatrixAt(i,M4);
    // the glint that runs around the ring: each domino flares gold as it falls
    const a=t-TL.fall[i], g=a>0?Math.exp(-a*3.2)*Math.min(1,a*12):0; DOM.setColorAt(i,new THREE.Color(1+1.1*g,1+0.75*g,1+0.25*g)); }
  DOM.instanceMatrix.needsUpdate=true; DOM.instanceColor.needsUpdate=true;
  // a small gold light rides the wave front
  let k=-1; for(let i=0;i<NN;i++) if(t>=TL.fall[i]) k=i; if(k>=0){ const ph=PHI[k]+0.08; wave.position.copy(rad(ph).multiplyScalar(RR+0.4)).add(V(0,1.3,0)); wave.intensity=4.5*(1-0.8*sstep(8.4,9.1,t))*(1-sstep(TL.hit,TL.hit+0.8,t))*sstep(TL.fall[0],TL.fall[0]+0.3,t); } else wave.intensity=0; }
const wave=new THREE.PointLight(0xffb45a,0,4.5,1.4); scene.add(wave);

// ---------------------------------------------------------------- the man on his stool
const R=SLD.createRig(scene); const P0=R.P0;
const man=R.makeFig(PAL.CREAM,'man',{rim:0.3,lift:0.05});
const stool=(()=>{ const g=new THREE.Group(); const m=new THREE.MeshStandardMaterial({color:0x6a4a30,roughness:0.7});
  const top=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.2,0.05,20),m); top.position.y=0.47; g.add(top);
  for(let k=0;k<3;k++){ const a=k*2.094, l=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.025,0.47,8),m); l.position.set(Math.cos(a)*0.13,0.235,Math.sin(a)*0.13); g.add(l); }
  g.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); g.position.copy(MAN); scene.add(g); return g; })();
const YAW=SLD.yawOf(V(0,0,1));   // facing the camera (+z)
const SIT={...P0,p:0.12,tilt:0.1,aL:1.45,kL:1.5,aR:1.45,kR:1.5,sL:0.35,sR:0.35,eL:0.9,eR:0.9};
function manFall(t){ return sm5(sstep(TL.hit,TL.hit+0.75,t)); }
function poseMan(t){ const root=MAN.clone().add(V(0,0,0.08));
  // he pushes the first domino with his right hand (towards -x), then sits back, bored, hands on knees
  const P={...SIT}; const d0=rad(PHI[0]).multiplyScalar(RR).add(V(0,0.95,0));
  const reach=sstep(0.15,0.6,t)*(1-sstep(0.95,1.5,t)), push=sstep(0.55,0.78,t);
  const J0=R.skel(SIT,root,YAW); P.tR=d0.clone().addScaledVector(tang(PHI[0]),0.02+0.18*push).lerp(J0.kR.clone().add(V(0,0.05,0.05)),1-reach); P.wR=1; P.pR=V(0,-0.5,-1);
  P.tL=J0.kL.clone().add(V(0,0.05,0.05)); P.wL=1; P.pL=V(0,-0.5,1); P.ty=-0.35*reach; P.hy=-0.3*reach+0.15*Math.sin(t*0.6)*(1-reach);
  // when the last domino comes round he turns his head to it, too late
  const look=sstep(TL.hit-1.4,TL.hit-0.4,t); P.hy+=0.7*look; P.ty+=0.2*look;
  let J=R.skel(P,root,YAW);
  // topple: the whole man and the stool tip over sideways (towards -x), arms flung out
  const a=manFall(t); if(a>0){ const flail=sstep(TL.hit,TL.hit+0.3,t);
    J=R.skel({...P,wL:P.wL*(1-flail),wR:P.wR*(1-flail),sL:lerp(0.35,2.2,flail),sR:lerp(0.35,1.4,flail),eL:0.4,eR:0.5,hy:P.hy*(1-flail)},root,YAW);
    const pv=MAN.clone().add(V(-0.25,0,0)), ang=1.35*a; for(const k in J){ if(J[k] instanceof THREE.Vector3&&k!=='fwd') J[k].sub(pv).applyAxisAngle(V(0,0,1),ang).add(pv); } }
  stool.position.copy(MAN); stool.rotation.set(0,0,0); { const pv=MAN.clone().add(V(-0.25,0,0)); stool.position.sub(pv).applyAxisAngle(V(0,0,1),1.5*a).add(pv); stool.rotation.z=1.5*a; }
  return J; }

// ---------------------------------------------------------------- camera
function camAt(t){
  const K=[ [0.0,V(-2.7,1.7,RR+4.6),V(-0.5,1.0,RR)], [0.95,V(-2.6,1.7,RR+4.3),V(-0.5,1.0,RR)], [2.7,V(1.4,7.2,RR+8.4),V(0,0.2,-0.3)],
            [7.2,V(5.8,6.6,RR+6.8),V(0,0.2,-0.2)], [8.9,V(3.0,1.35,RR+3.2),V(0.3,0.95,RR-0.2)], [TL.hit+0.6,V(2.8,1.45,RR+3.5),V(-0.2,0.8,RR-0.1)],
            [TL.hit+2.6,V(1.4,5.2,RR+5.6),V(-0.4,0.3,RR-0.8)], [DUR,V(1.2,5.6,RR+6.0),V(-0.4,0.3,RR-0.8)] ];
  let k=0; while(k<K.length-2&&t>K[k+1][0]) k++; const [t0,p0,l0]=K[k], [t1,p1,l1]=K[k+1]; const u=sm5(clamp((t-t0)/(t1-t0)));
  const p=p0.clone().lerp(p1,u), l=l0.clone().lerp(l1,u); p.x+=0.05*Math.sin(t*0.7); cam.position.copy(p); cam.lookAt(l); }

let LAST={};
function setT(t){ dominoesAt(t); const J=poseMan(t); R.poseFig(man,J); camAt(t); S.tick(t,0.12*sstep(TL.hit+0.6,TL.hit+2,t)); LAST={J}; return {J}; }
const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=Math.max(Ksub,4); actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(k/(K-1)-0.5)/60,0,DUR-1e-4); setT(tt); S.renderer.shadowMap.needsUpdate=true; S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
window.metaAt=function(t){ setT(t); return {t}; };
window.events={...TL};
window.ready=true;

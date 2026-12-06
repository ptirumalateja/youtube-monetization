// 101 (Slow Light Dark). The dark, one warm lamp, a boulder and a man with a sledgehammer. A hundred blows, faster and faster, sparks
// and chips: not a single crack. He stops, leaning on the hammer; the lamp shows what the eye can't: inside the rock, gold cracks have
// been spreading with every blow. Blow 101 (slow motion): the boulder splits along them and light pours out. After Jacob Riis's stonecutter.
// Man at -x facing +x, rock at +x. renderAt(t) is pure (every blow, spark and chip is a function of t).
import * as THREE from 'three';
import * as SLD from './sld.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
const {V,clamp,sstep,lerp,sm5,PAL,rng}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;
const S=SLD.createStage({W,H,lamp:V(-0.2,7.2,1.4),lampTarget:V(-0.1,0,0),cone:0.46,spot:95,beam:0.09,motes:5000,fov:38});
const {scene,cam}=S; cam.near=0.1; cam.far=80; cam.updateProjectionMatrix(); scene.fog.density=0.035;
S.spot.shadow.camera.near=3; S.spot.shadow.camera.far=12; S.spot.shadow.camera.updateProjectionMatrix();
scene.add(new THREE.HemisphereLight(0x3a3240,0x140e08,0.25));
{ const f=new THREE.DirectionalLight(0xffd6a8,0.35); f.position.set(-4,2.5,6); scene.add(f); }   // a whisper of front fill so the rock's lower half isn't a hole
const STR=TL.strikes, N=STR.length, LAST=TL.last;

// ---------------------------------------------------------------- noise
const hash=(x,y,z)=>{ const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453; return s-Math.floor(s); };
const vnoise=(x,y,z)=>{ const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi; const f=t=>t*t*(3-2*t); const u=f(xf),v=f(yf),w=f(zf);
  const c=(a,b,d)=>hash(xi+a,yi+b,zi+d); return lerp(lerp(lerp(c(0,0,0),c(1,0,0),u),lerp(c(0,1,0),c(1,1,0),u),v),lerp(lerp(c(0,0,1),c(1,0,1),u),lerp(c(0,1,1),c(1,1,1),u),v),w); };
const fbm=(x,y,z)=>vnoise(x,y,z)*0.55+vnoise(x*2.1,y*2.1,z*2.1)*0.28+vnoise(x*4.3,y*4.3,z*4.3)*0.17;

// ---------------------------------------------------------------- the boulder: displaced icosphere, cut into two halves along a jagged seam
const RC=V(1.2,1.12,0), RS=V(1.28,1.12,1.15);
const seam=(p)=>p.x-RC.x+0.18*(vnoise(p.y*2.2,p.z*2.2,3.1)-0.5)+0.12*(p.y-RC.y)*0.4;   // <0 left half, >0 right half
const rockTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d'); const Rn=rng(4); g.fillStyle='#5d5a57'; g.fillRect(0,0,512,512);
  for(let k=0;k<9000;k++){ const v=50+Rn()*70; g.fillStyle=`rgba(${v},${v*0.97|0},${v*0.93|0},${0.2+0.3*Rn()})`; const s=1+Rn()*3; g.fillRect(Rn()*512,Rn()*512,s,s); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3); t.colorSpace=THREE.SRGBColorSpace; return t; })();
const rockMat=SLD.rimify(new THREE.MeshStandardMaterial({color:0x9a948c,map:rockTex,bumpMap:rockTex,bumpScale:2.5,roughness:1,metalness:0,transparent:false,opacity:1}),0xffe2bc,0.07,'rock');
const innerMat=new THREE.MeshBasicMaterial({color:0xe8a050,side:THREE.BackSide,transparent:true,opacity:0});   // the inside, once it opens: glowing
const HALVES=(()=>{ const gi=new THREE.IcosahedronGeometry(1,6); gi.deleteAttribute('normal'); gi.deleteAttribute('uv'); const g0=mergeVertices(gi); const P0_=g0.attributes.position;
  for(let i=0;i<P0_.count;i++){ const P=P0_; const d=V(P.getX(i),P.getY(i),P.getZ(i)).normalize(); const r=1+0.13*(fbm(d.x*1.6+5,d.y*1.6,d.z*1.6)-0.5)*2+0.035*(vnoise(d.x*7,d.y*7,d.z*7)-0.5)*2;
    const p=d.multiplyScalar(r).multiply(RS); if(p.y<-0.92) p.y=-0.92-(p.y+0.92)*0.15; P.setXYZ(i,p.x+RC.x,p.y+RC.y,p.z+RC.z); }
  g0.computeVertexNormals(); const g=g0.toNonIndexed(); const P=g.attributes.position, NN=g.attributes.normal;
  const L=[],R=[],LN=[],RN=[]; for(let i=0;i<P.count;i+=3){ const c=V(0,0,0); for(let k=0;k<3;k++) c.add(V(P.getX(i+k),P.getY(i+k),P.getZ(i+k))); c.multiplyScalar(1/3);
    const left=seam(c)<0, arr=left?L:R, nrm=left?LN:RN; for(let k=0;k<3;k++){ arr.push(P.getX(i+k),P.getY(i+k),P.getZ(i+k)); nrm.push(NN.getX(i+k),NN.getY(i+k),NN.getZ(i+k)); } }
  const mk=(arr,nrm,pivot)=>{ const geo=new THREE.BufferGeometry(); const a=new Float32Array(arr); for(let i=0;i<a.length;i+=3){ a[i]-=pivot.x; a[i+1]-=pivot.y; a[i+2]-=pivot.z; }
    geo.setAttribute('position',new THREE.BufferAttribute(a,3)); geo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(nrm),3));
    const uv=new Float32Array(a.length/3*2); for(let i=0,j=0;i<a.length;i+=3,j+=2){ uv[j]=(a[i]+a[i+2])*0.35; uv[j+1]=a[i+1]*0.35; } geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    const m=new THREE.Mesh(geo,rockMat); m.position.copy(pivot); m.castShadow=true; m.receiveShadow=true; scene.add(m); m.add(new THREE.Mesh(geo,innerMat)); return m; };
  return {L:mk(L,LN,V(RC.x-1.0,0,0)),R:mk(R,RN,V(RC.x+1.0,0,0))}; })();
// the light inside (seen only once it splits)
const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1,3),new THREE.MeshBasicMaterial({color:0xffc070,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
core.scale.copy(RS).multiplyScalar(0.8); core.position.copy(RC); scene.add(core); S.NOREFL.push(core);
const coreLight=new THREE.PointLight(0xffb060,0,12,1.6); coreLight.position.copy(RC).add(V(0,0.1,0.9)); scene.add(coreLight);

// ---------------------------------------------------------------- the cracks inside: a branching gold network that grows a little with every blow
const CR=(()=>{ const Rn=rng(7), pts=[], born=[];
  // the main crack runs along the seam, top to bottom, wandering; branches fork off it and off the impact point
  const onSeam=(y,z)=>{ let x=RC.x; for(let k=0;k<8;k++){ const s=seam(V(x,y,z)); x-=s; } return V(x,y,z); };
  const main=[]; for(let i=0;i<=60;i++){ const u=i/60, y=lerp(RC.y+0.95,0.05,u), z=0.25*Math.sin(u*5.0)+0.12*(Rn()-0.5); main.push(onSeam(y,z)); }
  const add=(a,b,t0,t1)=>{ const n=Math.max(2,Math.ceil(a.distanceTo(b)/0.012)); for(let k=0;k<n;k++){ const u=k/n; pts.push(a.clone().lerp(b,u)); born.push(lerp(t0,t1,u)); } };
  // growth order: first the branches near the impact point (left face), creeping inward; the seam crack joins them up late
  const IMP=V(RC.x-1.02,1.12,0.05);
  const inside=p=>{ const d=p.clone().sub(RC).divide(RS); return d.length()<0.86; };
  const branch=(p0,dir,len,t0,t1,depth)=>{ let p=p0.clone(), d=dir.clone().normalize(); const segs=Math.ceil(len/0.07);
    for(let s=0;s<segs;s++){ d.add(V((Rn()-0.5)*0.7,(Rn()-0.5)*0.7,(Rn()-0.5)*0.5)).normalize(); const q=p.clone().addScaledVector(d,0.07); if(!inside(q)){ if(s>2) break; else continue; }
      const a=lerp(t0,t1,s/segs), b=lerp(t0,t1,(s+1)/segs); add(p,q,a,b); p=q;
      if(depth<3&&Rn()<0.18) branch(p,d.clone().add(V(0,(Rn()-0.5)*1.5,(Rn()-0.5)*1.5)),len*0.45,b,Math.min(1,b+(t1-t0)*0.5),depth+1); } };
  for(let k=0;k<7;k++) branch(IMP,V(1,(Rn()-0.5)*0.8,(Rn()-0.5)*0.8),0.9+Rn()*0.6,0.02+k*0.06,0.55+k*0.05,0);
  for(let i=0;i<main.length-1;i++) add(main[i],main[i+1],0.45+0.5*(Math.abs(i-12)/48),0.47+0.5*(Math.abs(i+1-12)/48));
  for(let k=0;k<10;k++){ const m=main[4+Math.floor(Rn()*50)]; branch(m,V((Rn()-0.5)*1.2,(Rn()-0.5),(Rn()-0.5)*1.6),0.5+Rn()*0.5,0.5+Rn()*0.3,0.95,1); }
  const geo=new THREE.BufferGeometry().setFromPoints(pts); geo.setAttribute('born',new THREE.BufferAttribute(new Float32Array(born),1));
  const U={uG:{value:0},uA:{value:0},uH:{value:H}};
  const m=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,
    vertexShader:'attribute float born; uniform float uG,uH; varying float vA; void main(){ float on=smoothstep(born,born-0.02,uG-0.0001); vA=1.0-step(uG,born); vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=uH*0.006/(-mv.z)*3.6; }',
    fragmentShader:'uniform float uA; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float g=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vec3(1.0,0.66,0.26)*g*vA*uA*0.9,1.0); }'}));
  m.frustumCulled=false; m.renderOrder=10; scene.add(m); S.NOREFL.push(m); return {m,U,main}; })();

// ---------------------------------------------------------------- the man and his hammer
const R=SLD.createRig(scene); const P0=R.P0;
const man=R.makeFig(PAL.CREAM,'man',{rim:0.3,lift:0.05});
const MX=-1.42, SH=V(MX+0.08,1.42,0);   // where he stands; the swing pivots about his shoulders
const hammer=(()=>{ const g=new THREE.Group(); const wood=new THREE.MeshStandardMaterial({color:0x8a5a34,roughness:0.7});
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(0.022,0.026,1.05,10),wood); handle.rotation.z=-Math.PI/2; handle.position.x=0.3; g.add(handle);
  const head=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.34,0.17),SLD.rimify(new THREE.MeshStandardMaterial({color:0x6d6f74,roughness:0.4,metalness:0.7}),0xfff1d8,0.3,'ham'));
  head.position.x=0.8; g.add(head); g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); scene.add(g); return g; })();
const PH_I=-0.36, PH_W=2.55;   // swing angle at impact / at the top of the windup
// hammer angle at time t: wind up after each blow, swing down into the next; at rest it leans on it; blow 101 in slow motion
function swingAt(t){
  if(t<STR[N-1]+0.05){ let k=0; while(k<N-1&&STR[k]<t) k++; const tI=STR[k], tP=k>0?STR[k-1]:tI-0.6, gap=Math.max(tI-tP,0.033); const u=clamp((t-tP)/gap,0,1);
    if(t>tI) return {ph:PH_I,imp:1,k};
    const up=u<0.5?sm5(u/0.5):1, down=u<0.5?0:Math.pow((u-0.5)/0.5,1.8); const ph=lerp(lerp(PH_I,PH_W,up),PH_I,down); return {ph,imp:1-(ph-PH_I)/(PH_W-PH_I),k:k-(t>=tI?0:1)}; }
  const [r0,r1]=TL.rest, s0=STR[N-1];
  if(t<r1){ const a=sstep(s0+0.05,r0,t); return {ph:lerp(PH_I,-Math.PI/2,a),imp:0,lean:a,k:N}; }
  // blow 101: a slow lift, a long hold at the top, then down
  const up=sm5(sstep(r1,LAST-0.55,t)), down=Math.pow(sstep(LAST-0.32,LAST,t),1.6);
  const ph=t<LAST-0.32?lerp(-Math.PI/2,PH_W,up):lerp(PH_W,PH_I,down); return {ph:t>=LAST?PH_I:ph,imp:t>=LAST?1:1-(ph-PH_I)/(PH_W-PH_I),lean:1-sstep(r1,r1+0.4,t),k:N}; }
function poseMan(t){ const s=swingAt(t), tired=sstep(STR[60],STR[N-1],t)*(t<TL.rest[1]?1:0);
  const dir=V(Math.cos(s.ph),Math.sin(s.ph),0); let G=SH.clone().addScaledVector(dir,0.42);
  const lean=s.lean||0; if(lean>0){ const Grest=V(MX+0.62,0.98,0.05); G=G.lerp(Grest,lean); }
  const hd=lean>0?dir.clone().lerp(V(0,-1,0),lean).normalize():dir;
  hammer.position.copy(G).addScaledVector(hd,-0.25); hammer.rotation.set(0,0,Math.atan2(hd.y,hd.x));
  const imp=s.imp, breathe=lean*0.05*Math.sin(t*5.5);
  const P={...P0,p:lerp(-0.08,0.42,imp)+0.12*tired+lean*0.42+breathe,tilt:lerp(0.15,-0.25,imp)+lean*0.2,aL:0.3+0.1*imp,aR:-0.3,kL:0.15+0.3*imp+0.15*lean,kR:0.1+0.25*imp+0.1*lean,dy:-0.03*imp,
    tL:G.clone().addScaledVector(hd,-0.22),tR:G.clone().addScaledVector(hd,0.02),wL:1,wR:1,pL:V(-0.3,-0.4,1),pR:V(-0.3,-0.4,-1)};
  return {J:R.skel(P,V(MX,0,0),0),head:G.clone().addScaledVector(hd,0.55),s}; }

// ---------------------------------------------------------------- sparks at each blow; chips piling up at the foot of the rock
const SPK=(()=>{ const K=28, M=40; const geo=new THREE.BufferGeometry(); const pos=new Float32Array(K*M*3), a=new Float32Array(K*M);
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('a',new THREE.BufferAttribute(a,1));
  const m=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:{uH:{value:H}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:'attribute float a; uniform float uH; varying float vA; void main(){ vA=a; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=uH*0.004/(-mv.z)*7.0; }',
    fragmentShader:'varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float g=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vec3(1.0,0.82,0.5)*g*vA*1.6,1.0); }'}));
  m.frustumCulled=false; scene.add(m); return {geo,pos,a,K,M}; })();
const IMPACT=V(RC.x-1.2,1.02,0.02);
function sparksAt(t){ const {pos,a,K,M}=SPK; a.fill(0); let slot=0;
  const blows=STR.map((x,i)=>[x,i]).filter(([x])=>x<=t&&t-x<0.55); if(t>=LAST&&t-LAST<1.2) blows.push([LAST,101]);
  for(const [t0,i] of blows.slice(-K)){ const age=t-t0, Rn=rng(1000+i), big=i===101?2.2:1;
    for(let j=0;j<M;j++){ const th=Rn()*Math.PI*1.4-0.4, ph=(Rn()-0.5)*1.6, sp=(1.5+Rn()*3.5)*big; const v=V(-Math.cos(th)*Math.cos(ph),Math.sin(th)*0.9+0.2,Math.sin(ph)).multiplyScalar(sp);
      const p=IMPACT.clone().addScaledVector(v,age).add(V(0,-4.9*age*age,0)); if(p.y<0.01) p.y=0.01; const k=slot*M+j; pos[k*3]=p.x; pos[k*3+1]=p.y; pos[k*3+2]=p.z;
      a[k]=Math.max(0,1-age/(0.35+0.3*Rn())*(i===101?0.5:1)); } slot++; }
  SPK.geo.attributes.position.needsUpdate=true; SPK.geo.attributes.a.needsUpdate=true; }
const CHIPS=(()=>{ const n=130, Rn=rng(9); const im=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.035,0),new THREE.MeshStandardMaterial({color:0x4a4744,roughness:0.95}),n);
  im.castShadow=true; scene.add(im); const at=[]; for(let i=0;i<n;i++){ at.push({x:RC.x-1.25-Rn()*0.7,z:(Rn()-0.5)*1.3,s:0.5+Rn()*1.3,ry:Rn()*6}); } return {im,at,n}; })();
function chipsAt(t){ const M4=new THREE.Matrix4(), Q=new THREE.Quaternion(); const k=STR.filter(x=>x<=t).length+(t>=LAST?40:0);
  CHIPS.at.forEach((c,i)=>{ const on=i<k*2.0?1:0; Q.setFromEuler(new THREE.Euler(c.ry,c.ry*1.3,0)); M4.compose(V(c.x,0.02,c.z),Q,V(1,1,1).multiplyScalar(on*c.s)); CHIPS.im.setMatrixAt(i,M4); });
  CHIPS.im.instanceMatrix.needsUpdate=true; }

// ---------------------------------------------------------------- camera
function camAt(t){ const base={p:V(-2.6,2.1,15.4),l:V(0.08,1.1,0)};   // wide enough that the hammer at the top of the windup stays in frame
  const push=sstep(0.2,STR[N-1],t)*0.9;   // slowly in through the hundred blows
  const xr=sm5(sstep(TL.xray[0]-0.3,TL.xray[0]+0.6,t))*(1-sm5(sstep(TL.xray[1]-0.4,TL.xray[1]+0.2,t)));   // round toward the rock to look inside
  const fin=sm5(sstep(LAST,TL.split[1]+0.6,t));
  const p=base.p.clone().add(V(0.3*push,-0.1*push,-0.6*push)); const l=base.l.clone();
  p.lerp(V(-1.9,1.9,12.4),xr); l.lerp(V(0.3,1.05,0),xr);
  p.lerp(V(-1.9,2.3,16.2),fin); l.lerp(V(0.55,1.15,0),fin);
  p.x+=0.06*Math.sin(t*0.6); cam.position.copy(p); cam.lookAt(l); }

// ---------------------------------------------------------------- per frame
let LASTJ={};
function setT(t){ const m=poseMan(t); R.poseFig(man,m.J);
  sparksAt(t); chipsAt(t);
  // the rock goes clear while we look inside; the cracks have grown with every blow (all hundred of them)
  const xr=sstep(TL.xray[0],TL.xray[0]+0.5,t)*(1-sstep(TL.xray[1]-0.35,TL.xray[1],t));
  rockMat.opacity=1-0.8*xr; const tr=xr>0.001; if(rockMat.transparent!==tr){ rockMat.transparent=tr; rockMat.needsUpdate=true; } rockMat.depthWrite=xr<0.5; HALVES.L.renderOrder=HALVES.R.renderOrder=xr>0?2:0;
  const grow=TL.xray[0]<t?sstep(TL.xray[0]+0.2,TL.xray[0]+1.3,t):0;   // the hundred blows' worth of cracks, drawn in as we look
  CR.U.uG.value=t>=LAST?1:grow*0.97; CR.U.uA.value=Math.max(xr,t>=LAST-0.02?1-sstep(LAST+0.15,LAST+0.6,t):0);
  // blow 101: the halves fall apart along the seam, light pours out
  const sp=t>=LAST?sm5(sstep(LAST,TL.split[1],t)):0, jolt=t>=LAST?Math.exp(-(t-LAST)*14)*Math.sin((t-LAST)*90)*0.012:0;
  HALVES.L.rotation.z=0.3*sp; HALVES.L.position.x=RC.x-1.0-0.3*sp+jolt; HALVES.R.rotation.z=-0.34*sp; HALVES.R.position.x=RC.x+1.0+0.38*sp-jolt;
  core.material.opacity=0.9*sstep(LAST,LAST+0.25,t); innerMat.opacity=sstep(LAST,LAST+0.2,t); coreLight.intensity=16*sstep(LAST,LAST+0.3,t)*(1+0.08*Math.sin(t*7));
  camAt(t); S.tick(t,0.25*sstep(LAST,LAST+0.5,t));
  LASTJ=m.J; return m; }
const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=Math.max(Ksub,4); actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(k/(K-1)-0.5)/60,0,DUR-1e-4); setT(tt); S.renderer.shadowMap.needsUpdate=true; S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
window.metaAt=function(t){ setT(t); const n=t>=LAST?101:STR.filter(x=>x<=t).length; return {t,n}; };
window.events={...TL};
window.ready=true;

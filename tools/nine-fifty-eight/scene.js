// 9.58 (Slow Light Dark). The dark, one warm beam, eight sprinters in the blocks. The gun. The fastest 100 m ever run, the beam riding
// on Bolt (lane 4, gold vest) through a void of rim-lit crowd and camera flashes; the clock freezes gold at 9.58 and the light goes out.
// Then the ten years nobody saw fly past: lane 4 runs back into the dark, one small lamp per year (1999 to 2008), and under each the same
// runner, a boy at first, growing: running, bent over, down on the track, back in the blocks. The flight ends where it began: the beam
// comes back on him in the blocks (the video loops). Track along +x (start x=0, finish x=100); lanes in z. renderAt(t) is pure.
import * as THREE from 'three';
import * as SLD from './sld.js';
const {V,clamp,sstep,lerp,sm5,PAL,rng}=SLD;
const TL=await (await fetch('./timeline.json')).json();
const q=new URLSearchParams(location.search); const W=+q.get('w')||540, H=+q.get('h')||960, DUR=TL.duration;
const LANE_W=1.22, laneZ=l=>(l-4.5)*LANE_W, BZ=laneZ(4);

// the series stage: one gold lamp with its beam and dust, here 15 m up and riding along the straight above him
const S=SLD.createStage({W,H,lamp:V(0,15,BZ+1.2),lampTarget:V(0,0,BZ),cone:0.27,spot:150,beam:0.1,motes:16000,moteSpan:150,moteCx:50,fov:38,vig:0.62});
const {scene,cam}=S; cam.near=0.3; cam.far=600; cam.updateProjectionMatrix(); S.floor.visible=false; S.refl.visible=false;
scene.fog.density=0.024;
S.spot.shadow.camera.near=6; S.spot.shadow.camera.far=24; S.spot.shadow.camera.updateProjectionMatrix();
const beamMesh=scene.children.find(m=>m.material&&m.material.uniforms===S.beamU);
const hemi=new THREE.HemisphereLight(0x4a3c30,0x120c08,0.35); scene.add(hemi);

// ---------------------------------------------------------------- ground: dark infield, the red track, the lines
{ const g=new THREE.Mesh(new THREE.PlaneGeometry(1400,400),new THREE.MeshStandardMaterial({color:0x0b100c,roughness:0.95})); g.rotation.x=-Math.PI/2; g.position.set(0,-0.01,0); g.receiveShadow=true; scene.add(g); }
const trackTex=(len,lanes,{labels=true}={})=>{ const PX=24, c=document.createElement('canvas'); c.width=Math.round(len*PX); c.height=Math.round(lanes*LANE_W*PX+16); const g=c.getContext('2d'); const Rn=rng(3);
  g.fillStyle='#8a3322'; g.fillRect(0,0,c.width,c.height);
  for(let k=0;k<c.width*c.height/60;k++){ g.fillStyle=`rgba(${Rn()<0.5?20:200},${Rn()*40|0},10,${0.05+0.06*Rn()})`; g.fillRect(Rn()*c.width,Rn()*c.height,1.5,1.5); }
  g.fillStyle='rgba(246,242,234,0.92)'; for(let l=0;l<=lanes;l++) g.fillRect(0,8+l*LANE_W*PX-1,c.width,3);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return {t,c,g,PX}; };
{ // the stadium straight: x -25..135
  const X0=-25, LEN=160; const {t,g,c,PX}=trackTex(LEN,8); const X=x=>(x-X0)*PX, Zc=z=>8+(z-laneZ(1)+LANE_W/2)*PX;
  g.fillStyle='rgba(246,242,234,0.95)'; g.fillRect(X(0)-3,8,6,8*LANE_W*PX); g.fillRect(X(100)-4,8,8,8*LANE_W*PX);   // start, finish
  g.font=`800 ${0.8*PX}px sans-serif`; g.textAlign='center'; g.textBaseline='middle';
  for(let l=1;l<=8;l++){ g.save(); g.translate(X(-2.2),Zc(laneZ(l))); g.rotate(Math.PI/2); g.fillText(String(l),0,0); g.restore(); g.save(); g.translate(X(102.5),Zc(laneZ(l))); g.rotate(Math.PI/2); g.fillText(String(l),0,0); g.restore(); }
  for(let m=10;m<100;m+=10){ g.fillStyle='rgba(246,242,234,0.5)'; for(let l=0;l<8;l++) g.fillRect(X(m)-1,8+l*LANE_W*PX,2,0.25*PX); }
  t.needsUpdate=true; const m=new THREE.Mesh(new THREE.PlaneGeometry(LEN,c.height/PX),new THREE.MeshStandardMaterial({map:t,roughness:0.88}));
  m.rotation.x=-Math.PI/2; m.position.set(X0+LEN/2,0.002,laneZ(1)-LANE_W/2-8/PX+c.height/PX/2); m.receiveShadow=true; scene.add(m);
  // apron either side
  for(const s of [-1,1]){ const a=new THREE.Mesh(new THREE.PlaneGeometry(LEN,4),new THREE.MeshStandardMaterial({color:0x5c2318,roughness:0.9})); a.rotation.x=-Math.PI/2; a.position.set(X0+LEN/2,0.001,s*(4*LANE_W+2.3)); a.receiveShadow=true; scene.add(a); } }
// lane 4 goes on behind the start line, into the dark: one lamp per year, a runner under each
const PAST=[]; const YEAR_GAP=12;
{ const LEN=YEAR_GAP*TL.years+60; const {t,c,PX}=trackTex(LEN,1); t.needsUpdate=true;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(LEN,c.height/PX),new THREE.MeshStandardMaterial({map:t,roughness:0.9,color:0xb0a0a0}));
  m.rotation.x=-Math.PI/2; m.position.set(-25-LEN/2,0.003,BZ); m.receiveShadow=true; scene.add(m); PAST.push({mesh:m}); }

// ---------------------------------------------------------------- stands and the crowd (both sides of the straight), floodlights
const STANDS=[];
{ const c=document.createElement('canvas'); c.width=1024; c.height=256; const g=c.getContext('2d'); const Rn=rng(11); g.fillStyle='#120c09'; g.fillRect(0,0,1024,256);
  for(let r=0;r<13;r++){ const y=250-r*19; g.fillStyle='rgba(0,0,0,0.6)'; g.fillRect(0,y,1024,3); for(let x=(r%2)*6;x<1024;x+=12){ const v=35+Rn()*25; g.fillStyle=`rgb(${v*1.2|0},${v*0.75|0},${v*0.5|0})`; g.fillRect(x,y-12,8,10); } }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.repeat.set(8,1);
  for(const s of [-1,1]){ const grp=new THREE.Group(); grp.position.set(55,0,s*16.5); grp.rotation.y=s<0?0:Math.PI; scene.add(grp);
    const st=new THREE.Mesh(new THREE.PlaneGeometry(190,16),new THREE.MeshStandardMaterial({map:t,roughness:0.9,color:0x9a8070,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.06}));
    st.position.set(0,6.2,-6.0); st.rotation.x=-0.68; grp.add(st); STANDS.push(st);
    const wall=new THREE.Mesh(new THREE.BoxGeometry(190,1.3,0.3),new THREE.MeshStandardMaterial({color:0x1c1410,roughness:0.8})); wall.position.set(0,0.65,0); grp.add(wall);
    // advertising band along the wall: plain warm strip
    const band=new THREE.Mesh(new THREE.PlaneGeometry(190,0.7),new THREE.MeshBasicMaterial({color:0x4a2a14})); band.position.set(0,0.75,0.16); grp.add(band); } }
const CROWD={};
{ const Rn=rng(21); const geo=(()=>{ const h=new THREE.SphereGeometry(0.16,8,6).toNonIndexed(); h.translate(0,0.62,0); const b=new THREE.CylinderGeometry(0.17,0.22,0.5,8).toNonIndexed(); b.translate(0,0.25,0);
    const pos=new Float32Array((h.attributes.position.count+b.attributes.position.count)*3); pos.set(h.attributes.position.array,0); pos.set(b.attributes.position.array,h.attributes.position.count*3);
    const nor=new Float32Array(pos.length); nor.set(h.attributes.normal.array,0); nor.set(b.attributes.normal.array,h.attributes.normal.count*3);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,3)); return g; })();
  const seats=[]; STANDS.forEach(st=>{ st.updateMatrixWorld(true); for(let v=-7.4;v<7.6;v+=0.55) for(let u=-94;u<94;u+=0.5){ if(Math.abs(((u+95)%19)-9.5)>9.0) continue;
      const w=st.localToWorld(V(u+(Rn()-0.5)*0.15,v,0.05)); seats.push({p:w,r:Rn()}); } });
  const mat=SLD.rimify(new THREE.MeshStandardMaterial({color:0x6a5444,roughness:0.85,emissive:0x2a180c,transparent:true}),0xffcf98,0.35,'crowd');
  const im=new THREE.InstancedMesh(geo,mat,seats.length); im.frustumCulled=false; scene.add(im);
  const M=new THREE.Matrix4(); seats.forEach((sd,i)=>{ M.makeTranslation(sd.p.x,sd.p.y,sd.p.z); im.setMatrixAt(i,M); im.setColorAt(i,new THREE.Color().setHSL(0.03+0.12*sd.r,0.2+0.4*((sd.r*3.1)%1),0.22+0.3*((sd.r*7.3)%1))); });
  // camera flashes
  const fl=seats.filter((_,i)=>i%7===3); const fgeo=new THREE.BufferGeometry().setFromPoints(fl.map(sd=>sd.p.clone().add(V(0,0.95,0))));
  const fa=new Float32Array(fl.length); fgeo.setAttribute('a',new THREE.BufferAttribute(fa,1));
  const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:'attribute float a; varying float va; void main(){ va=a; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=a*1400.0/-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader:'varying float va; void main(){ float d=length(gl_PointCoord-0.5); float g=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vec3(1.0,0.97,0.9)*g*g,g*g*min(1.0,va*4.0)); }'});
  const fp=new THREE.Points(fgeo,fm); fp.frustumCulled=false; scene.add(fp);
  Object.assign(CROWD,{im,seats,mat,fl,fa,fgeo,fm}); }
const glowTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'); const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,248,230,1)'); gr.addColorStop(0.2,'rgba(255,220,160,0.8)'); gr.addColorStop(1,'rgba(255,170,80,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const FLOOD=[];
for(const [x,z] of [[-28,-26],[50,-28],[128,-26],[-28,26],[50,28],[128,26]]){ const grp=new THREE.Group(); grp.position.set(x,0,z); scene.add(grp);
  for(let i=0;i<12;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xfff0d8,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
    s.position.set((i%4-1.5)*1.6,30+Math.floor(i/4)*1.6,0); s.scale.setScalar(4.5); grp.add(s); FLOOD.push(s); } }

// ---------------------------------------------------------------- runners
const R=SLD.createRig(scene); const P0=R.P0;
const vestTex=(col,txt)=>{ const c=document.createElement('canvas'); c.width=1024; c.height=512; const g=c.getContext('2d'); g.fillStyle=col; g.fillRect(0,0,1024,512);
  if(txt){ g.fillStyle='#f4efe4'; g.fillRect(150,150,212,170); g.fillRect(662,150,212,170); g.fillStyle='#1a1208'; g.textAlign='center'; g.textBaseline='middle'; g.font='bold 96px sans-serif'; for(const cx of [256,768]) g.fillText(txt,cx,238); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; return t; };
const RUN=TL.runners.map((r,i)=>{ const bolt=!!r.bolt;
  const fig=R.makeFig(PAL.CREAM,'r'+i,{rim:bolt?0.3:0.22,lift:bolt?0.06:0.05});
  const t=vestTex(bolt?'#e2b33c':['#3a4458','#5a2c2c','#2c4a3a','#444','#3a4458','#5a4a2c','#2c3a5a','#4a2c4a'][i],bolt?'BOLT':null);
  const vest=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,24,1,true),SLD.rimify(new THREE.MeshStandardMaterial({map:t,roughness:0.6,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:bolt?0.35:0.1}),0xffd8b0,0.2,'vest'+i));
  vest.castShadow=true; scene.add(vest);
  // speed: d(u) = vmax (u - tau (1 - e^(-u/tau))), u = time since his reaction; vmax set so he reaches 100 m at his time
  const tau=1.3, T=r.time-r.react, vmax=100/(T-tau*(1-Math.exp(-T/tau)));
  // gait phase: steps lengthen from 0.9 m out of the blocks to his full step by 30 m
  const tab=[0]; for(let k=1;k<=1400;k++){ const x=k*0.1, sl=lerp(0.95,r.step,sstep(0,30,x)); tab.push(tab[k-1]+0.1*Math.PI/sl); }
  return {...r,bolt,fig,vest,tau,T,vmax,tab,z:laneZ(r.lane)}; });
const BOLT=RUN.find(r=>r.bolt);
function distOf(r,t){ const u=t-TL.gun-r.react; if(u<=0) return 0; if(u<=r.T) return r.vmax*(u-r.tau*(1-Math.exp(-u/r.tau)));
  const vf=r.vmax*(1-Math.exp(-r.T/r.tau)), b=u-r.T, dec=2.2, tb=Math.min(b,vf/dec*0.75); return 100+vf*tb-0.5*dec*tb*tb+(b-tb)*(vf-dec*tb)*0.6; }
function speedOf(r,t){ return (distOf(r,t+0.01)-distOf(r,t-0.01))/0.02; }
const phaseOf=(r,d)=>{ const k=Math.min(r.tab.length-2,Math.floor(d*10)), f=d*10-k; return lerp(r.tab[k],r.tab[k+1],f); };
// the set position: hips up, hands on the line, front knee under the chest
const SET={...P0,p:1.75,tilt:0.3,aL:0.85,kL:0.95,aR:0.1,kR:0.9,sL:0.3,sR:0.3,eL:0,eR:0,dy:0.0};
const RUNP=(lean)=>({...P0,p:lean,tilt:-lean*0.55,aL:0.3,aR:0.3,kL:0.35,kR:0.35,sL:0.0,sR:0.0,eL:1.35,eR:1.35,dy:-0.02});
function poseRunner(r,t){ const u=t-TL.gun-r.react, d=distOf(r,t), sp=speedOf(r,t);
  const root=V(-0.62+d,0,r.z), yaw=0;
  const set={...SET}; { const J=R.skel(SET,root,yaw); const hx=-0.06; set.tL=V(hx,0.03,r.z+0.17); set.tR=V(hx,0.03,r.z-0.17); set.wL=1; set.wR=1; set.pL=V(0.3,0,1); set.pR=V(0.3,0,-1); }
  if(u<=0) return R.skel(set,root,yaw);
  const amp=Math.min(1,sp/6)*sstep(0,0.25,u), ph=phaseOf(r,d);
  const lean=lerp(0.95,0.2,sstep(0,32,d))+0.15*(1-Math.min(1,sp/4))*(d>100?0:1);
  const run=R.gait(RUNP(d>100?lerp(0.2,0.1,sstep(100,112,d)):lean),ph,amp,0.78,1.65,1.05);
  const P=R.blend(set,run,sstep(0,0.32,u));
  root.y=0.07*Math.abs(Math.cos(ph))*amp; root.x+=0.95*sstep(0,0.32,u)*0;
  return R.skel(P,root,yaw); }
function poseVest(v,J){ const a=J.hip.clone().lerp(J.neck,0.06), b=J.neck.clone().lerp(J.hip,0.12), d=b.clone().sub(a); v.position.copy(a).add(b).multiplyScalar(0.5);
  v.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize()); v.rotateY(Math.PI*0.5); v.scale.set(0.17,d.length()*1.08,0.17); }

// ---------------------------------------------------------------- the ten years: lane 4 runs on behind the start line into the dark.
// One small lamp per year, a runner under each: a boy in 1999, growing, running, bent double, down on the track (2004), in the blocks
const gradTex=(()=>{ const c=document.createElement('canvas'); c.width=4; c.height=128; const g=c.getContext('2d'); const gr=g.createLinearGradient(0,0,0,128);
  gr.addColorStop(0,'rgba(255,214,150,0.9)'); gr.addColorStop(1,'rgba(255,190,110,0.0)'); g.fillStyle=gr; g.fillRect(0,0,4,128); return new THREE.CanvasTexture(c); })();
const poolTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); const gr=g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,'rgba(255,210,140,0.85)'); gr.addColorStop(0.5,'rgba(255,180,100,0.28)'); gr.addColorStop(1,'rgba(255,160,80,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); })();
const yearTex=y=>{ const c=document.createElement('canvas'); c.width=512; c.height=192; const g=c.getContext('2d'); g.fillStyle='rgba(240,196,120,0.95)'; g.font='800 150px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(y),256,100);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; };
const ROLE=['jog','jog','run','run','run','run','run','run','run','run'];   // the same runner every year, growing steadily: a boy jogging in 1999 to a man flying in 2008   // 1999 a boy jogging alone ... 2004 down on the track ... 2008 flying
const YEARS=[]; for(let k=1;k<=TL.years;k++){ const x=-22-k*YEAR_GAP, year=2009-k, idx=year-1999;
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.MeshBasicMaterial({map:poolTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));
  pool.rotation.x=-Math.PI/2; pool.position.set(x,0.02,BZ); scene.add(pool);
  const cone=new THREE.Mesh(new THREE.CylinderGeometry(0.08,2.3,4.4,32,1,true),new THREE.MeshBasicMaterial({map:gradTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,side:THREE.DoubleSide,fog:false}));
  cone.position.set(x,2.2,BZ); scene.add(cone);
  const lamp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffd59a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})); lamp.position.set(x,4.45,BZ); lamp.scale.setScalar(0.7); scene.add(lamp);
  const grp=new THREE.Group(); grp.position.set(x+3.4,0.03,BZ); grp.rotation.y=-Math.PI/2; scene.add(grp);
  const yt=new THREE.Mesh(new THREE.PlaneGeometry(3.0,1.15),new THREE.MeshBasicMaterial({map:yearTex(year),transparent:true,depthWrite:false,opacity:0})); yt.rotation.x=-Math.PI/2; grp.add(yt);
  const fig=R.makeFig(PAL.CREAM,'y'+k,{rim:0.35,lift:0.2}); fig.setAlpha(0.001);
  let vest=null; if(idx>=6){ const t=vestTex(idx>=8?'#e2b33c':'#3a4458',null); vest=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,24,1,true),new THREE.MeshStandardMaterial({map:t,roughness:0.6,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.25,transparent:true,opacity:0})); scene.add(vest); }
  YEARS.push({x,year,idx,role:ROLE[idx],scale:lerp(0.66,1.0,Math.pow(idx/10,0.85)),glow:lerp(0.45,1.0,idx/9),pool,cone,lamp,yt,fig,vest,k}); lamp.scale.setScalar(lerp(0.5,0.85,idx/9)); }
function yearPose(y,t){ const ph=t*lerp(6.0,10.0,y.idx/9)+y.k*1.7, root=V(y.x,0,BZ);
  if(y.role==='jog'){ const P=R.gait(RUNP(0.12),ph,0.6,0.78,1.65,1.05); root.y=0.04*Math.abs(Math.cos(ph)); return R.skel(P,root,0); }
  if(y.role==='run'){ const P=R.gait(RUNP(0.22),ph,1,0.78,1.65,1.05); root.y=0.07*Math.abs(Math.cos(ph)); return R.skel(P,root,0); }
  if(y.role==='knees'){ const breath=0.04*Math.sin(t*5+y.k); const P={...P0,p:0.95+breath,tilt:0.35,aL:0.35,aR:0.25,kL:0.45,kR:0.4,sL:0.3,sR:0.3,eL:0.2,eR:0.2,dy:-0.02};
    const J=R.skel(P,root,0); return R.skel({...P,tL:J.kL.clone().add(V(0.06,0.04,0)),tR:J.kR.clone().add(V(0.06,0.04,0)),wL:1,wR:1,pL:V(-0.3,0,1),pR:V(-0.3,0,-1)},root,0); }
  if(y.role==='down'){ return R.skel(R.handsOnKnees({...R.POSES.sit,tilt:0.55,hy:0},root,0,1),root,0); }
  // blocks: set, burst out a few strides, back to the blocks
  const c=(t*0.9+0.3)%1; const set={...SET,tL:V(y.x+0.56,0.03,BZ+0.17),tR:V(y.x+0.56,0.03,BZ-0.17),wL:1,wR:1,pL:V(0.3,0,1),pR:V(0.3,0,-1)};
  const go=sstep(0.45,0.6,c)*(1-sstep(0.9,1.0,c)); const run=R.gait(RUNP(0.7),ph*1.3,1,0.78,1.65,1.05); return R.skel(R.blend(set,run,go),root.clone().add(V(1.2*go,0,0)),0); }

// ---------------------------------------------------------------- race time (the clock): faster than life, then slow through the finish
const RT=[]; { const [r0,r1,lo]=TL.slow; let rt=0; const dt=1/600; for(let t=0;t<=DUR+0.01;t+=dt){ RT.push(rt); if(t>=TL.gun){ const rate=rt<r0?TL.rate:lerp(TL.rate,lo,Math.min(1,(rt-r0)/(r1-r0))); rt+=rate*dt; } } }
const raceT=t=>{ if(t>=TL.back[0]) return -0.2; const i=Math.min(RT.length-2,Math.floor(t*600)); return lerp(RT[i],RT[i+1],t*600-i); };   // after 'back' the race is reset: he is in the blocks again
const vt=t=>TL.gun+raceT(t);   // the runners' own clock (gun at TL.gun)

// ---------------------------------------------------------------- cameras (hard cuts at TL.shots)
const shotOf=t=>{ let i=0; for(let k=0;k<TL.shots.length;k++) if(t>=TL.shots[k]) i=k; return i; };
const END={p:V(4.4,1.5,BZ+4.8),l:V(0.25,1.2,BZ)};   // 2009: in the light, the stadium around him
function camAt(t){ const v=vt(t), bx=distOf(BOLT,v)-0.62, sh=shotOf(t); let p,l,fov=38;
  if(sh===0){ const u=sm5(sstep(TL.gun+0.2,TL.shots[1],t)); const ahead=lerp(3.4,6.0,u);
    p=V(Math.max(bx+ahead,3.4),lerp(0.55,1.15,u),BZ+lerp(1.9,4.2,u)); l=V(bx+lerp(0.4,0.2,u),lerp(0.55,0.95,u),BZ+lerp(0.0,0.6,u)); fov=lerp(40,36,u); }
  else if(sh===1){ p=V(bx+2.4,1.9,10.5); l=V(bx+1.2,1.0,BZ-0.5); fov=30; }
  else if(sh===2){ const u=sstep(TL.shots[2],TL.shots[3],t); p=V(bx+lerp(9,5,u),lerp(10,7,u),BZ+lerp(8,5,u)); l=V(bx+0.5,0.6,BZ); fov=34; }
  else if(sh===3){ const lx=Math.min(bx+0.3,102.2); p=V(104,1.05,BZ+2.3); l=V(lx,1.05,BZ+0.2); fov=lerp(32,40,sstep(TL.shots[3],8.2,t)); }
  else { // the years: a low flight forward down the dark lane from behind 1999, faster as the years go, landing where the reel began
    const u=Math.pow(sstep(TL.fly[0],TL.fly[1],t),1.25), x0=-22-(TL.years+1.2)*YEAR_GAP, x1=-46;
    p=V(lerp(x0,x1,u),1.75,BZ+2.4); l=V(p.x+14,0.9,BZ+0.3);
    const e=sm5(sstep(TL.fly[1]-0.3,TL.fly[1]+1.1,t)); const e2=sm5(sstep(TL.fly[1]-0.4,TL.fly[1]+0.45,t)); p.lerp(END.p,e); l.lerp(END.l,e2); fov=lerp(36,38,e); }
  if(cam.fov!==fov){ cam.fov=fov; cam.updateProjectionMatrix(); }
  cam.position.copy(p); cam.lookAt(l); }

// ---------------------------------------------------------------- per frame
const LAMP=S.LAMP, LAMP_T=S.LAMP_T, LH=LAMP.y;
let LAST={};
function setT(t){ const v=vt(t);
  const J={}; RUN.forEach(r=>{ const j=(r.bolt&&t>=TL.back[0])?R.skel({...P0,p:0.02,tilt:-0.05,sL:0.12,sR:-0.08,eL:0.25,eR:0.2},V(0.28,0,BZ),0):poseRunner(r,v); R.poseFig(r.fig,j); poseVest(r.vest,j); J[r.lane]=j; });
  const bx=distOf(BOLT,v)-0.62;
  // the beam rides above him; it goes out after the finish and comes back on him in the blocks at the end
  const lit=(1-sstep(TL.dark[0],TL.dark[1],t))+sstep(TL.back[0]+0.1,TL.back[1],t);
  const lx=bx+0.9; LAMP.set(lx,LH,BZ+1.2); LAMP_T.set(lx,0,BZ); beamMesh.position.copy(LAMP); S.spot.position.copy(LAMP); S.spot.target.position.copy(LAMP_T); S.spot.target.updateMatrixWorld();
  // the crowd: rim-lit shapes in the dark; camera flashes through the race, a storm at the finish; gone with the light
  const end=sstep(TL.back[0]+0.2,TL.back[1]+0.4,t), crowdA=Math.min(1,1-sstep(TL.dark[0]-0.2,TL.dark[1],t)+end); CROWD.im.visible=crowdA>0.02; CROWD.mat.opacity=crowdA;
  { const fin=9.58, rt=raceT(t), storm=sstep(fin-0.5,fin,rt)*(1-sstep(TL.dark[0]-0.3,TL.dark[0],t)), race=0.3*sstep(0,0.6,rt)*(rt>0?1:0)+0.45*end;
    CROWD.fl.forEach((sd,i)=>{ const ph=((t*(0.7+storm*2.4)+sd.r*17.3)%1); CROWD.fa[i]=crowdA*(race+storm)*(ph<0.08?Math.sin(Math.PI*ph/0.08):0)*0.3; }); CROWD.fgeo.attributes.a.needsUpdate=true; }
  FLOOD.forEach(s=>s.material.opacity=0.35*crowdA);
  // other runners only exist in the race (and in the opening blocks); in the years and at the loop it is just him
  RUN.forEach(r=>{ const a=r.bolt?1:(t<TL.dark[1]?1:0); r.fig.setAlpha(Math.max(0.001,a)); r.vest.visible=a>0.01; });
  // the years
  const fly=sstep(TL.fly[0]-0.3,TL.fly[0]+0.2,t)*(1-sstep(TL.back[0],TL.back[1],t));
  YEARS.forEach(y=>{ const a=fly; y.pool.material.opacity=0.9*a*y.glow; y.cone.material.opacity=0.05*a*y.glow; y.lamp.material.opacity=a*y.glow; y.yt.material.opacity=0.9*a; y.fig.setAlpha(Math.max(0.001,0.92*a));
    const j=yearPose(y,t); // scale the boy: shrink about his feet
    for(const kk in j){ if(j[kk] instanceof THREE.Vector3&&kk!=='fwd'){ j[kk].sub(V(y.x,0,BZ)).multiplyScalar(y.scale).add(V(y.x,0,BZ)); } }
    R.poseFig(y.fig,j); if(y.vest){ poseVest(y.vest,j); y.vest.scale.x*=y.scale; y.vest.scale.z*=y.scale; y.vest.material.opacity=0.92*a; y.vest.visible=a>0.01; } const sc=y.scale; y.fig.bones.forEach(m=>{ m.scale.x*=sc; m.scale.z*=sc; }); y.fig.joints.forEach(m=>m.scale.multiplyScalar(sc)); y.fig.head.scale.multiplyScalar(sc); y.fig.head.scale.multiplyScalar(lerp(1.15,1,(sc-0.62)/0.38)); });
  camAt(t); S.tick(t,0.0); S.spot.intensity=S.SPOT_I*lit; S.beamU.uI.value=lit; S.moteU.uOp.value=lit;
  LAST={J}; return {J}; }

const acc=document.createElement('canvas'); acc.width=W; acc.height=H; const actx=acc.getContext('2d');
window.renderAt=function(t,Ksub=3){ const K=Math.max(Ksub,4); const sh=shotOf(t), t0=TL.shots[sh], t1=sh+1<TL.shots.length?TL.shots[sh+1]:DUR;
  actx.globalAlpha=1; actx.clearRect(0,0,W,H);
  for(let k=0;k<K;k++){ const tt=clamp(t+(k/(K-1)-0.5)/60,t0,t1-1e-4); setT(tt); S.renderer.shadowMap.needsUpdate=true; S.composer.render(); actx.globalAlpha=1/(k+1); actx.drawImage(S.renderer.domElement,0,0); }
  return acc.toDataURL('image/jpeg',0.95); };
const proj=v=>{ const p=v.clone().project(cam); return [p.x*0.5+0.5,0.5-p.y*0.5,(p.z<1&&Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1)?1:0]; };
window.metaAt=function(t){ const s=setT(t); cam.updateMatrixWorld(); let year=null; for(const y of [...YEARS].sort((p,q)=>p.x-q.x)) if(y.x>cam.position.x+1){ year=y.year; break; }   // the lamp he is at (or coming up to)
  if(t>=TL.back[1]+0.1) year=2009;
  return {t,shot:shotOf(t),rt:raceT(t),bolt:proj(s.J[4].head.clone().add(V(0,0.42,0))),year}; };
window.events={...TL};
window.ready=true;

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

const S=SLD.createStage({W,H,lamp:V(-1.0,11,1.5),lampTarget:V(-1.0,0,-3.8),cone:0.5,spot:160,beam:0.05,motes:6000,moteSpan:20,moteCx:-1,fov:38});
const {scene,cam}=S; cam.near=1.0; cam.far=90; cam.updateProjectionMatrix(); S.scene.fog.density=0.02;
S.spot.shadow.camera.far=24; S.spot.shadow.camera.updateProjectionMatrix();
scene.add(new THREE.HemisphereLight(0x2c3548,0x120d08,0.35));
// a second gold light that comes up on the pro's lane at the reveal
const proSpot=new THREE.SpotLight(PAL.GOLD,0,0,0.62,0.8,1.2); proSpot.position.set(6.6,12,1.4); proSpot.target.position.set(5.6,0,-0.6); proSpot.castShadow=true; proSpot.shadow.mapSize.set(1024,1024); scene.add(proSpot,proSpot.target);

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
const LANES={ P:{x:0,z:BASE+5.79+0.25},             // the free-throw line: 1 point
              D:{x:-3.6,z:RZ+3.4},                    // mid-range: 2 points
              C:{x:6.1,z:RZ+6.1} };                   // the right wing at 45 degrees, 8.6 m out: well beyond the arc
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
const theHoop=hoop(); const hoops={D:theHoop,P:theHoop,C:theHoop};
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
// strands of string lights overhead. A practice gym at first (only a few lit); over the twenty years the banks switch on, one after another.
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
  banks.forEach(([a,b],j)=>{ const pts=[]; for(let x=a+1.25;x<b;x+=2.5) pts.push(V(x,7.4,-19.6)); ARENA.push({obj:lightPts(pts,1.9),on:j<2?null:TL.years[0]+0.15+j*0.12,lo:0.0}); });
  // string lights: sagging strands across the roof; two lit from the start, the rest switch on through the twenty years
  const strands=[]; for(let j=0;j<8;j++){ const z=-17+j*2.6, y=9.4-0.15*j, sag=1.2+0.2*(j%3); const pts=[];
    for(let i=0;i<=90;i++){ const u=i/90, x=-22+44*u; pts.push(V(x,y-sag*4*u*(1-u)+0.15*Math.sin(u*40+j),z+1.2*Math.sin(u*Math.PI*2+j))); } strands.push(pts); }
  const order=[0,1,5,3,7,2,6,4];
  strands.forEach((pts,j)=>{ const r=order.indexOf(j); ARENA.push({obj:lightPts(pts,0.5),on:r<2?null:TL.years[0]+(r-2)*(TL.years[1]-0.3-TL.years[0])/6,lo:0.0}); }); }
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
  const [y0,y1]=TL.years; seats.forEach(sd=>{ const centre=sd.si===0?0:0.35, out=Math.min(1,Math.abs(sd.u)/24)*0.4, up=(sd.v+6)/12*0.25;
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
  seats.forEach((sd,i)=>{ const a=sd.on<0?1:sstep(sd.on,sd.on+0.25,t); const bob=a>0.99&&t>TL.years[1]?0.06*Math.max(0,Math.sin(t*9+sd.r*40)):0;
    M.makeScale(a,a,a); M.setPosition(sd.p.x,sd.p.y+bob-(1-a)*0.3,sd.p.z); im.setMatrixAt(i,M); }); im.instanceMatrix.needsUpdate=true;
  const {fl,fa,fgeo}=CROWD[1]; const on=sstep(TL.reveal1+0.6,TL.reveal1+1.4,t)*(1-sstep(TL.card+0.3,TL.card+1.2,t));
  fl.forEach((sd,i)=>{ const ph=((t*0.9+sd.r*13.7)%1); fa[i]=on*(ph<0.12?Math.sin(Math.PI*ph/0.12):0)*0.35; }); fgeo.attributes.a.needsUpdate=true; };
// the big stage: a warm wash over the whole court that comes up with the lights
const wash=new THREE.SpotLight(0xffb870,0,0,0.9,0.9,1.4); wash.position.set(1,16,4); wash.target.position.set(1,0,-4); scene.add(wash,wash.target);
const arenaAt=t=>{ ARENA.forEach(o=>{ const on=o.on===null?1:sstep(o.on,o.on+0.12,t); o.obj.material.opacity=0.85*(o.lo+(1-o.lo)*on)*(o.on===null?0.75+0.25*sstep(TL.years[0],TL.years[1],t):1); });
  wash.intensity=90*sstep(TL.years[0],TL.reveal1+0.3,t); const e=sstep(TL.years[0],TL.reveal1+0.3,t); STANDS.forEach(m=>m.material.emissiveIntensity=0.3+0.5*e); };

// ---------------------------------------------------------------- figures (C wears a red jersey with 30)
const R=SLD.createRig(scene); const P0=R.P0;
const fig={D:R.makeFig(PAL.CREAM,'d',{rim:0.2,lift:0.04}),P:R.makeFig(PAL.CREAM,'p',{rim:0.2,lift:0.04}),C:R.makeFig(PAL.CREAM,'c',{rim:0.3,lift:0.1})};
const jersey=(()=>{ const c=document.createElement('canvas'); c.width=1024; c.height=512; const g=c.getContext('2d'); g.fillStyle='#a8222a'; g.fillRect(0,0,1024,512);
  // CURRY over a big 30, printed four times round the shirt so whichever side faces the camera shows it centred
  g.fillStyle='#f4e8d0'; g.textAlign='center'; g.textBaseline='middle';
  for(const cx of [256,768]){ g.font='bold 58px sans-serif'; g.fillText('CURRY',cx,100); g.font='bold 270px sans-serif'; g.fillText('30',cx,318); }   // one on the back, one on the front
  g.fillStyle='#f4e8d0'; g.fillRect(0,0,1024,10); g.fillRect(0,502,1024,10);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.offset.x=-0.06;   // centre the print on his back
  const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,24,1,true),SLD.rimify(new THREE.MeshStandardMaterial({map:t,roughness:0.6,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.45}),0xffd8b0,0.2,'jersey'));
  m.castShadow=true; scene.add(m); return m; })();
function poseJersey(J){ const a=J.hip.clone().lerp(J.neck,0.06), b=J.neck.clone().lerp(J.hip,0.12), d=b.clone().sub(a); jersey.position.copy(a).add(b).multiplyScalar(0.5);
  jersey.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize()); jersey.rotateY(Math.PI*0.5); jersey.scale.set(0.17,d.length()*1.08,0.17); }

// ---------------------------------------------------------------- shots: [lane, release time, error at the rim (m, - short / + long)]
const SHOTS=[];
SHOTS.push(['P',TL.perfRelease,0]);
TL.doerErr.forEach((e,i)=>SHOTS.push(['D',TL.doer0+i*TL.doerGap,e]));
const PRO=[]; { let t=TL.pro0, gap=0.3, k=0; while(t<TL.pro1){ PRO.push(t); SHOTS.push(['C',t,(k%31===17)?0.3:0]); t+=gap; gap=Math.max(0.012,gap*0.82); k++; } }   // starts quick and becomes a stream (about 200 shots)
window.SHOTS=SHOTS;
const releaseOf=(k,t)=>{ const L=LANES[k]; return V(L.x,2.45,L.z).addScaledVector(L.dir,0.18); };   // just above and in front of the head at release
const flightOf=k=>k==='C'?1.05:0.82;
// position of shot i at time t (null = not in the air or on the floor yet)
const FWD3=V(0,0,-1);
function ballAt(i,t){ const [k,tr,err]=SHOTS[i], L=LANES[k], R0=releaseOf(k), T=rimOf(k).addScaledVector(L.dir,err), tf=flightOf(k), a=t-tr;
  if(a<0) return null;
  if(a<tf){ const u=a/tf, apex=1.25+0.12*R0.distanceTo(T); return R0.clone().lerp(T,u).add(V(0,apex*4*u*(1-u),0)); }
  // after the rim: makes drop through the net; short ones bounce off the front of the rim back toward the shooter; long ones off the backboard
  const b=a-tf; let p=T.clone(), v;
  const side=((i*7)%5-2)*0.12, d=L.dir, pr=V(-d.z,0,d.x);
  if(k==='C'&&Math.abs(err)<0.05){ const a=i*2.399, sp=1.2+1.6*((i*0.618)%1); v=V(Math.cos(a)*sp,-1.0,Math.sin(a)*sp); }   // his makes scatter off the floor in every direction (balls don't collide, so a straight drop stacked them into a tower)
  else if(Math.abs(err)<0.05) v=pr.clone().multiplyScalar(side).addScaledVector(d,-0.25).setY(-1.2); else if(err<0) v=pr.clone().multiplyScalar(0.4*Math.sign(side+0.01)).addScaledVector(d,-1.6).setY(1.6); else v=pr.clone().multiplyScalar(-0.5*Math.sign(side+0.01)).addScaledVector(d,err>0.3?-2.2:-1.1).setY(1.0);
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
// the calculation: six candidate trajectories flicker in turn while he aims (each aim brings up a new pair); the perfect one settles in last
const AIMS=[[0.7,1.6],[2.0,2.9],[3.3,4.2]];   // he raises the ball to eye level and sights; between aims it comes back to his chest
const CAND=[[-0.55,-0.35],[0.45,0.5],[-0.25,0.25],[0.3,-0.2],[-0.12,0.1],[0,0]];   // [error at the rim, extra apex]
const NARC=60;
const ARCS=CAND.map(([err,ap],j)=>{ const pts=[]; const R0=releaseOf('P'), T=rimOf('P').addScaledVector(LANES.P.dir,err);
  for(let k=0;k<=NARC;k++){ const u=k/NARC; pts.push(R0.clone().lerp(T,u).add(V(0,(1.25+0.12*R0.distanceTo(T)+ap)*4*u*(1-u),0))); }
  const g=new THREE.BufferGeometry().setFromPoints(pts); const m=new THREE.Points(g,new THREE.PointsMaterial({color:j===5?0xffd98a:PAL.GOLD,size:j===5?0.1:0.075,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(m); S.NOREFL.push(m); return m; });
const aimAt=t=>AIMS.reduce((a,[s0,s1])=>Math.max(a,sstep(s0,s0+0.3,t)*(1-sstep(s1-0.3,s1,t))),0);

// ---------------------------------------------------------------- poses
function shootPose(s){ // s = time relative to the release
  const dip=sstep(-0.42,-0.2,s)*(1-sstep(-0.2,-0.02,s)), up=sstep(-0.2,0.0,s)*(1-sstep(0.25,0.5,s));
  return {...P0,p:0.05+0.12*dip,tilt:-0.25*up,aL:0.25*dip,aR:0.2*dip,kL:0.6*dip+0.04,kR:0.55*dip+0.04,dy:-0.12*dip,
    sL:lerp(0.95,2.85,up),sR:lerp(0.9,2.75,up),eL:lerp(1.75,0.35,up),eR:lerp(1.75,0.25,up)}; }
const hold={...P0,p:0.06,tilt:0.1,sL:0.95,sR:0.9,eL:1.75,eR:1.75};
const lastShot=(k,t)=>{ let best=null; for(const s of SHOTS) if(s[0]===k){ if(best===null||Math.abs(t-s[1])<Math.abs(t-best)) best=s[1]; } return best; };
function poseOf(k,t){
  if(k==='P'){ if(t<TL.perfRelease-0.45){ const a=aimAt(t), th=Math.sin(t*1.3);   // ball at the chest, then raised in both hands to sight the hoop
      return {...hold,p:0.06-0.04*a,tilt:lerp(0.15+0.12*th,-0.35,a),hy:lerp(0.15*Math.sin(t*0.7),0.06*Math.sin(t*5),a),sL:lerp(0.95,1.85,a),sR:lerp(0.9,1.8,a),eL:lerp(1.75,1.45,a),eR:lerp(1.75,1.45,a),kL:0.08+0.08*a,kR:0.08+0.08*a}; }
    return shootPose(t-TL.perfRelease); }
  if(k==='D'){ const tr=lastShot('D',t); if(t>TL.doer0+TL.doerErr.length*TL.doerGap) { const s=t-tr; return s<0.5?shootPose(s):{...hold}; } return shootPose(t-tr); }
  if(t<TL.pro0-0.45) return {...hold};
  if(t>TL.pro1+0.3) return shootPose(Math.min(t-PRO[PRO.length-1],0.4));
  const tr=lastShot('C',t), gap=(PRO[1]-PRO[0]); const fast=sstep(TL.pro0+0.8,TL.pro0+1.8,t);   // once it's a blur, he just keeps his arms up and flicks
  const base=shootPose(t-tr); const blur={...shootPose(0.02),sL:2.75+0.12*Math.sin(t*60),sR:2.65+0.12*Math.sin(t*60+1),eL:0.4+0.2*Math.sin(t*60),eR:0.35+0.2*Math.sin(t*60+1),kL:0.2+0.12*Math.sin(t*30),kR:0.2+0.12*Math.sin(t*30)};
  return R.blend(base,blur,fast); }
const jumpOf=(k,t)=>{ const tr=lastShot(k,t); if(tr===null) return 0; const s=t-tr; if(k==='C'&&t>TL.pro0+1.8&&t<TL.pro1) return 0.05; return 0.22*Math.max(0,Math.sin(Math.PI*clamp((s+0.15)/0.45))); };

function camAt(t){   // behind the two near the hoop; pull back to the whole half court; then in behind #30 on his diagonal
  const near={p:V(-1.8,5.2,10.2),l:V(-1.7,1.7,-4.6)}, far={p:V(2.3,16.5,24.5),l:V(2.2,0.2,-3.0)};
  const C=LANES.C, back=C.dir.clone().negate(), close={p:V(C.x,0,C.z).addScaledVector(back,6.8).setY(3.6), l:V(C.x,0,C.z).addScaledVector(C.dir,4.6).setY(2.4)};
  // the hook: tight on the rim as the doer's first ball clanks off it, then a fast pull back to both players; the two-shot keeps creeping in
  const creep=sstep(TL.hookPull[1],TL.reveal0,t); near.p.add(V(0.5*creep,-0.5*creep,-1.4*creep));
  const rim={p:V(-2.3,3.1,RZ+3.7),l:V(-0.3,3.15,RZ)}, h=sm5(sstep(TL.hookPull[0],TL.hookPull[1],t)), push=0.35*sstep(0,TL.hookPull[0],t);
  rim.p.lerp(rim.l,0.0+push*0.25); near.p.copy(rim.p.clone().lerp(near.p,h)); near.l.copy(rim.l.clone().lerp(near.l,h));
  const u=sm5(sstep(TL.reveal0,TL.reveal1,t)); const p=near.p.clone().lerp(far.p,u), l=near.l.clone().lerp(far.l,u);
  const u2=sm5(sstep(TL.reveal1+1.0,TL.reveal1+2.3,t)); p.lerp(close.p,u2); l.lerp(close.l,u2);
  p.x+=0.12*Math.sin(t*0.25); cam.position.copy(p); cam.lookAt(l); }

let LAST={};
function setT(t){
  const J={};
  for(const k of ['D','P','C']){ const L=LANES[k]; const root=V(L.x,jumpOf(k,t),L.z); let P=poseOf(k,t); J[k]=R.skel(P,root,L.yaw); R.poseFig(fig[k],J[k]); }
  poseJersey(J.C);
  const showC=sstep(TL.reveal0+0.3,TL.reveal0+0.8,t); fig.C.setAlpha(Math.max(0.001,showC)); jersey.visible=showC>0.02; jersey.material.opacity=1;
  proSpot.intensity=300*sstep(TL.reveal0+0.2,TL.reveal1,t);
  // balls: in hand before release, flying, then on the floor
  let n=0; const handBall=(k,Jk)=>Jk.hL.clone().lerp(Jk.hR,0.5).add(V(0,0.06,0)).addScaledVector(LANES[k].dir,0.08);
  for(let i=0;i<SHOTS.length;i++){ const [k,tr]=SHOTS[i]; let p=ballAt(i,t);
    if(!p){ const prev=SHOTS.filter(s=>s[0]===k&&s[1]<tr).pop(); const inHand=k==='P'?true:(prev?t>prev[1]+0.05:t>(k==='C'?TL.pro0-1.0:0)); if(!inHand||(k==='C'&&showC<0.05)) continue; p=handBall(k,J[k]); }
    const age=t-tr, life=flightOf('C')+1.3, fade=k==='C'?1-sstep(life-0.35,life,age):1; if(fade<=0.01) continue;   // his balls bounce away and shrink out of sight
    Q.setFromAxisAngle(V(0,0,1),-age*9); M4.compose(p,Q,V(fade,fade,fade)); balls.setMatrixAt(n++,M4); }
  for(;n<balls.count;n++){ M4.makeScale(0,0,0); balls.setMatrixAt(n,M4); } balls.instanceMatrix.needsUpdate=true;
  // nets swish when a make drops through
  for(const k of ['D']){ let sw=0; for(let i=0;i<SHOTS.length;i++){ const s=SHOTS[i]; if(Math.abs(s[2])>=0.05) continue; const b=t-s[1]-flightOf(s[0]); if(b>0&&b<0.4) sw=Math.max(sw,Math.sin(Math.PI*b/0.4)); }
    theHoop.userData.net.scale.set(1+0.15*sw,1+0.25*sw,1+0.15*sw); }
  // calculating arcs: flicker through the options while he thinks, gone once he shoots
  { const aim=aimAt(t), w=AIMS.findIndex(([s0,s1])=>t>=s0&&t<=s1);   // the pair for the current aim flickers; the last aim brings in the perfect arc
    ARCS.forEach((m,j)=>{ let o=0;
      if(j<5){ const pair=w<0?-1:[[0,1],[2,3],[4,2]][w]; if(pair!==-1&&pair.includes(j)){ const on=0.5+0.5*Math.sin(t*7.0+j*2.1); o=0.65*aim*on*on; } }
      else o=0.95*sstep(AIMS[2][0]+0.4,AIMS[2][1],t)*(1-sstep(TL.perfRelease+0.2,TL.perfRelease+0.6,t));
      m.material.opacity=o; }); }
  arenaAt(t); crowdAt(t); camAt(t); S.tick(t,0.0);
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

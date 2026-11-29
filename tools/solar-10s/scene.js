import * as T from 'three';
// Solar 10 s: two 10-second single-shot solar system clips, each copying one of Teja's ref reels' camera moves.
//   ?clip=A  low grazing shot across a glowing dust disc, Sun cut by the left edge, planets in a receding row with
//            long shadows on the dust, slow push-in and drift (ref "Galaxy Prompts / NNbanana")
//   ?clip=B  three-quarter top-down view over the whole system with the Milky Way behind, one continuous push-in
//            toward the Sun that brings Earth up huge in the foreground (ref "Zoom out far enough ...")
// Stylised map: Y up, orbits in the XZ plane, Sun radius 2.2 at the origin, sizes and distances compressed.
const params = new URLSearchParams(location.search), CLIP0 = params.get('clip') || 'B', ORB = CLIP0 === 'O', CLIP = ORB ? 'R1' : CLIP0, R1 = CLIP === 'R1', DISC = CLIP !== 'B';
// clip O ("Orbits", 11 s): the R1 layout, but everything visibly moves: planets travel round the Sun (Kepler speeds), spin on their axes,
// the dust and rocks stream along their orbits; the camera pushes in on a slow arc; a cinematic finish (lens streak, flare ghosts, foreground blur).
const SPD = ORB ? 3.2 : 1;   // speed-up for the dust, streaks and debris
const W = +(params.get('w') || 1080), H = Math.round(W * 16 / 9), DUR = ORB ? 11 : 10;
const film = document.querySelector('#film'), out = document.querySelector('#out'), ctx = out.getContext('2d');
const renderer = new T.WebGLRenderer({ canvas: film, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = T.SRGBColorSpace; renderer.autoClear = false;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s); };
const mix = (a, b, s) => a + (b - a) * s;
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const RAD = Math.PI / 180;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0; for (let k = 0; k < 6; k++) u += rnd(); return u - 3; };
const A = '../school-lie/assets/';

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(R1 ? 40 : CLIP === 'A' ? 42 : 50, 9 / 16, 0.03, 4e5);
const U = { uH: { value: H }, uTime: { value: 0 }, uSunPos: { value: V3() } };
const tex = url => new Promise(res => new T.TextureLoader().load(url, t => { t.colorSpace = T.NoColorSpace; t.anisotropy = 8; res(t); }));
const NOISE = `vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return -1.+2.*fract(sin(p)*43758.5453); }
  float n3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
    return mix(mix(mix(dot(h3(i),f), dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x), mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)), dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
               mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)), dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x), mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)), dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }
  float fbm(vec3 p){ float s = 0., a = 0.5; for (int k=0;k<5;k++){ s += a*n3(p); p = p*2.03 + 1.7; a *= 0.5; } return s; }
  vec3 cell(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z);
      vec3 o = 0.5 + 0.5*h3(i+g); vec3 r = g + o - f; float d = dot(r,r); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return vec3(sqrt(d1), sqrt(d2), 0.); }`;
function sprite(size, key, frag, extra = {}) {   // camera-facing quad, additive
  const m = new T.ShaderMaterial({ uniforms: { ...U, uA: { value: 1 }, ...extra }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.-1.; float sc = length(modelMatrix[0].xyz); gl_Position = projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.) + vec4(position.xy*sc, 0., 0.)); }`, fragmentShader: frag });
  m.customProgramCacheKey = () => key; const s = new T.Mesh(new T.PlaneGeometry(size, size), m); s.frustumCulled = false; scene.add(s); return s;
}

// ================= SKY =================
// the Milky Way all round (assets/sky.jpg: Solar System Scope 8k star map, CC BY 4.0, lifted and graded by gen_sky.py),
// turned per clip so the band crosses the frame where it looks best, plus our own sharp stars and a few big bright ones
const skyRoot = new T.Group(); scene.add(skyRoot);
const SKY_ROT = { A: [-0.42, 0.35, -0.25], R1: [0, 0, 0], B: [0.95, 0.2, -0.62] }[CLIP];
let skyQ = new T.Quaternion().setFromEuler(new T.Euler(...SKY_ROT, 'YXZ'));
if (DISC) {   // place the band by hand: galactic core up-right of the planets, band rising to the upper left above the disc
  const f = v => V3(v.x, -v.z, v.y).normalize(), dir = (y, e) => V3(Math.sin(y * RAD) * Math.cos(e * RAD), Math.sin(e * RAD), -Math.cos(y * RAD) * Math.cos(e * RAD));
  const d1 = R1 ? dir(-2, 2.5) : dir(-6, 19), d2 = R1 ? dir(26, -7) : dir(19, 2), cW = V3().crossVectors(d1, d2).cross(d1).normalize(), oW = d1;
  const X = f(cW), Z = f(cW.clone().cross(oW)).negate(); Z.sub(X.clone().multiplyScalar(Z.dot(X))).normalize(); const Y = Z.clone().cross(X);
  skyQ = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(X.x, X.y, X.z, 0, Y.x, Y.y, Y.z, 0, Z.x, Z.y, Z.z, 0, 0, 0, 0, 1)); }
const skyQInv = skyQ.clone().invert();
const skyTex = await new Promise(res => new T.TextureLoader().load(A + 'sky.jpg', t => { t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; res(t); }));
const skyMat = new T.ShaderMaterial({ uniforms: { uMap: { value: skyTex }, uGain: { value: 1 }, uQ: { value: new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(skyQ)) } },
  depthWrite: false, depthTest: false, side: T.BackSide,
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D uMap; uniform float uGain; uniform mat3 uQ; varying vec3 vD; ${NOISE}
    float ridge(vec3 p){ float s = 0., a = 0.5; for (int k=0;k<5;k++){ s += a*(1. - abs(n3(p))*2.); p = p*2.1 + 3.1; a *= 0.5; } return s; }
    void main(){ vec3 w = normalize(vD); vec3 d = uQ*vec3(w.x, -w.z, w.y);
      float l = atan(d.y, d.x), b = asin(clamp(d.z, -1., 1.));
      vec3 photo = pow(texture2D(uMap, vec2(0.5 - l/6.2831853, 0.5 + b/3.1415927)).rgb, vec3(2.2));
      // procedural Milky Way: a bright warm bulge, a long blue-white band, unresolved star grain, dark dust lanes, pink star-forming knots
      float core = exp(-l*l/0.55);
      float wid = 0.10 + 0.13*core + 0.03*n3(vec3(l*2., 0., 1.));
      float bw = b - 0.025*sin(l*2.3) - 0.04*n3(vec3(l*3.,1.,2.));
      float band = exp(-pow(bw/wid, 2.)), wide = exp(-pow(bw/(wid*2.6), 2.));
      float grain = pow(clamp(0.5 + n3(d*520.)*0.9, 0., 1.), 3.)*1.3 + pow(clamp(0.5 + n3(d*170.), 0., 1.), 4.)*0.8;
      float cloud = 0.55 + 0.6*fbm(d*7.5) + 0.25*fbm(d*23.);
      vec3 cArm = vec3(.62,.72,1.), cCore = vec3(1.,.78,.52);
      vec3 col = mix(cArm, cCore, core)*(band*(0.55 + 0.9*core)*cloud*(0.55 + 0.45*grain) + wide*0.14*(0.6+0.4*cloud));
      // dust: thin dark filaments hugging the mid-plane, strongest across the bulge
      float lanes = smoothstep(0.52, 0.85, ridge(d*9. + vec3(0., 0., 4.))) ;
      float dl = exp(-pow((bw + 0.012)/(wid*0.55), 2.)); float dust = clamp(lanes*1.1 + smoothstep(0.1, 0.5, fbm(d*14.))*0.6, 0., 1.)*dl;
      col *= 1. - 0.88*dust;
      // star-forming regions: pink and teal knots along the band
      float knot = smoothstep(0.32, 0.62, fbm(d*16. + 9.))*band; col += vec3(1.,.32,.48)*knot*0.32*(0.4 + 0.6*grain);
      col += vec3(.2,.6,.7)*smoothstep(0.35, 0.7, fbm(d*5. + 2.))*wide*0.08;
      col = col*0.75 + photo*0.35;
      col += vec3(.007,.011,.024)*(0.7 + 0.6*fbm(d*3.));
      gl_FragColor = vec4(col*uGain, 1.); }` });
const skySphere = new T.Mesh(new T.SphereGeometry(9e4, 128, 96), skyMat); skySphere.renderOrder = -10; skySphere.frustumCulled = false; skyRoot.add(skySphere);
{ // sharp stars: thousands of small ones, denser along the band, and ~90 bright ones with soft diffraction spikes
  const pos = [], c = [];
  for (let i = 0; i < 70000; i++) { let d;
    for (;;) { const u = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, s = Math.sqrt(1 - u * u); d = V3(s * Math.cos(a), s * Math.sin(a), u); if (rnd() < 0.12 + 0.88 * Math.exp(-u * u * 60) * (0.4 + 0.6 * Math.exp(-Math.pow(Math.atan2(d.y, d.x), 2) / 0.8))) break; }
    d.applyQuaternion(skyQInv); d.set(d.x, d.z, -d.y).multiplyScalar(8e4);
    const big = i < 90; pos.push(d.x, d.y, d.z); c.push(big ? 0.75 + 0.25 * rnd() : Math.pow(rnd(), 4.5) * 0.7, rnd(), rnd()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(c, 3));
  const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float uH; uniform float uTime; attribute vec3 aC; varying vec3 vC; varying float vTw; void main(){ vC = aC; vTw = 0.82 + 0.18*sin(uTime*(2. + 5.*aC.z) + aC.y*40.);
      gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize = (aC.x > 0.74 ? 26. + 30.*(aC.x-.75)*4. : 1.4 + 4.*aC.x)*uH/1920.; }`,
    fragmentShader: `varying vec3 vC; varying float vTw; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = length(q);
      vec3 col = vC.y < .22 ? vec3(.66,.78,1.) : vC.y < .75 ? vec3(1.,.97,.92) : vec3(1.,.82,.62);
      float a; if (vC.x > 0.74) { a = exp(-r*r*60.)*2.2 + exp(-r*9.)*0.35 + (exp(-abs(q.x)*55.)*exp(-abs(q.y)*3.2) + exp(-abs(q.y)*55.)*exp(-abs(q.x)*3.2))*0.55; }
      else { if (r > 1.) discard; a = (1. - r*r)*(0.3 + 1.6*vC.x); }
      gl_FragColor = vec4(col*a*vTw, 1.); }` });
  m.customProgramCacheKey = () => 'stars'; const p = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = -9; skyRoot.add(p);
}

// ================= SUN =================
const R_SUN = R1 ? 3.9 : CLIP === 'A' ? 2.2 : 1.25;
const sunMesh = new T.Mesh(new T.SphereGeometry(R_SUN, 160, 120), new T.ShaderMaterial({ uniforms: U,
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position/${R_SUN.toFixed(3)}; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uTime; varying vec3 vP; varying vec3 vN; varying vec3 vV; ${NOISE}
    void main(){ vec3 p = normalize(vP);
      vec3 c1 = cell(p*38. + vec3(0., 0., uTime*0.12)); float gran = smoothstep(0.0, 0.35, c1.y - c1.x)*(0.55 + 0.6*n3(p*14. + uTime*0.05)) * (0.7 + 0.5*fbm(p*4. + uTime*0.03));
      vec3 c2 = cell(p*7. + 4.); float sup = smoothstep(0.0, 0.25, c2.y - c2.x);
      float mu = clamp(dot(vN, vV), 0., 1.);
      float spot = 0., pen = 0.;
      for (int k = 0; k < 5; k++){ float fk = float(k); vec3 cdir = normalize(vec3(cos(fk*2.3+0.4), (mod(fk,2.)*2.-1.)*(0.28+0.14*fract(fk*0.37)), sin(fk*2.3+0.4)));
        float d = acos(clamp(dot(p, cdir), -1., 1.)) / (0.03 + 0.02*fract(fk*0.71)); d += 0.35*n3(p*40. + fk);
        spot = max(spot, 1. - smoothstep(0.45, 0.6, d)); pen = max(pen, 1. - smoothstep(0.9, 1.25, d)); }
      float limb = 0.4 + 0.6*pow(mu, 0.55);
      vec3 hot = vec3(1., .96, .82), warm = vec3(1., .74, .36), deep = vec3(1., .42, .1);
      vec3 col = mix(warm, hot, 0.3 + 0.7*gran*(0.75 + 0.25*sup)) * mix(vec3(1.), deep/warm, pow(1.-mu, 2.));
      col *= limb; col *= 1. - 0.5*pen; col = mix(col, vec3(.3,.1,.03), 0.8*spot);
      ${R1 ? `{ // white-hot photosphere like the ref: fine boiling granules, bright plasma filaments, the limb turning orange; no big dark spots
        vec3 g1 = cell(p*90. + vec3(uTime*0.05)); float gr = smoothstep(0.0, 0.28, g1.y - g1.x);
        float fil = fbm(p*11. + vec3(0., uTime*0.06, 0.)), fil2 = fbm(p*28. - vec3(uTime*0.05));
        float e = (0.62 + 0.38*gr)*(0.78 + 0.45*smoothstep(-0.2, 0.5, fil))*(0.85 + 0.3*fil2);
        vec3 c = mix(vec3(1.,.62,.2), vec3(1.,.97,.86), smoothstep(0.55, 1.05, e*pow(mu, 0.3)));
        col = c*e*(0.55 + 0.75*pow(mu, 0.4))*1.55; }` : ''} gl_FragColor = vec4(col*${R1 ? '1.0' : DISC ? '1.0' : '0.8'}, 1.); }` }));
sunMesh.material.customProgramCacheKey = () => 'sun'; scene.add(sunMesh);
const corona = sprite(R_SUN * 9, 'corona', `uniform float uA; uniform float uTime; varying vec2 vUv; ${NOISE}
  void main(){ float r = length(vUv)*4.5; float ang = atan(vUv.y, vUv.x); if (r < 0.99) discard;
    float glow = 0.9*exp(-(r-1.)*6.) + 0.3*exp(-(r-1.)*1.5);
    float streak = pow(0.5+0.5*n3(vec3(cos(ang)*3., sin(ang)*3., uTime*0.05)), 4.)*exp(-(r-1.)*1.2)*1.1;
    float pr = 0.; for (int k=0;k<6;k++){ float fk = float(k); float a0 = fk*1.13 + 0.6; float da = mod(ang - a0 + 3.14159, 6.28318) - 3.14159;
      float h = 0.05 + 0.05*fract(fk*0.77); float arc = exp(-pow((r - 1. - h*sin(clamp(da/0.08, -1., 1.)*1.5708 + 1.5708))/0.01, 2.)) * step(abs(da), 0.08);
      pr += arc*(0.6 + 0.4*n3(vec3(ang*40., r*30., uTime*0.3 + fk))); }
    vec3 c = vec3(1.,.72,.38)*(glow + streak) + vec3(1., .45, .25)*pr*1.3;
    gl_FragColor = vec4(c*uA*smoothstep(4.5, 1.5, r), 1.); }`);
const halo = sprite(1, 'halo', `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv);
  vec3 c = vec3(1.,.66,.3)*exp(-r*7.)*0.9 + vec3(1.,.5,.18)*exp(-r*3.)*0.3 + vec3(.9,.4,.2)*exp(-r*1.3)*0.07;
  gl_FragColor = vec4(c*(1.-smoothstep(.85,1.,r))*uA, 1.); }`);

// ================= PLANETS =================
// a (orbit radius), R (radius), tilt (deg), spin (rad per video second), start angle th0 per clip (deg, counter-clockwise from +x seen from above)
const PL = DISC ? [
  { n: 'mercury', a: 4.6, R: 0.2, tilt: 0, spin: 0.15 },
  { n: 'venus', a: 6.0, R: 0.36, tilt: 177, spin: -0.1 },
  { n: 'earth', a: 7.6, R: 0.42, tilt: 23.4, spin: 0.35 },
  { n: 'mars', a: 9.3, R: 0.27, tilt: 25.2, spin: 0.35 },
  { n: 'jupiter', a: 15.0, R: 1.25, tilt: 3.1, spin: 0.8 },
  { n: 'saturn', a: 19.5, R: 1.05, tilt: 26.7, spin: 0.7 },
  { n: 'uranus', a: 24.0, R: 0.62, tilt: 97.8, spin: -0.5 },
  { n: 'neptune', a: 28.0, R: 0.6, tilt: 28.3, spin: 0.5 }] : [
  { n: 'mercury', a: 3.6, R: 0.2, tilt: 0, spin: 0.15 },
  { n: 'venus', a: 5.6, R: 0.4, tilt: 177, spin: -0.1 },
  { n: 'earth', a: 8.5, R: 0.55, tilt: 23.4, spin: 0.3 },
  { n: 'mars', a: 10.6, R: 0.3, tilt: 25.2, spin: 0.35 },
  { n: 'jupiter', a: 17.5, R: 1.3, tilt: 3.1, spin: 0.8 },
  { n: 'saturn', a: 22.0, R: 1.1, tilt: 26.7, spin: 0.7 },
  { n: 'uranus', a: 27.0, R: 0.7, tilt: 97.8, spin: -0.5 },
  { n: 'neptune', a: 31.0, R: 0.68, tilt: 28.3, spin: 0.5 }];
if (CLIP === 'A') PL.forEach(p => { p.R *= p.n === 'earth' ? 0.62 : 0.5; });
const W_EARTH = DISC ? 1.1 : 2.4;                                          // deg per video second for Earth; others scale as 1/a (every planet visibly moves)
PL.forEach(p => { p.w = W_EARTH * PL[2].a / p.a; });
const TH = {   // angles at t = 0
  A: [168, 120, 205, 75, 52, 44, 37, 31], R1: [0, 0, 0, 0, 0, 0, 0, 0],
  B: [150, 30, 0, 0, 0, 0, 200, 45] }[CLIP];
// clip B: angles at the END (t = 10) for the planets the final frame is built around: Earth right under the camera, Mars beside it, Jupiter and Saturn beyond the Sun
if (CLIP === 'B') [[2, -90], [3, -62], [4, 112], [5, 72]].forEach(([i, e]) => { TH[i] = e - PL[i].w * DUR; });
PL.forEach((p, i) => { p.th0 = TH[i]; });
// clip A: each planet's angle at mid-shot is solved from where it should sit across the frame (ref layout: a receding row)
const A_SX = [0.27, 0.33, 0.42, 0.5, 0.58, 0.72, 0.84, 0.94], A_FRONT = [0, 0, 1, 1, 0, 0, 0, 0];
const LIFT = DISC ? 1 : 0;                             // clip A: planets rest just above the dust disc
const planetPos = (i, t) => { const p = PL[i]; if (R1) { const s = t / DUR, a = mix(p.r0, p.r1, s), th = mix(p.t0, p.t1, s); return V3(a * Math.cos(th), p.R * 1.02 + 0.03, -a * Math.sin(th)); }
  const th = (p.th0 + p.w * t) * RAD; return V3(p.a * Math.cos(th), LIFT * (p.R * 1.25 + 0.04), -p.a * Math.sin(th)); };

if (CLIP === 'A') { const c = camAt(5), cm = new T.PerspectiveCamera(cam.fov, 9 / 16, 0.03, 1e4); cm.position.copy(c.pos); cm.lookAt(c.look); cm.updateMatrixWorld();
  PL.forEach((p, i) => { let best = null;
    for (let k = 0; k < 3600; k++) { const th = k / 10 * RAD, P = V3(p.a * Math.cos(th), 0, -p.a * Math.sin(th)), q = P.clone().project(cm); if (q.z > 1 || Math.abs(q.y) > 1) continue;
      const err = Math.abs((q.x + 1) / 2 - A_SX[i]), far = P.distanceTo(c.pos), score = err + (A_FRONT[i] ? far : -far) * 1e-4;
      if (err < 0.015 && (!best || (A_FRONT[i] ? far < best.far : far > best.far))) best = { th: k / 10, far }; }
    console.warn('solve', p.n, best ? best.th : 'none'); p.th0 = (best ? best.th : p.th0) - p.w * 5; }); }
// R1 (exact replica of ref 1): every planet's screen spot at the first and last frame is measured off the ref (720 x 1280 px, centre and
// diameter); the ray through that spot is cut with the planet's height above the disc, which gives its orbit radius and angle at both
// ends; in between it travels round the Sun (angle and radius interpolated), so near-side planets slide right and far-side ones left, as in the ref
const R1_PX = [ // [x0, y0, x10, y10, diameter px]; slots follow PL. Mercury = the grey rock in front, Venus = small orange, Mars = red-orange
  [162, 736, 247, 730, 12], [205, 610, 191, 602, 9], [273, 659, 300, 650, 14], [246, 607, 229, 599, 12],
  [399, 609, 386, 599, 41], [521, 616, 502, 604, 35], [614, 616, 580, 603, 17], [692, 622, 652, 607, 15]];
// near-side planets (Mercury, Earth) are cut exactly from the ref's ray; the row behind the Sun keeps a fixed orbit radius and takes its angle
// from the ref's x on the far side (so it slides left while the near side slides right: one counter-clockwise orbit, like the ref)
const R1_A = [0, 9.5, 0, 12.5, 17, 21.5, 25.5, 29.5];
if (R1) { const tanH = Math.tan(cam.fov / 2 * RAD) * 9 / 16;
  const camT = t => { const c = camAt(t), cm = new T.PerspectiveCamera(cam.fov, 9 / 16, 0.03, 1e4); cm.position.copy(c.pos); cm.lookAt(c.look); cm.updateMatrixWorld(); return cm; };
  const depthOf = (cm, P) => P.clone().sub(cm.position).dot(cm.getWorldDirection(V3()));
  const near = (cm, x, y, dpx) => { const dir = V3(x / 360 - 1, 1 - y / 640, 0.5).unproject(cm).sub(cm.position).normalize(); let R = 0.3, P;
    for (let k = 0; k < 4; k++) { const h = R * 1.02 + 0.03; P = cm.position.clone().addScaledVector(dir, (h - cm.position.y) / dir.y); R = depthOf(cm, P) * (dpx / 720) * tanH; } return { P, R }; };
  const far = (cm, a, x) => { let best = null; for (let k = 0; k <= 1800; k++) { const th = k / 10 * RAD, P = V3(a * Math.cos(th), 0.5, -a * Math.sin(th)), q = P.clone().project(cm);
      const e = Math.abs((q.x + 1) * 360 - x); if (!best || e < best.e) best = { e, th }; } return best.th; };
  const c0 = camT(0), c1 = camT(DUR);
  PL.forEach((p, i) => { const [x0, y0, x1, y1, dpx] = R1_PX[i];
    if (!R1_A[i]) { const s0 = near(c0, x0, y0, dpx), s1 = near(c1, x1, y1, dpx); p.R = s0.R; p.r0 = Math.hypot(s0.P.x, s0.P.z); p.r1 = Math.hypot(s1.P.x, s1.P.z); p.t0 = Math.atan2(-s0.P.z, s0.P.x); p.t1 = Math.atan2(-s1.P.z, s1.P.x); }
    else { p.r0 = p.r1 = R1_A[i]; p.t0 = far(c0, p.r0, x0); p.t1 = far(c1, p.r0, x1); const P = V3(p.r0 * Math.cos(p.t0), 0, -p.r0 * Math.sin(p.t0)); p.R = depthOf(c0, P) * (dpx / 720) * tanH; }
    if (p.t1 - p.t0 > Math.PI) p.t1 -= 2 * Math.PI; if (p.t0 - p.t1 > Math.PI) p.t1 += 2 * Math.PI;
    p.t1 = p.t0 + (ORB ? 75 : 19) * RAD * Math.pow(Math.max((p.r0 + p.r1) / 2, 6) / 12, -1.5);   // revolve: Earth about 19 deg in 10 s (O: 75 deg in 11 s), outer planets slower (Kepler), all counter-clockwise
    if (ORB) p.r1 = p.r0;   // O: stay on a true circle while travelling round
    p.spin = { jupiter: 1.3, saturn: 1.15, uranus: -0.9, neptune: 0.9, earth: 0.9, mars: 0.85, venus: -0.4, mercury: 0.3 }[p.n] * (ORB ? 2.5 : 1);
    p.a = (p.r0 + p.r1) / 2; console.warn('R1', p.n, 'r', p.r0.toFixed(2), p.r1.toFixed(2), 'th', (p.t0 / RAD).toFixed(1), 'dTh', ((p.t1 - p.t0) / RAD).toFixed(2), 'R', p.R.toFixed(3)); }); }
const TX = {};
for (const n of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon', 'earth_day', 'earth_night', 'earth_clouds', 'earth_water']) TX[n] = await tex(A + n + '.jpg');
TX.mercury_n = await tex(A + 'mercury_normal.png'); TX.moon_n = await tex(A + 'moon_normal.png'); TX.rings = await tex(A + 'saturn_rings.png');
TX.rings.wrapS = T.ClampToEdgeWrapping; TX.rings.generateMipmaps = false; TX.rings.minFilter = T.LinearFilter;
const RING_IN = 66900 / 58232, RING_OUT = 141000 / 58232;
const AMB = DISC ? 0.03 : 0.05;
function planetMat(key, map, { nrm = null, rim = [0, 0, 0], rimPow = 3, limbK = 0, ringShadow = false, gain = 1.3 } = {}) {
  const u = { ...U, uMap: { value: map }, uNrm: { value: nrm }, uRing: { value: TX.rings }, uRingN: { value: V3(0, 1, 0) }, uCtr: { value: V3() }, uRad: { value: 1 } };
  const m = new T.ShaderMaterial({ uniforms: u,
    vertexShader: `varying vec2 vUv; varying vec3 vNw; varying vec3 vPw; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2;
      void main(){ vUv = uv; vM0 = normalize(modelMatrix[0].xyz); vM1 = normalize(modelMatrix[1].xyz); vM2 = normalize(modelMatrix[2].xyz);
        vNw = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uMap; uniform sampler2D uNrm; uniform sampler2D uRing; uniform vec3 uSunPos; uniform vec3 uRingN; uniform vec3 uCtr; uniform float uRad;
      varying vec2 vUv; varying vec3 vNw; varying vec3 vPw; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2;
      void main(){ vec3 n = normalize(vNw);
        ${nrm ? `vec3 no = texture2D(uNrm, vUv).xyz*2.-1.; vec3 nObj = vec3(no.x, no.z, -no.y); n = normalize(mat3(vM0, vM1, vM2)*nObj);` : ''}
        vec3 L = normalize(uSunPos - vPw), V = normalize(cameraPosition - vPw); float l = dot(n, L), mu = max(dot(normalize(vNw), V), 0.);
        vec3 alb = texture2D(uMap, vUv).rgb;${R1 ? ' alb = pow(alb, vec3(1.3)); alb = mix(vec3(dot(alb, vec3(.3,.55,.15))), alb, 1.5)*1.3;' : ''}
        float lit = max(l, 0.); ${limbK > 0 ? `lit *= pow(max(dot(normalize(vNw), L), 0.), ${limbK.toFixed(2)}); lit = mix(lit, max(l,0.), 0.4);` : ''}
        vec3 col = alb*(${AMB.toFixed(3)} + ${gain.toFixed(2)}*lit);
        ${ringShadow ? `{ vec3 p = vPw - uCtr; float dn = dot(L, uRingN); if (abs(dn) > 1e-4) { float tt = -dot(p, uRingN)/dn; if (tt > 0.) { float r = length(p + L*tt)/uRad;
            float a = texture2D(uRing, vec2((r - ${RING_IN.toFixed(5)})/${(RING_OUT - RING_IN).toFixed(5)}, 0.5)).a; if (r > ${RING_IN.toFixed(5)} && r < ${RING_OUT.toFixed(5)}) col *= 1. - 0.85*a; } } }` : ''}
        float fr = pow(1. - mu, ${rimPow.toFixed(1)}); col += vec3(${rim.join(',')})*fr*smoothstep(-0.3, 0.5, dot(normalize(vNw), L));
        gl_FragColor = vec4(col, 1.); }` });
  m.customProgramCacheKey = () => key; return m;
}
const mats = [
  planetMat('mercury', TX.mercury, { nrm: TX.mercury_n, gain: 1.2 }),
  planetMat('venus', TX.venus, { rim: [0.9, 0.75, 0.45], rimPow: 2.5, limbK: 0.6, gain: 1.05 }),
  null,
  planetMat('mars', TX.mars, { rim: [0.7, 0.42, 0.3], rimPow: 4, gain: 1.4 }),
  planetMat('jupiter', TX.jupiter, { rim: [0.35, 0.32, 0.3], rimPow: 3, limbK: 0.45, gain: 1.35 }),
  planetMat('saturn', TX.saturn, { rim: [0.3, 0.28, 0.22], rimPow: 3, limbK: 0.45, ringShadow: true, gain: 1.35 }),
  planetMat('uranus', TX.uranus, { rim: [0.35, 0.5, 0.55], rimPow: 2.5, limbK: 0.7, gain: 1.1 }),
  planetMat('neptune', TX.neptune, { rim: [0.25, 0.4, 0.7], rimPow: 2.5, limbK: 0.5, gain: 1.4 })];
const EU = { ...U, uDay: { value: TX.earth_day }, uNight: { value: TX.earth_night }, uClouds: { value: TX.earth_clouds }, uWater: { value: TX.earth_water }, uCloudShift: { value: 0 } };
mats[2] = new T.ShaderMaterial({ uniforms: EU,
  vertexShader: `varying vec2 vUv; varying vec3 vNw; varying vec3 vPw; void main(){ vUv = uv; vNw = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform sampler2D uDay; uniform sampler2D uNight; uniform sampler2D uClouds; uniform sampler2D uWater; uniform vec3 uSunPos; uniform float uCloudShift;
    varying vec2 vUv; varying vec3 vNw; varying vec3 vPw;
    void main(){ vec3 n = normalize(vNw), L = normalize(uSunPos - vPw), V = normalize(cameraPosition - vPw); float l = dot(n, L);
      vec3 day = texture2D(uDay, vUv).rgb;${R1 ? ' day = mix(vec3(dot(day, vec3(.3,.55,.15))), day, 1.35);' : ''} float cl = texture2D(uClouds, vUv + vec2(uCloudShift, 0.)).r; float water = texture2D(uWater, vUv).r;
      float lit = smoothstep(-0.08, 0.25, l);
      vec3 col = day*(0.045 + 1.35*max(l, 0.));
      col = mix(col, vec3(1.)*(0.03 + 1.15*max(l,0.)), cl*0.85);
      vec3 Hh = normalize(L + V); col += water*(1.-cl)*vec3(1.,.9,.75)*pow(max(dot(n, Hh), 0.), 60.)*0.9*lit;
      vec3 night = texture2D(uNight, vUv).rgb; col += night*night*vec3(1.4,1.05,0.65)*(1.-lit)*(1.-cl*0.8)*1.8;
      float fr = pow(1. - max(dot(n, V), 0.), 2.6); col += vec3(.35,.6,1.)*fr*smoothstep(-0.25, 0.4, l)*0.9;
      gl_FragColor = vec4(col, 1.); }` });
mats[2].customProgramCacheKey = () => 'earth';
const atmoMat = (key, rgb, k) => { const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide,
  vertexShader: `varying vec3 vNw; varying vec3 vPw; void main(){ vNw = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uSunPos; varying vec3 vNw; varying vec3 vPw; void main(){ vec3 n = normalize(vNw), V = normalize(cameraPosition - vPw);
    float rim = clamp(1. - abs(dot(n, V)), 0., 1.); float side = smoothstep(-0.35, 0.5, dot(n, normalize(uSunPos - vPw)));
    gl_FragColor = vec4(vec3(${rgb.join(',')})*pow(rim, 5.)*${k.toFixed(2)}*side, 1.); }` }); m.customProgramCacheKey = () => key; return m; };
const bodies = PL.map((p, i) => {
  const g = new T.Group(), tilt = new T.Group(), spin = new T.Group(); g.add(tilt); tilt.add(spin); scene.add(g);
  tilt.rotation.z = p.tilt * RAD; if (R1 && p.n === 'saturn') { tilt.rotation.z = 0.05; tilt.rotation.x = 0.1; }
  spin.add(new T.Mesh(new T.SphereGeometry(p.R, i >= 4 || i === 2 ? 200 : 128, i >= 4 || i === 2 ? 150 : 96), mats[i]));
  return { g, tilt, spin };
});
for (const [i, rgb, k, s] of [[1, [1.0, 0.85, 0.55], 1.2, 1.04], [2, [0.32, 0.58, 1.0], 1.7, 1.055], [3, [0.85, 0.55, 0.4], 0.7, 1.03], [4, [0.6, 0.55, 0.5], 0.5, 1.02], [5, [0.6, 0.55, 0.4], 0.5, 1.02], [6, [0.5, 0.8, 0.9], 0.8, 1.03], [7, [0.4, 0.6, 1.0], 0.9, 1.03]])
  bodies[i].g.add(new T.Mesh(new T.SphereGeometry(PL[i].R * s, 96, 64), atmoMat('atmo' + i, rgb, k)));
const ringU = { ...U, uRing: { value: TX.rings }, uCtr: { value: V3() }, uRad: { value: PL[5].R } };
const ringMat = new T.ShaderMaterial({ uniforms: ringU, transparent: true, depthWrite: false, side: T.DoubleSide,
  vertexShader: `varying vec3 vPw; varying vec3 vNw; void main(){ vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; vNw = normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform sampler2D uRing; uniform vec3 uSunPos; uniform vec3 uCtr; uniform float uRad; varying vec3 vPw; varying vec3 vNw;
    void main(){ vec3 p = vPw - uCtr; float r = length(p)/uRad; float u = (r - ${RING_IN.toFixed(5)})/${(RING_OUT - RING_IN).toFixed(5)}; if (u < 0. || u > 1.) discard;
      vec4 s = texture2D(uRing, vec2(u, 0.5)); vec3 L = normalize(uSunPos - vPw), V = normalize(cameraPosition - vPw);
      float sameSide = sign(dot(L, vNw))*sign(dot(V, vNw));
      float lit = sameSide > 0. ? 0.2 + 0.8*sqrt(abs(dot(L, vNw))) : (1. - s.a)*1.2*sqrt(abs(dot(L, vNw)));
      lit = clamp(lit, 0., 1.4);
      float dl = dot(p, L); vec3 perp = p - L*dl; float sh = (dl < 0. && length(perp) < uRad) ? 0.06 : 1.;
      gl_FragColor = vec4(s.rgb*lit*sh*${R1 ? '0.7' : '1.15'}, s.a*${R1 ? '0.9' : '0.97'}); }` });
ringMat.customProgramCacheKey = () => 'rings';
const ringMesh = new T.Mesh(new T.RingGeometry(PL[5].R * RING_IN, PL[5].R * RING_OUT, 512, 4), ringMat); ringMesh.rotation.x = -Math.PI / 2; ringMesh.renderOrder = 3;
bodies[5].tilt.add(ringMesh);
// the Moon goes round Earth
const moon = new T.Mesh(new T.SphereGeometry(0.115, 64, 48), planetMat('moon', TX.moon, { nrm: TX.moon_n, gain: 1.35 })); scene.add(moon);
const moonPos = t => { const a = 2.1 + t * 0.35; return planetPos(2, t).add(V3(1.05 * Math.cos(a), 0.12 * Math.sin(a * 0.5), -1.05 * Math.sin(a))); };

// ================= ORBIT LINES, BELTS (clip B) =================
const orbitMats = [];
if (CLIP === 'B') PL.forEach((p, i) => {
  const pts = []; for (let k = 0; k <= 720; k++) { const a = k / 720 * 2 * Math.PI; pts.push(p.a * Math.cos(a), 0, -p.a * Math.sin(a)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  const m = new T.ShaderMaterial({ uniforms: { ...U, uA: { value: 0.5 }, uPl: { value: V3() } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform vec3 uPl; varying float vD; varying float vNear; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; vNear = length(position - uPl); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uA; varying float vD; varying float vNear; void main(){ float f = smoothstep(1.5, 9., vD); float hl = 1. + 1.3*exp(-vNear*0.35);
      gl_FragColor = vec4(vec3(.78,.84,.95)*uA*f*hl, 1.); }` });
  m.customProgramCacheKey = () => 'orbit'; orbitMats.push(m); const l = new T.LineLoop(g, m); l.frustumCulled = false; l.renderOrder = 2; scene.add(l);
});
function belt(n, r0, r1, thick, key, rgb, size) {
  const pos = [], a = []; for (let i = 0; i < n; i++) { const r = r0 + (r1 - r0) * Math.pow(rnd(), 0.9); pos.push(r, rnd() * 2 * Math.PI, gauss() * thick); a.push(rnd()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(a, 1));
  const m = new T.ShaderMaterial({ uniforms: { ...U, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float uH; uniform float uTime; attribute float aR; varying float vR; void main(){ vR = aR; float r = position.x, th = position.y + ${(W_EARTH * PL[2].a * RAD).toFixed(5)}*uTime/r;
      vec4 mv = modelViewMatrix*vec4(r*cos(th), position.z, -r*sin(th), 1.); gl_Position = projectionMatrix*mv;
      gl_PointSize = clamp(${size.toFixed(1)}*(0.5+aR)*uH/1920.*28./max(-mv.z, 1.), 1., 9.); }`,
    fragmentShader: `uniform float uA; varying float vR; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vec3(${rgb.join(',')})*(0.35+0.65*vR)*(1.-r)*uA, 1.); }` });
  m.customProgramCacheKey = () => key; const p = new T.Points(g, m); p.frustumCulled = false; scene.add(p); return m;
}
const specks = R1 ? belt(26000, 5, 46, 0.03, 'specks', [1., 0.9, 0.78], 1.5) : null;
// R1: the orbit paths drawn by moving particles: thousands of short glowing arcs (motion streaks) running round the Sun,
// bunched along each planet's orbit and the belts, each moving at its own Kepler speed, lit by the Sun
if (R1) { const NS = 24000, pos = [], at = [], seg = [];
  const lanes = [...PL.map(p => p.a), (PL[3].a + PL[4].a) / 2, (PL[3].a + PL[4].a) / 2 + 1.2];
  for (let i = 0; i < NS; i++) { const lane = rnd() < 0.55, r = lane ? lanes[Math.floor(rnd() * lanes.length)] + gauss() * 0.35 : 4.6 + 40 * Math.pow(rnd(), 1.4);
    const th = rnd() * 2 * Math.PI, len = (0.4 + 1.6 * rnd()) * (lane ? 1.3 : 1), br = 0.25 + 0.75 * Math.pow(rnd(), 2), h = 0.03 + 0.08 * rnd();
    for (const e of [0, 1]) { pos.push(r, th, h); at.push(len, br, e); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(at, 3));
  const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float uTime; attribute vec3 aS; varying float vB; varying float vE; void main(){ float r = position.x;
      float w = ${(19 * RAD / DUR).toFixed(6)}*pow(max(r, 6.)/12., -1.5); float th = position.y + w*uTime*2.2*${SPD.toFixed(2)} - aS.z*aS.x/r;
      vec3 P = vec3(r*cos(th), position.z, -r*sin(th)); vE = aS.z; float I = 1.0/(1. + pow(r/14., 2.1));
      vB = aS.y*(0.25 + 1.6*I); gl_Position = projectionMatrix*viewMatrix*vec4(P, 1.); }`,
    fragmentShader: `varying float vB; varying float vE; void main(){ gl_FragColor = vec4(vec3(1.,.9,.76)*vB*(1. - vE)*0.13, 1.); }` });
  m.customProgramCacheKey = () => 'streaks'; const ls = new T.LineSegments(g, m); ls.frustumCulled = false; ls.renderOrder = 4; scene.add(ls); }
const astBelt = CLIP === 'B' ? belt(9000, 12.2, 14.6, 0.12, 'ast', [0.9, 0.82, 0.7], 2.4) : null;
const kuiper = CLIP === 'B' ? belt(7000, 34, 44, 0.5, 'kuiper', [0.6, 0.72, 0.9], 2.2) : null;

// ================= DUST DISC + ROCKS (clip A) =================
const debris = [];
const SH_LIGHT = V3(0, 3.2, 0), SH_DIR = '0.32, 0., 0.95';   // R1: shadows fall toward the camera and right, as in the ref                                  // shadow light: high on the Sun, so planets throw long shadows outward across the dust
let discMat = null;
if (DISC) {
  const pu = PL.map(() => new T.Vector4());
  discMat = new T.ShaderMaterial({ uniforms: { ...U, uPl: { value: pu }, uL: { value: SH_LIGHT } }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `varying vec3 vPw; void main(){ vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; uniform vec4 uPl[8]; uniform vec3 uL; varying vec3 vPw; ${NOISE}
      void main(){ vec2 p = vPw.xz; float r = length(p); float ang = atan(-p.y, p.x);
        float sw = ang + 1.6*log(r) - uTime*${R1 ? (0.9 * SPD).toFixed(2) : '0.55'}/pow(max(r,1.), 1.); vec2 cs = vec2(cos(sw), sin(sw));
        // streaks run round the Sun (stretched in angle), lanes cleared along the planets' orbits
        float st = fbm(vec3(r*2.4, cs*1.8)), fine = n3(vec3(r*18., cs*9.)), coarse = fbm(vec3(cs*1.1, r*0.35) + 3.);
        float dens = 0.42 + 0.75*st + 0.18*fine + 0.35*coarse;
        ${R1 ? `float arm = pow(0.5 + 0.5*sin(3.*(ang + 2.3*log(r)) - uTime*${(0.12 * SPD).toFixed(3)} + 2.*fbm(vec3(cs*2., r*0.2))), 2.); dens = dens*0.7 + 0.75*arm*(0.6 + 0.6*st) - 0.18*fine; dens = mix(0.75 + 0.25*coarse, dens, smoothstep(0.04, 0.32, 1.0/(1. + pow(r/14., 2.1))));` : ''}
        ${R1 ? `// R1: soft painterly wisps like the ref (broad swirls, domain-warped, no hard concentric lines), pink-beige tint variation
        float sw2 = ang + 1.15*log(r) - uTime*${(0.7 * SPD).toFixed(2)}/max(r, 1.); vec3 q = vec3(r*0.5, cos(sw2)*1.4, sin(sw2)*1.4); float wq = fbm(q + 2.);
        float wisp = fbm(vec3(r*1.25 + 1.6*wq, cos(sw2)*2.3, sin(sw2)*2.3)), soft = fbm(vec3(r*0.6, cos(sw2)*3.5, sin(sw2)*3.5) + 5.);
        float arm2 = 0.5 + 0.5*sin(2.*(ang + 1.9*log(r)) + 3.2*wq - uTime*0.09);
        dens = 0.4 + 0.65*wisp + 0.3*soft + 0.55*(arm2 - 0.4)*smoothstep(30., 6., r);
        float bright = smoothstep(0.04, 0.32, 1.0/(1. + pow(r/14., 2.1))); dens = mix(0.62 + 0.3*coarse + 0.15*soft, dens, bright);` : ''}
        ${PL.map(p => `dens *= 1. - ${R1 ? '0.1' : '0.42'}*exp(-pow((r - ${p.a.toFixed(2)})/${(0.18 + 0.05 * p.R).toFixed(3)}, 2.));`).join(' ')}
        dens *= smoothstep(${(R_SUN * 0.95).toFixed(2)}, ${(R_SUN * 1.6).toFixed(2)}, r);
        float edge = 1. - smoothstep(${R1 ? '34., 58.' : '30., 44.'}, r + ${R1 ? '8.' : '4.'}*coarse);
        ${R1 ? 'edge *= 1. - smoothstep(80., 118., length(vPw - cameraPosition)) * 0.85;' : ''}
        // light from the Sun: hot and close, falling off outward; the far edge cools to dusty blue-grey
        float I = ${R1 ? '1.25' : '1.0'}/(1. + pow(r/${R1 ? '14.' : '5.2'}, ${R1 ? '2.1' : '1.7'}));
        vec3 col = mix(${R1 ? 'vec3(.24,.22,.23)' : 'vec3(.34,.33,.36)'}, vec3(1.,.86,.66), smoothstep(0.03, 0.5, I))*(${R1 ? '0.05 + 2.1*I' : '0.045 + 2.2*I'});
        col += vec3(1.,.6,.25)*exp(-(r - R_SUN_)*0.9)*1.4;
        ${R1 ? `col *= mix(vec3(1.02,.9,.8), vec3(.95,.76,.7), smoothstep(-0.2, 0.5, fbm(vec3(p*0.18, 7.))));
        { vec3 sp = cell(vec3(p*7.5, 3.)); float hs = fract(sin(dot(floor(p*7.5), vec2(41.3, 289.1)))*15731.7); col *= 1. - 0.75*smoothstep(0.11, 0.03, sp.x)*step(0.45, hs)*smoothstep(50., 12., r); }` : ''}
        // planet shadows: segment from the light to this point passing through a planet
        float sh = 1.; vec3 P = vec3(vPw.x, 0., vPw.z);
        ${R1 ? `for (int k=0;k<8;k++){ vec3 c = vec3(uPl[k].x, 0., uPl[k].z); float R = uPl[k].w; vec3 v = P - c; vec3 sd = normalize(vec3(${SH_DIR}));
          float al = dot(v, sd), lat = length(v - sd*al), Ls = R*22.; float wdt = R*(1.05 + 0.25*clamp(al/Ls, 0., 1.));
          sh *= 1. - 0.9*smoothstep(-R*0.6, R*0.9, al)*(1. - smoothstep(Ls*0.35, Ls, al))*(1. - smoothstep(wdt*0.45, wdt*1.25, lat)); }` :
        `for (int k=0;k<8;k++){ vec3 c = uPl[k].xyz; float R = uPl[k].w; vec3 d = P - uL; float tt = clamp(dot(c - uL, d)/dot(d,d), 0., 1.);
          float dist = length(uL + d*tt - c); sh *= mix(1., smoothstep(R*0.55, R*1.08, dist), step(0.02, tt)*step(tt, 0.995)*smoothstep(1., 0.6, tt)); }`}
        col *= 0.18 + 0.82*sh;
        // glints: tiny bright grains in the dust
        vec3 gc = cell(vec3(p*9., 0.)); float gl = smoothstep(0.08, 0.0, gc.x)*step(0.7, fract(sin(dot(floor(p*9.), vec2(12.9898,78.233)))*43758.5));
        col += vec3(1.,.9,.75)*gl*I*1.6;
        float a = clamp(0.35 + dens, 0., 1.2)*edge; a = clamp(a, 0., 0.98);
        // where the dust lies across the Sun's face, thin it so the Sun stays whole (as in the ref)
        vec3 vr = normalize(vPw - cameraPosition), vs = normalize(-cameraPosition); float sa = ${R_SUN.toFixed(2)}/length(cameraPosition);
        a *= mix(0.25, 1., smoothstep(sa*0.98, sa*1.25, acos(clamp(dot(vr, vs), -1., 1.))));
        col *= clamp(dens,0.15,1.4); ${R1 ? 'col = col*1.3/(1. + 0.7*col); col = mix(col, vec3(dot(col, vec3(.33))), 0.3)*vec3(.86,.8,.78);' : ''}
        gl_FragColor = vec4(col, a); }`.replace('R_SUN_', R_SUN.toFixed(2)) });
  discMat.customProgramCacheKey = () => 'disc';
  const disc = new T.Mesh(new T.CircleGeometry(R1 ? 70 : 48, 256), discMat); disc.rotation.x = -Math.PI / 2; disc.renderOrder = 1; scene.add(disc);
  // a second, slightly raised and softer layer so the dust has thickness from a low angle
  const haze = new T.Mesh(new T.CircleGeometry(40, 128), new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `varying vec3 vPw; void main(){ vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; varying vec3 vPw; ${NOISE} void main(){ float r = length(vPw.xz); float ang = atan(-vPw.z, vPw.x) + 1.2*log(max(r,.5)) - uTime*${(0.4 * SPD).toFixed(2)}/max(r,1.);
      float n = fbm(vec3(r*1.2, cos(ang)*1.5, sin(ang)*1.5)); float I = 1./(1. + pow(r/4.5, 1.8));
      gl_FragColor = vec4(vec3(1.,.8,.55)*I*smoothstep(-.1,.6,n)*0.35*smoothstep(2.2, 3.2, r), 1.); }` }));
  haze.material.customProgramCacheKey = () => 'haze'; haze.rotation.x = -Math.PI / 2; haze.position.y = 0.12; haze.renderOrder = 2; scene.add(haze);
  // rocks scattered over the disc: lumpy, lit from the Sun, more of them near the camera side
  const geo = new T.IcosahedronGeometry(1, 2); { const pa = geo.attributes.position; for (let k = 0; k < pa.count; k++) { const v = V3().fromBufferAttribute(pa, k); const f = 0.75 + 0.35 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + 0.15 * Math.sin(v.z * 7.); v.multiplyScalar(f); pa.setXYZ(k, v.x, v.y * 0.8, v.z); } geo.computeVertexNormals(); }
  const rockMat = new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 vNw; varying vec3 vPw; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); vPw = w.xyz; vNw = normalize(mat3(modelMatrix*instanceMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uSunPos; varying vec3 vNw; varying vec3 vPw; void main(){ vec3 L = normalize(uSunPos - vPw); float r = length(vPw.xz); float I = 0.9/(1. + pow(r/7., 1.4));
      float l = max(dot(normalize(vNw), L), 0.); gl_FragColor = vec4(vec3(.62,.52,.42)*(0.04 + l*I)*${R1 ? '0.55' : '1.'}, 1.); }` });
  rockMat.customProgramCacheKey = () => 'rock';
  const N = 1800, rocks = new T.InstancedMesh(geo, rockMat, N), m4 = new T.Matrix4(), q = new T.Quaternion();
  if (R1) { rocks.count = 0;
    const rb = (PL[3].a + PL[4].a) / 2, bands = [...PL.filter(p => p.n !== 'mercury').map(p => ({ r: p.a, w: 0.55, n: 520 })), { r: rb, w: 2.4, n: 3200 }, { r: 26, w: 22, n: 1800 }, { r: 41, w: 6, n: 500, front: 1 }];
    for (const bd of bands) { const im = new T.InstancedMesh(geo, rockMat, bd.n);
      for (let k = 0; k < bd.n; k++) { const r = bd.r + (bd.w > 5 ? (rnd() * 2 - 1) * bd.w : gauss() * bd.w * 0.6), th = bd.front ? (-115 + 75 * rnd()) * RAD : rnd() * 2 * Math.PI;
        const s = bd.front ? 0.05 + 0.13 * Math.pow(rnd(), 2) : 0.012 + 0.05 * Math.pow(rnd(), 3.5);
        q.setFromEuler(new T.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); m4.compose(V3(r * Math.cos(th), s * 0.7 + 0.02, -r * Math.sin(th)), q, V3(s, s * (0.6 + 0.4 * rnd()), s * (0.7 + 0.5 * rnd()))); im.setMatrixAt(k, m4); }
      im.frustumCulled = false; im.userData.w = 19 * RAD / DUR * Math.pow(Math.max(bd.r, 6) / 12, -1.5) * (bd.front ? (ORB ? 2.2 : 0) : 1) * (ORB ? 4 : 1); scene.add(im); debris.push(im); } } else
  for (let k = 0; k < N; k++) { const near = k >= 1600, r = near ? 15 + 8 * rnd() : 9 + 33 * Math.pow(rnd(), 0.8), th = near ? (-95 + 30 * rnd()) * RAD : (rnd() * 2 - 1) * Math.PI, s = near ? 0.018 + 0.05 * Math.pow(rnd(), 2) : 0.012 + 0.07 * Math.pow(rnd(), 3.2);
    q.setFromEuler(new T.Euler(rnd() * 6, rnd() * 6, rnd() * 6)); m4.compose(V3(r * Math.cos(th), s * 0.7 + 0.02, -r * Math.sin(th)), q, V3(s, s * (0.6 + 0.4 * rnd()), s * (0.7 + 0.5 * rnd()))); rocks.setMatrixAt(k, m4); }
  rocks.frustumCulled = false; scene.add(rocks);
}

// ================= CAMERA =================
// A: camera low over the disc, Sun just off the left edge, the planets in a receding row; constant slow push-in with a slight rightward drift
// B: one continuous push-in from 3/4 top-down toward the Sun (zoom rate constant, so it never waits), Earth rising to fill the bottom
function camAt(t) {
  const s = t / DUR;
  if (R1) {   // static camera 14 deg above the disc, Sun on the left edge; over the 10 s a slight pan right and tilt down (measured off the ref)
    if (ORB) {   // a slow push-in on an arc round the Sun: parallax between the near rocks, the planets and the far disc
      const e = smooth(0, 1, s) * 0.85 + s * 0.15, d = mix(69.2, 55, e), az = mix(-7, 6, e) * RAD, el = mix(9.5, 8.0, e) * RAD;
      const pos = V3(d * Math.cos(el) * Math.sin(az), d * Math.sin(el), d * Math.cos(el) * Math.cos(az));
      const yaw = (mix(12.0, 13.5, e) * RAD) - az, pitch = mix(-8.6, -8.2, e) * RAD;   // keep the Sun at the left edge while the camera swings round
      return { pos, look: pos.clone().add(V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))) }; }
    const pos = V3(0, 69.2 * Math.sin(8.5 * RAD), 69.2 * Math.cos(8.5 * RAD));
    const yaw = mix(12.0, 12.3, s) * RAD, pitch = mix(-8.3, -8.5, s) * RAD;
    return { pos, look: pos.clone().add(V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))) };
  }
  if (CLIP === 'A') {
    const pos = V3(mix(2.3, 2.9, s), mix(1.5, 1.38, s), mix(24.0, 20.6, s));
    const yaw = mix(5.9, 7.2, s) * RAD, pitch = mix(-4.9, -4.6, s) * RAD;
    return { pos, look: pos.clone().add(V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))) };
  }
  const e = Math.pow(s, 0.85);
  const el = mix(57, 16.5, e) * RAD, az = mix(-14, 0, smooth(0, 1, s)) * RAD;
  const d = 70 * Math.pow(5.63 / 70, e);
  const look = V3(0, 0, mix(3.2, 6.2, e));
  return { pos: look.clone().add(V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d)), look };
}

// ================= FRAME =================
const grain = [0, 1, 2, 3].map(k => { const c = document.createElement('canvas'); c.width = 540; c.height = 960; const g = c.getContext('2d'), im = g.createImageData(540, 960);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + 70 * gauss() / 2; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c; });
window.renderAt = function (t, frame = Math.round(t * 30)) {
  t = clamp(t, 0, DUR - 1e-6); U.uTime.value = t;
  const c = camAt(t); cam.position.copy(c.pos); cam.lookAt(c.look); cam.updateMatrixWorld();
  skyRoot.position.copy(cam.position);
  skyMat.uniforms.uGain.value = ORB ? 0.42 : R1 ? 0.7 : CLIP === 'A' ? 0.8 : 1.0;
  const dS = cam.position.length();
  // clip B: like the ref, the key light swings round toward the camera as we close in, so Earth arrives lit, not as a night side
  if (R1) U.uSunPos.value.set(-22, 12, 40);   // like the ref, planets read lit from the front-left (Earth on the near side would otherwise show its night side)
  if (CLIP === 'B') { const k = 1.55 * smooth(0.35, 0.95, t / DUR); U.uSunPos.value.copy(cam.position).multiplyScalar(k).add(V3(-7 * k, 1.5 * k, 0)); }
  bodies.forEach((b, i) => { b.g.position.copy(planetPos(i, t)); b.spin.rotation.y = PL[i].spin * t + i * 1.7; });
  debris.forEach(im => { im.rotation.y = im.userData.w * t; });
  moon.position.copy(moonPos(t)); moon.rotation.y = t * 0.35 + 2; moon.visible = !R1;
  ringU.uCtr.value.copy(bodies[5].g.position); mats[5].uniforms.uCtr.value.copy(bodies[5].g.position); mats[5].uniforms.uRad.value = PL[5].R;
  mats[5].uniforms.uRingN.value.set(0, 1, 0).applyQuaternion(bodies[5].tilt.getWorldQuaternion(new T.Quaternion()));
  EU.uCloudShift.value = t * 0.004;
  // Sun: glow sized to the view but kept modest so the planets stay crisp
  halo.scale.setScalar(R1 ? R_SUN * 14 : DISC ? R_SUN * 11 : Math.max(R_SUN * 16, dS * 0.7)); halo.material.uniforms.uA.value = R1 ? 0.8 : DISC ? 0.4 : 0.32;
  corona.material.uniforms.uA.value = R1 ? 0.75 : 1;
  orbitMats.forEach((m, i) => { m.uniforms.uPl.value.copy(bodies[i].g.position); m.uniforms.uA.value = 0.32 * (0.55 + 0.45 * smooth(15, 60, dS)); });
  if (discMat) discMat.uniforms.uPl.value.forEach((v, i) => v.set(...bodies[i].g.position.toArray(), PL[i].R));
  renderer.setClearColor('#03060e', 1); renderer.clear(); renderer.render(scene, cam);
  // finishing: bloom (two blurred additive passes), light grain, no dark vignette (FB reads dark edges as borders)
  ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(film, 0, 0, 1080, 1920);
  ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(8px) brightness(0.8)'; ctx.globalAlpha = 0.35; ctx.drawImage(film, 0, 0, 1080, 1920);
  ctx.filter = 'blur(40px)'; ctx.globalAlpha = 0.3; ctx.drawImage(film, 0, 0, 1080, 1920); ctx.restore();
  if (ORB) {
    // depth of field: the nearest rocks (bottom of frame) go soft
    ctx.save(); const fg = document.createElement('canvas'); fg.width = 1080; fg.height = 560; const fx = fg.getContext('2d');
    fx.filter = 'blur(5px)'; fx.drawImage(out, 0, 1360, 1080, 560, 0, 0, 1080, 560); fx.filter = 'none'; fx.globalCompositeOperation = 'destination-in';
    const gm = fx.createLinearGradient(0, 0, 0, 560); gm.addColorStop(0, 'rgba(0,0,0,0)'); gm.addColorStop(0.55, 'rgba(0,0,0,1)'); fx.fillStyle = gm; fx.fillRect(0, 0, 1080, 560);
    ctx.drawImage(fg, 0, 1360); ctx.restore();
    // where the Sun sits on screen
    const sp = V3().project(cam), sx = (sp.x * 0.5 + 0.5) * 1080, sy = (0.5 - sp.y * 0.5) * 1920;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // anamorphic streak through the Sun, breathing a little
    const k = 0.9 + 0.1 * Math.sin(t * 1.7);
    let g = ctx.createLinearGradient(sx - 1300, 0, sx + 1300, 0); g.addColorStop(0, 'rgba(255,170,80,0)'); g.addColorStop(0.5, `rgba(255,214,150,${0.55 * k})`); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g; ctx.globalAlpha = 1; ctx.filter = 'blur(6px)'; ctx.fillRect(sx - 1300, sy - 5, 2600, 10); ctx.filter = 'blur(26px)'; ctx.globalAlpha = 0.5; ctx.fillRect(sx - 1300, sy - 22, 2600, 44);
    // flare ghosts along the line from the Sun through the frame centre
    ctx.filter = 'blur(3px)'; [[0.35, 46, 'rgba(255,190,110,0.07)'], [0.62, 22, 'rgba(160,210,255,0.08)'], [0.9, 80, 'rgba(255,150,90,0.05)'], [1.25, 34, 'rgba(140,255,200,0.05)'], [1.55, 120, 'rgba(255,200,140,0.035)']].forEach(([f, r, c]) => {
      const x = sx + (540 - sx) * 2 * f, y = sy + (960 - sy) * 2 * f; ctx.globalAlpha = 1; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); });
    ctx.restore();
    // grade: lift the blacks to a deep blue-charcoal (no flat black bands), a touch of teal in the shadows, warmth in the light
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgb(9,12,20)'; ctx.fillRect(0, 0, 1080, 1920); ctx.restore();
  }
  ctx.save(); ctx.globalAlpha = ORB ? 0.06 : 0.035; ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(grain[frame % 4], 0, 0, 1080, 1920); ctx.restore();
};
window.captureFrame = (t, frame) => { window.renderAt(t, frame); return out.toDataURL('image/jpeg', 0.94).split(',')[1]; };
window.renderAt(0);
window.ready = true;

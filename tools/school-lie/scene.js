import * as T from 'three';
// Not a Vortex. Open on the viral "solar system is a vortex" picture and call it wrong, then one continuous move:
// the real solar system (today's planet positions, every planet orbiting and spinning) in front of the Milky Way,
// the Sun starts moving at its real 230 km/s and the orbits become long stretched waves, the camera pulls back
// until the whole spiral and Sagittarius A* at its centre are in view, and the Sun runs one full lap (loops).
// Two scenes drawn into one frame, both in galactic axes (x to the Galactic Centre, z to the north pole):
//   galaxy: 1 unit = 1 light year, the Sun starts at the origin, Galactic Centre at (+26,700, 0, 0)
//   solar:  an enlarged inset of the solar system at the Sun's position, on a compressed map (radius = 2.2 sqrt(a AU)),
//           drawn with a camera that is the galaxy camera's offset from the Sun scaled by K, so the two line up exactly
const spec = await fetch('./timeline.json').then(r => r.json());
const F = spec.facts, DUR = spec.duration, PL = spec.planets;
const AU = F.au_km, LY_AU = 63241.08, GC_LY = F.sun_to_galactic_centre_ly;
const VSUN = F.sun_speed_kms * F.year_s / AU;                 // AU per year (about 48.5)
const params = new URLSearchParams(location.search), W = +(params.get('w') || 720), H = Math.round(W * 16 / 9);
const film = document.querySelector('#film');
const renderer = new T.WebGLRenderer({ canvas: film, antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = T.SRGBColorSpace; renderer.autoClear = false;
const FOV = 50;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s); };
const mixv = (a, b, s) => a + (b - a) * s;
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const RAD = Math.PI / 180;

// ---------- ecliptic -> galactic (J2000 rotation, verified: ecliptic pole 60.2 deg from the galactic pole) ----------
const M_EG = new T.Matrix4().set(-0.054876, -0.993821, -0.096476, 0, 0.494109, -0.110991, 0.862286, 0, -0.867666, -0.000352, 0.497147, 0, 0, 0, 0, 1);
const Q_EG = new T.Quaternion().setFromRotationMatrix(M_EG);
const e2g = v => v.clone().applyQuaternion(Q_EG);
const g2e = v => v.clone().applyQuaternion(Q_EG.clone().invert());
const VG = V3(...F.sun_velocity_galactic_kms).normalize();     // direction of the Sun's motion (galactic axes)
const VE = g2e(VG);                                              // same, ecliptic axes: 60.6 deg out of the ecliptic plane
const ECL_N = e2g(V3(0, 0, 1));                                  // ecliptic north in galactic axes

// ---------- clocks ----------
// y: years since J2000.0 (orbits). The orrery opens on today's positions (2026.8), then runs at RATE years per video second.
// school diagram slow, a fast stretch hidden under the loading bar (so the paths already exist at the reveal), then the ride
const RATE = [[0, 0.32], [7.0, 0.32], [7.6, 0.6], [9.2, 0.6], [9.8, 0.26], [23, 0.26], [26, 0.5], [30, 0.5]];
const rateAt = t => { for (let k = 1; k < RATE.length; k++) if (t <= RATE[k][0]) { const [t0, r0] = RATE[k - 1], [t1, r1] = RATE[k]; return mixv(r0, r1, smooth(t0, t1, t)); } return RATE.at(-1)[1]; };
const STEP = 1 / 600, NT = Math.round(DUR / STEP), YR = new Float64Array(NT + 1);
for (let i = 0; i < NT; i++) YR[i + 1] = YR[i] + rateAt((i + 0.5) * STEP) * STEP;
const rawYear = t => { const x = clamp(t / STEP, 0, NT), i = Math.min(NT - 1, Math.floor(x)); return mixv(YR[i], YR[i + 1], x - i); };
const Y_TODAY = 26.8, yearAt = t => Y_TODAY + rawYear(t);
const T_MOVE = 7.4, Y_MOVE = yearAt(T_MOVE);
// the school picture: every planet starts in one straight row from the Sun (as in the textbook), then the real clock runs
const ALIGN = Number(new URLSearchParams(location.search).get('align') || 200);
const SPREAD = [0, 150, 255, 35, 200, 300, 55, 235];          // start angles: planets spread round the Sun so each one reads on its own
PL.forEach((p, i) => { p.L0 = (((ALIGN + SPREAD[i] - 360 * Y_TODAY / p.P) % 360) + 360) % 360; });
// the opening shows every planet visibly going round (lap times in seconds below, Kepler order kept); from 7 s on, the real clock
const HOOK_LAP = [2.4, 3.4, 4.4, 6.2, 11, 16, 23, 30], T_HOOK = 7.0, R_HOOK = 0.32;
const hookEx = (i, t) => (PL[i].P / HOOK_LAP[i] - R_HOOK) * Math.min(Math.max(t, 0), T_HOOK);
const HOOKDY = PL.map(() => 0);
const spinHours = t => t * 4;                                    // planet rotation runs at 4 hours per video second

// ---------- planets: J2000 Kepler elements (mean longitude L0 at J2000), on a compressed map ----------
// each orbit is scaled by k = 2.2 / sqrt(a), which keeps its shape and the Sun at its focus; sizes enlarged as R^0.5
const DS = 2.2;
PL.forEach(p => { p.n = 2 * Math.PI / p.P; p.M0 = (p.L0 - p.peri) * RAD + p.n * hookEx(PL.indexOf(p), T_HOOK); p.k = DS / Math.sqrt(p.a); p.R = 0.26 * Math.pow(p.R_km / 6371, 0.5); });
const VD = VSUN * DS * 0.30;                                     // the Sun's speed on the map, slowed about 3.3x so every planet's wave is visible (stylised, said in the caption)
function kepler(p, y) {
  const M = p.M0 + p.n * y; let E = M; for (let k = 0; k < 6; k++) E -= (E - p.e * Math.sin(E) - M) / (1 - p.e * Math.cos(E));
  const xv = p.a * (Math.cos(E) - p.e), yv = p.a * Math.sqrt(1 - p.e * p.e) * Math.sin(E);
  const w = (p.peri - p.node) * RAD, O = p.node * RAD, I = p.i * RAD;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return V3((cO * cw - sO * sw * cI) * xv + (-cO * sw - sO * cw * cI) * yv, (sO * cw + cO * sw * cI) * xv + (-sO * sw + cO * cw * cI) * yv, (sw * sI) * xv + (cw * sI) * yv);
}
// GLSL version with the same constants, baked per planet
const keplerGLSL = (p, fn) => { const w = (p.peri - p.node) * RAD, O = p.node * RAD, I = p.i * RAD, f = x => x.toFixed(8);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return `vec3 ${fn}(float y){ float M = ${f(p.M0)} + ${f(p.n)}*y; float E = M; for (int k=0;k<5;k++) E -= (E - ${f(p.e)}*sin(E) - M)/(1. - ${f(p.e)}*cos(E));
    float xv = ${f(p.a)}*(cos(E) - ${f(p.e)}), yv = ${f(p.a * Math.sqrt(1 - p.e * p.e))}*sin(E);
    return vec3(${f(cO * cw - sO * sw * cI)}*xv + ${f(-cO * sw - sO * cw * cI)}*yv, ${f(sO * cw + cO * sw * cI)}*xv + ${f(-sO * sw + cO * cw * cI)}*yv, ${f(sw * sI)}*xv + ${f(cw * sI)}*yv); }`; };
const posEcl = (i, y) => kepler(PL[i], y);                        // Sun-relative, ecliptic axes, AU

// ---------- the myth: the viral vortex (tight coils, orbital planes square to the motion, planets trailing in a cone) ----------
const MYTH = PL.map((p, i) => ({ r: 0.55 * Math.sqrt(p.a) + 0.15, w: 2 * Math.PI * 0.55 / Math.pow(p.P, 0.35), lag: 0.9 * Math.sqrt(p.a) + 0.2 * i, ph: i * 2.1 }));
const MYTHR = [0.2, 0.28, 0.3, 0.24, 0.55, 0.42, 0.36, 0.36];           // enlarged planet radii in the hook, so each shows its surface
const MYTH_V = 2.2, MYTH_AX = V3(0.25, 0.35, 1).normalize();     // myth-world units per video second; screen-up-ish axis
const mythE1 = V3(1, 0, 0).cross(MYTH_AX).normalize(), mythE2 = MYTH_AX.clone().cross(mythE1).normalize();
const mythPos = (i, s) => { const m = MYTH[i], a = m.w * s + m.ph; return mythE1.clone().multiplyScalar(m.r * Math.cos(a)).addScaledVector(mythE2, m.r * Math.sin(a)).addScaledVector(MYTH_AX, MYTH_V * s - m.lag); };

// ---------- scenes and cameras ----------
const sSolar = new T.Scene(), sGal = new T.Scene();
const camS = new T.PerspectiveCamera(FOV, 9 / 16, 1e-3, 1e9), camG = new T.PerspectiveCamera(FOV, 9 / 16, 1, 1e8);
const U = { uH: { value: H }, uAspect: { value: 9 / 16 }, uTime: { value: 0 } };
const tex = (url, srgb = false) => new Promise(res => new T.TextureLoader().load(url, t => { t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; res(t); }));
const LOGV = ['#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform float uH; uniform float uAspect;\n', '\n#include <logdepthbuf_vertex>\n'];
const LOGF = ['#include <logdepthbuf_pars_fragment>\n', '\n#include <logdepthbuf_fragment>\n'];
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0; for (let k = 0; k < 6; k++) u += rnd(); return u - 3; };
const NOISE = `vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return -1.+2.*fract(sin(p)*43758.5453); }
  float n3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
    return mix(mix(mix(dot(h3(i),f), dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x), mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)), dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
               mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)), dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x), mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)), dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }
  vec3 cell(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z);
      vec3 o = 0.5 + 0.5*h3(i+g); vec3 r = g + o - f; float d = dot(r,r); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return vec3(sqrt(d1), sqrt(d2), 0.); }`;
function pointsMat(key, vs, fs, extra = {}, blending = T.AdditiveBlending) {
  const m = new T.ShaderMaterial({ uniforms: { ...U, uA: { value: 1 }, ...extra }, transparent: true, depthWrite: false, blending, vertexShader: vs, fragmentShader: fs });
  m.customProgramCacheKey = () => key; return m;
}
function pointCloud(scene, pos, attrs, mat) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  for (const [k, [arr, n]] of Object.entries(attrs)) g.setAttribute(k, new T.Float32BufferAttribute(arr, n));
  const p = new T.Points(g, mat); p.frustumCulled = false; scene.add(p); return p;
}
function sprite(scene, size, key, frag, extra = {}) {   // camera-facing quad, additive
  const m = new T.ShaderMaterial({ uniforms: { ...U, uA: { value: 1 }, ...extra }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.-1.; float sc = length(modelMatrix[0].xyz); gl_Position = projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.) + vec4(position.xy*sc, 0., 0.)); }`, fragmentShader: frag });
  m.customProgramCacheKey = () => key; const s = new T.Mesh(new T.PlaneGeometry(size, size), m); s.frustumCulled = false; s.renderOrder = -1; scene.add(s); return s;
}


// ================= SOLAR SCENE (map units, Sun at origin) =================
// sky for the myth: stars plus the Milky Way band, laid along the true galactic plane (so it crosses the ecliptic at 60 deg)
const sky = new T.Group(); sSolar.add(sky);
{
  const pos = [], c = [];
  for (let i = 0; i < 16000; i++) { const u = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, s = Math.sqrt(1 - u * u); pos.push(9e4 * s * Math.cos(a), 9e4 * s * Math.sin(a), 9e4 * u); c.push(Math.pow(rnd(), 5), rnd()); }
  const m = pointsMat('sky', `uniform float uH; attribute vec2 aC; varying vec2 vC; void main(){ vC = aC; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize = aC.x >= 0. ? (1.2 + 3.2*aC.x)*uH/1280. : 1.7*uH/1280.; }`,
    `uniform float uA; varying vec2 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard;
      vec3 col; float b; if (vC.x >= 0.) { col = vC.y < .2 ? vec3(.62,.72,1.) : vC.y < .7 ? vec3(1.,.96,.9) : vec3(1.,.8,.6); b = .28 + 1.1*vC.x; }
      else { col = mix(vec3(.62,.66,.86), vec3(1.,.85,.68), vC.y); b = -vC.x*.42; }
      gl_FragColor = vec4(col*b*(1.-r)*uA, 1.); }`);
  pointCloud(sky, pos, { aC: [c, 2] }, m);
}
// the Milky Way all round us: baked panorama in galactic coordinates (gen_sky.py), on a sphere that follows the camera
const skyTex = await new Promise(res => new T.TextureLoader().load('assets/sky.jpg', t => { t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; res(t); /* no mips: the longitude seam would pick the smallest one */ }));
const skyMat = new T.ShaderMaterial({ uniforms: { uMap: { value: skyTex }, uA: { value: 1 }, uGain: { value: 1 } }, depthWrite: false, depthTest: false, side: T.BackSide, transparent: true, blending: T.AdditiveBlending,   // additive: the galaxy layer shows through during the pull-out
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D uMap; uniform float uA; uniform float uGain; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float l = atan(d.y, d.x), b = asin(clamp(d.z, -1., 1.));
      vec2 uv = vec2(0.5 - l/6.2831853, 0.5 + b/3.1415927);
      vec3 c = texture2D(uMap, uv).rgb; c = pow(c, vec3(2.2))*uGain;      // to linear light
      gl_FragColor = vec4(c*uA, 1.); }` });
skyMat.customProgramCacheKey = () => 'skysphere';
const skySphere = new T.Mesh(new T.SphereGeometry(8e4, 96, 64), skyMat); skySphere.renderOrder = -10; skySphere.frustumCulled = false; sky.add(skySphere);

// ecliptic group: everything that orbits lives here, in ecliptic axes, rotated into galactic axes
const ecl = new T.Group(); ecl.quaternion.copy(Q_EG); sSolar.add(ecl);
const SU = { ...U, uSunPos: { value: V3() } };

// ---------- the Sun: white-gold photosphere, granulation cells, sunspot groups, faculae, limb prominences ----------
const R_SUN = 696000 / AU;
const sunMesh = new T.Mesh(new T.SphereGeometry(R_SUN, 128, 96), new T.ShaderMaterial({ uniforms: U,
  vertexShader: `${LOGV[0]} varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position/${R_SUN.toFixed(9)}; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix*mv; ${LOGV[1]} }`,
  fragmentShader: `${LOGF[0]} uniform float uTime; varying vec3 vP; varying vec3 vN; varying vec3 vV; ${NOISE}
    void main(){ ${LOGF[1]} vec3 p = normalize(vP);
      vec3 c1 = cell(p*110. + vec3(0., 0., uTime*0.08)); float gran = smoothstep(0.0, 0.3, c1.y - c1.x)*(0.7 + 0.6*n3(p*30.));       // bright cells, dark lanes
      vec3 c2 = cell(p*9. + 4.); float sup = smoothstep(0.0, 0.25, c2.y - c2.x);
      float mu = clamp(dot(vN, vV), 0., 1.);
      // sunspot groups in the activity belts (15-30 deg), umbra + penumbra
      float spot = 0., pen = 0.; float lat = asin(clamp(p.y, -1., 1.));
      for (int k = 0; k < 7; k++){ float fk = float(k); vec3 cdir = normalize(vec3(cos(fk*2.3+0.4), (mod(fk,2.)*2.-1.)*(0.28+0.14*fract(fk*0.37)), sin(fk*2.3+0.4)));
        float d = acos(clamp(dot(p, cdir), -1., 1.)) / (0.018 + 0.016*fract(fk*0.71));
        d += 0.35*n3(p*60. + fk); spot = max(spot, 1. - smoothstep(0.45, 0.6, d)); pen = max(pen, 1. - smoothstep(0.9, 1.25, d)); }
      float limb = 0.32 + 0.68*pow(mu, 0.6);
      vec3 hot = vec3(1., .97, .9), warm = vec3(1., .78, .46), deep = vec3(.95, .45, .15);
      vec3 col = mix(warm, hot, 0.35 + 0.65*gran*(0.75 + 0.25*sup)) * mix(vec3(1.), deep/warm*0.9, pow(1.-mu, 2.2));
      float fac = (1.-sup)*pow(1.-mu, 1.5)*0.35*smoothstep(0.1, 0.5, abs(lat));                              // faculae, bright near the limb
      col *= limb*(1. + fac);
      col *= 1. - 0.55*pen; col = mix(col, vec3(.22,.08,.03), 0.85*spot);
      gl_FragColor = vec4(col*0.62, 1.); }` }));
sunMesh.material.customProgramCacheKey = () => 'sun'; sSolar.add(sunMesh);
const corona = sprite(sSolar, R_SUN * 9, 'corona', `uniform float uA; uniform float uTime; varying vec2 vUv; ${NOISE}
  void main(){ float r = length(vUv)*4.5; float ang = atan(vUv.y, vUv.x); if (r < 0.985) discard;
    float glow = 0.8*exp(-(r-1.)*5.5) + 0.25*exp(-(r-1.)*1.3);
    float streak = pow(0.5+0.5*n3(vec3(cos(ang)*2.6, sin(ang)*2.6, 0.3)), 4.)*exp(-(r-1.)*1.1)*0.9;
    // prominences: arcs of hot plasma standing on the limb (H-alpha pink-red)
    float pr = 0.; for (int k=0;k<5;k++){ float fk = float(k); float a0 = fk*1.31 + 0.6; float da = mod(ang - a0 + 3.14159, 6.28318) - 3.14159;
      float h = 0.06 + 0.05*fract(fk*0.77); float arc = exp(-pow((r - 1. - h*sin(clamp(da/0.09, -1., 1.)*1.5708 + 1.5708))/0.008, 2.)) * step(abs(da), 0.09);
      pr += arc*(0.6 + 0.4*n3(vec3(ang*40., r*30., uTime*0.2 + fk))); }
    vec3 c = vec3(1.,.82,.55)*(glow + streak) + vec3(1., .35, .3)*pr*1.4;
    gl_FragColor = vec4(c*uA*smoothstep(4.5, 1.5, r), 1.); }`);
const sunGlare = sprite(sSolar, 1, 'glare', `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv); float a = exp(-r*7.)*1.2 + exp(-r*2.5)*0.25;
  float rays = pow(abs(cos(atan(vUv.y, vUv.x)*3.)), 40.)*exp(-r*3.)*0.35; gl_FragColor = vec4(vec3(1.,.9,.72)*(a + rays)*(1.-smoothstep(.8,1.,r))*uA, 1.); }`);

const halo = sprite(sSolar, 1, 'halo', `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv);
  vec3 c = vec3(1.,.62,.28)*exp(-r*6.)*0.9 + vec3(1.,.5,.2)*exp(-r*2.6)*0.28 + vec3(.9,.45,.25)*exp(-r*1.2)*0.06;
  gl_FragColor = vec4(c*(1.-smoothstep(.85,1.,r))*uA, 1.); }`);
// ---------- planets ----------
const T_ = {};
for (const n of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon', 'io', 'europa', 'ganymede', 'callisto', 'titan', 'triton', 'earth_day', 'earth_night', 'earth_clouds', 'earth_water'])
  T_[n] = await tex(`assets/${n}.jpg`);
T_.mercury_n = await tex('assets/mercury_normal.png'); T_.moon_n = await tex('assets/moon_normal.png'); T_.rings = await tex('assets/saturn_rings.png');
T_.rings.wrapS = T.ClampToEdgeWrapping; T_.rings.generateMipmaps = false; T_.rings.minFilter = T.LinearFilter;
const RING_IN = 66900 / 58232, RING_OUT = 141000 / 58232;          // in Saturn radii (texture span)

// one generic surface shader: albedo map, optional normal map, limb darkening, atmosphere rim, Saturn ring shadow
function planetMat(key, map, { nrm = null, rim = [0, 0, 0], rimPow = 3, limbK = 0, ringShadow = false, gain = 1.25, amb = 0.015 } = {}) {
  const u = { ...SU, uMap: { value: map }, uNrm: { value: nrm }, uRing: { value: T_.rings }, uRingN: { value: V3(0, 1, 0) }, uCtr: { value: V3() }, uRad: { value: 1 } };
  const m = new T.ShaderMaterial({ uniforms: u,
    vertexShader: `${LOGV[0]} varying vec2 vUv; varying vec3 vNw; varying vec3 vPw; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2;
      void main(){ vUv = uv; vM0 = normalize(modelMatrix[0].xyz); vM1 = normalize(modelMatrix[1].xyz); vM2 = normalize(modelMatrix[2].xyz);
        vNw = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; ${LOGV[1]} }`,
    fragmentShader: `${LOGF[0]} uniform sampler2D uMap; uniform sampler2D uNrm; uniform sampler2D uRing; uniform vec3 uSunPos; uniform vec3 uRingN; uniform vec3 uCtr; uniform float uRad;
      varying vec2 vUv; varying vec3 vNw; varying vec3 vPw; varying vec3 vM0; varying vec3 vM1; varying vec3 vM2;
      void main(){ ${LOGF[1]} vec3 n = normalize(vNw);
        ${nrm ? `vec3 no = texture2D(uNrm, vUv).xyz*2.-1.; vec3 nObj = vec3(no.x, no.z, -no.y); n = normalize(mat3(vM0, vM1, vM2)*nObj);` : ''}
        vec3 L = normalize(uSunPos - vPw), V = normalize(cameraPosition - vPw); float l = dot(n, L), mu = max(dot(normalize(vNw), V), 0.);
        vec3 alb = texture2D(uMap, vUv).rgb;
        float lit = max(l, 0.); ${limbK > 0 ? `lit *= pow(max(dot(normalize(vNw), L), 0.), ${limbK.toFixed(2)}) ; lit = mix(lit, max(l,0.), 0.4);` : ''}
        vec3 col = alb*(${amb.toFixed(3)} + ${gain.toFixed(2)}*lit);
        ${ringShadow ? `{ vec3 p = vPw - uCtr; float dn = dot(L, uRingN); if (abs(dn) > 1e-4) { float tt = -dot(p, uRingN)/dn; if (tt > 0.) { float r = length(p + L*tt)/uRad;
            float a = texture2D(uRing, vec2((r - ${RING_IN.toFixed(5)})/${(RING_OUT - RING_IN).toFixed(5)}, 0.5)).a; if (r > ${RING_IN.toFixed(5)} && r < ${RING_OUT.toFixed(5)}) col *= 1. - 0.88*a; } } }` : ''}
        float fr = pow(1. - mu, ${rimPow.toFixed(1)}); col += vec3(${rim.join(',')})*fr*smoothstep(-0.3, 0.5, dot(normalize(vNw), L));
        gl_FragColor = vec4(col, 1.); }` });
  m.customProgramCacheKey = () => key; return m;
}
const bodies = [];   // { group, spin, mesh, R, i, mat }
function makeBody(i, mat, R, segs = 160) {
  const g = new T.Group(), spin = new T.Group(); g.add(spin); ecl.add(g);
  const mesh = new T.Mesh(new T.SphereGeometry(R, segs, Math.round(segs * 0.75)), mat); spin.add(mesh);
  return { group: g, spin, mesh, R, i, mat };
}
const mats = [
  planetMat('mercury', T_.mercury, { nrm: T_.mercury_n, gain: 1.1, amb: 0.01 }),
  planetMat('venus', T_.venus, { rim: [0.9, 0.75, 0.45], rimPow: 2.5, limbK: 0.6, gain: 0.95 }),
  null,
  planetMat('mars', T_.mars, { rim: [0.7, 0.42, 0.3], rimPow: 4, gain: 1.35 }),
  planetMat('jupiter', T_.jupiter, { rim: [0.35, 0.32, 0.3], rimPow: 3, limbK: 0.45, gain: 1.3 }),
  planetMat('saturn', T_.saturn, { rim: [0.3, 0.28, 0.22], rimPow: 3, limbK: 0.45, ringShadow: true, gain: 1.3 }),
  planetMat('uranus', T_.uranus, { rim: [0.35, 0.5, 0.55], rimPow: 2.5, limbK: 0.7, gain: 0.95 }),
  planetMat('neptune', T_.neptune, { rim: [0.25, 0.4, 0.7], rimPow: 2.5, limbK: 0.5, gain: 1.35 })];
// Earth: Blue Marble day, city lights, clouds, ocean glint, atmosphere (as in The Moon Never Loops, re-lit)
const EU = { ...SU, uDay: { value: T_.earth_day }, uNight: { value: T_.earth_night }, uClouds: { value: T_.earth_clouds }, uWater: { value: T_.earth_water }, uCloudShift: { value: 0 } };
mats[2] = new T.ShaderMaterial({ uniforms: EU,
  vertexShader: `${LOGV[0]} varying vec2 vUv; varying vec3 vNw; varying vec3 vPw; void main(){ vUv = uv; vNw = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w; ${LOGV[1]} }`,
  fragmentShader: `${LOGF[0]} uniform sampler2D uDay; uniform sampler2D uNight; uniform sampler2D uClouds; uniform sampler2D uWater; uniform vec3 uSunPos; uniform float uCloudShift;
    varying vec2 vUv; varying vec3 vNw; varying vec3 vPw;
    void main(){ ${LOGF[1]} vec3 n = normalize(vNw), L = normalize(uSunPos - vPw), V = normalize(cameraPosition - vPw); float l = dot(n, L);
      vec3 day = texture2D(uDay, vUv).rgb; float cl = texture2D(uClouds, vUv + vec2(uCloudShift, 0.)).r; float water = texture2D(uWater, vUv).r;
      float lit = smoothstep(-0.08, 0.25, l);
      day = mix(day, vec3(dot(day, vec3(.3,.5,.2))), 0.15); vec3 col = day*(0.03 + 1.3*max(l, 0.));
      col = mix(col, vec3(1.)*(0.02 + 1.15*max(l,0.)), cl*0.85);
      vec3 Hh = normalize(L + V); col += water*(1.-cl)*vec3(1.,.9,.75)*pow(max(dot(n, Hh), 0.), 60.)*0.9*lit;
      vec3 night = texture2D(uNight, vUv).rgb; col += night*night*vec3(1.4,1.05,0.65)*(1.-lit)*(1.-cl*0.8)*1.8;
      float fr = pow(1. - max(dot(n, V), 0.), 2.6); col += vec3(.35,.6,1.)*fr*smoothstep(-0.25, 0.4, l)*0.9;
      gl_FragColor = vec4(col, 1.); }` });
mats[2].customProgramCacheKey = () => 'earth';
PL.forEach((p, i) => bodies.push(makeBody(i, mats[i], p.R, i >= 4 ? 200 : 160)));
// atmosphere shells (additive, back faces): Earth blue, Venus haze, Mars thin dust, giants faint
const atmoMat = (key, rgb, k) => { const m = new T.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide,
  vertexShader: `${LOGV[0]} varying vec3 vNw; varying vec3 vPw; void main(){ vNw = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; ${LOGV[1]} }`,
  fragmentShader: `${LOGF[0]} uniform vec3 uSunPos; varying vec3 vNw; varying vec3 vPw; void main(){ ${LOGF[1]} vec3 n = normalize(vNw), V = normalize(cameraPosition - vPw);
    float rim = clamp(1. - abs(dot(n, V)), 0., 1.); float side = smoothstep(-0.35, 0.5, dot(n, normalize(uSunPos - vPw)));
    gl_FragColor = vec4(vec3(${rgb.join(',')})*pow(rim, 5.)*${k.toFixed(2)}*side, 1.); }` }); m.customProgramCacheKey = () => key; return m; };
for (const [i, rgb, k, s] of [[1, [1.0, 0.85, 0.55], 1.2, 1.04], [2, [0.32, 0.58, 1.0], 1.6, 1.06], [3, [0.85, 0.55, 0.4], 0.7, 1.03], [4, [0.6, 0.55, 0.5], 0.5, 1.02], [5, [0.6, 0.55, 0.4], 0.5, 1.02], [6, [0.5, 0.8, 0.9], 0.8, 1.03], [7, [0.4, 0.6, 1.0], 0.9, 1.03]])
  bodies[i].group.add(new T.Mesh(new T.SphereGeometry(PL[i].R * s, 96, 64), atmoMat('atmo' + i, rgb, k)));
// Saturn's rings: measured radii (D to F ring), forward-scattering when back-lit, Saturn's shadow across them
const ringU = { ...SU, uRing: { value: T_.rings }, uCtr: { value: V3() }, uRad: { value: PL[5].R } };
const ringMat = new T.ShaderMaterial({ uniforms: ringU, transparent: true, depthWrite: false, side: T.DoubleSide,
  vertexShader: `${LOGV[0]} varying vec3 vPw; varying vec3 vNw; void main(){ vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; vNw = normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); gl_Position = projectionMatrix*viewMatrix*w; ${LOGV[1]} }`,
  fragmentShader: `${LOGF[0]} uniform sampler2D uRing; uniform vec3 uSunPos; uniform vec3 uCtr; uniform float uRad; varying vec3 vPw; varying vec3 vNw;
    void main(){ ${LOGF[1]} vec3 p = vPw - uCtr; float r = length(p)/uRad; float u = (r - ${RING_IN.toFixed(5)})/${(RING_OUT - RING_IN).toFixed(5)}; if (u < 0. || u > 1.) discard;
      vec4 s = texture2D(uRing, vec2(u, 0.5)); vec3 L = normalize(uSunPos - vPw), V = normalize(cameraPosition - vPw);
      float sameSide = sign(dot(L, vNw))*sign(dot(V, vNw));                     // lit face vs unlit face
      float lit = sameSide > 0. ? 0.12 + 0.75*sqrt(abs(dot(L, vNw))) : (1. - s.a)*1.2*sqrt(abs(dot(L, vNw)));   // unlit face: light leaks through the thin parts
      lit = clamp(lit, 0., 1.4);
      float dl = dot(p, L); vec3 perp = p - L*dl; float sh = (dl < 0. && length(perp) < uRad) ? 0.06 : 1.;  // Saturn's shadow on the rings
      gl_FragColor = vec4(s.rgb*lit*sh*1.05, s.a*0.97); }` });
ringMat.customProgramCacheKey = () => 'rings';
const ringMesh = new T.Mesh(new T.RingGeometry(PL[5].R * RING_IN, PL[5].R * RING_OUT, 512, 4), ringMat); ringMesh.renderOrder = 3;
bodies[5].group.add(ringMesh);   // ring lies in the planet's equator: oriented with the tilt group below
// Uranus: thin dark rings (epsilon brightest) seen against the planet and the sky
const uRingMat = new T.ShaderMaterial({ uniforms: { ...SU, uCtr: { value: V3() }, uRad: { value: PL[6].R } }, transparent: true, depthWrite: false, side: T.DoubleSide,
  vertexShader: `${LOGV[0]} varying vec3 vPw; void main(){ vec4 w = modelMatrix*vec4(position,1.); vPw = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; ${LOGV[1]} }`,
  fragmentShader: `${LOGF[0]} uniform vec3 uCtr; uniform float uRad; varying vec3 vPw; void main(){ ${LOGF[1]} float r = length(vPw - uCtr)/uRad;
    float a = 0.; for (int k=0;k<9;k++){ float rk = 1.64 + 0.045*float(k) + (k==8 ? 0.07 : 0.); a += exp(-pow((r - rk)/(k==8 ? 0.006 : 0.0025), 2.))*(k==8 ? 0.9 : 0.35); }
    gl_FragColor = vec4(vec3(.62,.66,.7)*a*0.5, a*0.6); }` });
uRingMat.customProgramCacheKey = () => 'uring';
const uRing = new T.Mesh(new T.RingGeometry(PL[6].R * 1.6, PL[6].R * 2.1, 256, 2), uRingMat); bodies[6].group.add(uRing);

// tilt each planet: IAU north poles (RA, Dec, J2000) turned into ecliptic axes. Venus and Uranus spin backwards, so
// their spin axes are the IAU south poles (tilts of 177 and 98 deg)
const POLES = [[281.01, 61.41], [272.76, 67.16], [0, 90], [317.68, 52.89], [268.06, 64.50], [40.59, 83.54], [257.31, -15.18], [299.36, 43.46]];
const EPS = 23.4393 * RAD;
bodies.forEach((b, i) => { const [ra, de] = POLES[i].map(x => x * RAD), x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de);
  const pole = V3(x, y * Math.cos(EPS) + z * Math.sin(EPS), -y * Math.sin(EPS) + z * Math.cos(EPS)); if (i === 1 || i === 6) pole.negate();
  b.pole = pole; b.tiltQ = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), pole); });
ringMesh.quaternion.setFromUnitVectors(V3(0, 0, 1), V3(0, 1, 0)); uRing.quaternion.copy(ringMesh.quaternion);
// rings and atmospheres must tilt with the planet but not spin: put them under a tilt group
bodies.forEach(b => { const tg = new T.Group(); tg.quaternion.copy(b.tiltQ); b.group.add(tg); b.spin.removeFromParent(); tg.add(b.spin); b.tilt = tg; });
bodies[5].group.remove(ringMesh); bodies[5].tilt.add(ringMesh); bodies[6].group.remove(uRing); bodies[6].tilt.add(uRing);

// moons: the Moon, the Galilean moons, Titan, Triton. Sizes and distances on the enlarged map (distance in host radii), periods slowed
const MOONS = [ // planet, texture, radius km, period days, distance (host radii on the map), phase
  [2, 'moon', 1737, 27.32, 2.6, 2.5], [4, 'io', 1822, 1.769, 1.6, 0.6], [4, 'europa', 1561, 3.551, 2.0, 2.4], [4, 'ganymede', 2634, 7.155, 2.5, 4.1],
  [4, 'callisto', 2410, 16.69, 3.2, 5.5], [5, 'titan', 2575, 15.95, 3.1, 3.9], [7, 'triton', 1353, -5.877, 2.3, 1.0]];
const moonBodies = MOONS.map(([pi, n, rk, per, k, ph]) => { const m = planetMat('moon_' + n, T_[n], n === 'moon' ? { nrm: T_.moon_n, gain: 1.35 } : { gain: 1.3 });
  const mesh = new T.Mesh(new T.SphereGeometry(PL[pi].R * Math.pow(rk / PL[pi].R_km, 0.6), 48, 36), m); ecl.add(mesh); return { mesh, pi, d: k * PL[pi].R, per, ph, mat: m }; });
const posD = (i, y) => kepler(PL[i], y + HOOKDY[i]).multiplyScalar(PL[i].k);  // Sun-relative, ecliptic axes, map units
function moonPos(mb, t, y) { const hp = posD(mb.pi, y), a = 2 * Math.PI * t / (0.6 * Math.pow(Math.abs(mb.per), 0.4)) * Math.sign(mb.per) + mb.ph;
  const eq = bodies[mb.pi].pole, u = V3(1, 0, 0).cross(eq).normalize(), v = eq.clone().cross(u).normalize();
  return hp.addScaledVector(u, mb.d * Math.cos(a)).addScaledVector(v, mb.d * Math.sin(a)); }

// asteroid belt and Kuiper belt (points in the ecliptic, Keplerian shear at their true radii, drawn on the map)
function belt(n, r0, r1, thick, key, rgb, size) {
  const pos = [], a = []; for (let i = 0; i < n; i++) { const r = r0 + (r1 - r0) * Math.pow(rnd(), 0.8); pos.push(r, rnd() * 2 * Math.PI, gauss() * thick); a.push(rnd()); }
  const m = pointsMat(key, `${LOGV[0]} uniform float uY; attribute float aR; varying float vR; void main(){ vR = aR; float r = position.x, th = position.y + 6.2832*uY/pow(r, 1.5), rd = ${DS.toFixed(2)}*sqrt(r);
      vec4 mv = modelViewMatrix*vec4(rd*cos(th), rd*sin(th), position.z*rd, 1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(${size.toFixed(1)}*uH/1280.*(0.6+0.8*aR), 1., 4.); ${LOGV[1]} }`,
    `${LOGF[0]} uniform float uA; varying float vR; void main(){ ${LOGF[1]} vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vec3(${rgb.join(',')})*(0.4+0.6*vR)*(1.-r)*uA, 1.); }`,
    { uY: { value: 0 } });
  return pointCloud(ecl, pos, { aR: [a, 1] }, m);
}
const astBelt = belt(9000, 2.1, 3.3, 0.04, 'ast', [0.85, 0.78, 0.66], 1.6), kuiper = belt(9000, 30, 50, 0.06, 'kuiper', [0.6, 0.7, 0.85], 1.5);

// glow markers so planets stay findable when they are sub-pixel (wide shots); sized in pixels
const glowMat = (key, rgb) => pointsMat(key, `${LOGV[0]} uniform float uPx; void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize = uPx*uH/1280.; ${LOGV[1]} }`,
  `${LOGF[0]} uniform float uA; void main(){ ${LOGF[1]} vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vec3(${rgb.join(',')})*(exp(-r*6.)*1.3 + 0.15*(1.-r))*uA, 1.); }`, { uPx: { value: 14 } });
const PCOL = [[0.8, 0.78, 0.74], [1, 0.9, 0.7], [0.5, 0.8, 1], [1, 0.6, 0.4], [1, 0.85, 0.65], [1, 0.9, 0.7], [0.65, 0.9, 0.95], [0.5, 0.7, 1]];
const moonGlows = MOONS.map((m, k) => { const pc = pointCloud(ecl, [0, 0, 0], {}, glowMat('mg' + k, [1, 0.96, 0.9])); pc.renderOrder = 8; return pc; });
const glows = PL.map((p, i) => { const pc = pointCloud(ecl, [0, 0, 0], {}, glowMat('pg' + i, PCOL[i])); pc.renderOrder = 8; return pc; });

// ---------- paths: screen-space ribbons evaluated in the vertex shader ----------
// P(y) is a GLSL function of the ribbon's parameter, drawn from uStart to uNow; the newest end is widest and brightest.
function ribbonMesh(parent, key, nseg, pfn, rgb, { base = 0.18, pw = 1.6, dash = 0 } = {}) {
  const tau = [], side = [], idx = [];
  for (let k = 0; k <= nseg; k++) { tau.push(k / nseg, k / nseg); side.push(-1, 1); if (k < nseg) { const a = 2 * k; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Array(tau.length * 3).fill(0), 3));
  g.setAttribute('aU', new T.Float32BufferAttribute(tau, 1)); g.setAttribute('aSide', new T.Float32BufferAttribute(side, 1)); g.setIndex(idx);
  const mat = new T.ShaderMaterial({ uniforms: { ...U, uNow: { value: 0 }, uStart: { value: 0 }, uWidth: { value: 3 }, uA: { value: 0 }, uHead: { value: 0.1 }, uRef: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `${LOGV[0]} uniform float uNow; uniform float uStart; uniform float uWidth; uniform float uRef; attribute float aU; attribute float aSide; varying float vU; varying float vSide; varying float vAge; varying float vDep;
      ${pfn}
      void main(){ float y = mix(uStart, uNow, aU); float dt = max((uNow - uStart)/${nseg}., 1e-6); vU = aU; vSide = aSide; vAge = uNow - y;
        mat4 MV = projectionMatrix*viewMatrix*modelMatrix; vec4 p0 = MV*vec4(P(y),1.), p1 = MV*vec4(P(y+dt),1.), pm = MV*vec4(P(y-dt),1.);
        vec2 s1 = p1.xy/max(p1.w,1e-6), sm = pm.xy/max(pm.w,1e-6);
        vec2 dir = (s1 - sm)*vec2(uAspect,1.); dir = length(dir) > 1e-9 ? normalize(dir) : vec2(1.,0.);
        vec2 n = vec2(-dir.y, dir.x)/vec2(uAspect,1.);
        float dep = uRef > 0. ? clamp(uRef/max(p0.w,1e-3), 0.35, 2.6) : 1.; vDep = dep; float w = uWidth*(0.35 + 0.65*aU)*dep;
        gl_Position = p0 + vec4(n*aSide*w/uH*p0.w, 0., 0.); ${LOGV[1]}
        if (p0.w < 1e-6 || p1.w < 1e-6 || pm.w < 1e-6) gl_Position = vec4(0.,0.,-2.,1.); }`,
    fragmentShader: `${LOGF[0]} uniform float uA; uniform float uHead; varying float vU; varying float vSide; varying float vAge; varying float vDep;
      void main(){ ${LOGF[1]} ${dash ? `if (fract(vU*${dash.toFixed(1)}) > 0.5) discard;` : ''} float edge = 1. - vSide*vSide; float head = exp(-vAge/uHead);
        float b = ${base.toFixed(3)} + ${(1 - base).toFixed(3)}*pow(vU, ${pw.toFixed(2)}) + 1.2*head;
        gl_FragColor = vec4(vec3(${rgb.join(',')})*b*edge*uA*clamp(0.45 + 0.55*vDep, 0.4, 1.4), 1.); }` });
  mat.customProgramCacheKey = () => 'rib_' + key;
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; parent.add(mesh); return mat;
}
const f6 = x => x.toFixed(6), v3s = v => `vec3(${v.toArray().map(f6).join(',')})`;
const TRAIL_COL = [[0.85, 0.82, 0.78], [1, 0.85, 0.55], [0.35, 0.85, 0.95], [1, 0.5, 0.32], [1, 0.75, 0.45], [1, 0.88, 0.6], [0.55, 0.9, 0.95], [0.45, 0.65, 1]];
// true paths in the galaxy's frame, relative to the Sun now:  P(y) = V*(y - now) + k*orbit(y)
const trails = PL.map((p, i) => ribbonMesh(ecl, 'trail' + i, 2400, keplerGLSL(p, 'orb') + `vec3 P(float y){ return ${v3s(VE.clone().multiplyScalar(VD))}*(y - uNow) + ${f6(p.k)}*orb(y); }`, TRAIL_COL[i]));
// the orbits themselves (Sun at rest), brightest just behind each planet
// during the lap each planet is smeared into a solid ring (230 million Earth orbits in one lap)
const smears = PL.map((p, i) => ribbonMesh(ecl, 'smear' + i, 720, keplerGLSL(p, 'orb') + `vec3 P(float y){ return ${f6(p.k)}*orb(y); }`, TRAIL_COL[i], { base: 0.9, pw: 1 }));
const rings = PL.map((p, i) => ribbonMesh(ecl, 'ring' + i, 720, keplerGLSL(p, 'orb') + `vec3 P(float y){ return ${f6(p.k)}*orb(y); }`, TRAIL_COL[i], { base: 0.22, pw: 3 }));
// the myth: tight coils trailing in a cone, relative to the myth Sun now
const mythTrails = PL.map((p, i) => { const m = MYTH[i];
  return ribbonMesh(sSolar, 'myth' + i, 2400, `vec3 P(float s){ float a = ${m.w.toFixed(5)}*s + ${m.ph.toFixed(4)}; return ${v3s(mythE1)}*${m.r.toFixed(4)}*cos(a) + ${v3s(mythE2)}*${m.r.toFixed(4)}*sin(a)
         + ${v3s(MYTH_AX)}*(${MYTH_V.toFixed(4)}*(s - uNow) - ${m.lag.toFixed(4)}); }`, TRAIL_COL[i]); });
// the Sun's own path (galaxy frame): a straight gold line behind it; the myth Sun gets a comet tail
const sunTrailMat = new T.ShaderMaterial({ uniforms: { ...U, uLen: { value: 0 }, uA: { value: 0 }, uDir: { value: VE.clone() }, uWidth: { value: 5 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
  vertexShader: `${LOGV[0]} uniform float uLen; uniform vec3 uDir; uniform float uWidth; attribute float aU; attribute float aSide; varying float vU; varying float vSide;
    void main(){ vU = aU; vSide = aSide; vec3 P0 = -uDir*uLen*(1.-aU); mat4 MV = projectionMatrix*viewMatrix*modelMatrix; vec4 p0 = MV*vec4(P0,1.), p1 = MV*vec4(P0 + uDir*0.01*uLen + uDir*1e-4,1.);
      vec2 dir = (p1.xy/max(p1.w,1e-6) - p0.xy/max(p0.w,1e-6))*vec2(uAspect,1.); dir = length(dir) > 1e-9 ? normalize(dir) : vec2(1.,0.); vec2 n = vec2(-dir.y, dir.x)/vec2(uAspect,1.);
      gl_Position = p0 + vec4(n*aSide*uWidth*(0.3+0.7*aU)/uH*p0.w, 0., 0.); ${LOGV[1]} if (p0.w < 1e-6) gl_Position = vec4(0.,0.,-2.,1.); }`,
  fragmentShader: `${LOGF[0]} uniform float uA; varying float vU; varying float vSide; void main(){ ${LOGF[1]} float e = 1. - vSide*vSide; gl_FragColor = vec4(vec3(1.,.82,.5)*e*(0.15 + 0.85*pow(vU, 2.))*uA, 1.); }` });
sunTrailMat.customProgramCacheKey = () => 'suntrail';
{ const tau = [], side = [], idx = []; for (let k = 0; k <= 400; k++) { tau.push(k / 400, k / 400); side.push(-1, 1); if (k < 400) { const a = 2 * k; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Array(tau.length * 3).fill(0), 3)); g.setAttribute('aU', new T.Float32BufferAttribute(tau, 1)); g.setAttribute('aSide', new T.Float32BufferAttribute(side, 1)); g.setIndex(idx);
  const ms = new T.Mesh(g, sunTrailMat); ms.frustumCulled = false; ms.renderOrder = 6; ecl.add(ms); }

// interstellar dust streaming past at the Sun's speed (galaxy frame seen from the Sun): sells the motion
const dustMat = pointsMat('dust', `${LOGV[0]} uniform float uS; uniform vec3 uV; uniform float uBox; attribute float aR; varying float vR;
    void main(){ vR = aR; vec3 p = mod(position - uV*uS + uBox*0.5, uBox) - uBox*0.5; vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv;
      gl_PointSize = clamp((1.2 + 2.0*aR)*uH/1280.*6./max(-mv.z, 0.5), 0.8, 5.); ${LOGV[1]} }`,
  `${LOGF[0]} uniform float uA; varying float vR; void main(){ ${LOGF[1]} vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vec3(.75,.85,1.)*(0.3+0.7*vR)*(1.-r)*uA, 1.); }`,
  { uS: { value: 0 }, uV: { value: VE.clone().multiplyScalar(VD) }, uBox: { value: 40 } });
{ const pos = [], a = []; for (let i = 0; i < 9000; i++) { pos.push((rnd() - 0.5) * 120, (rnd() - 0.5) * 120, (rnd() - 0.5) * 120); a.push(rnd()); } pointCloud(ecl, pos, { aR: [a, 1] }, dustMat); }

// myth Sun (a comet-like glowing ball with a tail) and myth planets (glowing beads)
const mythSun = sprite(sSolar, 1.6, 'mythsun', `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv); float a = smoothstep(0.32, 0.27, r)*1.2 + exp(-r*5.)*0.9;
  gl_FragColor = vec4(vec3(1.,.86,.55)*a*uA, 1.); }`);
const mythBeads = PL.map((p, i) => sprite(sSolar, 0.32 + 0.06 * Math.sqrt(i), 'mb' + i, `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv); float a = smoothstep(0.42, 0.34, r)*1.1 + exp(-r*6.)*0.6;
  gl_FragColor = vec4(vec3(${TRAIL_COL[i].join(',')})*a*uA, 1.); }`));
const mythTail = new T.ShaderMaterial({ uniforms: { ...U, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
  vertexShader: `uniform float uA; uniform float uH; uniform float uAspect; attribute float aU; attribute float aSide; varying float vU; varying float vSide; void main(){ vU = aU; vSide = aSide;
    vec3 ax = vec3(${MYTH_AX.toArray().map(x => x.toFixed(5))}); vec3 P0 = -ax*14.*(1.-aU);
    vec4 p0 = projectionMatrix*viewMatrix*vec4(P0,1.), p1 = projectionMatrix*viewMatrix*vec4(P0 + ax*0.05,1.);
    vec2 dir = normalize((p1.xy/p1.w - p0.xy/p0.w)*vec2(uAspect,1.)); vec2 n = vec2(-dir.y, dir.x)/vec2(uAspect,1.);
    gl_Position = p0 + vec4(n*aSide*(6. + 40.*aU*aU)/uH*p0.w, 0., 0.); }`,
  fragmentShader: `uniform float uA; varying float vU; varying float vSide; void main(){ float e = exp(-vSide*vSide*3.); gl_FragColor = vec4(vec3(1.,.8,.45)*e*pow(vU, 2.5)*0.9*uA, 1.); }` });
mythTail.customProgramCacheKey = () => 'mythtail';
{ const tau = [], side = [], idx = []; for (let k = 0; k <= 200; k++) { tau.push(k / 200, k / 200); side.push(-1, 1); if (k < 200) { const a = 2 * k; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Array(tau.length * 3).fill(0), 3)); g.setAttribute('aU', new T.Float32BufferAttribute(tau, 1)); g.setAttribute('aSide', new T.Float32BufferAttribute(side, 1)); g.setIndex(idx);
  const ms = new T.Mesh(g, mythTail); ms.frustumCulled = false; ms.renderOrder = 4; sSolar.add(ms); }

// ================= GALAXY SCENE (light years; the Sun starts at the origin, the Galactic Centre at +26,700 ly on x) =================
const GC = V3(GC_LY, 0, 0);
// the disc turns with the Sun: the Sun sits close to the spiral pattern's corotation radius, so the arms keep pace with it
const galaxy = new T.Group(); galaxy.position.copy(GC); sGal.add(galaxy);
T_.plate = await tex('assets/galaxy_plate.jpg');
const plateMat = new T.ShaderMaterial({ uniforms: { uMap: { value: T_.plate }, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
  vertexShader: `${LOGV[0]} varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); ${LOGV[1]} }`,
  fragmentShader: `${LOGF[0]} uniform sampler2D uMap; uniform float uA; varying vec2 vUv; void main(){ ${LOGF[1]} vec3 c = texture2D(uMap, vUv).rgb; gl_FragColor = vec4(pow(c, vec3(1.25))*uA, 1.); }` });
plateMat.customProgramCacheKey = () => 'plate';
galaxy.add(new T.Mesh(new T.PlaneGeometry(110000, 110000), plateMat));
// stars drawn from the plate's own light (so they trace the arms, bar and bulge), with a thin disc and a thick bulge
const galStars = await (async () => {
  const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = 'assets/galaxy_plate.jpg'; });
  const S = 768, cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, S, S); const px = cx.getImageData(0, 0, S, S).data;
  const pos = [], c3 = [], c2 = [];
  for (let n = 0; n < 260000;) { const ix = Math.floor(rnd() * S), iy = Math.floor(rnd() * S), o = (iy * S + ix) * 4, r = px[o] / 255, g = px[o + 1] / 255, b = px[o + 2] / 255, l = (r + g + b) / 3;
    if (rnd() > Math.pow(l, 1.2) * 1.8) continue; n++;
    const x = ((ix + rnd()) / S - 0.5) * 110000, y = (0.5 - (iy + rnd()) / S) * 110000, R = Math.hypot(x, y);
    pos.push(x, y, gauss() * (220 + 1900 * Math.exp(-R / 3000)));
    const blue = R > 9000 && rnd() < 0.22, m = Math.max(r, g, b, 0.05);
    if (blue) c3.push(0.68, 0.8, 1); else c3.push(r / m, g / m, b / m);
    c2.push((0.35 + 0.65 * rnd()) * (0.5 + l), blue ? 1 : 0); }
  const m = pointsMat('galstars', `${LOGV[0]} attribute vec3 aCol; attribute vec2 aB; varying vec3 vC; varying float vB; void main(){ vC = aCol; vB = aB.x;
      vec4 mv = modelViewMatrix*vec4(position,1.); vB *= 0.25 + 0.75*smoothstep(2000., 14000., -mv.z); gl_Position = projectionMatrix*mv; gl_PointSize = clamp((1.3 + 1.1*aB.y + 0.6*aB.x)*uH/1280.*mix(1., 40000./max(-mv.z, 1.), 0.25), 1., 4.); ${LOGV[1]} }`,
    `${LOGF[0]} uniform float uA; varying vec3 vC; varying float vB; void main(){ ${LOGF[1]} vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*vB*exp(-r*3.)*0.75*uA, 1.); }`);
  return pointCloud(galaxy, pos, { aCol: [c3, 3], aB: [c2, 2] }, m); })();
// our part of the Orion Spur (within ~5,000 ly of the Sun), with a few pink star-forming nebulae: sharp detail behind the solar system
const neighbourhood = (() => { const pos = [], c = [];
  for (let i = 0; i < 50000; i++) { const r = 5000 * Math.pow(rnd(), 0.75), a = rnd() * 6.283; pos.push(-GC_LY + r * Math.cos(a) + gauss() * 200, r * Math.sin(a) * 0.8, gauss() * (120 + r * 0.04)); c.push(0.25 + 0.75 * Math.pow(rnd(), 3), rnd()); }
  const neb = [[1344, 209, -19], [1600, 263, 0], [2600, 15, -1], [4100, 287, -0.6], [3300, 80, 1.5], [2200, 130, 2]];
  for (const [d, l, b] of neb) for (let j = 0; j < 500; j++) pos.push(-GC_LY + d * Math.cos(l * RAD) + gauss() * 45, d * Math.sin(l * RAD) + gauss() * 45, d * Math.sin(b * RAD) + gauss() * 25), c.push(0.6 + 0.6 * rnd(), -1);
  const m = pointsMat('neigh', `${LOGV[0]} attribute vec2 aC; varying vec2 vC; void main(){ vC = aC; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
      gl_PointSize = clamp((aC.y < 0. ? 2.2 : 1.1 + 1.6*aC.x)*uH/1280., 1., 4.); ${LOGV[1]} }`,
    `${LOGF[0]} uniform float uA; varying vec2 vC; void main(){ ${LOGF[1]} vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard;
      vec3 col = vC.y < 0. ? vec3(1.,.42,.55) : vC.y < .3 ? vec3(1.,.72,.5) : vC.y < .75 ? vec3(1.,.95,.88) : vec3(.62,.75,1.); gl_FragColor = vec4(col*exp(-r*3.5)*vC.x*uA*(vC.y < 0. ? 0.35 : 1.), 1.); }`);
  return pointCloud(galaxy, pos, { aC: [c, 2] }, m); })();
// distant stars all round (follows the camera)
const galSky = new T.Group(); sGal.add(galSky);
{ const pos = [], c = []; for (let i = 0; i < 9000; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u); pos.push(4e6 * s * Math.cos(a), 4e6 * s * Math.sin(a), 4e6 * u); c.push(Math.pow(rnd(), 4), rnd()); }
  const m = pointsMat('galsky', `${LOGV[0]} attribute vec2 aC; varying vec2 vC; void main(){ vC = aC; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize = (1.1 + 2.4*aC.x)*uH/1280.; ${LOGV[1]} }`,
    `${LOGF[0]} uniform float uA; varying vec2 vC; void main(){ ${LOGF[1]} vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; vec3 col = vC.y < .2 ? vec3(.62,.72,1.) : vC.y < .7 ? vec3(1.,.96,.9) : vec3(1.,.8,.6);
      gl_FragColor = vec4(col*(.2 + .9*vC.x)*(1.-r)*uA, 1.); }`);
  pointCloud(galSky, pos, { aC: [c, 2] }, m); }
// the bulge's soft glow (gives the flat plate some volume)
const bulge = sprite(sGal, 1, 'bulge', `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv); gl_FragColor = vec4(vec3(1.,.8,.55)*(exp(-r*9.)*0.9 + exp(-r*3.5)*0.18)*uA, 1.); }`);
bulge.position.copy(GC);
// Sagittarius A*: a dark shadow inside a glowing orange ring, the look of the Event Horizon Telescope image. Shown hugely enlarged.
const bh = sprite(sGal, 1, 'bh', `uniform float uA; uniform float uTime; varying vec2 vUv; ${NOISE}
  void main(){ float r = length(vUv)*2.2; float ang = atan(vUv.y, vUv.x);
    float ring = exp(-pow((r - 1.0)/0.16, 2.)); float knots = 0.65 + 0.35*sin(ang*3. + 0.8 + uTime*0.4) + 0.15*n3(vec3(cos(ang)*3., sin(ang)*3., uTime*0.3));
    float bright = 0.75 + 0.45*cos(ang - 1.9);                         // Doppler beaming: one side brighter
    float halo = exp(-max(r - 1., 0.)*2.5)*0.25;
    vec3 col = vec3(1., .55, .18)*ring*knots*bright*1.5 + vec3(1., .45, .12)*halo;
    float shadow = smoothstep(0.62, 0.78, r);
    gl_FragColor = vec4(col*shadow, uA*max(1. - smoothstep(1.3, 2.2, r), 0.)); }`);
bh.material.blending = T.NormalBlending; bh.renderOrder = 10; bh.position.copy(GC);
// the Sun's orbit around the centre: the lap so far (gold) and the whole circle (dashed); the Sun itself as a gold point
const orbitP = `vec3 P(float y){ float a = 3.14159265 - y; return vec3(${GC_LY.toFixed(1)} + ${GC_LY.toFixed(1)}*cos(a), ${GC_LY.toFixed(1)}*sin(a), 0.); }`;
const lapTrail = ribbonMesh(sGal, 'lap', 1440, orbitP, [1, 0.8, 0.45], { base: 0.25, pw: 1.5 });
const lapCircle = ribbonMesh(sGal, 'lapc', 1440, orbitP, [0.98, 0.9, 0.72], { base: 1, pw: 1, dash: 120 });
// a soft dark patch behind the solar system so its planets stand out against the bright arms
const sunVeil = sprite(sGal, 1, 'veil', `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv); gl_FragColor = vec4(vec3(0.004,0.006,0.012), uA*(1.-smoothstep(0.3, 0.75, r))*0.85); }`);
sunVeil.material.blending = T.NormalBlending; sunVeil.renderOrder = 7;
const galSun = pointCloud(sGal, [0, 0, 0], {}, glowMat('galsun', [1, 0.85, 0.55])); galSun.renderOrder = 9;

// ================= CAMERA =================
const P = (pos, look, up) => ({ pos, look, up: up.clone() });
const slerpDir = (a, b, s) => a.clone().lerp(b, s).normalize();
function blendPose(a, b, s, l0 = 0, l1 = 1) {           // log-distance blend around a moving look point
  const look = a.look.clone().lerp(b.look, smooth(l0, l1, s));
  const da = a.pos.distanceTo(a.look), db = b.pos.distanceTo(b.look);
  const dir = slerpDir(a.pos.clone().sub(a.look).normalize(), b.pos.clone().sub(b.look).normalize(), smooth(0.05, 0.95, s));
  return { pos: look.clone().addScaledVector(dir, Math.exp(mixv(Math.log(da), Math.log(db), s))), look, up: slerpDir(a.up, b.up, s) };
}
function curve(K) { // cubic Hermite through (t, value) keys in log space
  const L = K.map(([t, v]) => [t, Math.log(v)]);
  const m = L.map((k, i) => i === 0 || i === L.length - 1 ? 0 : ((L[i + 1][1] - L[i][1]) / (L[i + 1][0] - L[i][0]) + (L[i][1] - L[i - 1][1]) / (L[i][0] - L[i - 1][0])) / 2);
  return t => { if (t <= L[0][0]) return Math.exp(L[0][1]);
    for (let i = 1; i < L.length; i++) if (t <= L[i][0]) { const h = L[i][0] - L[i - 1][0], s = (t - L[i - 1][0]) / h, s2 = s * s, s3 = s2 * s;
      return Math.exp((2 * s3 - 3 * s2 + 1) * L[i - 1][1] + (s3 - 2 * s2 + s) * h * m[i - 1] + (-2 * s3 + 3 * s2) * L[i][1] + (s3 - s2) * h * m[i]); }
    return Math.exp(L.at(-1)[1]); };
}
// a frame tied to the Sun's motion: f along the motion, s out to the side (away from the Galactic Centre), u = f x s
const fV = VG.clone(), sV = (() => { const d = V3(-Math.cos(18 * RAD), 0, Math.sin(18 * RAD)); return d.addScaledVector(VG, -d.dot(VG)).normalize(); })(), uV = fV.clone().cross(sV).normalize();
const D = (a, b, c) => fV.clone().multiplyScalar(a).addScaledVector(sV, b).addScaledVector(uV, c).normalize();
const UP_IN = VG.clone().addScaledVector(ECL_N, -VG.dot(ECL_N)).normalize();      // the Sun's motion, flattened into the ecliptic
const rotN = (v, deg) => v.clone().applyQuaternion(new T.Quaternion().setFromAxisAngle(ECL_N, deg * RAD));
// the opening: low along the row of planets (Neptune huge in the foreground, the Sun blazing at the far end), then a crane up and round
const ROW = e2g(V3(Math.cos(ALIGN * RAD), Math.sin(ALIGN * RAD), 0)).normalize();
const elev = (v, deg) => v.clone().multiplyScalar(Math.cos(deg * RAD)).addScaledVector(ECL_N, Math.sin(deg * RAD)).normalize();
const OPEN_DIR = elev(rotN(ROW, 80), 30), OPEN_DIR2 = elev(rotN(ROW, 100), 36), CRANE_DIR = elev(rotN(ROW, 118), 44);
const OPEN_UP = ECL_N.clone().addScaledVector(ROW, -0.55).normalize(), OPEN_UP2 = ECL_N.clone().addScaledVector(ROW, -0.3).normalize();   // a rolled, diagonal line of planets
// [t, direction from the Sun to the camera, distance (map units), look point (offset from the Sun), up]
// the moves follow the reference: textbook top-down zoom out; (loading); from ahead looking back down the paths, push in;
// skim the Sun; swing behind and out; wide side view with the motion across the frame; swoop round close; then the galaxy
const WAV = ECL_N.clone().addScaledVector(fV, -ECL_N.dot(fV)).normalize();       // looking square on to the waves
const SIDE = (a, e) => WAV.clone().addScaledVector(fV, a).addScaledVector(fV.clone().cross(WAV), e).normalize();
const KEYS = [
  [0.0, OPEN_DIR, 34, rotN(ROW, 80).multiplyScalar(-2.2), ECL_N],
  [3.4, OPEN_DIR2, 32, rotN(ROW, 100).multiplyScalar(-2), ECL_N],
  [6.8, CRANE_DIR, 31, V3(), ECL_N],
  [8.6, D(0.92, 0.25, 0.3), 70, V3(), uV],
  [9.8, D(0.92, 0.25, 0.3), 52, V3(), uV],
  [11.4, D(0.72, 0.62, 0.22), 6.5, fV.clone().multiplyScalar(-0.6), uV],
  [12.4, D(0.12, 0.96, 0.25), 3.2, fV.clone().multiplyScalar(-0.75), uV],
  [13.4, D(0.2, 0.9, 0.4), 6.5, fV.clone().multiplyScalar(-1.2), uV],
  [15.2, SIDE(0.35, 0.15), 24, fV.clone().multiplyScalar(-2.5), fV],
  [16.8, SIDE(0.25, 0.1), 34, fV.clone().multiplyScalar(-4.5), fV],
  [20.2, SIDE(0.2, -0.05), 38, fV.clone().multiplyScalar(-5.5), fV],
  [21.6, D(0.7, 0.5, 0.6), 9.5, fV.clone().multiplyScalar(-1.2), uV],
  [23.0, D(0.35, 0.4, 0.85), 13, V3(), uV]];
const cr = (p0, p1, p2, p3, s) => 0.5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s * s * s);
const crV = (a, b, c, d, s) => V3(cr(a.x, b.x, c.x, d.x, s), cr(a.y, b.y, c.y, d.y, s), cr(a.z, b.z, c.z, d.z, s));
function solarPose(t) {
  t = clamp(t, KEYS[0][0], KEYS.at(-1)[0]);
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  let s = (t - k1[0]) / (k2[0] - k1[0]); s = s * s * (3 - 2 * s) * 0.5 + s * 0.5;           // soften the joins a little
  const dir = crV(k0[1], k1[1], k2[1], k3[1], s).normalize(), dist = Math.exp(cr(Math.log(k0[2]), Math.log(k1[2]), Math.log(k2[2]), Math.log(k3[2]), s));
  const look = crV(k0[3], k1[3], k2[3], k3[3], s), up = crV(k0[4], k1[4], k2[4], k3[4], s).normalize();
  return P(dir.clone().multiplyScalar(dist), look, up);                                   // camera placed relative to the Sun
}
// the whole galaxy: from 34 deg above the disc on the far side from the centre, the disc's long axis up the frame; slow orbit
function poseB(t) { const q = new T.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.03 * (t - 23));
  return P(GC.clone().addScaledVector(V3(-Math.cos(34 * RAD), 0, Math.sin(34 * RAD)).applyQuaternion(q), 165000), GC.clone(), V3(0, 1, 0).applyQuaternion(q)); }
const T_OUT = 23.0, DG0 = 22000;
const S23 = solarPose(T_OUT);
function galPoseAt(t) {   // the galaxy camera during the pull-out: starts as the solar camera's twin (scaled to light years)
  const k = DG0 / S23.pos.length(), g0 = P(S23.pos.clone().multiplyScalar(k), S23.look.clone().multiplyScalar(k), S23.up);
  return blendPose(g0, poseB(t), smooth(T_OUT, 26.4, t), 0.05, 0.85);
}
const dSAt = curve([[23, S23.pos.length()], [24.2, 30], [25.4, 90], [26.4, 150], [30, 150]]);
// the lap: one full orbit of the Galactic Centre, 230 million years
const T_LAP0 = 26.3, T_LAP1 = 29.4;
const lapPhase = t => { const s = clamp((t - T_LAP0) / (T_LAP1 - T_LAP0)); return 2 * Math.PI * (s - Math.sin(2 * Math.PI * s) / (2 * Math.PI)); };
const sunGal = t => { const a = Math.PI - lapPhase(t); return V3(GC_LY + GC_LY * Math.cos(a), GC_LY * Math.sin(a), 0); };

// ================= OVERLAY =================
const out = document.querySelector('#out'), ctx = out.getContext('2d');
for (const [fam, file] of [['Playfair', 'playfair700.woff2'], ['Orbitron', 'orbitron600.woff2']]) { const ff = new FontFace(fam, `url(assets/${file})`); await ff.load(); document.fonts.add(ff); }
const SERIF = '"Playfair"', TECH = '"Orbitron"', C_CREAM = '#f6ecd8', C_TEAL = '#7fe6ff', C_RED = 'rgb(214,62,48)', C_GOLD = '#ffc864';
const typed = (s, t0, t1, t) => { if (t < t0) return ''; const n = Math.max(1, Math.ceil(s.length * clamp((t - t0) / (t1 - t0)))); return s.slice(0, n); };
function text(s, x, y, size, color, { align = 'center', alpha = 1, spacing = 0, stroke = true, font = TECH, weight = 600, maxW = 870 } = {}) {
  if (!s || alpha <= 0) return; ctx.save(); ctx.globalAlpha = alpha; ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.letterSpacing = spacing + 'px';
  const w = ctx.measureText(s).width; if (w > maxW) { size *= maxW / w; ctx.font = `${weight} ${size}px ${font}`; }
  if (y > 1150 && size >= 30) {   // captions low in the frame sit on a soft dark glow so the bright trails never cut through them
    const bw = Math.min(maxW, w) / 2 + size * 1.2, cx = align === 'center' ? x : align === 'left' ? x + w / 2 : x - w / 2;
    ctx.save(); ctx.translate(cx, y); ctx.scale(bw, size * 1.1); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(2,5,14,.72)'); g.addColorStop(0.6, 'rgba(2,5,14,.5)'); g.addColorStop(1, 'rgba(2,5,14,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore(); }
  if (stroke) { ctx.lineWidth = Math.max(4, size * 0.13); ctx.strokeStyle = 'rgba(3,6,14,.9)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 20; ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore();
}
function goldText(s, x, y, size, alpha) {   // the title: gold serif with a soft glow, like the reference
  if (!s || alpha <= 0) return; ctx.save(); ctx.globalAlpha = alpha; ctx.font = `700 ${size}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(s).width; if (w > 880) { size *= 880 / w; ctx.font = `700 ${size}px ${SERIF}`; }
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2); g.addColorStop(0, '#fff1c2'); g.addColorStop(0.55, '#ffcf6e'); g.addColorStop(1, '#e79a3c');
  ctx.lineWidth = size * 0.14; ctx.strokeStyle = 'rgba(8,6,4,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y);
  ctx.shadowColor = 'rgba(255,170,60,.55)'; ctx.shadowBlur = size * 0.5; ctx.fillStyle = g; ctx.fillText(s, x, y); ctx.restore();
}
function chip(s, x, y, size, alpha = 1) {
  if (!s || alpha <= 0) return; ctx.save(); ctx.globalAlpha = alpha; ctx.font = `600 ${size}px ${TECH}`; const w = ctx.measureText(s).width, px = size * 0.5, h = size * 1.5;
  ctx.fillStyle = C_RED; ctx.beginPath(); ctx.roundRect(x - w / 2 - px, y - h / 2, w + 2 * px, h, size * 0.25); ctx.fill();
  ctx.fillStyle = '#fff3e0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y + size * 0.04); ctx.restore();
}
function ringMark(x, y, r, alpha) { if (alpha <= 0) return; ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = '#ff6a50'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore(); }
const projWith = (cam, v) => { const q = v.clone().project(cam); const p = v.clone().applyMatrix4(cam.matrixWorldInverse); return [(q.x + 1) / 2 * 1080, (1 - q.y) / 2 * 1920, p.z < 0]; };
const grain = [...Array(6)].map((_, k) => { const c = document.createElement('canvas'); c.width = 270; c.height = 480; const x = c.getContext('2d'); const im = x.createImageData(270, 480); let s = 99 + k * 7;
  for (let i = 0; i < im.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return c; });
function state(t) { return { myr: F.galactic_year_myr * lapPhase(t) / (2 * Math.PI) }; }
window.stateAt = state;

// the loading bar: a glowing cyan tube that starts bent like a boomerang, straightens, fills, then says COMPLETE
function loadingBar(t) {
  const a = smooth(7.0, 7.2, t) * (1 - smooth(9.45, 9.62, t)); if (a <= 0) return;
  const cx = 540, cy = 980, half = 270, bend = 150 * (1 - smooth(7.1, 8.1, t)) * (1 + 0.15 * Math.sin(t * 9)), tilt = -0.28 * (1 - smooth(7.1, 8.1, t));
  const pt = u => { const x = (u - 0.5) * 2 * half, y = -bend * (1 - Math.pow(2 * u - 1, 2)) + bend * 0.45; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; };
  const path = (u0, u1) => { ctx.beginPath(); for (let k = 0; k <= 60; k++) { const [x, y] = pt(u0 + (u1 - u0) * k / 60); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
  const fill = smooth(7.5, 8.85, t), done = t >= 8.9;
  ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // outer tube
  ctx.shadowColor = 'rgba(80,220,255,.95)'; ctx.shadowBlur = 40; ctx.strokeStyle = 'rgba(150,240,255,.95)'; ctx.lineWidth = 46; path(0, 1); ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(6,20,36,.92)'; ctx.lineWidth = 34; path(0, 1); ctx.stroke();
  // the fill
  if (fill > 0.005) { ctx.shadowColor = 'rgba(90,230,255,1)'; ctx.shadowBlur = 30; ctx.strokeStyle = done ? '#bff6ff' : '#5fe2ff'; ctx.lineWidth = 24; path(0, fill); ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 6; path(0.01, Math.max(0.011, fill - 0.01)); ctx.stroke(); }
  ctx.restore();
  const label = done ? 'COMPLETE' : 'NOW LOADING' + '...'.slice(0, 1 + Math.floor(t * 4) % 3);
  const [lx, ly] = pt(0.5);
  text(label, done ? 540 : lx, (done ? cy : ly) - 82, 40, done ? '#dffaff' : '#bdf3ff', { alpha: a, spacing: 6, align: 'center', stroke: true });
  if (!done) text(`${Math.round(fill * 100)}%`, 540, cy + 92, 34, '#9eeaff', { alpha: a * 0.9, spacing: 4 });
  else text('THE REAL MOTION', 540, cy + 92, 34, '#dffaff', { alpha: a * smooth(8.9, 9.05, t), spacing: 6 });
}

// name tags on every planet (Earth highlighted): in the hook on the orbits, and on the heads of the true paths
const posG = (i, y) => e2g(posD(i, y));
function planetTags(t) {
  const a = (1 - smooth(6.6, 7.0, t)) + smooth(13.6, 14.2, t) * (1 - smooth(22.6, 23.0, t)); if (a <= 0.01) return;
  const y = yearAt(t), f = 1920 / (2 * Math.tan(FOV * RAD / 2));
  const boxes = [], yMax = t < 7 ? 1440 : 1260, hook = t < 7, yMin = hook ? 520 : 450;
  [2, 5, 4, 6, 7, 3, 1, 0].forEach(i => { const p = PL[i], P0 = posG(i, y), [x, yy, front] = projWith(camS, P0); if (!front) return;
    const d = P0.distanceTo(camS.position), r = Math.max(4, PL[i].R * (i === 5 ? 2.3 : 1) / d * f);
    if (x < -20 || x > 1100 || yy < yMin - 40 || yy > yMax + 40 || d < 3) return;
    const earth = i === 2, sz = earth ? 28 : 22, w = p.name.length * sz * 0.8 + 8, hgt = sz * (earth && hook ? 2.3 : 1.3);
    const spots = [[x + r + 10, yy, 'left'], [x - r - 10 - w, yy, 'left'], [x - w / 2, yy - r - hgt * 0.7, 'left'], [x - w / 2, yy + r + sz, 'left']];
    for (const [lx0, ly] of spots) { const lx = Math.min(Math.max(lx0, 90), 990 - w);
      const b = [lx - 4, ly - sz * 0.7, lx + w, ly - sz * 0.7 + hgt]; if (ly < yMin || ly > yMax) continue;
      if (boxes.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1])) continue; boxes.push(b);
      text(p.name, lx, ly, sz, earth ? C_TEAL : C_CREAM, { align: 'left', alpha: a * (earth ? 1 : 0.88), spacing: 2, maxW: 300 });
      if (earth && hook) text('YOU ARE HERE', lx, ly + sz * 1.05, 18, C_TEAL, { align: 'left', alpha: a * 0.85, spacing: 2, maxW: 300 });
      return; } });
}
function overlay(t, st) {
  // the title: big for the hook, then the compact two lines that stay (as in the reference)
  const big = 1 - smooth(6.8, 7.2, t), small = smooth(9.5, 9.9, t);
  goldText('The Biggest Lie', 540, 372, 104, big);
  goldText('School Told You About Planets', 540, 470, 54, big);
  goldText('How the Planets', 540, 330, 62, small);
  goldText('Really Move', 540, 404, 62, small);
  planetTags(t);
  loadingBar(t);
  // captions, low in the safe zone
  const cap = (a0, a1) => smooth(a0, a0 + 0.15, t) * (1 - smooth(a1 - 0.2, a1, t));
  let a = cap(13.6, 16.7); text(typed('THE SUN IS MOVING', 13.6, 14.0, t), 540, 1330, 40, C_CREAM, { alpha: a, spacing: 3 }); text(typed('230 KM/S', 14.0, 14.3, t), 540, 1410, 96, C_GOLD, { alpha: a, spacing: 2 });
  a = cap(16.8, 19.4); text(typed('THE PLANETS FOLLOW', 16.8, 17.2, t), 540, 1340, 40, C_CREAM, { alpha: a, spacing: 3 }); text(typed('IN STRETCHED WAVES', 17.2, 17.6, t), 540, 1408, 58, C_TEAL, { alpha: a, spacing: 2 });
  a = cap(19.5, 22.8); text(typed('HALF THE TIME', 19.5, 19.8, t), 540, 1340, 40, C_CREAM, { alpha: a, spacing: 3 }); text(typed("THEY'RE AHEAD OF THE SUN", 19.8, 20.3, t), 540, 1408, 54, C_GOLD, { alpha: a, spacing: 1 });
  a = cap(23.6, 26.2); text(typed('AND ALL OF IT ORBITS', 23.6, 24.0, t), 540, 1180, 44, C_CREAM, { alpha: a, spacing: 3 });
  chip(t >= 24.2 ? 'SAGITTARIUS A*' : '', 540, 1272, 56, a * smooth(24.2, 24.3, t)); text(typed('A BLACK HOLE · 4 MILLION SUNS', 24.5, 25.0, t), 540, 1365, 32, C_CREAM, { alpha: a, spacing: 2 });
  if (t > 24.2 && t < 26.2) { const [x, y, f] = projWith(camG, GC); if (f && y > 520) ringMark(x, y, 70 + 10 * Math.sin(t * 6), a * 0.7); }
  if (t > 26.2 && t < 29.8) { const [x, y, f] = projWith(camG, sunGal(t)); const ra = smooth(26.2, 26.6, t) * (1 - smooth(29.4, 29.8, t));
    const rr = 12.8 * 1920 / (2 * Math.tan(FOV * RAD / 2) * dSAt(t)) + 16; if (f) { ringMark(x, y, rr, ra * 0.55); if (y > 520 && y < 1100) text('THE SUN + 8 PLANETS', x, y + rr + 34, 24, C_CREAM, { alpha: ra, spacing: 3 }); } }
  a = cap(26.3, 30.2); text(typed('ONE LAP AROUND THE GALAXY', 26.3, 26.8, t), 540, 1190, 40, C_CREAM, { alpha: a, spacing: 2 });
  if (a > 0) { text(`${Math.round(st.myr)}`, 540, 1300, 110, C_GOLD, { alpha: a }); text('MILLION YEARS', 540, 1390, 36, C_CREAM, { alpha: a, spacing: 5 }); }
  // flashes: the reveal after COMPLETE, the Sun skim
  const fl = Math.max(t >= 9.55 ? 0.55 * Math.exp(-(t - 9.55) * 7) : 0, 0.12 * Math.exp(-Math.pow((t - 12.35) / 0.18, 2)));
  if (fl > 0.005) { ctx.save(); ctx.fillStyle = `rgba(255,244,225,${fl})`; ctx.fillRect(0, 0, 1080, 1920); ctx.restore(); }
}
function drawFilm(dim = 0, blurPx = 0) { ctx.save(); if (blurPx > 0.3) ctx.filter = `blur(${blurPx}px)`; ctx.drawImage(film, 0, 0, 1080, 1920); ctx.restore(); ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(10px) brightness(0.85)'; ctx.globalAlpha = 0.4; ctx.drawImage(film, 0, 0, 1080, 1920);
  ctx.filter = 'blur(44px)'; ctx.globalAlpha = 0.34; ctx.drawImage(film, 0, 0, 1080, 1920); ctx.restore();
  if (dim > 0) { ctx.save(); ctx.fillStyle = `rgba(4,10,24,${dim})`; ctx.fillRect(0, 0, 1080, 1920); ctx.restore(); } }

// ================= FRAME =================
const R_SUN_D = 0.6;                                            // the Sun's radius on the map
function setCam(cam, pose, near) { cam.position.copy(pose.pos); cam.up.copy(pose.up); cam.lookAt(pose.look); cam.near = near; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
window.renderAt = function (t, frame = Math.round(t * 30)) {
  t = clamp(t, 0, DUR - 1e-6);
  PL.forEach((p, i) => { HOOKDY[i] = hookEx(i, t) - hookEx(i, T_HOOK); });
  const st = state(t), y = yearAt(t);
  U.uTime.value = t;
  renderer.setClearColor('#050a18', 1); renderer.clear();
  const galA = smooth(23.2, 24.6, t);
  let poseS, sunNdc = null;
  // ---- galaxy layer (the pull-out and the lap) ----
  if (t >= T_OUT) {
    const g = galPoseAt(t), sun = sunGal(t);
    setCam(camG, g, Math.max(1e-3, g.pos.distanceTo(g.look) * 1e-4));
    galSky.position.copy(camG.position);
    const phi = lapPhase(t); galaxy.rotation.z = -phi;
    plateMat.uniforms.uA.value = galA; galStars.material.uniforms.uA.value = galA;
    neighbourhood.material.uniforms.uA.value = 0.22 * galA * (1 - smooth(24.5, 26, t));
    const dGC = camG.position.distanceTo(GC);   // keep Sgr A* and the core visible while the disc is still edge-on
    bulge.scale.setScalar(Math.max(26000, dGC * 0.3)); bulge.material.uniforms.uA.value = 0.4 * galA * (1 + 1.2 * (1 - smooth(25.2, 26.2, t)));
    bh.scale.setScalar(Math.max(6000, dGC * 0.06)); bh.material.uniforms.uA.value = galA;
    lapTrail.uniforms.uStart.value = 0; lapTrail.uniforms.uNow.value = Math.max(phi, 1e-4); lapTrail.uniforms.uWidth.value = 6; lapTrail.uniforms.uHead.value = 0.04;
    lapTrail.uniforms.uA.value = phi > 1e-3 ? 1 : 0;
    lapCircle.uniforms.uStart.value = 0; lapCircle.uniforms.uNow.value = 2 * Math.PI; lapCircle.uniforms.uWidth.value = 2.6; lapCircle.uniforms.uHead.value = 1e-6;
    lapCircle.uniforms.uA.value = 0.45 * smooth(25.4, 26.3, t);
    galSun.position.copy(sun); galSun.material.uniforms.uA.value = 0;
    // the inset camera: the galaxy camera's offset from the Sun times K, so the two line up exactly
    const rel = g.pos.clone().sub(sun), dSv = dSAt(t), K = dSv / rel.length();
    poseS = P(rel.clone().normalize().multiplyScalar(dSv), g.look.clone().sub(sun).multiplyScalar(K), g.up);
    sunNdc = sun.clone().project(camG);
    sunVeil.position.copy(sun); sunVeil.scale.setScalar(2 * 13 * 1.9 / K); sunVeil.material.uniforms.uA.value = smooth(25, 26.3, t);
    if (galA > 0.002) renderer.render(sGal, camG);
    renderer.clearDepth();
  } else poseS = solarPose(t);
  // ---- solar layer ----
  const dS = poseS.pos.distanceTo(V3()), showSolar = 1;
  setCam(camS, poseS, Math.max(2e-4, Math.min(dS, poseS.pos.distanceTo(poseS.look)) * 2e-3));
  if (sunNdc) { const so = V3().project(camS); const k = smooth(T_OUT, T_OUT + 1.2, t); camS.projectionMatrix.elements[8] += (so.x - sunNdc.x) * k; camS.projectionMatrix.elements[9] += (so.y - sunNdc.y) * k; }
  const skyFade = smooth(25.0, 26.1, t); sky.visible = skyFade < 0.999; sky.position.copy(camS.position); skyMat.uniforms.uA.value = 1 - skyFade; skyMat.uniforms.uGain.value = 1.35;
  const lapA = smooth(24.6, 26.0, t), smear = smooth(26.3, 27.0, t);
  bodies.forEach((b, i) => { const pe = posD(i, y); b.group.position.copy(pe); b.group.scale.setScalar(1);
    b.spin.rotation.y = spinHours(t) / Math.abs(PL[i].day_h) * 2 * Math.PI * Math.sign(PL[i].day_h) + i * 1.3; b.group.visible = smear < 0.95;
    glows[i].position.copy(pe); glows[i].material.uniforms.uA.value = smooth(25, 90, dS) * 0.9 * (1 - smear) + 0.75 * smooth(14, 26, dS) * (1 - galA);
    glows[i].material.uniforms.uPx.value = 9 + 1.5 * Math.sqrt(i) + 8 * lapA; });
  for (const m of [...mats, ringMat, uRingMat, ...moonBodies.map(mb => mb.mat)]) m.uniforms.uSunPos.value.set(0, 0, 0);
  mats[5].uniforms.uCtr.value.copy(e2g(posD(5, y))); mats[5].uniforms.uRad.value = PL[5].R; mats[5].uniforms.uRingN.value.copy(e2g(bodies[5].pole));
  ringU.uCtr.value.copy(mats[5].uniforms.uCtr.value); ringU.uRad.value = PL[5].R;
  uRingMat.uniforms.uCtr.value.copy(e2g(posD(6, y))); uRingMat.uniforms.uRad.value = PL[6].R;
  EU.uCloudShift.value = t * 0.003;
  moonBodies.forEach((mb, k) => { mb.mesh.position.copy(moonPos(mb, t, y)); mb.mesh.visible = dS < 100; moonGlows[k].material.uniforms.uA.value = 0; });
  // the Sun, with a big warm halo (the photoreal references' look)
  const sunS = R_SUN_D / R_SUN; sunMesh.scale.setScalar(sunS); corona.scale.setScalar(sunS);
  sunMesh.visible = true; corona.visible = dS < 90; corona.material.uniforms.uA.value = 0.9;
  sunGlare.visible = true; sunGlare.scale.setScalar(Math.max(R_SUN_D * 9, dS * 0.09)); const hookDim = 1 - 0.7 * (1 - smooth(6.6, 7.4, t)); sunGlare.material.uniforms.uA.value = 0.75 * smooth(2.5, 8, dS) * hookDim;
  halo.scale.setScalar(Math.max(R_SUN_D * 14, dS * 0.75)); halo.material.uniforms.uA.value = 0.55 * hookDim * (1 - 0.6 * galA) * (0.35 + 0.65 * smooth(2.5, 9, dS));
  // orbits: drawn in as the planets go round (school), back during the lap
  astBelt.material.uniforms.uY.value = kuiper.material.uniforms.uY.value = y;
  const grow = 1, schoolA = 1 - smooth(T_MOVE, T_MOVE + 0.6, t), restA = schoolA + lapA;
  astBelt.material.uniforms.uA.value = schoolA * 0.45 * grow; kuiper.material.uniforms.uA.value = schoolA * 0.3 * grow;
  rings.forEach((m, i) => { m.uniforms.uNow.value = y + HOOKDY[i]; m.uniforms.uRef.value = t < 9 ? dS : 0; const frac = lapA > 0.01 ? 0.995 : 0.995 * grow; m.uniforms.uStart.value = y - PL[i].P * Math.max(frac, 0.002);
    m.uniforms.uA.value = restA * 0.95 * (1 - smear); m.uniforms.uWidth.value = (t < 9 ? 5 : 4) + 2 * lapA; m.uniforms.uHead.value = 0.02; });
  smears.forEach((m, i) => { m.uniforms.uNow.value = y; m.uniforms.uStart.value = y - PL[i].P; m.uniforms.uA.value = smear * 0.85; m.uniforms.uWidth.value = 4; m.uniforms.uHead.value = 1e-6; });
  const moveA = smooth(T_MOVE, T_MOVE + 0.4, t) * (1 - smooth(24.2, 25.0, t));
  trails.forEach((m, i) => { m.uniforms.uNow.value = y; m.uniforms.uStart.value = Y_MOVE; m.uniforms.uA.value = moveA * (i === 2 ? 1.5 : 0.85);
    m.uniforms.uWidth.value = (i === 2 ? 14 : 8) * (dS < 12 ? 1.3 : 1); m.uniforms.uHead.value = 0.04; });
  sunTrailMat.uniforms.uLen.value = Math.max(0, y - Y_MOVE) * VD; sunTrailMat.uniforms.uA.value = moveA * 1.1; sunTrailMat.uniforms.uWidth.value = dS < 8 ? 60 : 20;
  dustMat.uniforms.uS.value = y - Y_MOVE; dustMat.uniforms.uA.value = smooth(9.6, 10.2, t) * (1 - smooth(22.5, 23.5, t)) * 0.55;
  mythTrails.forEach(m => { m.uniforms.uA.value = 0; }); mythBeads.forEach(b => { b.visible = false; }); mythSun.visible = false; mythTail.uniforms.uA.value = 0;
  const HIDE = (params.get('hide') || '').split(',');
  if (HIDE.includes('halo')) halo.visible = false; if (HIDE.includes('glare')) sunGlare.visible = false; if (HIDE.includes('corona')) corona.visible = false; if (HIDE.includes('belts')) { astBelt.visible = kuiper.visible = false; } if (HIDE.includes('dust')) dustMat.uniforms.uA.value = 0; if (HIDE.includes('sky')) skySphere.visible = false; if (HIDE.includes('ecl')) ecl.visible = false; if (HIDE.includes('sun')) sunMesh.visible = false;
  renderer.render(sSolar, camS);
  const load = smooth(7.0, 7.3, t) * (1 - smooth(9.4, 9.6, t));
  drawFilm(0.32 * load, 12 * load);
  ctx.save(); const v = ctx.createRadialGradient(540, 960, 520, 540, 960, 1250); v.addColorStop(0, 'rgba(2,4,10,0)'); v.addColorStop(1, 'rgba(2,4,10,0.22)'); ctx.fillStyle = v; ctx.fillRect(0, 0, 1080, 1920);
  ctx.globalAlpha = 0.045; ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(grain[frame % 6], 0, 0, 1080, 1920); ctx.restore();
  overlay(t, st);
  return st;
};
window.captureFrame = (t, frame) => { window.renderAt(t, frame); return out.toDataURL('image/jpeg', 0.93).split(',')[1]; };
// fact check helpers for render.cjs
window.factCheck = () => { const beta = Math.asin(VE.z) / RAD; const tilt = Math.acos(ECL_N.z) / RAD;
  let ahead = 0; for (let k = 0; k < 1000; k++) if (posEcl(2, k / 1000).dot(VE) > 0) ahead++;
  return { motionAboveEclipticDeg: beta, eclipticToGalacticPlaneDeg: tilt, earthAheadFraction: ahead / 1000, auPerYear: VSUN,
    axialTiltsDeg: bodies.map(b => +(Math.acos(b.pole.z) / RAD).toFixed(1)), lapMyr: state(T_LAP1).myr }; };
window.renderAt(3.0);
window.ready = true;

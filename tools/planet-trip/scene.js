// Planet Trip: how long to fly from Earth to each planet. Eight rows: Earth on the left, the destination on the right, a rocket
// on each path. All rockets launch together and fly at the same speed (New Horizons' launch speed), so each one's progress is
// elapsed time / its own trip time; Neptune's rocket reaches 100 % on the last beat.
// The clock accelerates (an exponential time-lapse) so the Moon, Venus, Mars and Mercury arrivals are separate moments.
// Orthographic camera in pixel units (x right, y DOWN mapped to -y). Text is drawn later by overlay.py from trips.json.
import * as T from 'three';
const TR = await (await fetch('./trips.json')).json();
const q = new URLSearchParams(location.search); const W = +q.get('w') || 1080, H = Math.round(W * 16 / 9), K = W / 1080;
const film = document.querySelector('#film'), out = document.querySelector('#out'), ctx = out.getContext('2d');
const renderer = new T.WebGLRenderer({ canvas: film, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = T.SRGBColorSpace;
const scene = new T.Scene();
const cam = new T.OrthographicCamera(0, 1080, 0, -1920, -2000, 2000); cam.position.set(0, 0, 1000); cam.lookAt(0, 0, 0);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s); };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const A = '../school-lie/assets/';
const tex = (n, srgb = true) => new Promise(res => new T.TextureLoader().load(A + n, t => { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; res(t); }));

// ---- the clock: elapsed hours at video time t (exponential time-lapse after launch)
const HMAX = TR.rows[TR.rows.length - 1].hours, KX = 9;
window.hoursAt = t => { const u = clamp((t - TR.launch) / (TR.end - TR.launch)); return HMAX * (Math.exp(KX * u) - 1) / (Math.exp(KX) - 1); };
window.arriveAt = h => TR.launch + (TR.end - TR.launch) * Math.log(1 + h / HMAX * (Math.exp(KX) - 1)) / KX;

// ---- light: the Sun off to the upper left, a faint cool fill
const sun = new T.DirectionalLight(0xfff1dc, 3.2); sun.position.set(-700, 380, 520); scene.add(sun);
scene.add(new T.AmbientLight(0x4a5a78, 0.18));
const rimL = new T.DirectionalLight(0x8fb4ff, 0.6); rimL.position.set(600, -200, -300); scene.add(rimL);

// ---- background: deep space gradient, a soft band of Milky Way, a lot of fine stars (a little twinkle)
const bg = document.createElement('canvas'); bg.width = 1080; bg.height = 1920;
{ const g = bg.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 1920); gr.addColorStop(0, '#070a14'); gr.addColorStop(0.5, '#0a0d1a'); gr.addColorStop(1, '#07080f'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1920);
  for (const [x, y, r, c] of [[880, 360, 700, 'rgba(70,60,120,0.16)'], [150, 1500, 800, 'rgba(40,70,110,0.14)'], [600, 1000, 900, 'rgba(90,60,50,0.07)']]) { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 1080, 1920); } }
const STARS = [...Array(1400)].map(() => ({ x: rnd() * 1080, y: rnd() * 1920, r: 0.4 + Math.pow(rnd(), 6) * 2.2, b: 0.25 + 0.75 * rnd(), ph: rnd() * 6.28, w: 0.5 + 2 * rnd(), c: rnd() < 0.15 ? '255,220,180' : rnd() < 0.2 ? '180,200,255' : '255,255,255' }));

// ---- planets
const ROWS = TR.rows, yOf = i => TR.rowTop + i * TR.rowPitch;
const DIAM = { earth: 80, moon: 42, venus: 72, mars: 56, mercury: 46, jupiter: 136, saturn: 112, uranus: 90, neptune: 88 };
const SPIN = { earth: 0.5, moon: 0.08, venus: -0.06, mars: 0.45, mercury: 0.05, jupiter: 1.1, saturn: 1.0, uranus: -0.7, neptune: 0.7 };
const TILT = { earth: 23.4, moon: 6.7, venus: 177, mars: 25.2, mercury: 0, jupiter: 3.1, saturn: 26.7, uranus: 97.8, neptune: 28.3 };
const TX = {}; for (const n of ['earth_day', 'earth_clouds', 'moon', 'venus', 'mars', 'mercury', 'jupiter', 'saturn', 'uranus', 'neptune']) TX[n] = await tex(n + '.jpg');
TX.rings = await tex('saturn_rings.png'); TX.moon_n = await tex('moon_normal.png', false); TX.mercury_n = await tex('mercury_normal.png', false);
function planet(n, x, y) {
  const g = new T.Group(), tilt = new T.Group(), spin = new T.Group(); g.add(tilt); tilt.add(spin); g.position.set(x, -y, 0); scene.add(g);
  tilt.rotation.z = -TILT[n] * Math.PI / 180 * 0.6; tilt.rotation.x = 0.25;
  const R = DIAM[n] / 2, map = TX[n === 'earth' ? 'earth_day' : n];
  const mat = new T.MeshStandardMaterial({ map, roughness: n === 'earth' ? 0.55 : 0.85, metalness: 0, normalMap: TX[n + '_n'] || null });
  const m = new T.Mesh(new T.SphereGeometry(R, 96, 64), mat); spin.add(m);
  if (n === 'earth') { const c = new T.Mesh(new T.SphereGeometry(R * 1.012, 96, 64), new T.MeshStandardMaterial({ map: TX.earth_clouds, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })); spin.add(c); g.userData.clouds = c; }
  // atmosphere glow: a soft rim on the lit side for the planets that have one
  const atm = { earth: [0.45, 0.7, 1.0], venus: [1.0, 0.9, 0.7], mars: [1.0, 0.6, 0.45], jupiter: [1.0, 0.9, 0.75], saturn: [1.0, 0.92, 0.75], uranus: [0.6, 0.95, 1.0], neptune: [0.45, 0.6, 1.0] }[n];
  if (atm) { const am = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Vector3(...atm) }, L: { value: sun.position.clone().normalize() } },
      vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 c; uniform vec3 L; varying vec3 vN; void main(){ float f = pow(1. - abs(vN.z), 2.6); float lit = 0.35 + 0.65*max(dot(vN, normalize(L)), 0.); gl_FragColor = vec4(c*f*lit*0.9, 1.); }' });
    g.add(new T.Mesh(new T.SphereGeometry(R * 1.08, 64, 48), am)); }
  if (n === 'saturn') {   // rings with the real ring texture, mapped radially, tipped toward us
    const rin = R * 1.15, rout = R * 2.35, rg = new T.RingGeometry(rin, rout, 256, 4), uv = rg.attributes.uv, p = rg.attributes.position;
    for (let k = 0; k < p.count; k++) { const rr = Math.hypot(p.getX(k), p.getY(k)); uv.setXY(k, (rr - rin) / (rout - rin), 0.5); }
    TX.rings.wrapS = T.ClampToEdgeWrapping;
    const ring = new T.Mesh(rg, new T.MeshStandardMaterial({ map: TX.rings, transparent: true, side: T.DoubleSide, roughness: 0.9, alphaTest: 0.02 }));
    ring.rotation.x = -Math.PI / 2 + 0.38; ring.rotation.y = -0.32; g.add(ring); }
  return { g, spin, n, R };
}
const earths = ROWS.map((r, i) => planet('earth', TR.xEarth, yOf(i)));
const dests = ROWS.map((r, i) => planet(r.n, TR.xPlanet, yOf(i)));

// ---- rockets: white body, a red nose, fins, a porthole; flame and trail are drawn in 2D on top
function rocket() {
  const g = new T.Group(); const white = new T.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.35, metalness: 0.2 }), red = new T.MeshStandardMaterial({ color: 0xd8462e, roughness: 0.4, metalness: 0.2 });
  const body = new T.Mesh(new T.CylinderGeometry(6.5, 6.5, 30, 24), white); body.rotation.z = -Math.PI / 2; g.add(body);
  const nose = new T.Mesh(new T.ConeGeometry(6.5, 14, 24), red); nose.rotation.z = -Math.PI / 2; nose.position.x = 22; g.add(nose);
  for (const a of [0, 2.09, 4.19]) { const f = new T.Mesh(new T.BoxGeometry(10, 1.6, 9), red); f.position.set(-12, Math.cos(a) * 8, Math.sin(a) * 8); f.rotation.x = a; g.add(f); }
  const win = new T.Mesh(new T.SphereGeometry(2.6, 16, 12), new T.MeshStandardMaterial({ color: 0x6fb6ff, emissive: 0x2a5a90, roughness: 0.2, metalness: 0.5 })); win.position.set(6, 0, 5.4); g.add(win);
  g.rotation.x = 0.5; scene.add(g); return g;
}
const rockets = ROWS.map(() => rocket());
const x0 = i => TR.xEarth + DIAM.earth / 2 + 26, x1 = i => TR.xPlanet - DIAM[ROWS[i].n] / 2 - (ROWS[i].n === 'saturn' ? 70 : 26);
window.rocketX = (i, t) => { const p = clamp(window.hoursAt(t) / ROWS[i].hours); return x0(i) + (x1(i) - x0(i)) * p; };

window.renderAt = function (t, frame = Math.round(t * 30)) {
  const show = sstep(TR.rowsIn[0], TR.rowsIn[1], t);
  earths.concat(dests).forEach((b, k) => { b.spin.rotation.y = SPIN[b.n] * t + k * 0.7; if (b.g.userData.clouds) b.g.userData.clouds.rotation.y = 0.02 * t; });
  ROWS.forEach((r, i) => { const rk = rockets[i], p = clamp(window.hoursAt(t) / r.hours), x = window.rocketX(i, t);
    rk.position.set(x, -yOf(i), 40); rk.rotation.x = 0.5 + 0.8 * t; rk.visible = t > TR.launch - 0.6 && p < 1;
    rk.scale.setScalar(sstep(TR.launch - 0.6, TR.launch - 0.2, t)); });
  renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
  // ---- compose: background, stars, paths and trails, the 3D layer, flames, arrival rings
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(bg, 0, 0);
  for (const s of STARS) { const a = s.b * (0.7 + 0.3 * Math.sin(t * s.w + s.ph)); ctx.fillStyle = `rgba(${s.c},${a})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill(); }
  ROWS.forEach((r, i) => { const y = yOf(i), a = show * clamp((t - TR.rowsIn[0] - i * 0.08) / 0.4);
    // the route: fine dots
    ctx.fillStyle = `rgba(220,225,240,${0.22 * a})`; for (let x = x0(i); x < x1(i); x += 13) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 6.283); ctx.fill(); }
    // the travelled part: a warm glowing trail
    const p = clamp(window.hoursAt(t) / r.hours), xr = window.rocketX(i, t);
    if (t > TR.launch && xr > x0(i) + 2) { const gr = ctx.createLinearGradient(x0(i), 0, xr, 0); gr.addColorStop(0, 'rgba(255,170,80,0.0)'); gr.addColorStop(1, `rgba(255,200,120,${p < 1 ? 0.85 : 0.5})`);
      ctx.strokeStyle = gr; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0(i), y); ctx.lineTo(xr - 18, y); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(6px)'; ctx.lineWidth = 8; ctx.globalAlpha = 0.5; ctx.stroke(); ctx.restore(); } });
  ctx.globalAlpha = show; ctx.drawImage(film, 0, 0, 1080, 1920); ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  ROWS.forEach((r, i) => { const y = yOf(i), p = clamp(window.hoursAt(t) / r.hours), xr = window.rocketX(i, t);
    if (rockets[i].visible && t > TR.launch) { const f = 0.85 + 0.3 * Math.sin(t * 47 + i * 3) + 0.15 * Math.sin(t * 91 + i);   // flame: hot core and a soft plume
      const fl = ctx.createRadialGradient(xr - 24, y, 0, xr - 24, y, 26 * f); fl.addColorStop(0, 'rgba(255,250,220,0.95)'); fl.addColorStop(0.35, 'rgba(255,170,60,0.7)'); fl.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = fl; ctx.beginPath(); ctx.ellipse(xr - 34, y, 26 * f, 8 * f, 0, 0, 6.283); ctx.fill(); }
    // arrival: a ring of light ripples out from the planet, and it keeps a soft glow
    const ta = window.arriveAt(r.hours), da = t - ta;
    if (da > 0) { const R = DIAM[r.n] / 2; const rr = R + 10 + 90 * clamp(da / 0.9), al = 0.6 * (1 - clamp(da / 0.9));
      ctx.strokeStyle = `rgba(255,215,140,${al})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(TR.xPlanet, y, rr, 0, 6.283); ctx.stroke();
      const gl = ctx.createRadialGradient(TR.xPlanet, y, R * 0.8, TR.xPlanet, y, R * 2.2); gl.addColorStop(0, `rgba(255,205,130,${0.07 + 0.25 * (1 - clamp(da / 0.6))})`); gl.addColorStop(1, 'rgba(255,205,130,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(TR.xPlanet, y, R * 2.2, 0, 6.283); ctx.fill(); } });
  // bloom
  ctx.filter = 'blur(10px) brightness(0.7)'; ctx.globalAlpha = 0.45; ctx.drawImage(out, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1;
  ctx.restore();
};
window.captureFrame = (t, frame) => { window.renderAt(t, frame); return out.toDataURL('image/jpeg', 0.94).split(',')[1]; };
window.renderAt(0); window.ready = true;

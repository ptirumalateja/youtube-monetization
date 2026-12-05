// Brain vs AI - Slow Light remake. Canvas 2D, deterministic: window.capture(t) renders time t (s).
'use strict';
const W = 1080, H = 1920;
window.DURATION = 36;
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const X = cv.getContext('2d');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eback = t => { t = clamp(t); const c1 = 2.0, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// palette (Slow Light: navy/charcoal, cream text, warm gold = brain/life, cold teal = machine, red only for markers)
const CREAM = '#f6ecdc', GOLD = '#ffc45c', TEAL = '#5fe0ea', ROSE = '#ff9a7a', RED = '#d63e30';

// ---------- gradient noise ----------
const PERM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(7); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X0 = xi & 255, Y0 = yi & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const aa = PERM[PERM[X0] + Y0], ab = PERM[PERM[X0] + Y0 + 1], ba = PERM[PERM[X0 + 1] + Y0], bb = PERM[PERM[X0 + 1] + Y0 + 1];
  const x1 = lerp(GX[aa] * xf + GY[aa] * yf, GX[ba] * (xf - 1) + GY[ba] * yf, u);
  const x2 = lerp(GX[ab] * xf + GY[ab] * (yf - 1), GX[bb] * (xf - 1) + GY[bb] * (yf - 1), u);
  return lerp(x1, x2, v) * 1.45;
}

// ---------- brain geometry (brain units: 1200 x 960 box, frontal lobe on the left) ----------
function cerebrumPath(c) {
  c.beginPath(); c.moveTo(180, 560);
  c.bezierCurveTo(105, 470, 115, 295, 240, 195);
  c.bezierCurveTo(360, 88, 560, 58, 725, 88);
  c.bezierCurveTo(905, 118, 1062, 232, 1092, 400);
  c.bezierCurveTo(1112, 500, 1082, 580, 1012, 622);
  c.bezierCurveTo(962, 650, 905, 642, 862, 632);
  c.bezierCurveTo(802, 684, 722, 722, 640, 732);
  c.bezierCurveTo(520, 748, 420, 722, 380, 672);
  c.bezierCurveTo(340, 632, 300, 602, 262, 602);
  c.bezierCurveTo(222, 602, 200, 586, 180, 560); c.closePath();
}
function cerebellumPath(c) { c.beginPath(); c.ellipse(905, 688, 158, 92, 0.12, 0, Math.PI * 2); }
function stemPath(c) {
  c.beginPath(); c.moveTo(730, 690); c.bezierCurveTo(760, 760, 770, 830, 772, 935);
  c.lineTo(842, 935); c.bezierCurveTo(840, 840, 836, 760, 818, 690); c.closePath();
}
const FISSURE = []; for (let i = 0; i <= 240; i++) { const t = i / 240; // lateral sulcus: cubic bezier
  const p0 = [318, 612], p1 = [470, 540], p2 = [610, 505], p3 = [770, 470], m = 1 - t;
  FISSURE.push([m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0], m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1]]); }

let GYR; // reaction-diffusion labyrinth, 1200x960 (assets/gyri.png): sulci run along its bright ridges
function gyrV(bx, by) {
  const x = clamp(bx, 0, 1198.999), y = clamp(by, 0, 958.999), xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, i = yi * 1200 + xi;
  return lerp(lerp(GYR[i], GYR[i + 1], fx), lerp(GYR[i + 1200], GYR[i + 1201], fx), fy);
}
function gyriH(bx, by) { const v = gyrV(bx, by); return Math.pow(Math.sin(clamp(1 - v) * Math.PI / 2), .7); }
// Build a lit brain image for region (x0,y0,w,h) in brain units at S px per unit.
function buildBrain(x0, y0, w, h, S, fine) {
  const pw = Math.ceil(w * S), ph = Math.ceil(h * S);
  const maskOf = fn => { const c = mk(pw, ph), g = c.getContext('2d'); g.setTransform(S, 0, 0, S, -x0 * S, -y0 * S); g.fillStyle = '#fff'; fn(g); g.fill(); return g.getImageData(0, 0, pw, ph).data; };
  const mC = maskOf(cerebrumPath), mB = maskOf(cerebellumPath), mT = maskOf(stemPath);
  const blurOf = (fn, r) => { const c = mk(pw, ph), g = c.getContext('2d'); g.filter = `blur(${r * S}px)`; g.setTransform(S, 0, 0, S, -x0 * S, -y0 * S); g.fillStyle = '#fff'; fn(g); g.fill(); return g.getImageData(0, 0, pw, ph).data; };
  const dC = blurOf(cerebrumPath, 70), dB = blurOf(cerebellumPath, 40), dT = blurOf(stemPath, 22);
  const hgt = new Float32Array(pw * ph), reg = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const i = y * pw + x, bx = x0 + x / S, by = y0 + y / S;
    if (mC[i * 4 + 3] > 0) {
      reg[i] = 1; let hv = gyriH(bx, by); if (fine) hv *= .97 + .03 * noise(bx / 6, by / 6);
      if (bx > 280 && bx < 800 && by > 440 && by < 640) { let dm = 1e9; for (const p of FISSURE) { const d = (p[0] - bx) ** 2 + (p[1] - by) ** 2; if (d < dm) dm = d; } hv *= ss(3, 15, Math.sqrt(dm)); }
      hgt[i] = hv;
    } else if (mB[i * 4 + 3] > 0) { reg[i] = 2; const s = Math.sin(by * .5 + (bx - 905) * .09 + noise(bx / 50, by / 50) * 4); hgt[i] = Math.pow(Math.abs(s), .5); }
    else if (mT[i * 4 + 3] > 0) { reg[i] = 3; hgt[i] = .8 + .2 * noise(bx / 20, by / 60); }
  }
  const c = mk(pw, ph), g = c.getContext('2d'), img = g.createImageData(pw, ph), o = img.data;
  const L = [-.45, -.62, .64]; const k = 1 / S;
  for (let y = 1; y < ph - 1; y++) for (let x = 1; x < pw - 1; x++) {
    const i = y * pw + x; const r = reg[i]; if (!r) continue;
    const dm = r === 1 ? dC : r === 2 ? dB : dT, m = r === 1 ? mC : r === 2 ? mB : mT;
    const dome = dm[i * 4 + 3] / 255;
    // dome normal from blurred mask gradient, plus gyri normal
    const q = Math.max(1, Math.round(4 * S)), xa = Math.max(0, x - q), xb = Math.min(pw - 1, x + q), ya = Math.max(0, y - q), yb = Math.min(ph - 1, y + q);
    const gx = (dm[(y * pw + xb) * 4 + 3] - dm[(y * pw + xa) * 4 + 3]) / 255 * 30 / (xb - xa) * 2, gy = (dm[(yb * pw + x) * 4 + 3] - dm[(ya * pw + x) * 4 + 3]) / 255 * 30 / (yb - ya) * 2;
    const hx = (hgt[i + 1] - hgt[i - 1]) * 9 * S, hy = (hgt[i + pw] - hgt[i - pw]) * 9 * S;
    let nx = -(gx * 3.2 + hx * .5), ny = -(gy * 3.2 + hy * .5), nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    const hz = [L[0], L[1], L[2] + 1]; const hl = Math.hypot(...hz); const spec = Math.pow(Math.max(0, (nx * hz[0] + ny * hz[1] + nz * hz[2]) / hl), 24);
    const hv = hgt[i]; const ao = .5 + .5 * hv;
    let cr, cg, cb;
    if (r === 3) { cr = 226; cg = 150; cb = 140; } else if (r === 2) { cr = 240; cg = 160; cb = 150; } else { cr = 250; cg = 176; cb = 160; }
    const sh = (.38 + .8 * dif) * ao * (.3 + .7 * Math.pow(dome, .6));
    // sulci tint deep wine, highlights warm cream
    let R = cr * sh + 255 * spec * .35 * hv, G = cg * sh + 225 * spec * .35 * hv, B = cb * sh + 190 * spec * .35 * hv;
    const sul = Math.pow(1 - hv, 2); R = lerp(R, 110, sul * .6); G = lerp(G, 40, sul * .6); B = lerp(B, 60, sul * .6);
    // warm rim light from the right/back edge
    const rim = Math.pow(1 - dome, 2) * .8; R += 255 * rim * .55; G += 170 * rim * .55; B += 90 * rim * .5;
    o[i * 4] = R; o[i * 4 + 1] = G; o[i * 4 + 2] = B; o[i * 4 + 3] = m[i * 4 + 3];
  }
  g.putImageData(img, 0, 0); return c;
}

// filaments: trace along gyri contours (perpendicular to the noise gradient) inside the cerebrum
function buildFilaments(n, seed) {
  const r = rng(seed), out = []; const probe = mk(1200, 960).getContext('2d'); cerebrumPath(probe);
  for (let k = 0; k < n; k++) {
    let x = 200 + r() * 860, y = 120 + r() * 580; if (!probe.isPointInPath(x, y)) { k--; continue; }
    const pts = [[x, y]], dir = r() < .5 ? 1 : -1, len = 30 + Math.floor(r() * 50);
    for (let s = 0; s < len; s++) {
      const e = 2, gx = gyrV(x + e, y) - gyrV(x - e, y), gy = gyrV(x, y + e) - gyrV(x, y - e), gl = Math.hypot(gx, gy) || 1;
      x += -gy / gl * 9 * dir; y += gx / gl * 9 * dir; if (!probe.isPointInPath(x, y)) break; pts.push([x, y]);
    }
    if (pts.length > 8) out.push({ pts, ph: r(), sp: .6 + r() * .9, w: .8 + r() * 1.4 });
  }
  return out;
}

let BRAIN, BRAIN_GLOW, ZOOMP, FILS;
const ZP = [600, 330]; // zoom target (brain units)
const ZREG = [ZP[0] - 210, ZP[1] - 373, 420, 746], ZS = 3.5;

function drawBrain(c, cx, cy, wid, o = {}) {
  const s = wid / 1200; const glow = o.glow ?? 1, alpha = o.alpha ?? 1;
  c.save(); c.globalAlpha = alpha; c.translate(cx, cy); if (o.rot) c.rotate(o.rot); c.scale(s, s); c.translate(-600, -480);
  if (glow > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha * glow * .85; c.drawImage(BRAIN_GLOW, -150, -150, 1500, 1260); c.globalCompositeOperation = 'source-over'; c.globalAlpha = alpha; }
  c.drawImage(BRAIN, 0, 0);
  if (o.fil) drawFilaments(c, o.fil, o.t || 0, s);
  c.restore();
}
function drawFilaments(c, amt, t, s) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  const n = Math.floor(FILS.length * clamp(amt));
  for (let k = 0; k < n; k++) {
    const f = FILS[k], p = f.pts; const born = clamp((amt * FILS.length - k) / 6);
    const end = Math.max(2, Math.floor(p.length * born));
    c.strokeStyle = `rgba(255,190,90,${.22 * born})`; c.lineWidth = f.w * 5 / Math.max(s, .3) * .5;
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < end; i++) c.lineTo(p[i][0], p[i][1]); c.stroke();
    c.strokeStyle = `rgba(255,230,170,${.75 * born})`; c.lineWidth = f.w * 1.6;
    c.stroke();
    // travelling spark
    const u = ((t * f.sp + f.ph) % 1) * (end - 1), i0 = Math.floor(u), q = p[i0];
    c.fillStyle = `rgba(255,246,220,${.9 * born})`; c.beginPath(); c.arc(q[0], q[1], 4.5 * f.w, 0, 7); c.fill();
  }
  c.restore();
}

// ---------- neurons ----------
function makeNeuron(seed, sc = 1) {
  const r = rng(seed), segs = [];
  const branch = (x, y, a, len, w, d) => {
    let px = x, py = y; const steps = 4;
    for (let s = 0; s < steps; s++) { a += (r() - .5) * .5; const nx = px + Math.cos(a) * len / steps, ny = py + Math.sin(a) * len / steps; segs.push({ x1: px, y1: py, x2: nx, y2: ny, w: w * (1 - s / steps * .35), d }); px = nx; py = ny; }
    if (d < 4) { const k = d < 2 ? 2 : (r() < .7 ? 2 : 1); for (let j = 0; j < k; j++) branch(px, py, a + (j ? 1 : -1) * (.35 + r() * .45), len * (.62 + r() * .15), w * .62, d + 1); }
  };
  const nd = 7; for (let i = 0; i < nd; i++) { const a = Math.PI * .35 + i / nd * Math.PI * 1.4 + (r() - .5) * .3; branch(0, 0, a + Math.PI * .5, 95 * sc, 11 * sc, 0); }
  // axon to the right
  const axon = []; let ax = 30 * sc, ay = 0; for (let i = 0; i < 40; i++) { const nx = ax + 13 * sc, ny = Math.sin(i * .25) * 14 * sc; axon.push({ x1: ax, y1: ay, x2: nx, y2: ny, w: 6 * sc * (1 - i / 60), d: 1 + i / 40 * 3 }); ax = nx; ay = ny; }
  const term = []; const tb = (x, y, a, len, w, d) => { const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len; term.push({ x1: x, y1: y, x2: nx, y2: ny, w, d: 4 + d * .3 }); if (d < 3) { tb(nx, ny, a - .5 - r() * .3, len * .7, w * .7, d + 1); tb(nx, ny, a + .5 + r() * .3, len * .7, w * .7, d + 1); } };
  tb(ax, ay, 0, 40 * sc, 4 * sc, 0);
  return { segs, axon, term, soma: 30 * sc, tip: [ax, ay] };
}
function drawNeuron(c, N, x, y, o = {}) {
  const sc = o.scale || 1, grow = o.grow ?? 1, alpha = o.alpha ?? 1, col = o.col || [255, 196, 92], flip = o.flip ? -1 : 1, axonGrow = o.axon ?? grow;
  c.save(); c.translate(x, y); c.scale(sc * flip, sc); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  const all = [...N.segs.map(s => [s, grow * 5]), ...N.axon.map(s => [s, axonGrow * 5]), ...N.term.map(s => [s, axonGrow * 5])];
  for (const pass of [0, 1]) for (const [s, g] of all) {
    const v = clamp(g - s.d); if (v <= 0) continue;
    const x2 = lerp(s.x1, s.x2, v), y2 = lerp(s.y1, s.y2, v);
    c.strokeStyle = pass ? `rgba(${col[0] * .5 + 127},${col[1] * .5 + 120},${col[2] * .5 + 100},${alpha})` : `rgba(${col[0]},${col[1]},${col[2]},${alpha * .16})`;
    c.lineWidth = pass ? s.w : s.w * 4.5; c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(x2, y2); c.stroke();
  }
  const sr = N.soma * clamp(grow * 3);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, sr * 3.2); g.addColorStop(0, `rgba(255,250,235,${alpha})`); g.addColorStop(.25, `rgba(${col[0]},${col[1]},${col[2]},${alpha * .9})`); g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, sr * 3.2, 0, 7); c.fill();
  c.restore();
}
function neuronPoints(N, n, seed) { // sample points along a neuron (for the galaxy morph)
  const r = rng(seed), segs = [...N.segs, ...N.axon, ...N.term]; const L = segs.map(s => Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * (s.w + 2)); const tot = L.reduce((a, b) => a + b, 0); const pts = [];
  for (let i = 0; i < n; i++) {
    if (i < n * .18) { const a = r() * 7, rr = Math.sqrt(r()) * N.soma * 1.3; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); continue; }
    let u = r() * tot, k = 0; while (u > L[k] && k < segs.length - 1) { u -= L[k]; k++; } const s = segs[k], v = r();
    pts.push([lerp(s.x1, s.x2, v) + (r() - .5) * s.w * 1.2, lerp(s.y1, s.y2, v) + (r() - .5) * s.w * 1.2]);
  }
  return pts;
}

// ---------- props ----------
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function drawChip(c, x, y, s, o = {}) {
  const a = o.alpha ?? 1, t = o.t || 0; c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(s / 200, s / 200);
  // halo
  c.globalCompositeOperation = 'lighter'; const hg = c.createRadialGradient(0, 0, 40, 0, 0, 260); hg.addColorStop(0, 'rgba(60,200,230,.35)'); hg.addColorStop(1, 'rgba(60,200,230,0)'); c.fillStyle = hg; c.fillRect(-260, -260, 520, 520); c.globalCompositeOperation = 'source-over';
  // pins
  c.fillStyle = '#8fb6c4'; for (let i = 0; i < 9; i++) { const p = -84 + i * 21; c.fillRect(p - 4, -128, 8, 30); c.fillRect(p - 4, 98, 8, 30); c.fillRect(-128, p - 4, 30, 8); c.fillRect(98, p - 4, 30, 8); }
  const bg = c.createLinearGradient(-100, -100, 100, 100); bg.addColorStop(0, '#1d3c5a'); bg.addColorStop(1, '#0a1a2c'); c.fillStyle = bg; rrect(c, -100, -100, 200, 200, 16); c.fill();
  c.strokeStyle = 'rgba(120,230,245,.9)'; c.lineWidth = 4; c.stroke();
  // traces
  c.strokeStyle = 'rgba(95,224,234,.55)'; c.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) { const yy = -70 + i * 20; c.beginPath(); c.moveTo(-88, yy); c.lineTo(-62, yy); c.lineTo(-52, yy + (i < 4 ? 8 : -8)); c.stroke(); c.beginPath(); c.moveTo(88, yy); c.lineTo(62, yy); c.lineTo(52, yy + (i < 4 ? 8 : -8)); c.stroke(); }
  const ig = c.createLinearGradient(0, -50, 0, 50); ig.addColorStop(0, '#2b6f8c'); ig.addColorStop(1, '#123a52'); c.fillStyle = ig; rrect(c, -50, -50, 100, 100, 10); c.fill(); c.strokeStyle = TEAL; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#dffbff'; c.font = '600 46px ORB'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = TEAL; c.shadowBlur = 18; c.fillText('AI', 0, 3); c.shadowBlur = 0;
  // blinking data dots
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) { const on = hash(i, Math.floor(t * 12)) > .5; if (!on) continue; const yy = -70 + i * 20; c.fillStyle = 'rgba(160,250,255,.9)'; c.fillRect(-70 + (i % 2) * 126, yy - 2, 8, 4); }
  c.restore();
}
function drawBurger(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s / 240, s / 240);
  const sh = c.createRadialGradient(0, 95, 10, 0, 95, 140); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(-150, 60, 300, 80);
  const g = (y0, y1, a, b) => { const gr = c.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
  c.fillStyle = g(50, 95, '#e0a25a', '#9c5a26'); rrect(c, -110, 52, 220, 40, 18); c.fill();
  c.fillStyle = g(20, 60, '#6b3a22', '#3a1d12'); rrect(c, -118, 22, 236, 38, 18); c.fill();
  c.fillStyle = '#ffcf3d'; c.beginPath(); c.moveTo(-118, 22); for (let i = 0; i <= 6; i++) { const xx = -118 + i * 39; c.lineTo(xx, 22); c.lineTo(xx + 19, 44); } c.lineTo(118, 22); c.lineTo(118, 12); c.lineTo(-118, 12); c.fill();
  c.fillStyle = '#d8402f'; rrect(c, -108, 2, 216, 14, 7); c.fill();
  c.fillStyle = '#62c84a'; c.beginPath(); c.moveTo(-124, 4); for (let i = 0; i <= 12; i++) c.quadraticCurveTo(-124 + i * 20.6 + 10, -14 + (i % 2) * 22, -124 + (i + 1) * 20.6, 2); c.lineTo(124, -8); c.lineTo(-124, -8); c.fill();
  c.fillStyle = g(-120, -2, '#f2b866', '#b86a2c'); c.beginPath(); c.moveTo(-116, -4); c.bezierCurveTo(-116, -110, 116, -110, 116, -4); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(-40, -66, 44, 16, -.3, 0, 7); c.fill();
  c.fillStyle = '#fff2d0'; const r = rng(3); for (let i = 0; i < 14; i++) { const a = r() * Math.PI, rr = 40 + r() * 50; c.save(); c.translate(Math.cos(a) * rr * .95, -8 - Math.sin(a) * rr * .8); c.rotate(r() * 3); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 7); c.fill(); c.restore(); }
  c.restore();
}
function drawBiryani(c, x, y, s, t = 0) {
  c.save(); c.translate(x, y); c.scale(s / 240, s / 240);
  const sh = c.createRadialGradient(0, 70, 10, 0, 70, 170); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(-180, 30, 360, 100);
  // steel plate
  const pg = c.createLinearGradient(0, 20, 0, 90); pg.addColorStop(0, '#eef2f6'); pg.addColorStop(1, '#8c96a4'); c.fillStyle = pg; c.beginPath(); c.ellipse(0, 52, 150, 40, 0, 0, 7); c.fill();
  c.fillStyle = '#c3cad4'; c.beginPath(); c.ellipse(0, 46, 122, 30, 0, 0, 7); c.fill();
  // rice mound
  c.save(); c.beginPath(); c.moveTo(-118, 50); c.bezierCurveTo(-110, -40, 110, -40, 118, 50); c.closePath();
  const rg = c.createLinearGradient(0, -40, 0, 50); rg.addColorStop(0, '#fff1cf'); rg.addColorStop(1, '#e8b860'); c.fillStyle = rg; c.fill(); c.clip();
  const r = rng(12); for (let i = 0; i < 420; i++) { const gx = (r() - .5) * 236, gy = -40 + r() * 92; const k = r(); c.fillStyle = k < .35 ? '#ff9d2e' : k < .55 ? '#ffd257' : k < .62 ? '#fffaf0' : '#f6e6c4';
    c.save(); c.translate(gx, gy); c.rotate(r() * 3.14); c.beginPath(); c.ellipse(0, 0, 7, 2.2, 0, 0, 7); c.fill(); c.restore(); }
  c.restore();
  // chicken leg piece
  c.save(); c.translate(18, -18); c.rotate(-.35);
  const cg = c.createRadialGradient(-10, -8, 4, 0, 0, 46); cg.addColorStop(0, '#d9792e'); cg.addColorStop(1, '#7a3412'); c.fillStyle = cg; c.beginPath(); c.ellipse(0, 0, 44, 28, 0, 0, 7); c.fill();
  c.fillStyle = '#f3e3c6'; rrect(c, 36, -6, 34, 12, 6); c.fill(); c.beginPath(); c.arc(72, -6, 8, 0, 7); c.arc(72, 6, 8, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,220,150,.35)'; c.beginPath(); c.ellipse(-12, -10, 16, 7, -.3, 0, 7); c.fill(); c.restore();
  // fried onions, mint, lemon
  c.fillStyle = '#8a4a1c'; for (let i = 0; i < 18; i++) { c.save(); c.translate((r() - .5) * 170, -22 + r() * 40); c.rotate(r() * 3); c.fillRect(-6, -1.5, 12, 3); c.restore(); }
  c.fillStyle = '#3fae4a'; for (const [lx, ly, a] of [[-60, -14, .4], [-46, -24, -.6], [64, 6, .9]]) { c.save(); c.translate(lx, ly); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 12, 6, 0, 0, 7); c.fill(); c.restore(); }
  c.fillStyle = '#f7e04a'; c.beginPath(); c.moveTo(-112, 52); c.arc(-112, 52, 26, Math.PI * 1.1, Math.PI * 1.9); c.closePath(); c.fill();
  // steam
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (let k = 0; k < 3; k++) { c.strokeStyle = 'rgba(255,245,230,.22)'; c.lineWidth = 10; c.beginPath(); const bx = -40 + k * 40; for (let j = 0; j <= 20; j++) { const yy = -50 - j * 6, xx = bx + Math.sin(j * .35 + t * 3 + k * 2) * 10; j ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
  c.restore();
}
function drawBulb(c, x, y, s, on) {
  c.save(); c.translate(x, y); c.scale(s / 200, s / 200);
  if (on > 0) { c.globalCompositeOperation = 'lighter'; const gg = c.createRadialGradient(0, -40, 10, 0, -40, 330); gg.addColorStop(0, `rgba(255,220,140,${.9 * on})`); gg.addColorStop(.3, `rgba(255,180,80,${.35 * on})`); gg.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = gg; c.fillRect(-330, -370, 660, 660); c.globalCompositeOperation = 'source-over'; }
  c.beginPath(); c.arc(0, -40, 70, Math.PI * .78, Math.PI * 2.22); c.lineTo(28, 50); c.lineTo(-28, 50); c.closePath();
  const bg = c.createRadialGradient(-20, -60, 5, 0, -40, 80); bg.addColorStop(0, on > 0 ? `rgba(255,250,225,${.5 + .5 * on})` : 'rgba(200,215,230,.45)'); bg.addColorStop(1, on > 0 ? `rgba(255,205,120,${.3 + .6 * on})` : 'rgba(110,130,160,.25)');
  c.fillStyle = bg; c.fill(); c.strokeStyle = 'rgba(230,240,255,.7)'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = on > 0 ? `rgba(255,255,230,${.6 + .4 * on})` : 'rgba(120,110,100,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 46); c.lineTo(-10, -30); for (let i = 0; i < 4; i++) c.lineTo(-7 + i * 5, -40 + (i % 2) * 12); c.lineTo(10, -30); c.lineTo(14, 46); c.stroke();
  c.fillStyle = '#9aa3ad'; for (let i = 0; i < 4; i++) { rrect(c, -30, 50 + i * 14, 60, 12, 5); c.fill(); }
  c.fillStyle = '#3b3f46'; c.beginPath(); c.moveTo(-18, 106); c.lineTo(18, 106); c.lineTo(8, 122); c.lineTo(-8, 122); c.fill();
  c.restore();
}

// ---------- backgrounds ----------
let BG, GRAIN, STARS;
function buildBG() {
  const w = 270, h = 480, c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, n1 = noise(x / 60, y / 60) * .5 + .5, n2 = noise(x / 25 + 9, y / 25 + 4) * .5 + .5, v = y / h;
    im.data[i] = 14 + 20 * n1 * n2 + 10 * v; im.data[i + 1] = 16 + 10 * n2 + 6 * (1 - v); im.data[i + 2] = 40 + 26 * n1 - 8 * v; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); BG = c;
  GRAIN = mk(512, 512); const gg = GRAIN.getContext('2d'), gi = gg.createImageData(512, 512); const r = rng(11);
  for (let i = 0; i < 512 * 512; i++) { const v = r() * 255; gi.data[i * 4] = gi.data[i * 4 + 1] = gi.data[i * 4 + 2] = v; gi.data[i * 4 + 3] = 255; } gg.putImageData(gi, 0, 0);
  const sr = rng(5); STARS = []; for (let i = 0; i < 420; i++) STARS.push([sr() * W, sr() * H, sr() * 1.8 + .4, sr(), sr()]);
}
function bg(c, t, o = {}) {
  c.save(); c.imageSmoothingEnabled = true; const s = 1.08 + .03 * Math.sin(t * .3);
  c.translate(W / 2, H / 2); c.scale(s, s); c.translate(-W / 2 + Math.sin(t * .2) * 20, -H / 2); c.drawImage(BG, 0, 0, W, H); c.restore();
  if (o.tint) { c.fillStyle = o.tint; c.fillRect(0, 0, W, H); }
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const [x, y, r, p, q] of STARS) { const tw = .5 + .5 * Math.sin(t * (1 + q * 3) + p * 20); c.fillStyle = `rgba(230,235,255,${(.25 + .55 * tw) * (o.stars ?? 1)})`; const yy = (y - t * 14 * (r - .3) + H) % H; c.fillRect(x, yy, r, r); }
  c.restore();
}
function glowSpot(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); }

// ---------- scenes ----------
function lightning(c, x0, y0, x1, y1, seed, amp, width, col) {
  const r = rng(seed), n = 24, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, env = Math.sin(u * Math.PI); pts.push([lerp(x0, x1, u) + (r() - .5) * amp * .3 * env, lerp(y0, y1, u) + (r() - .5) * amp * env]); }
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
  for (const [w, a] of [[width * 7, .12], [width * 3, .3], [width, 1]]) { c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
  c.restore();
}
function sHook(c, lt, t) {
  bg(c, t);
  const push = eio((lt - 1.25) / 1.3);
  const bw = lerp(780, 940, push), by = lerp(1260, 1200, push);
  glowSpot(c, 540, by, 700, '255,120,90', .22 + .06 * Math.sin(t * 9));
  const cs = lerp(230, 170, push), cy = lerp(780, 700, push);
  glowSpot(c, 540, cy, 420, '60,200,230', .18);
  // electric seam between machine and mind
  const seamY = lerp(925, 880, push), f = Math.floor(t * 30);
  lightning(c, -40, seamY, W + 40, seamY + 6, f * 7 + 1, 46, 2.2, '150,240,255');
  lightning(c, -40, seamY + 4, W + 40, seamY - 4, f * 13 + 5, 30, 1.4, '255,200,140');
  for (let k = 0; k < 3; k++) if (hash(f, k) > .45) lightning(c, 540 + (k - 1) * 50, cy + cs * .55, 540 + (k - 1) * 120 + (hash(f, k + 9) - .5) * 160, seamY, f * 31 + k, 26, 1.6, '170,245,255');
  drawChip(c, 540, cy, cs, { t, alpha: lerp(1, .75, push) });
  drawBrain(c, 540, by, bw, { glow: 1 + .15 * Math.sin(t * 7), fil: .15 + .45 * push, t });
  // sparks
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) { const life = ((t * 1.3 + hash(i, 1)) % 1), x = hash(i, 2) * W, y = seamY - life * 220 * hash(i, 3); c.fillStyle = `rgba(200,245,255,${(1 - life) * .8})`; c.fillRect(x, y, 3, 3); }
  c.restore();
}
function sServers(c, lt, t) {
  c.fillStyle = '#050b16'; c.fillRect(0, 0, W, H);
  const vx = 540, vy = 1060, f = 900, z0 = lt * 2.6;
  const g = c.createRadialGradient(vx, vy, 10, vx, vy, 900); g.addColorStop(0, 'rgba(60,170,220,.35)'); g.addColorStop(1, 'rgba(10,30,60,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // floor + ceiling
  const fl = c.createLinearGradient(0, vy, 0, H); fl.addColorStop(0, '#0b2233'); fl.addColorStop(1, '#16334a'); c.fillStyle = fl; c.fillRect(0, vy, W, H - vy);
  const ce = c.createLinearGradient(0, 0, 0, vy); ce.addColorStop(0, '#12283a'); ce.addColorStop(1, '#081624'); c.fillStyle = ce; c.fillRect(0, 0, W, vy);
  const P = (x, y, z) => [vx + x * f / z, vy + y * f / z];
  for (let side of [-1, 1]) {
    for (let k = 14; k >= 0; k--) {
      const za = k * 1.0 + 1 - (z0 % 1), zb = za + .92; if (za < .25) continue;
      const wx = side * 1.15, top = -1.25, bot = 1.0;
      const a = P(wx, top, za), b = P(wx, top, zb), cc = P(wx, bot, zb), d = P(wx, bot, za);
      const fog = clamp(1 - za / 15);
      c.fillStyle = `rgb(${14 + 26 * fog},${26 + 48 * fog},${40 + 66 * fog})`;
      c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...cc); c.lineTo(...d); c.closePath(); c.fill();
      c.strokeStyle = `rgba(90,170,210,${.35 * fog})`; c.lineWidth = 2; c.stroke();
      // LEDs
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let row = 0; row < 18; row++) for (let col = 0; col < 3; col++) {
        const id = (k + Math.floor(z0)) * 97 + row * 7 + col + (side > 0 ? 5000 : 0); const on = hash(id, Math.floor(t * 8 + hash(id) * 8)) > .45; if (!on) continue;
        const u = .2 + col * .28, v = .06 + row * .05; const zz = lerp(za, zb, u), yy = lerp(top, bot, v); const [px, py] = P(wx, yy, zz);
        const rr = 11 / zz; c.fillStyle = hash(id, 3) > .85 ? `rgba(255,190,90,${fog})` : `rgba(95,224,234,${fog})`; c.fillRect(px - rr, py - rr * .5, rr * 2, rr);
      }
      c.restore();
    }
  }
  // ceiling light strips
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 14; k++) { const z = k + 1 - (z0 % 1); if (z < .3) continue; const a = P(-.5, -1.25, z), b = P(.5, -1.25, z); c.strokeStyle = `rgba(180,235,255,${.7 * clamp(1 - z / 14)})`; c.lineWidth = 14 / z; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
  c.restore();
  glowSpot(c, vx, vy, 260, '120,220,255', .35);
}
const STEAM = []; { const r = rng(21); for (let i = 0; i < 90; i++) STEAM.push([r(), r(), r(), r()]); }
function drawPlant(c, t, cam) {
  // sky
  const sk = c.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#0b1636'); sk.addColorStop(.55, '#2a2a5e'); sk.addColorStop(.8, '#6b4a6e'); sk.addColorStop(1, '#1a1830'); c.fillStyle = sk; c.fillRect(0, 0, W, H);
  c.save(); c.globalCompositeOperation = 'lighter'; for (const [x, y, r, p] of STARS) if (y < H * .5) { c.fillStyle = `rgba(230,235,255,${.3 + .4 * p})`; c.fillRect(x, y, r, r); } c.restore();
  c.save(); c.translate(W / 2, H * .62); c.scale(cam, cam); c.translate(-W / 2, -H * .62);
  const ground = 1480;
  const towers = [[230, 300, 640], [560, 330, 700], [880, 280, 600]];
  // steam behind
  const puff = (front) => { for (let ti = 0; ti < 3; ti++) { const [tx, tw, th] = towers[ti]; for (let i = 0; i < 30; i++) { const s = STEAM[ti * 30 + i]; if ((s[3] > .5) !== front) continue; const life = (t * .22 + s[0]) % 1;
    const px = tx + (s[1] - .5) * tw * .4 + life * 180 + Math.sin(life * 6 + s[2] * 6) * 30, py = ground - th - life * 700, rr = tw * (.22 + life * .55);
    const g = c.createRadialGradient(px, py, 0, px, py, rr); const a = .55 * (1 - life) * (life < .1 ? life * 10 : 1);
    g.addColorStop(0, `rgba(235,230,245,${a})`); g.addColorStop(.6, `rgba(190,180,215,${a * .5})`); g.addColorStop(1, 'rgba(160,150,200,0)'); c.fillStyle = g; c.fillRect(px - rr, py - rr, rr * 2, rr * 2); } } };
  puff(false);
  for (const [tx, tw, th] of towers) {
    const top = ground - th, hw = tw / 2, tw2 = hw * .68, waist = hw * .58;
    c.beginPath(); c.moveTo(tx - hw, ground); c.quadraticCurveTo(tx - waist * .95, top + th * .45, tx - tw2, top); c.lineTo(tx + tw2, top); c.quadraticCurveTo(tx + waist * .95, top + th * .45, tx + hw, ground); c.closePath();
    const g = c.createLinearGradient(tx - hw, 0, tx + hw, 0); g.addColorStop(0, '#3a3e5c'); g.addColorStop(.35, '#8a88a8'); g.addColorStop(.6, '#6b6a8c'); g.addColorStop(1, '#262840'); c.fillStyle = g; c.fill();
    const v = c.createLinearGradient(0, top, 0, ground); v.addColorStop(0, 'rgba(255,200,150,0)'); v.addColorStop(1, 'rgba(255,170,90,.35)'); c.fillStyle = v; c.fill();
    c.fillStyle = '#1b1c30'; c.beginPath(); c.ellipse(tx, top, tw2, 12, 0, 0, 7); c.fill();
  }
  puff(true);
  // plant buildings + lights
  c.fillStyle = '#121328'; c.fillRect(0, ground - 40, W, 60); for (let i = 0; i < 9; i++) { const x = i * 125 + 20, h = 40 + hash(i, 4) * 90; c.fillRect(x, ground - h, 100, h); }
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { const x = hash(i, 5) * W, y = ground - hash(i, 6) * 110; const tw = .6 + .4 * Math.sin(t * 4 + i); c.fillStyle = `rgba(255,200,110,${tw})`; c.fillRect(x, y, 4, 3); } c.restore();
  glowSpot(c, 540, ground, 700, '255,160,80', .25);
  // pylons
  c.strokeStyle = 'rgba(30,30,55,1)'; c.lineWidth = 3; for (const px of [70, 1010]) { c.beginPath(); c.moveTo(px - 30, ground); c.lineTo(px, ground - 230); c.lineTo(px + 30, ground); c.moveTo(px - 40, ground - 190); c.lineTo(px + 40, ground - 190); c.stroke(); }
  const gr = c.createLinearGradient(0, ground, 0, H); gr.addColorStop(0, '#191a30'); gr.addColorStop(1, '#2a2440'); c.fillStyle = gr; c.fillRect(-200, ground + 18, W + 400, H);
  c.restore();
}
function sPlant(c, lt, t) { drawPlant(c, t, lerp(1.0, 1.08, eo(lt / 1.2))); }
const NB = makeNeuron(42, 1);
function wirePath(c, pts) { c.beginPath(); c.moveTo(...pts[0]); c.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); }
function bez(p, u) { const m = 1 - u; return [0, 1].map(k => m * m * m * p[0][k] + 3 * m * m * u * p[1][k] + 3 * m * u * u * p[2][k] + u * u * u * p[3][k]); }
function sBurger(c, lt, t) {
  bg(c, t);
  const on = ss(.72, .85, lt);
  const brainX = 540, brainY = 1090, bw = 560;
  const stem = [brainX + (805 - 600) * bw / 1200, brainY + (930 - 480) * bw / 1200];
  const A = [[300, 1420], [300, 1250], [stem[0] - 60, stem[1] + 220], stem];
  const B = [stem, [stem[0] + 60, stem[1] + 220], [800, 1250], [800, 1350]];
  c.save(); c.lineWidth = 5; c.strokeStyle = 'rgba(200,190,180,.55)'; wirePath(c, A); c.stroke(); wirePath(c, B); c.stroke(); c.restore();
  glowSpot(c, brainX, brainY, 520, '255,130,90', .18 + .2 * on);
  drawBrain(c, brainX, brainY, bw * lerp(.96, 1, eo(lt / .4)), { glow: .8 + .5 * on, fil: .1 + .5 * ss(.4, 1.2, lt), t });
  drawBiryani(c, 285, 1480, 300, t);
  drawBulb(c, 800, 1400, 220 * (1 + .04 * on * Math.sin(t * 30)), on);
  // energy pulses burger -> brain -> bulb
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) { const u1 = clamp((lt - .3 - k * .06) / .32); if (u1 > 0 && u1 < 1) { const p = bez(A, u1); glowSpot(c, p[0], p[1], 30, '255,200,110', .9); }
    const u2 = clamp((lt - .55 - k * .06) / .25); if (u2 > 0 && u2 < 1) { const p = bez(B, u2); glowSpot(c, p[0], p[1], 30, '255,220,140', .9); } }
  c.restore();
  if (lt > .9) { const a = ss(.9, 1.05, lt); c.save(); c.globalAlpha = a; c.font = '600 46px ORB'; c.textAlign = 'center'; c.fillStyle = GOLD; c.shadowColor = 'rgba(255,170,60,.8)'; c.shadowBlur = 20; c.fillText('≈ 20 W', 800, 1215); c.restore(); }
}
function sPlantBrain(c, lt, t) {
  drawPlant(c, t, lerp(.92, .86, eo(lt / 1.2)));
  // tiny brain + burger at the foot of the plant
  const s = lerp(1.3, 1, eo(lt / .5));
  glowSpot(c, 860, 1560, 200, '255,150,90', .45);
  drawBrain(c, 860, 1540, 150 * s, { glow: 1.3, fil: .5, t });
  drawBiryani(c, 750, 1615, 95 * s, t);
  drawBulb(c, 955, 1600, 60 * s, 1);
}
// galaxy -> neuron morph
const GAL = [], NG = 5200; let NPTS;
function initGalaxy() {
  const r = rng(9); NPTS = neuronPoints(NB, NG, 4);
  for (let i = 0; i < NG; i++) {
    let rad, th; if (i < NG * .22) { rad = Math.abs(r() + r() + r() - 1.5) * .16; th = r() * 7; } else { const arm = i % 2; rad = .08 + Math.pow(r(), .75) * .92; th = arm * Math.PI + rad * 4.6 + (r() + r() - 1) * .42 / (rad + .25); }
    const hue = rad < .2 ? [255, 228, 180] : r() < .5 ? [170, 230, 255] : r() < .5 ? [255, 175, 150] : [235, 235, 255];
    GAL.push({ rad, th, z: (r() - .5) * .06, col: hue, sz: 2 + r() * 3.4 * (1 - rad * .4), tw: r() });
  }
}
function sGalaxy(c, lt, t, o = {}) {
  bg(c, t, { stars: .6 });
  const cx = o.cx ?? 540, cy = o.cy ?? 1230, R = (o.R ?? 520) * lerp(.85, 1.05, eo(lt / 1.4));
  const m = eio((lt - 1.3) / .85), rot = lt * .55;
  const tilt = .5;
  glowSpot(c, cx, cy, R * .9 * (1 - m * .5), '255,210,160', .45 * (1 - m) + .1); glowSpot(c, cx, cy, R * .25 * (1 - m), '255,240,220', .9 * (1 - m));
  if (m > .8) drawNeuron(c, NB, cx - 150, cy, { scale: 1.05, alpha: ss(.8, 1, m) * .9, grow: 1 });
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < NG; i++) {
    const p = GAL[i]; const a = p.th + rot * (1.2 - p.rad * .5);
    const gx = Math.cos(a) * p.rad * R, gy = Math.sin(a) * p.rad * R * tilt + p.z * R;
    const q = NPTS[i]; const nx = q[0] * 1.05 - 150, ny = q[1] * 1.05;
    const mi = clamp(m * 1.25 - hash(i, 77) * .25);
    const x = cx + lerp(gx, nx, mi), y = cy + lerp(gy, ny, mi);
    const col = mi > .5 ? [255, 196 + 40 * p.tw, 110 + 80 * p.tw] : p.col; const al = .55 + .45 * Math.sin(t * 3 + p.tw * 30);
    c.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${al})`; const s = p.sz * (1 - mi * .3); c.fillRect(x - s / 2, y - s / 2, s, s);
  }
  c.restore();
}
function drawScale(c, x, y, w, val, glow) {
  c.save(); c.translate(x, y); const s = w / 500; c.scale(s, s);
  const sh = c.createRadialGradient(0, 120, 20, 0, 120, 300); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(-300, 60, 600, 140);
  const g = c.createLinearGradient(0, -20, 0, 120); g.addColorStop(0, '#e9eef5'); g.addColorStop(.15, '#c2cad6'); g.addColorStop(1, '#6a7484'); c.fillStyle = g; rrect(c, -250, 0, 500, 120, 22); c.fill();
  const tg = c.createLinearGradient(0, -24, 0, 6); tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#aab4c2'); c.fillStyle = tg; rrect(c, -265, -24, 530, 30, 12); c.fill();
  c.fillStyle = '#0a1410'; rrect(c, -110, 30, 220, 66, 10); c.fill();
  c.font = '600 46px ORB'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#7dffb0'; c.shadowColor = '#3dff8a'; c.shadowBlur = 14 * glow; c.fillText(val.toFixed(1) + ' kg', 0, 64);
  c.restore();
}
function sPack(c, lt, t) {
  bg(c, t);
  const push = eio((lt - 1.9) / 1.3), cam = lerp(1, 1.12, push);
  c.save(); c.translate(540, 1300); c.scale(cam, cam); c.translate(-540, -1300);
  // brain drops onto the scale
  const drop = eback((lt - .6) / .75), by = lerp(1020, 1245, drop);
  const scaleY = lerp(2100, 1500, eo((lt - .35) / .5));
  const val = 1.3 * eo((lt - 1.3) / .55);
  glowSpot(c, 540, by, 560, '255,130,90', .25);
  drawScale(c, 540, scaleY, 640, val, 1);
  const squash = lt > 1.3 && lt < 1.5 ? 1 - .04 * Math.sin((lt - 1.3) / .2 * Math.PI) : 1;
  drawBrain(c, 540, by, 620 * squash, { glow: 1, fil: .25, t });
  // galaxy swirling in during the first 0.7 s
  if (lt < .8) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 1400; i++) { const p = GAL[i * 3]; const u = clamp(lt / .7 + hash(i, 5) * .2); const rad = p.rad * 520 * (1 - u); const a = p.th + u * 6 + t; const x = 540 + Math.cos(a) * rad, y = by + Math.sin(a) * rad * .6; c.fillStyle = `rgba(255,230,190,${(1 - u) * .9})`; c.fillRect(x, y, 2.5, 2.5); } c.restore(); }
  c.restore();
}
function sZoom(c, lt, t) {
  bg(c, t);
  const z = Math.exp(Math.log(6) * eio((lt - .25) / 1.75));
  const bw0 = 900, s0 = bw0 / 1200; // screen px per brain unit at z=1
  const cx0 = 540, cy0 = 1150; // brain centre at z=1
  // screen position of the zoom point at z=1, then pull it to the centre as we zoom
  const px1 = cx0 + (ZP[0] - 600) * s0, py1 = cy0 + (ZP[1] - 480) * s0;
  const k = eio(lt / 1.2); const fx = lerp(px1, 540, k), fy = lerp(py1, 1120, k);
  const s = s0 * z; const ox = fx - ZP[0] * s, oy = fy - ZP[1] * s; // brain origin on screen
  c.save(); c.setTransform(s, 0, 0, s, ox, oy);
  const zA = ss(2.2, 3.2, z);
  if (zA < 1) { c.globalAlpha = 1; c.drawImage(BRAIN_GLOW, -150, -150, 1500, 1260); c.drawImage(BRAIN, 0, 0); }
  if (zA > 0) { c.globalAlpha = zA; c.drawImage(ZOOMP, ZREG[0], ZREG[1], ZREG[2], ZREG[3]); }
  c.globalAlpha = 1 - zA; if (zA < 1) drawFilaments(c, .3, t, s); c.restore();
  { const g = c.createLinearGradient(0, 250, 0, 900); g.addColorStop(0, `rgba(8,10,30,${.55 * ss(1.5, 3, z)})`); g.addColorStop(1, 'rgba(8,10,30,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 900); }
  // glowing target point -> 1 mm cube marker
  const pulse = .5 + .5 * Math.sin(t * 8);
  glowSpot(c, fx, fy, 40 + 25 * pulse + z * 6, '255,240,210', .8);
  if (lt > 1.4) { const a = ss(1.4, 1.7, lt), sz = 60 + 30 * eo((lt - 1.4) / .6); c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,235,200,.95)'; c.lineWidth = 4; c.shadowColor = GOLD; c.shadowBlur = 20;
    const d = sz * .35; c.strokeRect(fx - sz / 2, fy - sz / 2 + d / 2, sz, sz); c.beginPath(); c.moveTo(fx - sz / 2, fy - sz / 2 + d / 2); c.lineTo(fx - sz / 2 + d, fy - sz / 2 - d / 2); c.lineTo(fx + sz / 2 + d, fy - sz / 2 - d / 2); c.lineTo(fx + sz / 2, fy - sz / 2 + d / 2); c.moveTo(fx + sz / 2 + d, fy - sz / 2 - d / 2); c.lineTo(fx + sz / 2 + d, fy + sz / 2 - d / 2); c.lineTo(fx + sz / 2, fy + sz / 2 + d / 2); c.stroke();
    c.font = '600 44px ORB'; c.fillStyle = CREAM; c.shadowBlur = 10; c.shadowColor = '#000'; c.textAlign = 'center'; c.globalCompositeOperation = 'source-over'; c.fillText('1 mm³', fx, fy + sz + 50); c.restore(); }
}
const TANG = []; { const r = rng(33); const cols = [[255, 196, 92], [95, 224, 234], [255, 150, 130], [190, 150, 255], [255, 240, 210]]; for (let i = 0; i < 70; i++) { const pts = []; let p = [r() - .5, r() - .5, r() - .5]; for (let k = 0; k < 7; k++) { pts.push(p); p = p.map(v => clamp(v + (r() - .5) * .6, -.5, .5)); } TANG.push({ pts, col: cols[i % 5], ph: r() }); } }
function catm(p, u) { const n = p.length - 1, f = u * n, i = Math.min(n - 1, Math.floor(f)), t = f - i; const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t)); }
function sCube(c, lt, t) {
  bg(c, t, { tint: 'rgba(20,10,40,.3)' });
  const S = 600 * lerp(.25, 1, eo(lt / .4)), cx = 540, cy = 1200, ay = .5 + lt * .9, ax = .45;
  const pr = p => { let [x, y, z] = p; let x1 = x * Math.cos(ay) + z * Math.sin(ay), z1 = -x * Math.sin(ay) + z * Math.cos(ay); let y1 = y * Math.cos(ax) - z1 * Math.sin(ax), z2 = y * Math.sin(ax) + z1 * Math.cos(ax); const f = 2.6 / (2.6 + z2); return [cx + x1 * S * f, cy + y1 * S * f, z2]; };
  glowSpot(c, cx, cy, S, '200,140,255', .2);
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (const tg of TANG) { const n = 40; c.beginPath(); for (let i = 0; i <= n; i++) { const q = pr(catm(tg.pts, i / n)); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }
    c.strokeStyle = `rgba(${tg.col},.18)`; c.lineWidth = 9; c.stroke(); c.strokeStyle = `rgba(${tg.col},.85)`; c.lineWidth = 2.4; c.stroke();
    const q = pr(catm(tg.pts, (t * .5 + tg.ph) % 1)); c.fillStyle = 'rgba(255,255,240,.9)'; c.beginPath(); c.arc(q[0], q[1], 4, 0, 7); c.fill(); }
  const V = [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, .5, -.5], [-.5, .5, -.5], [-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]].map(pr);
  c.strokeStyle = 'rgba(255,240,215,.9)'; c.lineWidth = 3.5; c.shadowColor = GOLD; c.shadowBlur = 16;
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) { c.beginPath(); c.moveTo(V[a][0], V[a][1]); c.lineTo(V[b][0], V[b][1]); c.stroke(); }
  c.restore();
}
function arrow(c, x0, y0, x1, y1) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + 30, y0, x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - ((x0 + x1) / 2 + 30)); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 22 * Math.cos(a - .45), y1 - 22 * Math.sin(a - .45)); c.moveTo(x1, y1); c.lineTo(x1 - 22 * Math.cos(a + .45), y1 - 22 * Math.sin(a + .45)); c.stroke(); }
function sTower(c, lt, t) {
  bg(c, t);
  const ground = 1600; const N = 70, sh = 11.2, tx = 720, tw = 190;
  // city-ish ground glow
  const gr = c.createLinearGradient(0, ground - 60, 0, H); gr.addColorStop(0, 'rgba(40,60,110,0)'); gr.addColorStop(.25, 'rgba(40,60,110,.35)'); gr.addColorStop(1, 'rgba(60,50,110,.25)'); c.fillStyle = gr; c.fillRect(0, ground - 60, W, H);
  c.strokeStyle = 'rgba(120,200,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, ground); c.lineTo(W, ground); c.stroke();
  glowSpot(c, tx, ground, 600, '95,224,234', .22); glowSpot(c, 300, ground - 60, 300, '255,140,90', .2);
  const built = N * eo(lt / .75);
  for (let i = 0; i < Math.ceil(built); i++) {
    const fall = clamp(built - i); const y = ground - (i + 1) * sh - (1 - fall) * 120; c.globalAlpha = fall;
    c.fillStyle = i % 2 ? '#2d4a66' : '#36597a'; c.fillRect(tx - tw / 2, y, tw, sh - 1.5);
    c.fillStyle = '#1a2d42'; c.beginPath(); c.moveTo(tx + tw / 2, y); c.lineTo(tx + tw / 2 + 26, y - 14); c.lineTo(tx + tw / 2 + 26, y - 14 + sh - 1.5); c.lineTo(tx + tw / 2, y + sh - 1.5); c.fill();
    c.fillStyle = '#4a7092'; c.beginPath(); c.moveTo(tx - tw / 2, y); c.lineTo(tx - tw / 2 + 26, y - 14); c.lineTo(tx + tw / 2 + 26, y - 14); c.lineTo(tx + tw / 2, y); c.fill();
    if (hash(i, Math.floor(t * 6)) > .5) { c.fillStyle = TEAL; c.fillRect(tx + tw / 2 - 18, y + 3, 8, 4); }
  }
  c.globalAlpha = 1;
  drawBrain(c, 300, 1500, 220, { glow: 1.2, fil: .4, t });
  glowSpot(c, 300 + 20, 1450, 40, '255,245,220', .95);
  const la = ss(.55, .75, lt);
  c.save(); c.globalAlpha = la; c.strokeStyle = CREAM; c.fillStyle = CREAM; c.lineWidth = 4; c.font = '600 40px IDS'; c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,10,.9)'; c.shadowBlur = 14;
  c.fillText('70 hard drives', 390, 1010); c.fillStyle = 'rgba(246,236,220,.75)'; c.font = '600 30px IDS'; c.fillText('(20 TB each)', 390, 1052); arrow(c, 500, 1000, 600, 1060);
  c.fillStyle = CREAM; c.font = '600 40px IDS'; c.fillText('1 mm³ of brain', 300, 1290); arrow(c, 300, 1310, 318, 1420);
  c.restore();
}
// Earth
let EARTH, EW, EH; const ER = 330, EBUF = mk(ER * 2 + 4, ER * 2 + 4), ECTX = EBUF.getContext('2d'), EIMG = ECTX.createImageData(ER * 2 + 4, ER * 2 + 4);
function renderEarth(spin) {
  const d = EIMG.data, N = ER * 2 + 4, tilt = .41, ct = Math.cos(tilt), st = Math.sin(tilt); const L = [-.55, -.35, .76];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4; const nx = (x - N / 2) / ER, ny = -(y - N / 2) / ER, r2 = nx * nx + ny * ny;
    if (r2 > 1) { const rr = Math.sqrt(r2); if (rr < 1.012) { const a = (1.012 - rr) / .012; d[i] = 120; d[i + 1] = 190; d[i + 2] = 255; d[i + 3] = 255 * a; } else d[i + 3] = 0; continue; }
    const nz = Math.sqrt(1 - r2);
    const y2 = ny * ct - nx * st, x2 = nx * ct + ny * st; // axial tilt in screen plane
    const lat = Math.asin(clamp(y2, -1, 1)), lon = Math.atan2(x2, nz) + spin;
    let u = (lon / (Math.PI * 2) + .5) % 1; if (u < 0) u += 1; const v = .5 - lat / Math.PI;
    const ti = ((Math.floor(v * (EH - 1)) * EW) + Math.floor(u * (EW - 1))) * 4;
    const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]); const lit = .12 + 1.05 * dif;
    const rim = Math.pow(1 - nz, 3);
    d[i] = EARTH[ti] * lit + 90 * rim; d[i + 1] = EARTH[ti + 1] * lit + 150 * rim; d[i + 2] = EARTH[ti + 2] * lit + 255 * rim; d[i + 3] = 255;
  }
  ECTX.putImageData(EIMG, 0, 0);
}
const LOOPS = [[.3, .2], [-.75, 1.3], [1.2, 2.4], [-.05, 3.3]];
function sWires(c, lt, t) {
  bg(c, t);
  const ea = ss(.55, .95, lt);
  if (ea < 1) { // fibre pulls out of the brain
    c.save(); c.globalAlpha = 1 - ea; const bx = lerp(760, 900, eo(lt / .9)), bw = 640;
    drawBrain(c, bx, 1210, bw, { glow: 1.1, fil: .5, t });
    const tip = lerp(bx - 120, -200, eo(lt / .6));
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const [w, a] of [[26, .15], [10, .4], [4, 1]]) { c.strokeStyle = `rgba(255,210,140,${a})`; c.lineWidth = w; c.beginPath(); c.moveTo(bx - 60, 1200); c.bezierCurveTo(bx - 200, 1170, tip + 200, 1260, tip, 1220); c.stroke(); }
    glowSpot(c, tip, 1220, 70, '255,240,200', 1); c.restore();
  }
  if (ea > 0) {
    const cx = 540, cy = 1200, sc = lerp(.6, 1, eo((lt - .55) / .6)) * lerp(1, 1.08, eio((lt - 2.9) / 1.1));
    c.save(); c.globalAlpha = ea; c.translate(cx, cy); c.scale(sc, sc);
    const R = ER * 1.07;
    const loopPts = (k, prog) => { const [inc, ph] = LOOPS[k]; const pts = []; const n = Math.max(2, Math.floor(160 * prog)); for (let i = 0; i <= n; i++) { const th = ph + i / 160 * Math.PI * 2 + t * .4; let x = Math.cos(th) * R, y = Math.sin(th) * R * Math.cos(inc), z = Math.sin(th) * R * Math.sin(inc); const a = k * .8; const x2 = x * Math.cos(a) - z * Math.sin(a), z2 = x * Math.sin(a) + z * Math.cos(a); pts.push([x2, y, z2]); } return pts; };
    const progs = LOOPS.map((_, k) => eio((lt - .95 - k * .5) / .45));
    const drawLoops = front => { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      progs.forEach((p, k) => { if (p <= 0) return; const pts = loopPts(k, p);
        for (const [w, a] of [[20, .12], [8, .35], [3.2, 1]]) { c.strokeStyle = `rgba(255,${200 - k * 10},${130 + k * 10},${a * (front ? 1 : .35)})`; c.lineWidth = w; c.beginPath(); let pen = false;
          for (const q of pts) { if ((q[2] >= 0) === front) { pen ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); pen = true; } else pen = false; } c.stroke(); }
        if (p < 1) { const q = pts[pts.length - 1]; if ((q[2] >= 0) === front) glowSpot(c, q[0], q[1], 50, '255,245,215', 1); } });
      c.restore(); };
    drawLoops(false);
    glowSpot(c, 0, 0, ER * 1.5, '90,160,255', .25);
    renderEarth(t * .35); c.drawImage(EBUF, -ER - 2, -ER - 2);
    drawLoops(true);
    c.restore();
  }
}
// grid of AI neurons
function sAINeurons(c, lt, t) {
  bg(c, t, { tint: 'rgba(0,20,40,.25)' });
  const shrink = eio((lt - .35) / .5); const nx = lerp(540, 215, shrink), ny = lerp(1180, 1240, shrink), ns = lerp(1.15, .5, shrink);
  glowSpot(c, nx, ny, 400 * ns, '255,160,80', .3);
  drawNeuron(c, NB, nx - 150 * ns, ny, { scale: ns, grow: 1 });
  const n = Math.floor(1000 * eio((lt - .55) / 1.6)); c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const col = Math.floor(i / 40), row = i % 40; const x = 440 + col * 20.5, y = 830 + row * 20.5; const fresh = clamp((n - i) / 40); const a = .55 + .45 * Math.sin(t * 5 + i);
    c.fillStyle = `rgba(${95 + 160 * (1 - fresh)},${224 + 31 * (1 - fresh)},${234 + 21 * (1 - fresh)},${a})`; c.beginPath(); c.arc(x, y, 3.6 + 2 * (1 - fresh), 0, 7); c.fill(); }
  c.restore();
  return n;
}
const NA = makeNeuron(77, 1);
function sLearn(c, lt, t) {
  bg(c, t);
  const ba = ss(1.15, 1.45, lt);
  if (ba < 1) {
    c.save(); c.globalAlpha = 1 - ba;
    const ax = lerp(.0, 1, eio((lt - .1) / .75));
    drawNeuron(c, NA, 200, 1100, { scale: .62, grow: 1, axon: 4 / 5 + ax / 5 });
    drawNeuron(c, NB, 880, 1330, { scale: .62, grow: 1, flip: true, col: [255, 140, 120] });
    if (lt > .82) { const k = clamp((lt - .82) / .35); glowSpot(c, 200 + NA.tip[0] * .62 + 30, 1100 + NA.tip[1] * .62, 60 + 220 * k, '255,250,230', (1 - k) * .95); }
    c.restore();
  }
  if (ba > 0) { c.save(); c.globalAlpha = ba; drawBrain(c, 540, 1190, lerp(620, 700, eo((lt - 1.15) / 1)), { glow: 1.2, fil: lerp(.1, 1, eo((lt - 1.2) / .9)), t }); c.restore(); }
}
function sFrozen(c, lt, t) {
  bg(c, t, { tint: 'rgba(20,70,110,.35)' });
  const shake = lt > .42 && lt < .6 ? Math.sin(lt * 140) * 8 * (1 - (lt - .42) / .18) : 0;
  c.save(); c.translate(shake, 0);
  const cx = 540, cy = 1190, ice = eo(lt / .3);
  glowSpot(c, cx, cy, 520, '120,200,255', .3);
  drawChip(c, cx, cy, 300, { t: 0, alpha: 1 });
  // ice block
  c.save(); c.globalAlpha = ice; const S = 470 * lerp(.85, 1, ice);
  const g = c.createLinearGradient(cx - S / 2, cy - S / 2, cx + S / 2, cy + S / 2); g.addColorStop(0, 'rgba(210,245,255,.55)'); g.addColorStop(.5, 'rgba(120,200,240,.35)'); g.addColorStop(1, 'rgba(70,150,220,.55)');
  c.fillStyle = g; rrect(c, cx - S / 2, cy - S / 2, S, S, 34); c.fill(); c.strokeStyle = 'rgba(235,252,255,.9)'; c.lineWidth = 5; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(cx - S / 2 + 30, cy - S / 2 + 20); c.lineTo(cx - S / 2 + 140, cy - S / 2 + 20); c.lineTo(cx - S / 2 + 20, cy + 40); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(240,252,255,.7)'; c.lineWidth = 2.5; const r = rng(8); for (let k = 0; k < 7; k++) { let x = cx + (r() - .5) * S * .8, y = cy + (r() - .5) * S * .8; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - .5) * 90; y += (r() - .5) * 90; c.lineTo(x, y); } c.stroke(); }
  c.fillStyle = 'rgba(200,240,255,.75)'; for (let k = 0; k < 9; k++) { const x = cx - S / 2 + 40 + k * (S - 80) / 8, l = 40 + hash(k, 2) * 70; c.beginPath(); c.moveTo(x - 14, cy + S / 2 - 2); c.lineTo(x + 14, cy + S / 2 - 2); c.lineTo(x, cy + S / 2 + l * ice); c.fill(); }
  c.restore();
  // padlock
  if (lt > .25) { const d = eback((lt - .25) / .2); const lx = cx + 190, ly = lerp(cy - 200, cy + 190, d);
    c.save(); c.translate(lx, ly); c.strokeStyle = '#c9cfd8'; c.lineWidth = 16; c.beginPath(); c.arc(0, -30, 38, Math.PI, 0); c.lineTo(38, 0); c.moveTo(-38, -30); c.lineTo(-38, 0); c.stroke();
    const lg = c.createLinearGradient(0, -10, 0, 80); lg.addColorStop(0, '#ffd36b'); lg.addColorStop(1, '#c8861c'); c.fillStyle = lg; rrect(c, -62, -8, 124, 96, 16); c.fill();
    c.fillStyle = '#5a3a0c'; c.beginPath(); c.arc(0, 30, 12, 0, 7); c.fill(); c.fillRect(-5, 30, 10, 28); c.restore(); }
  // frost particles
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 120; i++) { const life = (t * .15 + hash(i, 1)) % 1; c.fillStyle = `rgba(220,245,255,${.6 * (1 - life)})`; c.fillRect(hash(i, 2) * W, (hash(i, 3) * H + life * 200) % H, 3, 3); } c.restore();
  c.restore();
}
function sRewire(c, lt, t) {
  bg(c, t);
  const cam = lerp(1, 1.18, eio(lt / 1.8));
  glowSpot(c, 540, 1100, 700, '255,130,90', .3);
  drawBrain(c, 540, 1100, 920 * cam, { glow: 1.3, fil: 1, t: t * 1.6, rot: Math.sin(lt * .8) * .03 });
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 60; i++) { const life = (lt * .8 + hash(i, 4)) % 1; const a = hash(i, 5) * 7, rr = 300 + life * 500; c.fillStyle = `rgba(255,220,170,${(1 - life) * .7})`; c.fillRect(540 + Math.cos(a) * rr, 1100 + Math.sin(a) * rr * .8, 3, 3); } c.restore();
}
function headPath(c) { // facing right, box 600 x 900
  c.beginPath(); c.moveTo(150, 900); c.bezierCurveTo(150, 800, 140, 720, 110, 650);
  c.bezierCurveTo(50, 560, 30, 330, 130, 200); c.bezierCurveTo(220, 70, 430, 40, 520, 170);
  c.bezierCurveTo(560, 225, 572, 290, 568, 335); c.quadraticCurveTo(582, 360, 585, 380);
  c.lineTo(640, 468); c.quadraticCurveTo(645, 488, 605, 492); c.quadraticCurveTo(620, 520, 603, 532);
  c.quadraticCurveTo(615, 548, 598, 560); c.quadraticCurveTo(612, 578, 592, 592);
  c.bezierCurveTo(600, 640, 565, 684, 500, 690); c.bezierCurveTo(455, 698, 440, 760, 448, 900); c.closePath();
}
function sHead(c, lt, t) {
  bg(c, t);
  const cam = lerp(.94, 1.04, eo(lt / 4.5)), hs = 1.25;
  c.save(); c.translate(540, 1420); c.scale(cam, cam); c.translate(-540, -1420);
  const hx = 540 - 330 * hs, hy = 850;
  c.save(); c.translate(hx, hy); c.scale(hs, hs);
  headPath(c); const g = c.createLinearGradient(0, 0, 600, 900); g.addColorStop(0, 'rgba(70,120,230,.55)'); g.addColorStop(1, 'rgba(25,40,120,.85)'); c.fillStyle = g; c.fill();
  c.save(); c.clip(); const rg = c.createRadialGradient(310, 300, 30, 310, 300, 420); rg.addColorStop(0, 'rgba(255,200,150,.55)'); rg.addColorStop(1, 'rgba(255,150,100,0)'); c.fillStyle = rg; c.fillRect(0, 0, 700, 900); c.restore();
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(140,210,255,.9)'; c.lineWidth = 5; c.shadowColor = TEAL; c.shadowBlur = 30; c.stroke(); c.shadowBlur = 0;
  c.restore();
  drawBrain(c, hx + 300 * hs, hy + 300 * hs, 420 * hs * (1 + .015 * Math.sin(t * 4)), { glow: 1.4, fil: 1, t });
  c.restore();
}

// ---------- text ----------
// markup: {gold} [teal]
function spans(s) { const out = []; let cur = '', col = CREAM; for (const ch of s) { if (ch === '{' || ch === '[') { if (cur) out.push([cur, col]); cur = ''; col = ch === '{' ? GOLD : TEAL; } else if (ch === '}' || ch === ']') { out.push([cur, col]); cur = ''; col = CREAM; } else cur += ch; } if (cur) out.push([cur, col]); return out; }
function line(c, str, y, size, a, pop, o = {}) {
  if (a <= 0) return; const sp = spans(str); c.save(); c.font = `${size}px ${o.font || 'IDX'}`; c.textBaseline = 'alphabetic';
  const ws = sp.map(([s]) => c.measureText(s).width), tot = ws.reduce((p, q) => p + q, 0);
  const sc = lerp(1.22, 1, eback(pop)); c.translate(540, y - size * .35); c.scale(sc, sc); c.translate(-540, -(y - size * .35));
  c.globalAlpha = a; let x = 540 - tot / 2;
  sp.forEach(([s, col], i) => { c.shadowColor = 'rgba(2,4,16,.9)'; c.shadowBlur = 26; c.shadowOffsetY = 4; c.fillStyle = col; c.fillText(s, x, y);
    if (col !== CREAM) { c.shadowBlur = 0; c.shadowOffsetY = 0; c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * .35; c.shadowColor = col; c.shadowBlur = 30; c.fillText(s, x, y); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; }
    x += ws[i]; });
  c.restore();
}
const fmt = n => n.toLocaleString('en-US');
const TEXT = [
  { a: 0, b: 2.6, L: [[0, 'Your {brain}', 400, 112], [.35, 'vs [AI].', 520, 112], [1.4, "It's not even close.", 625, 64, 'IDS']] },
  { a: 2.6, b: 7.45, L: [[2.62, '[AI] needs a', 390, 84], [2.62, 'power plant.', 485, 84], [4.7, 'Your {brain}?', 610, 72], [5.0, '{One plate of biryani.}', 715, 88]] },
  { a: 7.45, b: 10.25, L: [[7.5, 'Your {brain} has', 390, 70], [7.55, t => `{${Math.round(100 * eo((t - 7.55) / .7))} trillion}`, 535, 140], [7.6, 'connections.', 625, 70], [8.65, 'More than all the stars', 730, 52, 'IDS'], [8.65, 'in our galaxy.', 795, 52, 'IDS']] },
  { a: 10.25, b: 13.45, L: [[10.55, 'All packed into', 400, 80], [11.8, 'just {1.3 kg}.', 525, 116]] },
  { a: 13.45, b: 18.65, L: [[13.6, 'One tiny piece', 395, 80], [13.6, 'of your {brain}', 490, 80], [15.9, t => `= {${(1.4 * eo((t - 15.9) / .6)).toFixed(1)} million}`, 625, 104], [15.9, '{GB}.', 735, 104]] },
  { a: 18.65, b: 22.65, L: [[18.7, 'Your {brain}’s wires?', 400, 84], [19.6, t => t < 21.15 ? `{×${1 + Math.floor(clamp((t - 19.6) / .5, 0, 3))}}` : '', 540, 130, 'ORB', 600], [21.15, '{4 times}', 540, 120], [21.15, 'around the Earth.', 630, 66, 'IDS']] },
  { a: 22.65, b: 25.65, L: [[22.7, '1 of your {neurons}', 400, 86], [23.2, t => `= {${fmt(Math.floor(1000 * eio((t - 23.2) / 1.6)))}} [AI] neurons.`, 510, 72]] },
  { a: 25.65, b: 29.45, L: [[25.7, 'Learn something new,', 395, 66], [26.3, 'and your {brain}', 480, 66], [26.3, 'changes itself.', 560, 66], [27.85, '[AI] can’t.', 700, 124]] },
  { a: 31.25, b: 36.5, L: [[31.4, 'The smartest thing', 395, 76], [31.4, 'in the universe', 485, 76], [32.6, 'is literally in', 600, 66, 'IDS'], [33.0, '{your head.}', 720, 124]] },
];
function drawText(c, t) {
  for (const B of TEXT) { if (t < B.a || t >= B.b) continue; const out = 1 - clamp((t - (B.b - .1)) / .1);
    for (const [t0, s, y, size, font, weight] of B.L) { if (t < t0) continue; const str = typeof s === 'function' ? s(t) : s; if (!str) continue;
      // big counters swap glyph each step: re-pop
      let pop = clamp((t - t0) / .22); if (typeof s === 'function' && font === 'ORB') pop = clamp(((t - 19.6) % .5) / .2);
      line(c, str, y, size, out * (t0 === 0 ? 1 : clamp((t - t0) / .08)), t0 === 0 ? Math.max(pop, .6) : pop, { font: font === 'ORB' ? 'ORB' : font }); } }
}

// ---------- timeline + compositor ----------
const SC = [
  ['hook', 0, 2.6, sHook], ['servers', 2.6, 3.45, sServers], ['plant', 3.45, 4.65, sPlant], ['burger', 4.65, 6.25, sBurger], ['plantBrain', 6.25, 7.45, sPlantBrain],
  ['galaxy', 7.45, 10.25, sGalaxy], ['pack', 10.25, 13.45, sPack], ['zoom', 13.45, 15.85, sZoom], ['cube', 15.85, 16.95, sCube], ['tower', 16.95, 18.65, sTower],
  ['wires', 18.65, 22.65, sWires], ['aineurons', 22.65, 25.65, sAINeurons], ['learn', 25.65, 27.85, sLearn], ['frozen', 27.85, 29.45, sFrozen], ['rewire', 29.45, 31.25, sRewire], ['head', 31.25, 36.5, sHead],
];
const TR = .24; const BUF = mk(W, H), BX = BUF.getContext('2d');
function render(t) {
  let i = SC.findIndex(s => t >= s[1] && t < s[2]); if (i < 0) i = SC.length - 1;
  const [, a, , fn] = SC[i]; X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over';
  const p = (t - a) / TR;
  X.fillStyle = '#0d1430'; X.fillRect(0, 0, W, H);
  if (i > 0 && p < 1) {
    const pv = SC[i - 1]; BX.setTransform(1, 0, 0, 1, 0, 0); BX.globalAlpha = 1; BX.globalCompositeOperation = 'source-over'; pv[3](BX, t - pv[1], t);
    X.save(); const si = lerp(.9, 1, eo(p)); X.translate(W / 2, H * .6); X.scale(si, si); X.translate(-W / 2, -H * .6); fn(X, t - a, t); X.restore();
    X.save(); X.globalAlpha = 1 - eo(p); const so = lerp(1, 1.35, eo(p)); X.translate(W / 2, H * .6); X.scale(so, so); X.translate(-W / 2, -H * .6); X.drawImage(BUF, 0, 0); X.restore();
    // edges: scaled-down incoming frame leaves borders, fill them with bg under it -> draw bg first instead
  } else fn(X, t - a, t);
  drawText(X, t);
  // grade: light vignette (edges never flat black) + grain
  const vg = X.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,20,.28)'); X.fillStyle = vg; X.fillRect(0, 0, W, H);
  X.save(); X.globalAlpha = .05; X.globalCompositeOperation = 'overlay'; const gx = Math.floor(hash(Math.floor(t * 30), 1) * 512), gy = Math.floor(hash(Math.floor(t * 30), 2) * 512);
  for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) X.drawImage(GRAIN, x, y); X.restore();
}
window.capture = t => { render(t); return cv.toDataURL('image/jpeg', .93).split(',')[1]; };

(async () => {
  await Promise.all(['112px IDX', '60px IDS', '40px ORB'].map(f => document.fonts.load(f)));
  const img = new Image(); img.src = 'assets/earth_day.jpg'; await img.decode();
  EW = 2048; EH = 1024; const ec = mk(EW, EH).getContext('2d'); ec.drawImage(img, 0, 0, EW, EH); EARTH = ec.getImageData(0, 0, EW, EH).data;
  const gi = new Image(); gi.src = 'assets/gyri.png'; await gi.decode(); { const g = mk(1200, 960).getContext('2d'); g.drawImage(gi, 0, 0); const d = g.getImageData(0, 0, 1200, 960).data; GYR = new Float32Array(1200 * 960); for (let i = 0; i < GYR.length; i++) GYR[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 65535; }
  buildBG(); initGalaxy();
  BRAIN = buildBrain(0, 0, 1200, 960, 1, false);
  BRAIN_GLOW = mk(1500, 1260); { const g = BRAIN_GLOW.getContext('2d'); g.filter = 'blur(55px)'; g.translate(150, 150); g.fillStyle = 'rgba(255,120,95,.95)'; cerebrumPath(g); g.fill(); cerebellumPath(g); g.fill(); }
  ZOOMP = buildBrain(ZREG[0], ZREG[1], ZREG[2], ZREG[3], ZS, true);
  FILS = buildFilaments(90, 3);
  window.ready = true;
})();

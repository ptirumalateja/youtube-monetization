// node render.cjs [--stills]   Planet Trip (timeline in trips.json)
// stills: TIMES=0,0.4,1,... -> output/<clip>/still-*.jpg ; frames: FROM/TO range -> output/<clip>/frames/f0000.jpg
const { chromium } = require('../school-lie/node_modules/playwright-core');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const tools = path.resolve(__dirname, '..'), clip = 'trip';
const output = process.env.OUT || path.join(__dirname, 'output'); fs.mkdirSync(output, { recursive: true });
const TRJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'trips.json'), 'utf8')); const FPS = TRJ.fps, DUR = TRJ.duration, total = Math.round(FPS * DUR);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const file = path.resolve(tools, '.' + decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(tools + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (e, d) => { if (e) res.writeHead(404).end(); else { res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.end(d); } });
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const w = Number(process.env.RENDER_W || 1080);
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
    page.on('pageerror', e => { console.error('[pageerror]', e.message); process.exitCode = 1; });
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('[console]', m.text().slice(0, 400)); });
    await page.goto(`http://127.0.0.1:${server.address().port}/planet-trip/index.html?w=${w}${process.env.Q || ''}`, { timeout: 300000 });
    await page.waitForFunction(() => window.ready === true, null, { timeout: 300000 });
    if (process.argv.includes('--stills')) {
      const times = (process.env.TIMES || '0,0.4,1,2,3,5,7,9,9.96').split(',').map(Number);
      for (const t of times) {
        const t0 = Date.now(); const b64 = await page.evaluate(t => window.captureFrame(t, Math.round(t * 30)), t);
        fs.writeFileSync(path.join(output, `still-${t.toFixed(2).padStart(5, '0')}.jpg`), Buffer.from(b64, 'base64')); console.log('still', t, Date.now() - t0, 'ms');
      }
    } else {
      const dir = path.join(output, 'frames'); fs.mkdirSync(dir, { recursive: true });
      const from = Number(process.env.FROM || 0), to = Math.min(total, Number(process.env.TO || total)), t0 = Date.now();
      for (let f = from; f < to; f++) {
        const file = path.join(dir, `f${String(f).padStart(4, '0')}.jpg`); if (fs.existsSync(file)) continue;
        const b64 = await page.evaluate(f => window.captureFrame(f / 30, f), f); fs.writeFileSync(file, Buffer.from(b64, 'base64'));
        if (f % 20 === 0) console.log(`${clip} frame ${f} (${from}-${to}) ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

// node render.cjs stills t1,t2,...      -> output/still-<t>.jpg
// FROM=0 TO=1080 node render.cjs frames -> output/frames/fNNNN.jpg (run several workers in parallel)
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = __dirname, output = path.join(root, 'output'); fs.mkdirSync(output, { recursive: true });
const FPS = 30;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.otf': 'font/otf' };
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  const file = path.resolve(root, '.' + decodeURIComponent(u === '/' ? '/index.html' : u));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (e, d) => { if (e) res.writeHead(404).end(); else { res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.end(d); } });
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
    page.on('pageerror', e => { console.error('[pageerror]', e.message); process.exitCode = 1; });
    page.on('console', m => console.error('[console]', m.text().slice(0, 300)));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.ready === true, null, { timeout: 300000 });
    const mode = process.argv[2];
    if (mode === 'stills') {
      for (const t of process.argv[3].split(',').map(Number)) {
        const t0 = Date.now(); const b64 = await page.evaluate(t => window.capture(t), t);
        fs.writeFileSync(path.join(output, `still-${t.toFixed(2).padStart(5, '0')}.jpg`), Buffer.from(b64, 'base64'));
        console.log('still', t, Date.now() - t0, 'ms');
      }
    } else {
      const dir = process.env.OUT_DIR || path.join(output, 'frames'); fs.mkdirSync(dir, { recursive: true });
      const total = Math.round(await page.evaluate(() => window.DURATION) * FPS);
      const from = Number(process.env.FROM || 0), to = Math.min(total, Number(process.env.TO || total)), t0 = Date.now();
      for (let f = from; f < to; f++) {
        const file = path.join(dir, `f${String(f).padStart(4, '0')}.jpg`); if (fs.existsSync(file)) continue;
        const b64 = await page.evaluate(t => window.capture(t), f / FPS); fs.writeFileSync(file, Buffer.from(b64, 'base64'));
        if (f % 30 === 0) console.log(`frame ${f} (${from}-${to}) ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

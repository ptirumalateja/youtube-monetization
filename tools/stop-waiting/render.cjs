// node render.cjs --stills DIR t1,t2,...      stills as JPEG
// node render.cjs --frames DIR WORKER N       every Nth frame (30 fps) into DIR/f00000.jpg
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => {
  const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  p.on('pageerror', e => { console.error('[pageerror]', e.message); process.exitCode = 1; });
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('[console]', m.text()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/${process.env.SCENE || 'scene.html'}`);
  await p.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const grab = async t => Buffer.from((await p.evaluate(t => { renderFrame(t); return document.getElementById('c').toDataURL('image/jpeg', 0.94); }, t)).split(',')[1], 'base64');
  const [mode, od, a, n] = process.argv.slice(2); fs.mkdirSync(od, { recursive: true });
  if (mode === '--stills') { for (const t of a.split(',').map(Number)) fs.writeFileSync(`${od}/s_${t.toFixed(2)}.jpg`, await grab(t)); }
  else if (mode === '--events') { fs.writeFileSync(od + '/events.json', JSON.stringify(await p.evaluate(() => ({ dur: window.DUR, events: window.events })), null, 1)); }
  else {
    const total = Math.round(await p.evaluate(() => window.DUR) * 30), wk = +a, N = +n, t0 = Date.now();
    for (let f = wk; f < total; f += N) { const file = `${od}/f${String(f).padStart(5, '0')}.jpg`; fs.writeFileSync(file, await grab(f / 30)); if ((f - wk) % (N * 20) === 0) console.log(`w${wk} ${f}/${total} ${((Date.now() - t0) / 1000) | 0}s`); }
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

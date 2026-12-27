// Perf measurement: identical conditions before/after (1280x720, SwiftShader,
// PLAY -> hold W 12 s). Reports load-to-PLAY, frame-time stats, draw calls.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat, readdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'client/dist');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.ttf':'font/ttf' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const data = await readFile(join(dist, normalize(p)));
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(8766, '127.0.0.1', r));

// bundle sizes
let jsBytes = 0, jsGzip = 0;
for (const f of await readdir(join(dist, 'assets'))) {
  if (f.endsWith('.js')) {
    const buf = await readFile(join(dist, 'assets', f));
    jsBytes += buf.length; jsGzip += gzipSync(buf).length;
  }
}

const chrome = spawn(process.env.CHROME ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell`,
  ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader',
   '--remote-debugging-port=9224','--window-size=960,540','about:blank'],
  { stdio: ['ignore','pipe','pipe'] });
chrome.stderr.on('data', () => {});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch('http://127.0.0.1:9224/json/list')).json(); break; }
  catch { await sleep(200); }
}
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let nextId = 1; const pending = new Map(); const errors = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') errors.push('exception');
});
const send = (method, params = {}) => new Promise(resolve => {
  const id = nextId++; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evl = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
};
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
const t0 = Date.now();
await send('Page.navigate', { url: 'http://127.0.0.1:8766/' });
while (Date.now() - t0 < 90000) {
  if (await evl(`!!(document.getElementById('btn-start') && !document.getElementById('btn-start').disabled)`)) break;
  await sleep(250);
}
const loadToPlayMs = Date.now() - t0;
await evl(`document.getElementById('btn-start').click()`);
await sleep(500);
// frame collector
await evl(`window.__frames=[]; window.__last=performance.now();
  window.__collect=(t)=>{ window.__frames.push(t-window.__last); window.__last=t; requestAnimationFrame(window.__collect); };
  requestAnimationFrame(window.__collect); true`);
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
const samples = [];
for (let s = 0; s < 6; s++) {
  await sleep(2000);
  samples.push(await evl(`({fps: game.state.fps, tier: game.state.autoTier, quality: game.state.quality,
    perf: game.state.perf, speed: game.state.player.speedKmh, upg: game.state.activeUpgrades})`));
}
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
const frames = await evl(`window.__frames.slice(5)`);
const sorted = [...frames].sort((a, b) => a - b);
const pct = p => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : 0;
const mean = frames.reduce((a, b) => a + b, 0) / frames.length;
// second half only (after scaler settles)
const half = frames.slice(Math.floor(frames.length / 2));
const halfMean = half.reduce((a, b) => a + b, 0) / half.length;
console.log(JSON.stringify({
  label: process.argv[2] || 'run',
  bundleKB: Math.round(jsBytes / 1024), bundleGzipKB: Math.round(jsGzip / 1024),
  loadToPlayMs,
  frames: frames.length,
  meanFrameMs: +mean.toFixed(1), meanFps: +(1000 / mean).toFixed(1),
  p50Ms: +pct(0.5).toFixed(1), p95Ms: +pct(0.95).toFixed(1),
  secondHalfMeanMs: +halfMean.toFixed(1), secondHalfFps: +(1000 / halfMean).toFixed(1),
  samples, errors,
}, null, 1));
ws.close(); chrome.kill('SIGKILL'); server.close();
process.exit(errors.length ? 2 : 0);

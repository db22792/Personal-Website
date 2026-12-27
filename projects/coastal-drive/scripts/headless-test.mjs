// Headless CDP verification for Coastal Drive (SwiftShader software GL).
// Serves client/dist, drives the real UI: PLAY-only title -> PLAY ->
// chase/hood cams -> GFX pause/stepper/split/toggle -> mode/spec switch ->
// mobile portrait + landscape rect checks. Screenshots in test-shots/20-25.
// NOTE: SwiftShader FPS is NOT a real-GPU measure.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'client/dist');
const shots = join(root, 'test-shots');
await mkdir(shots, { recursive: true });
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.ttf':'font/ttf', '.txt':'text/plain' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = join(dist, normalize(p));
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(8765, '127.0.0.1', r));

const chrome = spawn(process.env.CHROME ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell`,
  ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader',
   '--remote-debugging-port=9223','--window-size=1280,720','about:blank'],
  { stdio: ['ignore','pipe','pipe'] });
chrome.stderr.on('data', () => {});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch('http://127.0.0.1:9223/json/list')).json(); break; }
  catch { await sleep(200); }
}
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let nextId = 1; const pending = new Map(); const consoleErrors = []; const warnings = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    consoleErrors.push(m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown')
    consoleErrors.push('exception: ' + (m.params.exceptionDetails?.text || ''));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
    consoleErrors.push('log: ' + m.params.entry.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'warning')
    warnings.push(m.params.entry.text);
});
const send = (method, params = {}) => new Promise(resolve => {
  const id = nextId++; pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
const evl = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error('eval failed: ' + expr + ' :: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(shots, name), Buffer.from(r.result.data, 'base64'));
  console.log('shot', name);
};
const results = {};
const check = (name, cond, detail = '') => {
  results[name] = cond ? `PASS ${detail}` : `FAIL ${detail}`;
  console.log(results[name], name);
};
async function waitFor(expr, timeout = 40000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evl(`!!(${expr})`)) return true;
    await sleep(400);
  }
  throw new Error('timeout waiting: ' + label);
}
const rectsOverlap = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/' });
await waitFor(`document.getElementById('btn-start') && !document.getElementById('btn-start').disabled`, 60000, 'PLAY ready');

const titleInfo = await evl(`(() => {
  const overlay = document.getElementById('title-overlay');
  const btns = [...overlay.querySelectorAll('button')].filter(b => b.offsetParent !== null || b.getClientRects().length);
  return { buttons: btns.map(b => b.textContent.trim()), title: overlay.querySelector('h1')?.textContent,
           modeChips: document.querySelectorAll('[data-mode],[data-spec],#btn-preview-baseline,#controls-hint').length };
})()`);
console.log('title', JSON.stringify(titleInfo));
check('play-only-title', titleInfo.buttons.length === 1 && titleInfo.buttons[0] === 'PLAY' && titleInfo.modeChips === 0, JSON.stringify(titleInfo));
await sleep(1200); await shot('20-play-only.png');

const pwa = await evl(`(async () => {
  const out = {};
  for (const u of ['/manifest.webmanifest','/sw.js','/icons/icon-192.png','/icons/icon-512.png']) {
    const r = await fetch(u); out[u] = r.status;
  }
  const man = await (await fetch('/manifest.webmanifest')).json();
  out.manifestName = man.name; out.icons = man.icons.length; out.display = man.display;
  out.themeMeta = document.querySelector('meta[name=theme-color]')?.content;
  out.appleIcon = !!document.querySelector('link[rel=apple-touch-icon]');
  await new Promise(r => setTimeout(r, 1500));
  const reg = await navigator.serviceWorker?.getRegistration();
  out.swRegistered = !!reg; out.swScope = reg?.scope || null;
  return out;
})()`);
console.log('pwa', JSON.stringify(pwa));
check('pwa-assets', pwa['/manifest.webmanifest'] === 200 && pwa['/sw.js'] === 200 && pwa['/icons/icon-192.png'] === 200 && pwa['/icons/icon-512.png'] === 200 && pwa.swRegistered, JSON.stringify(pwa));

// Click PLAY -> All-11, 3-lap, arcade
await evl(`document.getElementById('btn-start').click()`);
await waitFor(`window.game && window.game.state.screen === 'playing'`, 15000, 'playing');
const startState = await evl(`({screen: game.state.screen, upg: game.state.activeUpgrades, mode: game.state.mode, spec: game.state.carSpec, cam: game.state.cameraMode})`);
console.log('start', JSON.stringify(startState));
check('play-defaults', startState.upg === 11 && startState.mode === 'circuit' && startState.spec === 'arcade', JSON.stringify(startState));

// Drive with W; lap timer must track real time despite low SwiftShader FPS
const sampleExpr = `new Promise(r => requestAnimationFrame(() => r({ lap: game.state.lapTimeMs, now: performance.now() })))`;
const sample0 = await evl(sampleExpr);
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
await sleep(6000);
const sample1 = await evl(sampleExpr);
const lap0 = sample0.lap, lap1 = sample1.lap, realMs = sample1.now - sample0.now;
const driveState = await evl(`({speed: game.state.player.speedKmh, fps: game.state.fps, autoTier: game.state.autoTier, lap: game.state.player.lap})`);
console.log('drive', JSON.stringify({ lapDelta: lap1 - lap0, realMs, ratio: ((lap1 - lap0) / realMs).toFixed(2), ...driveState }));
check('timer-real-time', (lap1 - lap0) / realMs > 0.8, `lapDelta=${lap1-lap0} real=${realMs} ratio=${((lap1-lap0)/realMs).toFixed(2)} fps=${driveState.fps}`);
await shot('22-chase.png');
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });

// Hood cam
await evl(`document.getElementById('btn-cam').click()`);
await sleep(900);
const cam1 = await evl(`game.state.cameraMode`);
await shot('21-hood.png');
check('hood-cam', cam1 === 'cockpit', cam1);
await evl(`document.getElementById('btn-cam').click()`); await sleep(500); // orbit
await evl(`document.getElementById('btn-cam').click()`); await sleep(500); // chase

// GFX drawer: pause + frozen timer + speedo no overlap
await evl(`document.getElementById('btn-drawer-toggle').click()`);
await waitFor(`document.getElementById('side-drawer').getBoundingClientRect().right <= 1281`, 20000, 'drawer slid in');
const pausedLap0 = await evl(`game.state.lapTimeMs`);
await sleep(2500);
const pausedLap1 = await evl(`game.state.lapTimeMs`);
const drawerRects = await evl(`(() => { const r = id => { const e = document.getElementById(id) || document.querySelector(id); if (!e) return null; const b = e.getBoundingClientRect(); return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}; };
  return { drawer: r('side-drawer'), speedo: r('.speedo-wrap'), pausedPill: !document.getElementById('drawer-paused').classList.contains('hidden'),
           raceChips: document.querySelectorAll('[data-race-mode],[data-race-spec]').length }; })()`);
console.log('drawer', JSON.stringify({ pausedLap0, pausedLap1, ...drawerRects }));
check('gfx-pause-frozen', pausedLap0 === pausedLap1 && drawerRects.pausedPill, `${pausedLap0} -> ${pausedLap1}`);
check('speedo-no-overlap-desktop', !rectsOverlap(drawerRects.drawer, drawerRects.speedo), JSON.stringify(drawerRects));
check('drawer-mode-spec-chips', drawerRects.raceChips === 4, String(drawerRects.raceChips));
await shot('23-gfx-pause.png');

// Stepper / split / toggle #11 inside drawer (race paused, previews live)
await evl(`document.getElementById('gfx-baseline').click()`);
await waitFor(`game.state.activeUpgrades === 0`, 20000, 'baseline 0');
const baseCount = await evl(`game.state.activeUpgrades`);
await evl(`document.getElementById('gfx-step').click()`);
await waitFor(`game.state.activeUpgrades === 1`, 20000, 'stepper 1');
const stepCount = await evl(`game.state.activeUpgrades`);
await evl(`document.getElementById('gfx-all').click()`);
await waitFor(`game.state.activeUpgrades === 11`, 20000, 'all 11');
const allCount = await evl(`game.state.activeUpgrades`);
await evl(`document.querySelector('[data-upg="motionBlurBloom"]').click()`);
await waitFor(`game.state.activeUpgrades === 10`, 20000, 'toggle 11 off');
const no11 = await evl(`game.state.activeUpgrades`);
await evl(`document.querySelector('[data-upg="motionBlurBloom"]').click()`);
await waitFor(`game.state.activeUpgrades === 11`, 20000, 'toggle 11 on');
const back11 = await evl(`game.state.activeUpgrades`);
await evl(`document.getElementById('gfx-split').click()`); await sleep(700);
const splitOn = await evl(`!document.getElementById('split-handle').classList.contains('hidden')`);
await shot('23b-split.png');
await evl(`document.getElementById('gfx-split').click()`); await sleep(500);
console.log('stepper', JSON.stringify({ baseCount, stepCount, allCount, no11, back11, splitOn }));
check('stepper-split-toggle11', baseCount === 0 && stepCount === 1 && allCount === 11 && no11 === 10 && back11 === 11 && splitOn,
  JSON.stringify({ baseCount, stepCount, allCount, no11, back11, splitOn }));

// Mode/spec switch restarts race + closes drawer
await evl(`document.querySelector('[data-race-mode="endless"]').click()`);
await waitFor(`game.state.mode === 'endless'`, 20000, 'endless mode');
const endless = await evl(`({mode: game.state.mode, screen: game.state.screen, drawerOpen: document.getElementById('side-drawer').classList.contains('open'), lapMs: game.state.lapTimeMs})`);
await evl(`document.getElementById('btn-drawer-toggle').click()`); await sleep(700);
await evl(`document.querySelector('[data-race-spec="drift"]').click()`);
await waitFor(`game.state.carSpec === 'drift'`, 20000, 'drift spec');
const drift = await evl(`({mode: game.state.mode, spec: game.state.carSpec, screen: game.state.screen})`);
await evl(`document.getElementById('btn-drawer-toggle').click()`); await sleep(700);
await evl(`document.querySelector('[data-race-mode="circuit"]').click()`);
await waitFor(`game.state.mode === 'circuit'`, 20000, 'circuit mode');
await evl(`document.getElementById('btn-drawer-toggle').click()`); await sleep(700);
await evl(`document.querySelector('[data-race-spec="arcade"]').click()`);
await waitFor(`game.state.carSpec === 'arcade'`, 20000, 'arcade spec');
const restored = await evl(`({mode: game.state.mode, spec: game.state.carSpec, upg: game.state.activeUpgrades, autoTier: game.state.autoTier, fps: game.state.fps})`);
console.log('mode-spec', JSON.stringify({ endless, drift, restored }));
check('mode-spec-restart', endless.mode === 'endless' && !endless.drawerOpen && drift.spec === 'drift' && restored.mode === 'circuit' && restored.spec === 'arcade',
  JSON.stringify({ endless, drift, restored }));

// Mobile portrait 390x844
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/' });
await waitFor(`document.getElementById('btn-start') && !document.getElementById('btn-start').disabled`, 60000, 'mobile PLAY ready');
await evl(`document.getElementById('btn-start').click()`);
await waitFor(`window.game && window.game.state.screen === 'playing'`, 15000, 'mobile playing');
await sleep(1500);
const mob = await evl(`(() => { const r = sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,w:b.width,h:b.height}; };
  return { minimap: r('.minimap-wrap'), speedo: r('.speedo-wrap'), touchL: r('.touch-left'), touchR: r('.touch-right'),
           lap: r('.hud-top-left'), topRight: r('.hud-top-right'), touchVisible: !document.getElementById('touch-controls').classList.contains('hidden') }; })()`);
console.log('mobile390', JSON.stringify(mob));
check('mobile-pads-clear', mob.touchVisible && !rectsOverlap(mob.touchL, mob.minimap) && !rectsOverlap(mob.touchR, mob.speedo) && !rectsOverlap(mob.lap, mob.topRight),
  JSON.stringify(mob));
await shot('24-mobile.png');
// Mobile drawer: speedo clear of drawer
await evl(`document.getElementById('btn-drawer-toggle').click()`);
await waitFor(`document.getElementById('side-drawer').getBoundingClientRect().right <= 391`, 20000, 'mobile drawer in');
const mobDrawer = await evl(`(() => { const r = sel => { const e = document.querySelector(sel); const b = e.getBoundingClientRect(); return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}; };
  return { drawer: r('#side-drawer'), speedo: r('.speedo-wrap') }; })()`);
console.log('mobileDrawer', JSON.stringify(mobDrawer));
check('mobile-drawer-speedo-clear', !rectsOverlap(mobDrawer.drawer, mobDrawer.speedo), JSON.stringify(mobDrawer));
await shot('24b-mobile-drawer.png');
await evl(`document.getElementById('btn-drawer-close').click()`); await sleep(500);

// Landscape 844x390
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/' });
await waitFor(`document.getElementById('btn-start') && !document.getElementById('btn-start').disabled`, 60000, 'landscape PLAY ready');
await evl(`document.getElementById('btn-start').click()`);
await waitFor(`window.game && window.game.state.screen === 'playing'`, 15000, 'landscape playing');
await sleep(1500);
const land = await evl(`(() => { const r = sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}; };
  return { minimap: r('.minimap-wrap'), speedo: r('.speedo-wrap'), touchL: r('.touch-left'), touchR: r('.touch-right'), lap: r('.hud-top-left') }; })()`);
console.log('landscape844', JSON.stringify(land));
check('landscape-pads-clear', !rectsOverlap(land.touchL, land.minimap) && !rectsOverlap(land.touchR, land.speedo) && !rectsOverlap(land.lap, land.minimap),
  JSON.stringify(land));
await shot('25-landscape.png');

console.log('consoleErrors', JSON.stringify(consoleErrors));
console.log('warnings', JSON.stringify(warnings.slice(0, 5)));
const realErrors = consoleErrors.filter(e => !/KHR_parallel_shader_compile/.test(e));
check('zero-console-errors', realErrors.length === 0, JSON.stringify(realErrors));
console.log('RESULTS', JSON.stringify(results, null, 1));
ws.close(); chrome.kill(); server.close();
process.exit(Object.values(results).some(v => v.startsWith('FAIL')) ? 1 : 0);

/**
 * Local acceptance run: serves dist/, drives it in Edge headless, captures
 * screenshots of both the new build and the original desktop page, and
 * exercises the interactions that matter.
 *
 *   node scripts/verify.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const shots = path.join(__dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ORIGINAL = 'file:///D:/yoolk/GUITA_beat/app/index.html';
const PORT = 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(dist, url === '/' ? 'index.html' : url);
  if (!file.startsWith(dist)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((r) => server.listen(PORT, r));
console.log(`serving dist on http://localhost:${PORT}`);

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'],
});

const report = [];
const problems = [];
const note = (line) => {
  report.push(line);
  console.log('· ' + line);
};

async function newPage(width, height) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return page;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- original, for side-by-side ---------- */
{
  const page = await newPage(1440, 900);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.goto(ORIGINAL, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.setItem('tempo.theme', 'light');
    document.documentElement.dataset.theme = 'light';
  });
  await sleep(1200);
  await page.screenshot({ path: path.join(shots, 'original-1440.png') });
  await page.evaluate(() => document.getElementById('settingsBtn').click());
  await sleep(600);
  await page.screenshot({ path: path.join(shots, 'original-1440-drawer.png') });
  note('original screenshot ok');
  await page.close();
}

/* ---------- new build: desktop light ---------- */
const page = await newPage(1440, 900);
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('tempo.theme', 'light');
});
await page.reload({ waitUntil: 'networkidle0' });
await sleep(1600);
await page.screenshot({ path: path.join(shots, 'beat-1440-light.png') });

const metrics = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const box = (s) => {
    const el = q(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left) };
  };
  const cs = (s, p) => {
    const el = q(s);
    return el ? getComputedStyle(el).getPropertyValue(p) : null;
  };
  return {
    bpm: q('#bpm')?.textContent,
    bpmFont: cs('#bpm', 'font-size'),
    window: box('.window'),
    titlebar: box('.titlebar'),
    stage: box('.stage'),
    play: box('.play'),
    sideWidth: box('.side')?.w,
    theme: document.documentElement.dataset.theme,
    glasse: q('.window')?.className,
  };
});
note(`metrics ${JSON.stringify(metrics)}`);

/* ---------- interaction checks ---------- */
const press = (key) => page.keyboard.press(key);
const bpm = () => page.$eval('#bpm', (el) => Number(el.textContent));

await press('ArrowUp');
await sleep(220);
note(`ArrowUp → ${await bpm()} (expect 97)`);
await press('ArrowRight');
await sleep(220);
note(`ArrowRight → ${await bpm()} (expect 102)`);

await page.click('.chip[aria-label="120 BPM"]');
await sleep(240);
note(`preset 120 → ${await bpm()} (expect 120)`);

// open settings
await page.click('button[aria-label="设置"]');
await sleep(500);
const drawer = await page.$eval('.content', (el) => el.classList.contains('drawer-open'));
const sideW = await page.$eval('.side', (el) => Math.round(el.getBoundingClientRect().width));
note(`drawer open: ${drawer}, side width ${sideW}`);
await page.screenshot({ path: path.join(shots, 'beat-1440-drawer.png') });

// rhythm tab + apply
await page.evaluate(() => {
  const tabs = [...document.querySelectorAll('.side-tabs .lg-tab')];
  tabs[1]?.click();
});
await sleep(420);
await page.evaluate(() => {
  const items = [...document.querySelectorAll('.rhythm-item')];
  items.find((b) => b.getAttribute('aria-label') === 'Funk 16')?.click();
});
await sleep(460);
const rhythmInfo = await page.evaluate(() => ({
  lane: !!document.querySelector('.rhythmlane'),
  name: document.querySelector('.rhythmname')?.textContent,
  meter: document.querySelector('.meter')?.textContent,
  beats: document.querySelectorAll('.beatdot').length,
}));
note(`rhythm applied ${JSON.stringify(rhythmInfo)}`);
await page.screenshot({ path: path.join(shots, 'beat-1440-rhythm.png') });

// close drawer, play, let the pendulum run
await page.click('button[aria-label="关闭设置"]');
await sleep(420);
await page.click('.play');
await sleep(1500);
const playing = await page.evaluate(() => ({
  running: document.querySelector('.play')?.classList.contains('running'),
  live: document.querySelector('.live')?.classList.contains('on'),
  session: document.querySelector('.session b')?.textContent,
  needle: document.querySelector('#needle')?.getAttribute('transform') ?? document.querySelector('.window svg g g')?.getAttribute('transform'),
}));
note(`playing ${JSON.stringify(playing)}`);
await page.screenshot({ path: path.join(shots, 'beat-1440-playing.png') });

// frame pacing while playing
const fps = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const stamps = [];
      let n = 0;
      const tick = (t) => {
        stamps.push(t);
        n += 1;
        if (n < 120) requestAnimationFrame(tick);
        else {
          const deltas = stamps.slice(1).map((t2, i) => t2 - stamps[i]);
          const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
          resolve({ avgMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1) });
        }
      };
      requestAnimationFrame(tick);
    }),
);
note(`frame pacing while playing ${JSON.stringify(fps)}`);

await page.click('.play');
await sleep(300);

// favorite
await page.click('.favtoggle');
await sleep(320);
const fav = await page.evaluate(() => ({
  count: document.querySelectorAll('.favchip').length,
  empty: document.querySelector('.favshelf')?.classList.contains('is-empty'),
}));
note(`favorite ${JSON.stringify(fav)}`);

// theme
await page.evaluate(() => {
  [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '').startsWith('切换'))?.click();
});
await sleep(600);
await page.screenshot({ path: path.join(shots, 'beat-1440-dark.png') });
note(`theme now ${await page.evaluate(() => document.documentElement.dataset.theme)}`);

// persistence
await page.reload({ waitUntil: 'networkidle0' });
await sleep(900);
const afterReload = await page.evaluate(() => ({
  bpm: document.querySelector('#bpm')?.textContent,
  theme: document.documentElement.dataset.theme,
  favs: document.querySelectorAll('.favchip').length,
  lane: !!document.querySelector('.rhythmlane'),
}));
note(`after reload ${JSON.stringify(afterReload)}`);

// service worker: registered and active in the built bundle
const swState = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const ready = navigator.serviceWorker.ready.then((r) => (r.active ? 'active' : 'pending'));
  const timeout = new Promise((r) => setTimeout(() => r('timeout'), 4000));
  return Promise.race([ready, timeout]);
});
note(`service worker ${swState}`);

/* ---------- keyboard: space / escape ---------- */
await page.keyboard.press('Space');
await sleep(500);
const afterSpace = await page.evaluate(() => document.querySelector('.play')?.classList.contains('running'));
note(`Space starts playback: ${afterSpace}`);
await page.keyboard.press('Escape');
await sleep(400);
note(`Escape stops: ${await page.evaluate(() => !document.querySelector('.play')?.classList.contains('running'))}`);

await page.close();

/* ---------- mobile ---------- */
{
  const p = await newPage(390, 844);
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await p.evaluateOnNewDocument(() => localStorage.setItem('tempo.theme', 'light'));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await sleep(1200);
  await p.screenshot({ path: path.join(shots, 'beat-390-light.png'), fullPage: true });
  const chrome = await p.evaluate(() => ({
    titlebar: getComputedStyle(document.querySelector('.titlebar')).display,
    windowRadius: getComputedStyle(document.querySelector('.window')).borderRadius,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  }));
  note(`mobile ${JSON.stringify(chrome)}`);
  await p.close();
}

/* ---------- 1024 laptop, drawer open ---------- */
{
  const p = await newPage(1024, 720);
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await p.evaluateOnNewDocument(() => localStorage.setItem('tempo.theme', 'light'));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await sleep(900);
  await p.click('button[aria-label="设置"]');
  await sleep(500);
  await p.screenshot({ path: path.join(shots, 'beat-1024-drawer.png') });
  await p.close();
}

console.log('\n=== report ===');
report.forEach((r) => console.log('· ' + r));
if (problems.length) {
  console.log('\n=== problems ===');
  problems.forEach((p) => console.log('! ' + p));
} else {
  console.log('\nno console errors');
}

await browser.close();
server.close();
/**
 * Press-feel audit. Measures the press feedback of every interactive control
 * against Apple's press spec and prints PASS/FAIL.
 *
 *   node scripts/press-trace.mjs
 *
 * Thresholds come from the plan:
 *   feedback latency  <= 50 ms
 *   release settle    <= 200 ms
 *   release overshoot <= 1.01 (relative to rest width)
 *   highlight follows the pointer within 20 % of the element's size
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const PORT = 4196;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(dist, url === '/' ? 'index.html' : url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: 'new',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
await page.evaluateOnNewDocument(() => {
  localStorage.clear();
  localStorage.setItem('tempo.theme', 'light');
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
await sleep(1500);

const targets = [
  { name: '工具按钮(静音)', selector: 'button[aria-label="静音"]' },
  { name: '工具按钮(全屏)', selector: 'button[aria-label="全屏"]' },
  { name: '播放键', selector: '.play' },
  { name: 'TAP', selector: '.tap' },
  { name: '预设芯片', selector: '.chip' },
  { name: '预备开关', selector: '.preptoggle' },
];

// the sidebar only has size once the drawer is open, so those are measured
// in a second pass.
const drawerTargets = [
  { name: '重音格', selector: '.acc', needsDrawer: true },
  { name: '分段控件(细分)', selector: '.seg', needsDrawer: true },
  { name: '开关(渐进练习)', selector: '.grouphead .sw', needsDrawer: true },
];

const results = [];
let drawerOpen = false;

for (const target of [...targets, ...drawerTargets]) {
  if (target.needsDrawer && !drawerOpen) {
    await page.click('button.tool.lg-button[aria-expanded="false"]');
    await sleep(600);
    drawerOpen = true;
  }

  const el = await page.$(target.selector);
  if (!el) {
    results.push({ name: target.name, selector: target.selector, status: 'MISSING' });
    continue;
  }

  const rest = await el.boundingBox();
  const restWidth = rest.width;
  if (!restWidth) {
    results.push({ name: target.name, selector: target.selector, status: 'NO_SIZE' });
    continue;
  }

  const cx = rest.x + restWidth / 2;
  const cy = rest.y + rest.height / 2;
  await page.mouse.move(cx, cy);
  const tDown = Date.now();
  await page.mouse.down();

  // hold: feedback latency is measured on the computed transform (size
  // independent), and the deepest dip on the layout box.
  let latency = null;
  let dip = restWidth;
  for (let i = 0; i < 18; i += 1) {
    await sleep(16);
    const box = await el.boundingBox();
    dip = Math.min(dip, box.width);
    if (latency === null) {
      const transform = await page.evaluate(
        (sel) => getComputedStyle(document.querySelector(sel)).transform,
        target.selector,
      );
      if (transform !== 'none' && !transform.startsWith('matrix(1,')) {
        latency = Date.now() - tDown;
      }
    }
  }

  // follow check: drag to the top-right corner while still pressed
  const followX = rest.x + restWidth - 4;
  const followY = rest.y + 4;
  await page.mouse.move(followX, followY, { steps: 6 });
  await sleep(60);
  const follow = await page.evaluate(
    (sel) => {
      const el = document.querySelector(sel);
      const x = parseFloat(el.style.getPropertyValue('--press-x')) || 50;
      const y = parseFloat(el.style.getPropertyValue('--press-y')) || 50;
      return { x, y };
    },
    target.selector,
  );

  const tUp = Date.now();
  await page.mouse.up();

  // release: overshoot (any width past rest) and settle time
  let settle = null;
  let overshoot = restWidth;
  let settledFrames = 0;
  for (let i = 0; i < 40; i += 1) {
    await sleep(16);
    const box = await el.boundingBox();
    overshoot = Math.max(overshoot, box.width);
    if (Math.abs(box.width - restWidth) < 0.5) settledFrames += 1;
    else settledFrames = 0;
    if (settledFrames >= 2) {
      settle = Date.now() - tUp;
      break;
    }
  }

  const expectedX = ((restWidth - 4) / restWidth) * 100;
  const expectedY = (4 / rest.height) * 100;
  const followError = Math.max(Math.abs(follow.x - expectedX), Math.abs(follow.y - expectedY));
  const followOk = followError <= 20;

  const ok =
    latency !== null &&
    latency <= 50 &&
    settle !== null &&
    settle <= 200 &&
    overshoot / restWidth <= 1.01 &&
    followOk;

  results.push({
    name: target.name,
    selector: target.selector,
    status: ok ? 'PASS' : 'FAIL',
    restWidth: Math.round(restWidth),
    pressedWidth: Math.round(dip),
    latencyMs: latency,
    settleMs: settle,
    overshootRatio: +(overshoot / restWidth).toFixed(4),
    highlightFollow: `${follow.x.toFixed(1)}%,${follow.y.toFixed(1)}%`,
    followError: +followError.toFixed(1),
  });
}

console.log(JSON.stringify(results, null, 1));
const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);

await browser.close();
server.close();
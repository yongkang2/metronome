/**
 * Performance audit: frame pacing while playing at the fastest tempo,
 * first-load weight, and the Service Worker's cached second load.
 *
 *   node scripts/perf.mjs
 *
 * Frame numbers here are headless-Edge measurements; the plan requires a
 * real-device re-measure before they are reported as the product's numbers.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const PORT = 4200;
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
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
await page.evaluateOnNewDocument(() => {
  localStorage.clear();
  localStorage.setItem('tempo.theme', 'light');
});

/* ---- first load ---- */
const t0 = Date.now();
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
const firstLoadMs = Date.now() - t0;

// report the real first-screen weight: every file the page pulls, raw and gzip
import { gzipSync } from 'node:zlib';
const assetFiles = fs.readdirSync(path.join(dist, 'assets')).map((f) => path.join('assets', f));
const sizes = assetFiles.map((rel) => {
  const buf = fs.readFileSync(path.join(dist, rel));
  return { file: rel.split('/').pop(), raw: buf.length, gzip: gzipSync(buf).length };
});
const html = fs.readFileSync(path.join(dist, 'index.html'));
sizes.push({ file: 'index.html', raw: html.length, gzip: gzipSync(html).length });
const totalRaw = sizes.reduce((a, s) => a + s.raw, 0);
const totalGzip = sizes.reduce((a, s) => a + s.gzip, 0);

/* ---- frame pacing at 300 BPM ---- */
await page.click('.chip[aria-label="300 BPM"]').catch(async () => {
  for (let i = 0; i < 21; i += 1) {
    await page.keyboard.press('ArrowRight');
    await sleep(60);
  }
});
await page.click('.play');
await sleep(600);
const pacing = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const stamps = [];
      let n = 0;
      const tick = (t) => {
        stamps.push(t);
        n += 1;
        if (n < 300) requestAnimationFrame(tick);
        else {
          const deltas = stamps.slice(1).map((t2, i) => t2 - stamps[i]);
          deltas.sort((a, b) => a - b);
          const median = deltas[Math.floor(deltas.length / 2)];
          const p95 = deltas[Math.floor(deltas.length * 0.95)];
          resolve({
            medianMs: +median.toFixed(2),
            medianFps: +(1000 / median).toFixed(1),
            p95Ms: +p95.toFixed(2),
            p95Fps: +(1000 / p95).toFixed(1),
            samples: deltas.length,
          });
        }
      };
      requestAnimationFrame(tick);
    }),
);
await page.click('.play');

/* ---- Service Worker cached load ---- */
await sleep(800);
const swReady = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.active ? 'active' : 'pending';
});
let cachedLoadMs = null;
if (swReady === 'active') {
  const t1 = Date.now();
  await page.reload({ waitUntil: 'networkidle0' });
  cachedLoadMs = Date.now() - t1;
}

const report = {
  firstLoadMs,
  totalRawKB: +(totalRaw / 1024).toFixed(1),
  totalGzipKB: +(totalGzip / 1024).toFixed(1),
  framePacing300Bpm: pacing,
  serviceWorker: swReady,
  cachedLoadMs,
};
console.log(JSON.stringify(report, null, 1));

const frameOk = pacing.medianFps >= 55 && pacing.p95Fps >= 45;
const sizeOk = totalGzip / 1024 <= 120;
console.log(`\nframe pacing (300 BPM): ${frameOk ? 'PASS' : 'FAIL'}  median ${pacing.medianFps} fps, P95 ${pacing.p95Fps} fps`);
console.log(`first-load assets: ${sizeOk ? 'PASS' : 'FAIL'}  ${report.totalGzipKB} KB gzipped (limit 120 KB)`);
console.log(`service worker: ${swReady || 'not registered'}, cached load ${cachedLoadMs ?? 'n/a'} ms`);

await browser.close();
server.close();
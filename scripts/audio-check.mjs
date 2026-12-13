/**
 * Audio-path check: proves the scheduler really builds Web Audio nodes at the
 * tempo's rate (headless can't listen, but it can count oscillators).
 *   node scripts/audio-check.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const PORT = 4177;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(dist, url === '/' ? 'index.html' : url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, r));

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.evaluateOnNewDocument(() => {
  window.__audio = { osc: 0, noise: 0, ctx: 0, state: '' };
  const AC = window.AudioContext;
  window.AudioContext = class extends AC {
    constructor(...args) {
      super(...args);
      window.__audio.ctx += 1;
      window.__audio.state = this.state;
    }
  };
  const osc = AC.prototype.createOscillator;
  AC.prototype.createOscillator = function patchedOsc(...args) {
    window.__audio.osc += 1;
    return osc.apply(this, args);
  };
  const buf = AC.prototype.createBufferSource;
  AC.prototype.createBufferSource = function patchedBuf(...args) {
    window.__audio.noise += 1;
    return buf.apply(this, args);
  };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('tempo.theme', 'light');
});
await page.reload({ waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 900));

await page.click('.chip[aria-label="120 BPM"]');
await new Promise((r) => setTimeout(r, 200));
await page.click('.play');
await new Promise((r) => setTimeout(r, 2100));
const during = await page.evaluate(() => ({ ...window.__audio }));
await page.click('.play');
const atStop = await page.evaluate(() => ({ ...window.__audio }));
await new Promise((r) => setTimeout(r, 1200));
const afterStop = await page.evaluate(() => ({ ...window.__audio }));

// 120 BPM for ~2.1 s is four beats plus the look-ahead one; the mechanical
// timbre is one oscillator + one noise burst per beat.
const beats = Math.round(2100 / 500);
const ok = during.osc >= beats && during.noise >= beats && atStop.state === 'running' && afterStop.osc === atStop.osc;
console.log(JSON.stringify({ during, atStop, afterStop }, null, 1));
console.log(`beats expected ≈ ${beats}, oscillators ${during.osc}, noise ${during.noise}`);
console.log(ok ? 'PASS  audio scheduled on the beat clock, no new notes after stop' : 'FAIL  audio path check');

await browser.close();
server.close();
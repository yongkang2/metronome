/**
 * Captures the degraded materials the interface promises:
 *   - prefers-reduced-transparency: reduce → solid surfaces
 *   - prefers-reduced-motion: reduce      → still, but operable
 *   node scripts/fallbacks.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const shots = path.join(__dirname, 'shots');
const PORT = 4176;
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const [name, features, theme] of [
  ['reduced-transparency', [{ name: 'prefers-reduced-transparency', value: 'reduce' }], 'light'],
  ['reduced-transparency-dark', [{ name: 'prefers-reduced-transparency', value: 'reduce' }], 'dark'],
  ['reduced-motion', [{ name: 'prefers-reduced-motion', value: 'reduce' }], 'light'],
]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.setDefaultNavigationTimeout(30000);
  try {
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }, ...features]);
  } catch (e) {
    console.log(`emulation unsupported for ${name}: ${e.message}`);
  }
  await page.evaluateOnNewDocument((t) => localStorage.setItem('tempo.theme', t), theme);
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await sleep(1200);
  // make sure the coach is gone so the frame is clean
  await page.evaluate(() => {
    [...document.querySelectorAll('.coach-close')].forEach((b) => b.click());
  });
  await page.click('.play');
  await sleep(900);
  await page.screenshot({ path: path.join(shots, `beat-${name}.png`) });
  const glass = await page.evaluate(() => {
    const el = document.querySelector('.window');
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, blur: cs.backdropFilter };
  });
  console.log(name, JSON.stringify(glass));
  await page.close();
}

await browser.close();
server.close();
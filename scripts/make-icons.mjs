/** Renders the PWA icons from public/icon.svg.  node scripts/make-icons.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pub = path.resolve(__dirname, '..', 'public');
const svg = fs.readFileSync(path.join(pub, 'icon.svg'), 'utf8');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new' });

async function shot(html, size, file) {
  const page = await browser.newPage();
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(pub, file), omitBackground: true });
  await page.close();
}

const plain = `<html><body style="margin:0;width:100%;height:100%">${svg.replace(
  '<svg ',
  '<svg style="display:block;width:100%;height:100%" ',
)}</body></html>`;

const maskable = `<html><body style="margin:0;background:#ff9f0a;width:100%;height:100%">
  <div style="width:100%;height:100%;display:grid;place-items:center">
    <div style="width:72%;height:72%">${svg.replace('<svg ', '<svg style="display:block;width:100%;height:100%" ')}</div>
  </div></body></html>`;

await shot(plain, 192, 'icon-192.png');
await shot(plain, 512, 'icon-512.png');
await shot(maskable, 512, 'icon-maskable-512.png');

await browser.close();
console.log('icons written');
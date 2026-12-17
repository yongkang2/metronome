/**
 * Contrast audit: WCAG ratios for the text that matters, measured against the
 * glass surface it sits on (the window's translucent fill composited over a
 * light or dark base — the worst case for a light glass).
 *
 *   node scripts/contrast.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const PORT = 4201;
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
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});

const TARGETS = [
  { sel: '#bpm', label: 'BPM 大字', large: true },
  { sel: '.unit', label: 'BPM 单位' },
  { sel: '.term', label: '术语行' },
  { sel: '.meter', label: '拍号行' },
  { sel: '.chip', label: '预设芯片' },
  { sel: '.pattern', label: '重音型' },
  { sel: '.grouphead h2', label: '分组标题' },
  { sel: '.side-tabs .seg-item', label: '侧栏分类' },
  { sel: '.seg .seg-item', label: '分段项' },
  { sel: '.rname', label: '节奏型名' },
  { sel: '.session b', label: '会话标题' },
  { sel: '.favgo', label: '收藏内容' },
];

const results = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await page.evaluateOnNewDocument((t) => {
    localStorage.clear();
    localStorage.setItem('tempo.theme', t);
  }, theme);
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await page.click('button.tool.lg-button[aria-expanded="false"]');
  await sleep(600);

  for (const target of TARGETS) {
    const info = await page.evaluate(
      (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        // walk up for the nearest background that isn't fully transparent
        let bg = null;
        let node = el;
        while (node && node.nodeType === 1) {
          const c = getComputedStyle(node).backgroundColor;
          const m = c.match(/rgba?\(([^)]+)\)/);
          if (m) {
            const parts = m[1].split(/[,/\s]+/).filter(Boolean);
            const alpha = parts.length === 4 ? parseFloat(parts[3]) : 1;
            if (alpha > 0.02) {
              bg = { rgb: parts.slice(0, 3).map(Number), a: alpha };
              break;
            }
          }
          node = node.parentElement;
        }
        return { color: cs.color, bg, fontSize: parseFloat(cs.fontSize) };
      },
      target.sel,
    );
    if (!info) continue;

    const parse = (str) => {
      const m = str.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const parts = m[1].split(/[,/\s]+/).filter(Boolean).map(Number);
      return { rgb: parts.slice(0, 3), a: parts.length === 4 ? parts[3] : 1 };
    };
    const fg = parse(info.color);
    const base = theme === 'dark' ? [0, 0, 0] : [255, 255, 255];
    const bg = info.bg
      ? { rgb: info.bg.rgb.map((v, i) => v * info.bg.a + base[i] * (1 - info.bg.a)), a: 1 }
      : { rgb: base, a: 1 };

    const lum = (c) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const ratio = (a, b) => {
      const l1 = lum(a);
      const l2 = lum(b);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    };

    const value = ratio(fg.rgb, bg.rgb);
    const limit = target.large ? 3 : 4.5;
    results.push({
      theme,
      label: target.label,
      ratio: +value.toFixed(2),
      limit,
      status: value >= limit ? 'PASS' : 'FAIL',
    });
  }
  await page.close();
}

console.log(JSON.stringify(results, null, 1));
const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
if (failed.length) {
  for (const f of failed) console.log(`  ${f.theme} ${f.label}: ${f.ratio} (limit ${f.limit})`);
}

await browser.close();
server.close();
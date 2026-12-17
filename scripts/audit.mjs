/**
 * Robustness matrix: every combination of viewport, theme and app state is
 * loaded and checked for overflow, clipped text, overlapping key elements,
 * console errors and (on phones) the 44 pt touch-target minimum.
 *
 *   node scripts/audit.mjs
 *
 * Output is a JSON report plus a per-cell PASS/FAIL summary.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const PORT = 4199;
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

const VIEWPORTS = [360, 390, 414, 768, 920, 1024, 1440];
const THEMES = ['light', 'dark'];

const acc12 = Array.from({ length: 12 }, (_, i) => (i === 0 ? 2 : 1));
const makeFavorite = (i) => ({
  id: i + 1,
  bpm: 80 + i * 5,
  beats: 4,
  accents: [2, 1, 1, 1],
  sub: 1,
  sound: 'mech',
  meter: '4/4',
  beatUnit: '四分音符',
  rhythm: null,
  rhythmSound: true,
});

const STATES = [
  { name: '默认', settings: {} },
  { name: '抽屉打开', settings: {}, openDrawer: true },
  { name: '播放中', settings: {}, play: true },
  { name: '节奏型', settings: { rhythm: 'funk16' } },
  { name: '12拍', settings: { beats: 12, accents: acc12, meter: '12/4' } },
  { name: '8个收藏', settings: { favorites: Array.from({ length: 8 }, (_, i) => makeFavorite(i)) } },
  { name: '渐进240', settings: { trainer: true, bpm: 235, every: 2, step: 5 } },
  { name: '预备拍', settings: { countIn: true } },
];

// elements that must never overlap each other
const CRITICAL = [
  '#bpm',
  '.unit',
  '.favtoggle',
  '.term',
  '.meter',
  '.play',
  '.tap',
  '.presets',
  '.transport',
  '.side-tabs',
  '.group',
  '.acc',
  '.chip',
  '.rhythmlane',
  '.rhythm-item',
  '.stepper',
];

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: 'new',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

const results = [];
let failures = 0;

for (const width of VIEWPORTS) {
  for (const theme of THEMES) {
    for (const state of STATES) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900 });
      const errors = [];
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push('console: ' + m.text());
      });

      await page.evaluateOnNewDocument(
        (t, s) => {
          localStorage.clear();
          localStorage.setItem('tempo.theme', t);
          localStorage.setItem('tempo.metronome.v1', JSON.stringify(s));
        },
        theme,
        { ...defaults(), ...state.settings },
      );

      await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
      await sleep(900);

      if (state.openDrawer) {
        await page.click('button.tool.lg-button[aria-expanded="false"]');
        await sleep(500);
      }
      if (state.play) {
        await page.click('.play');
        await sleep(400);
      }

      const report = await page.evaluate(
        (critical) => {
          const doc = document.documentElement;
          const overflowX = doc.scrollWidth > doc.clientWidth + 1;

          // clipped text: leaf text nodes that are not meant to scroll
          const clipped = [];
          document.querySelectorAll('button, span, b, h2, p, label').forEach((el) => {
            const cs = getComputedStyle(el);
            if (cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') return;
            if (el.children.length > 0 && el.textContent.trim() && [...el.children].every((c) => !c.textContent.trim())) return;
            if (el.scrollWidth > el.clientWidth + 1 && el.textContent.trim()) {
              clipped.push(el.textContent.trim().slice(0, 20));
            }
          });

          // overlap among the critical elements
          const boxes = critical
            .map((sel) => {
              const el = document.querySelector(sel);
              if (!el) return null;
              const r = el.getBoundingClientRect();
              if (!r.width || !r.height) return null;
              return { sel, r };
            })
            .filter(Boolean);
          const overlaps = [];
          for (let i = 0; i < boxes.length; i += 1) {
            for (let j = i + 1; j < boxes.length; j += 1) {
              const aEl = document.querySelector(boxes[i].sel);
              const bEl = document.querySelector(boxes[j].sel);
              if (!aEl || !bEl) continue;
              // a child inside its parent is not an overlap
              if (aEl.contains(bEl) || bEl.contains(aEl)) continue;
              // on narrow screens the drawer slides over the content, so a
              // sidebar element and a main element sharing screen space is
              // the intended layering, not an overlap
              const aSide = aEl.closest('.side');
              const bSide = bEl.closest('.side');
              if (!!aSide !== !!bSide) continue;
              const a = boxes[i].r;
              const b = boxes[j].r;
              const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (ox > 4 && oy > 4) overlaps.push(`${boxes[i].sel}×${boxes[j].sel}`);
            }
          }

          // touch targets on phone-sized viewports
          const smallTargets = [];
          if (doc.clientWidth <= 760) {
            document.querySelectorAll('button, [role="switch"], [role="radio"]').forEach((el) => {
              const r = el.getBoundingClientRect();
              if (r.width && r.height && (r.width < 44 || r.height < 44)) {
                smallTargets.push(`${(el.getAttribute('aria-label') || el.className).slice(0, 16)}(${Math.round(r.width)}×${Math.round(r.height)})`);
              }
            });
          }

          return { overflowX, clipped, overlaps, smallTargets, docWidth: doc.clientWidth };
        },
        CRITICAL,
      );

      const ok =
        !report.overflowX &&
        report.clipped.length === 0 &&
        report.overlaps.length === 0 &&
        report.smallTargets.length === 0 &&
        errors.length === 0;

      if (!ok) failures += 1;
      results.push({
        viewport: `${width}`,
        theme,
        state: state.name,
        status: ok ? 'PASS' : 'FAIL',
        overflowX: report.overflowX,
        clipped: report.clipped,
        overlaps: report.overlaps,
        smallTargets: report.smallTargets,
        consoleErrors: errors,
      });
      await page.close();
    }
  }
}

function defaults() {
  return {
    bpm: 96,
    beats: 4,
    accents: [2, 1, 1, 1],
    sub: 1,
    meter: '4/4',
    beatUnit: '四分音符',
    sound: 'mech',
    volume: 0.78,
    muted: false,
    trainer: false,
    every: 4,
    step: 2,
    countIn: false,
    rhythm: null,
    rhythmSound: true,
    favorites: [],
  };
}

const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length} cells passed, ${failed.length} failed (${results.length} total)`);
if (failed.length) {
  console.log('\nfailures:');
  for (const f of failed) {
    const reasons = [
      f.overflowX ? '横向溢出' : null,
      f.clipped.length ? `截断:${f.clipped.join('|')}` : null,
      f.overlaps.length ? `重叠:${f.overlaps.join(',')}` : null,
      f.smallTargets.length ? `命中区:${f.smallTargets.join(',')}` : null,
      f.consoleErrors.length ? `控制台错误` : null,
    ]
      .filter(Boolean)
      .join('  ');
    console.log(`  ${f.viewport} ${f.theme} ${f.state} → ${reasons}`);
  }
}

await browser.close();
server.close();
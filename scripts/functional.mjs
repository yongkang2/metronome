/**
 * Functional pass over the build: playback, count-in, trainer, beats,
 * accents, patterns, rhythms, favourites cap, reset. Prints PASS/FAIL.
 *   node scripts/functional.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const PORT = 4175;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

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
await page.setViewport({ width: 1440, height: 900 });
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  → ' + extra : ''}`);
};

await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('tempo.theme', 'light');
});
await page.reload({ waitUntil: 'networkidle0' });
await sleep(1000);

const q = (fn, ...args) => page.evaluate(fn, ...args);
const bpm = () => page.$eval('#bpm', (el) => Number(el.textContent));
const dots = () => page.$$eval('.beatdot', (els) => els.length);

/* 1 — playback lights a beat */
await page.click('.play');
await sleep(1400);
check('play starts and a beat lamp lights', await page.$$eval('.beatdot.on', (els) => els.length) > 0);
check('live dot is on while playing', await page.$eval('.live', (el) => el.classList.contains('on')));
check('session counts bars', /第 \d+ 小节/.test(await page.$eval('.session b', (el) => el.textContent)));
await page.click('.play');
await sleep(300);
check('stop clears the beat lamp', (await page.$$eval('.beatdot.on', (els) => els.length)) === 0);

/* 2 — count-in */
await page.keyboard.press('c');
await sleep(200);
await page.click('.play');
await sleep(700);
check('count-in announces 预备', /^预备/.test(await page.$eval('.session b', (el) => el.textContent)));
await sleep(2200);
check('count-in hands over to bars', /第 \d+ 小节/.test(await page.$eval('.session b', (el) => el.textContent)));
await page.keyboard.press('Escape');
await page.keyboard.press('c');
await sleep(200);

/* 3 — beats stepper */
await page.click('button[aria-label="设置"]');
await sleep(450);
const before = await dots();
await page.click('button[aria-label="增加每小节拍数"]');
await sleep(260);
check('beats + adds a lamp', (await dots()) === before + 1, `${before} → ${await dots()}`);
await page.click('button[aria-label="减少每小节拍数"]');
await sleep(260);
check('beats − removes a lamp', (await dots()) === before);

/* 4 — accent cycle */
const firstState = await page.$eval('.acc', (el) => el.dataset.state);
await page.click('.acc');
await sleep(220);
const nextState = await page.$eval('.acc', (el) => el.dataset.state);
check('accent cycles 重音→次强', firstState === '2' && nextState === '3', `${firstState} → ${nextState}`);

/* 5 — pattern preset */
await page.evaluate(() => {
  [...document.querySelectorAll('.pattern')].find((b) => b.getAttribute('aria-label') === '重音型 3/4')?.click();
});
await sleep(300);
check('3/4 pattern sets 3 beats', (await dots()) === 3);
check('3/4 pattern updates the meter', (await page.$eval('.meter', (el) => el.textContent)).startsWith('3/4'));

/* 6 — 6/8 pattern */
await page.evaluate(() => {
  [...document.querySelectorAll('.pattern')].find((b) => b.getAttribute('aria-label') === '重音型 6/8')?.click();
});
await sleep(300);
check('6/8 pattern reads 八分音符', (await page.$eval('.meter', (el) => el.textContent)).includes('八分音符'));

/* 7 — rhythm tab + lane + off */
await page.evaluate(() => {
  [...document.querySelectorAll('.side-tabs .lg-tab')][1]?.click();
});
await sleep(300);
await page.evaluate(() => {
  [...document.querySelectorAll('.rhythm-item')].find((b) => b.getAttribute('aria-label') === 'Blues Shuffle')?.click();
});
await sleep(300);
check('rhythm shows a lane', await page.$eval('.rhythmlane', () => true).catch(() => false));
check('rhythm sets 三连 subdivision', (await page.$eval('.meter', (el) => el.textContent)).includes('三连音'));
await page.evaluate(() => {
  [...document.querySelectorAll('.rhythm-item')].find((b) => b.getAttribute('aria-label') === '关闭节奏型')?.click();
});
await sleep(300);
check('rhythm off hides the lane', (await page.$$('.rhythmlane')).length === 0);

/* 8 — favourites cap */
await page.click('button[aria-label="关闭设置"]');
await sleep(400);
for (let i = 0; i < 9; i += 1) {
  await page.keyboard.press('ArrowUp');
  await sleep(120);
  await page.click('.favtoggle');
  await sleep(120);
}
check('favourites cap at 8', (await page.$$eval('.favchip', (els) => els.length)) === 8);
await page.keyboard.press('1');
await sleep(300);
check('number key applies a favourite', await page.$eval('.favshelf', (el) => !el.classList.contains('is-empty')));

/* 9 — trainer raises the tempo */
await page.click('button[aria-label="设置"]');
await sleep(400);
// the rhythm step left the side panel on its second tab; go back to 节拍
await page.evaluate(() => {
  [...document.querySelectorAll('.side-tabs .lg-tab')][0]?.click();
});
await sleep(350);
await page.click('.chip[aria-label="180 BPM"]');
await sleep(200);
// Glisse's switch answers pointer events, not synthetic click().
const swHandle = await page.evaluateHandle(() =>
  [...document.querySelectorAll('.grouphead')].find((h) => h.textContent.includes('渐进练习'))?.querySelector('.lg-switch'),
);
await swHandle.asElement().click();
await sleep(350);
check('trainer switch turns on', (await page.$eval('.lg-switch[aria-checked="true"]', () => true).catch(() => false)) === true);
// Each click re-renders the panel, so the segment handles are re-queried.
for (const [idx, label] of [
  [0, '2'],
  [1, '+5'],
]) {
  const seg = (await page.$$('.segsm'))[idx];
  const tab = await seg.evaluateHandle((el, text) => [...el.querySelectorAll('.lg-tab')].find((b) => b.textContent === text), label);
  await tab.asElement().click();
  await sleep(280);
}
await sleep(400);
const trainerState = await page.evaluate(() => JSON.parse(localStorage.getItem('tempo.metronome.v1') || '{}'));
check('trainer interval set to 2 bars', trainerState.every === 2, String(trainerState.every));
check('trainer step set to +5', trainerState.step === 5, String(trainerState.step));
await page.click('button[aria-label="关闭设置"]');
await sleep(350);
const tempoBefore = await bpm();
await page.click('.play');
await sleep(5200);
const tempoAfter = await bpm();
await page.click('.play');
await sleep(250);
check('trainer raises BPM after two bars', tempoAfter > tempoBefore, `${tempoBefore} → ${tempoAfter}`);

/* 9b — the 240 BPM ceiling turns the trainer off by itself */
// The big number animates over 190 ms, so read it only after it settles.
for (let i = 0; i < 24; i += 1) {
  if ((await bpm()) >= 240) break;
  await page.keyboard.press('ArrowRight');
  await sleep(260);
}
const ceilingTempo = await bpm();
check('tempo passes the 240 mark', ceilingTempo >= 240, String(ceilingTempo));
// Playback was stopped after the trainer check; the cap only trips while the
// scheduler is running, so start it again and give it two bars at this speed.
await page.click('.play');
await sleep(4000);
check(
  'trainer switches itself off at or above 240',
  await page.$eval('.lg-switch[aria-checked="false"]', () => true).catch(() => false),
);
await page.click('.play');
await sleep(250);

/* 9c — 12 beats is the top of the stepper */
await page.click('button[aria-label="设置"]');
await sleep(400);
for (let i = 0; i < 14; i += 1) {
  await page.click('button[aria-label="增加每小节拍数"]');
  await sleep(60);
}
check('beats stop at 12', (await dots()) === 12, String(await dots()));
check('beats + is disabled at 12', await page.$eval('button[aria-label="增加每小节拍数"]', (b) => b.disabled));
await page.click('button[aria-label="关闭设置"]');
await sleep(350);

/* 10 — reset */
await page.click('button[aria-label="设置"]');
await sleep(400);
await page.evaluate(() => {
  [...document.querySelectorAll('.resetbtn')][0]?.click();
});
await sleep(400);
check('reset returns to 96 BPM', (await bpm()) === 96);
check('reset returns to 4 beats', (await dots()) === 4);
check('reset clears rhythm lane', (await page.$$('.rhythmlane')).length === 0);

/* 10b — Escape closes the drawer and puts focus back on the settings button */
await page.keyboard.press('Escape');
await sleep(450);
check(
  'Escape closes the drawer and returns focus',
  await page.evaluate(() =>
    !document.querySelector('.content').classList.contains('drawer-open') &&
    document.activeElement?.getAttribute('aria-label') === '设置',
  ),
);

/* 11 — theme persists */
await page.evaluate(() => {
  [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '').startsWith('切换'))?.click();
});
await sleep(400);
await page.reload({ waitUntil: 'networkidle0' });
await sleep(700);
check('theme survives a reload', (await q(() => document.documentElement.dataset.theme)) === 'dark');
check('tempo survives a reload', (await bpm()) === 96);

/* 12 — layout holds at laptop + portrait tablet */
await page.setViewport({ width: 1024, height: 768 });
await sleep(600);
check('no horizontal overflow at 1024×768', (await q(() => document.documentElement.scrollWidth <= window.innerWidth + 1)));
await page.setViewport({ width: 768, height: 1024 });
await sleep(600);
check('no horizontal overflow at 768×1024', (await q(() => document.documentElement.scrollWidth <= window.innerWidth + 1)));

console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) {
  console.log('\nconsole errors:');
  [...new Set(errors)].forEach((e) => console.log('  ! ' + e));
} else {
  console.log('no console errors');
}

await browser.close();
server.close();
// Capture the final showcase stills from the production build (docs/).
// Usage: npm run build && npm run shoot
// Starts its own vite preview server and closes it afterwards.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { findBrowser, launchArgs } from './browser.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const executablePath = findBrowser();
if (!executablePath) {
  console.error('No Chromium browser found. Set CHROME_PATH.');
  process.exit(1);
}

const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: false } });
const BASE = server.resolvedUrls.local[0].replace(/\/$/, '');
console.log('preview server:', BASE);

const browser = await chromium.launch({ executablePath, headless: true, args: launchArgs() });
const errors = [];
const shots = [];

async function openPage(viewport, url) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__app && window.__app.state && window.__app.state().ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const l = document.getElementById('loader');
    if (l) { l.classList.add('done'); l.style.display = 'none'; }
  });
  await page.waitForTimeout(1500);
  return page;
}
async function save(page, file, wait = 700) {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: path.join(OUT, file) });
  shots.push(file);
  console.log('shot', file);
}

// ---------- 1. clean desktop stills (no UI, no overlays) at 1920x1080 ----------
const clean = await openPage({ width: 1920, height: 1080 }, BASE + '/?view=hero&theme=dawn&intro=0&t=0&ui=0');
async function shot(view, theme, file) {
  await clean.evaluate(([v, t]) => { const a = window.__app; a.theme(t); a.view(v, { instant: true }); }, [view, theme]);
  await save(clean, file, 900);
}
for (const [view, file] of [['stairs', 'view-stairs.png'], ['lake', 'view-lake.png'], ['village', 'view-village.png'], ['pagoda', 'view-pagoda.png'], ['abyss', 'view-abyss.png']]) {
  await shot(view, 'dawn', file);
}
for (const theme of ['dawn', 'qinglan', 'dusk', 'moon']) {
  await shot('hero', theme, 'hero-' + theme + '.png');
}
await clean.close();

// ---------- 2. English UI pass (1920x1080) ----------
const ui = await openPage({ width: 1920, height: 1080 }, BASE + '/?view=hero&theme=dawn&intro=0&t=0');
await save(ui, 'hero-ui.png', 1300);
await ui.evaluate(() => { const a = window.__app; a.theme('moon'); a.view('lake', { instant: true }); });
await save(ui, 'ui-lake-moon.png', 900);
await ui.close();

// ---------- 3. Chinese UI pass (1920x1080) ----------
const zh = await openPage({ width: 1920, height: 1080 }, BASE + '/zh.html?view=hero&theme=dawn&intro=0&t=0');
await save(zh, 'hero-ui-zh.png', 1300);
await zh.evaluate(() => { const a = window.__app; a.theme('moon'); a.view('lake', { instant: true }); });
await save(zh, 'ui-lake-moon-zh.png', 900);
await zh.close();

// ---------- 4. Mobile pass (390x844) ----------
const mob = await openPage({ width: 390, height: 844 }, BASE + '/?view=hero&theme=dawn&intro=0&t=0');
await save(mob, 'mobile-hero.png', 900);
await mob.evaluate(() => { const a = window.__app; a.view('village', { instant: true }); });
await save(mob, 'mobile-village.png', 900);
await mob.close();
const mobZh = await openPage({ width: 390, height: 844 }, BASE + '/zh.html?view=hero&theme=dawn&intro=0&t=0');
await save(mobZh, 'mobile-hero-zh.png', 900);
await mobZh.close();

await browser.close();
await server.close();
console.log('captured', shots.length, 'stills; errors:', errors.length ? errors : 'none');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}

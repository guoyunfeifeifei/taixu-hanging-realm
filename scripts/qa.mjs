// Self-contained smoke test for both editions and responsive layouts.
// Usage: npm run build && node scripts/qa.mjs
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findBrowser, launchArgs } from './browser.mjs';

const executablePath = findBrowser();
if (!executablePath) {
  console.error('No Chromium browser found. Set CHROME_PATH.');
  process.exit(1);
}
const QA_DIR = path.join(os.tmpdir(), 'taixu-qa');
fs.mkdirSync(QA_DIR, { recursive: true });

const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: false } });
const BASE = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({ executablePath, headless: true, args: launchArgs() });
const errors = [];
const failures = [];
const expect = (cond, msg) => { if (!cond) failures.push(msg); };

function attach(page, tag) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push('[' + tag + '] ' + m.text().slice(0, 260)); });
  page.on('pageerror', (e) => errors.push('[' + tag + '] ' + e.message));
  page.on('requestfailed', (r) => errors.push('[' + tag + '] request failed ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errors.push('[' + tag + '] HTTP ' + r.status() + ' ' + r.url()); });
}
async function ready(page) {
  await page.waitForFunction(() => window.__app && window.__app.state && window.__app.state().ready, null, { timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader').classList.contains('done'), null, { timeout: 8000 });
}

// ---------------- 1. English desktop: intro, controls, interactions ----------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  attach(page, 'en-desktop');
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await ready(page);
  await page.waitForTimeout(5900); // opening fly-in
  const s0 = await page.evaluate(() => window.__app.state());
  expect(s0.edition === 'en', 'EN edition flag');
  expect(s0.view === 'hero', 'EN initial view hero');
  expect((await page.textContent('#view-title')).trim() === 'The Hanging Realm', 'EN initial title');
  const labels = await page.$$eval('.theme-btn', (els) => els.map((e) => e.textContent.trim()));
  const navs = await page.$$eval('.view-btn .lbl', (els) => els.map((e) => e.textContent.trim()));
  console.log('EN themes:', labels.join(' | '));
  console.log('EN views :', navs.join(' | '));
  expect(labels.join(',') === 'Dawn,Celadon,Dusk,Moonlit', 'EN theme labels');
  expect(navs.length === 6 && navs[0] === 'The Hanging Realm' && navs[5] === 'Sea of Clouds', 'EN view labels');
  expect(await page.getAttribute('#lang-switch', 'href') === './zh.html', 'EN language switch href');
  await page.screenshot({ path: path.join(QA_DIR, 'en-desktop-hero.png') });

  await page.click('.theme-btn[data-theme="dusk"]');
  await page.click('.view-btn[data-view="pagoda"]');
  await page.waitForTimeout(3500);
  const s1 = await page.evaluate(() => window.__app.state());
  expect(s1.theme === 'dusk' && s1.view === 'pagoda', 'EN switch to dusk/pagoda');
  expect((await page.textContent('#view-title')).trim() === 'Penglai Pagoda', 'EN pagoda title');
  await page.screenshot({ path: path.join(QA_DIR, 'en-desktop-pagoda-dusk.png') });

  await page.click('#btn-tour');
  await page.waitForTimeout(500);
  expect((await page.evaluate(() => window.__app.state())).tour === true, 'EN tour on');
  await page.keyboard.press('p');
  await page.waitForTimeout(400);
  expect((await page.evaluate(() => window.__app.state())).tour === false, 'EN key p stops tour');
  await page.keyboard.press('1');
  await page.waitForTimeout(400);
  expect((await page.evaluate(() => window.__app.state())).view === 'hero', 'EN key 1 hero');
  await page.keyboard.press('m');
  await page.waitForTimeout(900);
  expect((await page.evaluate(() => window.__app.state())).audio === true, 'EN sound on');
  await page.keyboard.press('m');
  await page.waitForTimeout(300);
  expect((await page.evaluate(() => window.__app.state())).audio === false, 'EN sound off');
  await page.keyboard.press('h');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.body.classList.contains('ui-hidden')), 'EN hide UI');
  await page.click('#btn-show');
  await page.waitForTimeout(300);
  expect(!(await page.evaluate(() => document.body.classList.contains('ui-hidden'))), 'EN show UI');

  // language switch navigation: EN -> ZH
  await page.click('#lang-switch');
  await page.waitForFunction(() => window.__app && window.__app.state && window.__app.state().ready, null, { timeout: 120000 });
  const sLang = await page.evaluate(() => window.__app.state());
  expect(sLang.edition === 'zh', 'language switch EN -> ZH');
  expect((await page.textContent('#view-title')).trim() === '天阙远眺', 'ZH title after language switch');
  console.log('EN -> ZH switch: ok, url path =', new URL(page.url()).pathname);
  await page.close();
}

// ---------------- 2. Chinese desktop: preserved copy and controls ----------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  attach(page, 'zh-desktop');
  await page.goto(BASE + '/zh.html?view=hero&theme=dawn&intro=0&t=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await ready(page);
  await page.waitForTimeout(2200);
  const zhLabels = await page.$$eval('.theme-btn', (els) => els.map((e) => e.textContent.trim()));
  const zhNavs = await page.$$eval('.view-btn .lbl', (els) => els.map((e) => e.textContent.trim()));
  console.log('ZH themes:', zhLabels.join(' | '));
  console.log('ZH views :', zhNavs.join(' | '));
  expect(zhLabels.join(',') === '晨曦,青岚,暮金,月夜', 'ZH theme labels');
  expect(zhNavs.length === 6 && zhNavs[0] === '天阙远眺' && zhNavs[5] === '云海俯瞰', 'ZH view labels');
  expect(await page.getAttribute('#lang-switch', 'href') === './index.html', 'ZH language switch href');
  await page.screenshot({ path: path.join(QA_DIR, 'zh-desktop-hero.png') });
  await page.click('.theme-btn[data-theme="moon"]');
  await page.click('.view-btn[data-view="lake"]');
  await page.waitForTimeout(3300);
  const sz = await page.evaluate(() => window.__app.state());
  expect(sz.theme === 'moon' && sz.view === 'lake' && sz.edition === 'zh', 'ZH switch to moon/lake');
  await page.screenshot({ path: path.join(QA_DIR, 'zh-desktop-lake-moon.png') });
  await page.click('#lang-switch');
  await page.waitForFunction(() => window.__app && window.__app.state && window.__app.state().ready, null, { timeout: 120000 });
  expect((await page.evaluate(() => window.__app.state())).edition === 'en', 'language switch ZH -> EN');
  await page.close();
}

// ---------------- 3. clean URL parameters ----------------
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  attach(page, 'clean-params');
  await page.goto(BASE + '/?view=lake&theme=moon&ui=0&intro=0&t=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await ready(page);
  await page.waitForTimeout(500);
  const sc = await page.evaluate(() => ({
    state: window.__app.state(),
    showDisplay: getComputedStyle(document.getElementById('btn-show')).display,
    atmosphere: getComputedStyle(document.querySelector('.atmosphere')).display
  }));
  expect(sc.state.view === 'lake' && sc.state.theme === 'moon' && sc.state.paused && sc.state.time === 0, 'clean params state');
  expect(sc.state.uiHidden && sc.showDisplay === 'none' && sc.atmosphere === 'none', 'clean params hide UI + overlays');
  expect(await page.evaluate(() => window.__app.pick(0, 0).length >= 0), 'pick hook exists');
  await page.close();
}

// ---------------- 4. mobile layouts (both editions) ----------------
for (const [tag, url, title] of [['mobile-en', '/?view=hero&theme=dawn&intro=0&t=0', 'The Hanging Realm'], ['mobile-zh', '/zh.html?view=hero&theme=dawn&intro=0&t=0', '天阙远眺']]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  attach(page, tag);
  await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await ready(page);
  await page.waitForTimeout(2300);
  const layout = await page.evaluate(() => {
    const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const overlap = (a, b) => !!(a && b && !(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t));
    const brand = r('.brand'), topbar = r('.topbar'), views = r('.views'), copy = r('.view-copy');
    const actions = Array.from(document.querySelectorAll('.top-actions > *')).map((el) => { const b = el.getBoundingClientRect(); return { tag: el.id || el.tagName, l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) }; });
    return {
      inner: [innerWidth, innerHeight], scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
      brand, topbar, views, copy, actions,
      brandTopbarOverlap: overlap(brand, topbar), copyViewsOverlap: overlap(copy, views),
      viewsInView: views.l >= 0 && views.r <= innerWidth,
      topbarInView: topbar.l >= 0 && topbar.r <= innerWidth && actions.every((a) => a.l >= 0 && a.r <= innerWidth),
      actionOverlaps: actions.some((a, i) => i > 0 && overlap(a, actions[i - 1]))
    };
  });
  console.log(tag + ' layout:', JSON.stringify(layout));
  expect(layout.scrollW <= layout.inner[0] && layout.scrollH <= layout.inner[1], tag + ' no page scroll');
  expect(!layout.brandTopbarOverlap, tag + ' brand/topbar overlap');
  expect(!layout.copyViewsOverlap, tag + ' copy/views overlap');
  expect(layout.viewsInView && layout.topbarInView, tag + ' controls inside viewport');
  expect(!layout.actionOverlaps, tag + ' topbar actions overlap');
  expect((await page.textContent('#view-title')).trim() === title, tag + ' initial title');
  await page.screenshot({ path: path.join(QA_DIR, tag + '-hero.png') });
  await page.tap('.view-btn[data-view="village"]');
  await page.waitForTimeout(2800);
  expect((await page.evaluate(() => window.__app.state())).view === 'village', tag + ' tap view');
  await page.screenshot({ path: path.join(QA_DIR, tag + '-village.png') });
  await ctx.close();
}

await browser.close();
await server.close();
console.log('QA screenshots:', QA_DIR);
console.log('FAILURES:', failures.length ? JSON.stringify(failures) : 'none');
console.log('CONSOLE/NETWORK ERRORS:', errors.length ? errors.join('\n') : 'none');
if (failures.length || errors.length) process.exitCode = 1;

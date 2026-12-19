// Render the 28 second film "The Hanging Realm".
// Usage:
//   npm run video                                  full pipeline (resumes frames automatically)
//   npm run video -- --force                       recapture every frame
//   npm run video -- --skip-frames --skip-audio    re-encode only
// Steps: screenshots (WebGL + DOM overlays) -> Web Audio soundtrack -> H.264/AAC mux -> QA -> storyboard graphics.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { findBrowser, launchArgs } from './browser.mjs';

const ROOT = process.cwd();
const FPS = 24, DURATION = 28.0, TOTAL = 672, W = 1920, H = 1080;
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const argValue = (f) => { const i = args.indexOf(f); return i >= 0 && i + 1 < args.length ? args[i + 1] : null; };
const LANG = (argValue('--lang') || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
const IS_ZH = LANG === 'zh';
const FORCE = has('--force');
const SKIP_FRAMES = has('--skip-frames');
const SKIP_AUDIO = has('--skip-audio');
const SKIP_ENCODE = has('--skip-encode');
const SKIP_GRAPHICS = has('--skip-graphics');

const VD = path.join(ROOT, 'video');
const FRAMES = path.join(VD, IS_ZH ? 'frames-zh' : 'frames');
const STILLS = path.join(VD, IS_ZH ? 'stills-zh' : 'stills');
const AUDIO = path.join(VD, IS_ZH ? 'audio-zh' : 'audio');
const FINAL = path.join(VD, 'final');
const META = IS_ZH ? path.join(FINAL, 'zh') : FINAL;
const STAGE_PAGE = IS_ZH ? 'video-zh.html' : 'video.html';
const POSTER = path.join(VD, IS_ZH ? 'poster-zh.jpg' : 'poster.jpg');
const OUT = path.join(FINAL, IS_ZH ? 'the-hanging-realm-zh.mp4' : 'the-hanging-realm.mp4');
const TITLE = IS_ZH ? '太虚悬境' : 'The Hanging Realm';
const ARTIST = IS_ZH ? '程序化 Three.js 影片' : 'Procedural Three.js film';
for (const d of [FRAMES, STILLS, AUDIO, FINAL, META]) fs.mkdirSync(d, { recursive: true });
const log = (...a) => console.log(...a);
const run = (cmd, a, o = {}) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, ...o });
const FFMPEG = 'ffmpeg';
const FFPROBE = 'ffprobe';

function validJpeg(file) {
  try {
    const st = fs.statSync(file);
    if (st.size < 6000) return false;
    const fd = fs.openSync(file, 'r');
    const b = Buffer.alloc(2);
    fs.readSync(fd, b, 0, 2, st.size - 2);
    fs.closeSync(fd);
    return b[0] === 0xff && b[1] === 0xd9;
  } catch (e) { return false; }
}

function measureLoudness(input) {
  const r = run(FFMPEG, ['-hide_banner', '-nostats', '-i', input, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json', '-f', 'null', '-']);
  const s = (r.stderr || '') + '\n' + (r.stdout || '');
  const blocks = [...s.matchAll(/\{[\s\S]*?\}/g)].map((m) => m[0]).filter((x) => x.includes('input_i'));
  if (!blocks.length) throw new Error('Could not parse loudnorm output for ' + input);
  return JSON.parse(blocks[blocks.length - 1]);
}

const executablePath = findBrowser();
if (!executablePath) { console.error('No Chromium browser found. Set CHROME_PATH.'); process.exit(1); }

const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 5190, strictPort: false } });
await server.listen();
const BASE = server.resolvedUrls.local[0].replace(/\/$/, '');
log('vite:', BASE, '| edition:', LANG);

const browser = await chromium.launch({ executablePath, headless: true, args: launchArgs() });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 260)); });
page.on('pageerror', (e) => errors.push(e.message));
const t0 = Date.now();
await page.goto(BASE + '/' + STAGE_PAGE + '?capture=1&t=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__VIDEO_APP && window.__VIDEO_APP.ready, null, { timeout: 180000 });
log('stage ready in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
const appInfo = await page.evaluate(() => ({ site: window.__VIDEO_APP.SITE_URL, edition: window.__VIDEO_APP.edition, frames: window.__VIDEO_APP.TOTAL_FRAMES, fps: window.__VIDEO_APP.FPS, duration: window.__VIDEO_APP.DURATION, shots: window.__VIDEO_APP.shots }));
log('film:', appInfo.frames, 'frames @', appInfo.fps, 'fps,', appInfo.duration, 's; edition:', appInfo.edition, '; site in film:', appInfo.site);

// ---------- 1. DOM / copy audit across the whole timeline ----------
const audit = await page.evaluate(({ lang, filmUrl }) => {
  const isZh = lang === 'zh';
  const cjk = /[\u3400-\u9fff\uf900-\ufaff]/;
  const latin = /[A-Za-z]/;
  const res = { edition: lang, cjkHits: [], latinOutsideUrl: [], outside: [], overlaps: [], chromeDuringEnd: [], samples: 0, siteUrlInFilm: filmUrl };
  const op = (el) => parseFloat(getComputedStyle(el).opacity || '1');
  const rect = (el) => el.getBoundingClientRect();
  const overlap = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  const stripUrl = (s) => s.split(filmUrl).join(' ').replace(/https?:\/\/\S+/g, ' ').replace(/\bguoyun\w*\.github\.io\/\S*/g, ' ');
  for (let i = 0; i <= 112; i++) {
    const t = Math.min(27.95, i * 0.25);
    window.__VIDEO_APP.setTime(t);
    res.samples++;
    const txt = document.body.innerText;
    if (!isZh) {
      if (cjk.test(txt)) res.cjkHits.push({ t, text: txt.replace(/\s+/g, ' ').slice(0, 120) });
    } else {
      const rest = stripUrl(txt);
      if (cjk.test(rest)) res.hanSamples = (res.hanSamples || 0) + 1;
      if (latin.test(rest)) res.latinOutsideUrl.push({ t, words: [...new Set(rest.match(/[A-Za-z][A-Za-z0-9.]*/g) || [])].slice(0, 6), text: rest.replace(/\s+/g, ' ').slice(0, 140) });
    }
    const ids = ['title-card', 'lower-third', 'end-card', 'film-head', 'film-foot'];
    for (const id of ids) {
      const el = document.getElementById(id); const r = rect(el);
      if (op(el) > 0.08) {
        if (r.left < -1 || r.top < -1 || r.right > 1921 || r.bottom > 1081) res.outside.push({ t, id, r: [r.left, r.top, r.right, r.bottom].map(Math.round) });
      }
    }
    const lower = document.getElementById('lower-third'), foot = document.getElementById('film-foot'), head = document.getElementById('film-head'), endc = document.getElementById('end-card');
    if (op(lower) > 0.08 && op(foot) > 0.08) {
      const a = lower.getBoundingClientRect(), b = foot.getBoundingClientRect();
      // only compare the actual content (lower third wrapper has no bottom padding)
      if (overlap(a, b)) res.overlaps.push({ t, pair: 'lower/foot' });
    }
    if (op(endc) > 0.08 && (op(head) > 0.08 || op(foot) > 0.08)) res.chromeDuringEnd.push({ t, head: op(head), foot: op(foot) });
    if (op(lower) > 0.08 && op(head) > 0.08) {
      if (overlap(lower.getBoundingClientRect(), head.getBoundingClientRect())) res.overlaps.push({ t, pair: 'lower/head' });
    }
  }
  if (isZh) {
    const checks = ['400 58px "Ma Shan Zheng"', '600 24px "Noto Serif SC"', '400 24px "Noto Serif SC"'];
    res.lang = document.documentElement.lang;
    res.fontsLoaded = Object.fromEntries(checks.map((f) => [f, document.fonts.check(f, '太虚悬境天阙宫')]));
  }
  return res;
}, { lang: LANG, filmUrl: appInfo.site });
if (IS_ZH) {
  log('copy audit:', JSON.stringify({ samples: audit.samples, latinOutsideUrl: audit.latinOutsideUrl.length, hanSamples: audit.hanSamples || 0, fontsLoaded: audit.fontsLoaded, outside: audit.outside.length, overlaps: audit.overlaps.length, chromeDuringEnd: audit.chromeDuringEnd.length }));
  if (audit.latinOutsideUrl.length) log('Latin outside URL:', JSON.stringify(audit.latinOutsideUrl.slice(0, 3)));
} else {
  log('copy audit:', JSON.stringify({ samples: audit.samples, cjkHits: audit.cjkHits.length, outside: audit.outside.length, overlaps: audit.overlaps.length, chromeDuringEnd: audit.chromeDuringEnd.length }));
  if (audit.cjkHits.length) log('CJK samples:', JSON.stringify(audit.cjkHits.slice(0, 3)));
}
if (audit.outside.length) log('outside:', JSON.stringify(audit.outside.slice(0, 4)));
if (audit.overlaps.length) log('overlaps:', JSON.stringify(audit.overlaps.slice(0, 4)));
fs.writeFileSync(path.join(META, 'dom-audit.json'), JSON.stringify(audit, null, 2));
{
  const copyBad = IS_ZH ? audit.latinOutsideUrl.length : audit.cjkHits.length;
  const fontsBad = IS_ZH ? Object.values(audit.fontsLoaded || {}).some((v) => !v) : false;
  if (copyBad || fontsBad || audit.outside.length || audit.overlaps.length || audit.chromeDuringEnd.length) {
    throw new Error('Overlay audit failed: copyBad=' + copyBad + ' fontsBad=' + fontsBad + ' outside=' + audit.outside.length + ' overlaps=' + audit.overlaps.length + ' chromeDuringEnd=' + audit.chromeDuringEnd.length);
  }
}

// ---------- 2. storyboard stills + poster ----------
const keyTimes = [[1, 3.15], [2, 6.55], [3, 10.25], [4, 13.85], [5, 17.05], [6, 20.4], [7, 23.65], [8, 26.65]];
for (const [n, t] of keyTimes) {
  await page.evaluate((tt) => window.__VIDEO_APP.setTime(tt), t);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const f = path.join(STILLS, 'shot-' + String(n).padStart(2, '0') + '.jpg');
  await page.screenshot({ path: f, type: 'jpeg', quality: 94 });
}
log('stills captured:', keyTimes.length);
{
  const posterPage = await ctx.newPage();
  await posterPage.goto(BASE + '/' + STAGE_PAGE + '?capture=1&poster=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await posterPage.waitForFunction(() => window.__VIDEO_APP && window.__VIDEO_APP.ready, null, { timeout: 180000 });
  await posterPage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await posterPage.screenshot({ path: POSTER, type: 'jpeg', quality: 95 });
  await posterPage.close();
  log('poster captured:', path.basename(POSTER));
}

// ---------- 3. frames ----------
let rendered = 0, skipped = 0;
if (!SKIP_FRAMES) {
  const tStart = Date.now();
  for (let i = 0; i < TOTAL; i++) {
    const file = path.join(FRAMES, 'f_' + String(i).padStart(5, '0') + '.jpg');
    if (!FORCE && validJpeg(file)) { skipped++; continue; }
    await page.evaluate((idx) => window.__VIDEO_APP.setFrame(idx), i);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const part = file + '.part';
    await page.screenshot({ path: part, type: 'jpeg', quality: 96 });
    fs.renameSync(part, file);
    rendered++;
    if (rendered % 24 === 0) {
      const el = (Date.now() - tStart) / 1000;
      const rate = rendered / el;
      const left = (TOTAL - skipped - rendered) / rate;
      log('frames', rendered + skipped, '/', TOTAL, '|', rate.toFixed(1), 'fps | ETA', Math.ceil(left) + 's');
    }
  }
  log('frame capture complete: rendered', rendered, 'skipped', skipped, 'in', ((Date.now() - tStart) / 1000).toFixed(1) + 's');
} else log('frames: skipped by flag');

let missing = 0;
for (let i = 0; i < TOTAL; i++) if (!validJpeg(path.join(FRAMES, 'f_' + String(i).padStart(5, '0') + '.jpg'))) missing++;
if (missing && !SKIP_ENCODE) throw new Error('Missing or invalid frames: ' + missing);

// ---------- 4. soundtrack ----------
const WAV = path.join(AUDIO, 'soundtrack.wav');
let audioMeta = null;
if (!SKIP_AUDIO || !fs.existsSync(WAV)) {
  const dlP = page.waitForEvent('download', { timeout: 180000 });
  const metaP = page.evaluate(() => window.__VIDEO_AUDIO.downloadSoundtrack('soundtrack.wav'));
  const dl = await dlP;
  await dl.saveAs(WAV);
  audioMeta = await metaP;
  log('soundtrack rendered:', JSON.stringify(audioMeta));
} else log('soundtrack: reusing', WAV);

await browser.close();
await server.close();
if (errors.length) { console.error('PAGE ERRORS:', errors.join('\n')); process.exitCode = 1; }

// ---------- 5. encode ----------
let probeObj = null, loudIn = null, loudOut = null;
if (!SKIP_ENCODE) {
  if (missing) throw new Error('Cannot encode, missing frames: ' + missing);
  loudIn = measureLoudness(WAV);
  log('audio pre-norm:', JSON.stringify({ I: loudIn.input_i, TP: loudIn.input_tp, LRA: loudIn.input_lra }));
  const af = 'loudnorm=I=-16:TP=-1.5:LRA=7:measured_I=' + loudIn.input_i + ':measured_TP=' + loudIn.input_tp + ':measured_LRA=' + loudIn.input_lra + ':measured_thresh=' + loudIn.input_thresh + ':offset=' + loudIn.target_offset + ':linear=true:print_format=summary';
  const ff = ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', '24', '-start_number', '0', '-i', path.join(FRAMES, 'f_%05d.jpg'), '-i', WAV,
    '-vf', 'scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=lanczos,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-r', '24', '-g', '48', '-bf', '2',
    '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-af', af, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', '28.0',
    '-movflags', '+faststart', '-metadata', 'title=' + TITLE, '-metadata', 'artist=' + ARTIST];
  if (IS_ZH) ff.push('-metadata:s:v:0', 'language=zho', '-metadata:s:a:0', 'language=zho', '-metadata', 'comment=太虚悬境：云上青绿山水，程序化 Three.js 影片');
  ff.push(OUT);
  const tEnc = Date.now();
  const enc = run(FFMPEG, ff);
  if (enc.status !== 0) { console.error(enc.stderr); throw new Error('ffmpeg encode failed'); }
  log('encoded in', ((Date.now() - tEnc) / 1000).toFixed(1) + 's ->', OUT);
  probeObj = JSON.parse(run(FFPROBE, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', OUT]).stdout);
  fs.writeFileSync(path.join(META, 'ffprobe.json'), JSON.stringify(probeObj, null, 2));
  loudOut = measureLoudness(OUT);
  const v = probeObj.streams.find((s) => s.codec_type === 'video'), a = probeObj.streams.find((s) => s.codec_type === 'audio');
  const summary = {
    file: path.basename(OUT), edition: LANG, title: TITLE, language: IS_ZH ? 'zh-CN' : 'en',
    duration: +probeObj.format.duration, sizeBytes: +probeObj.format.size, bitrate: +probeObj.format.bit_rate,
    video: { codec: v.codec_name, profile: v.profile, width: v.width, height: v.height, pixFmt: v.pix_fmt, fps: v.r_frame_rate, frames: +v.nb_frames, colorRange: v.color_range, colorSpace: v.color_space, colorPrimaries: v.color_primaries, colorTransfer: v.color_transfer },
    audio: { codec: a.codec_name, profile: a.profile, sampleRate: +a.sample_rate, channels: a.channels, channelLayout: a.channel_layout, bitrate: +a.bit_rate, loudnessLUFS: +loudOut.input_i, truePeakDBTP: +loudOut.input_tp, lra: +loudOut.input_lra },
    siteUrlInFilm: appInfo.site
  };
  fs.writeFileSync(path.join(META, 'render-info.json'), JSON.stringify(summary, null, 2));
  log('FINAL:', JSON.stringify(summary));
}

// ---------- 6. storyboard + QA contact sheet graphics ----------
if (!SKIP_GRAPHICS) {
  const gArgs = [path.join(ROOT, 'scripts', 'video_graphics.py')];
  if (IS_ZH) gArgs.push('--lang', 'zh');
  gArgs.push(OUT);
  const g = run(process.env.PYTHON || 'python', gArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  log(g.stdout.trim());
  if (g.status !== 0) { console.error(g.stderr); throw new Error('graphics step failed'); }
}

log('DONE');
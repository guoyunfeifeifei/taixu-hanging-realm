# The Hanging Realm: 28 second films

Two 28.0 second, 1920 × 1080, 24 fps films rendered from the live Three.js world in this repository: an English edition and a Chinese edition. Both share the same world, camera path, cut timing and original procedural soundtrack, and differ only in on-screen copy, typography and building plaques. Every frame, title and sound is generated locally from code.

## Deliverables

| What it is | English edition | Chinese edition |
| --- | --- | --- |
| Source stage | `../video.html` (`lang="en"`) | `../video-zh.html` (`lang="zh-CN"`) |
| Finished film (local only) | `final/the-hanging-realm.mp4` | `final/the-hanging-realm-zh.mp4` |
| Storyboard document | `storyboard.md` | `storyboard.zh.md` |
| Storyboard sheet | `storyboard.jpg` | `storyboard-zh.jpg` |
| Poster (1920 × 1080) | `poster.jpg` | `poster-zh.jpg` |
| QA contact sheet (12 frames) | `qa-sheet.jpg` | `qa-sheet-zh.jpg` |
| Shot stills | `stills/shot-01.jpg` … `shot-08.jpg` | `stills-zh/shot-01.jpg` … `shot-08.jpg` |
| Stream, loudness and audit records | `final/ffprobe.json`, `final/render-info.json`, `final/dom-audit.json` | `final/zh/ffprobe.json`, `final/zh/render-info.json`, `final/zh/dom-audit.json` |
| Rebuild | `npm run video` | `npm run video:zh` |

The MP4, WAV and frame sequences stay local and are not committed to the site repository because of their size. The storyboards, posters, stills, scripts and source are small enough to keep in git.

## Editions at a glance

- **English edition — *The Hanging Realm*:** English on every overlay; English building plaques; end card shows the site root URL and points to the Chinese edition at `/zh.html`.
- **Chinese edition — 《太虚悬境》:** Chinese on every overlay except the end-card URL, shot numbers and timecodes; Chinese building plaques drawn with Ma Shan Zheng / Noto Serif SC; end card shows `guoyunfeifeifei.github.io/taixu-hanging-realm/zh.html` and notes that the English edition is at the site root. Overlay text contains no English words outside the URL.

The edition is selected by the stage page's `<html lang>` attribute: `src/video.js` reads it at boot, loads only the fonts for that language (Cormorant Garamond for English; Noto Serif SC and Ma Shan Zheng for Chinese), and passes the language to `createArchitecture(scene, lanterns, lang)` so in-world plaques use the matching script and wording.

## Shot scales and timing

| # | Time | Scale | Mood | English title | Chinese title |
| --- | --- | --- | --- | --- | --- |
| 01 | 0.00 to 4.50 s | Extreme wide (大远景) | Dawn / 晨曦 | The Hanging Realm (title card) | 太虚悬境（片头） |
| 02 | 4.50 to 8.25 s | Medium (中景) | Celadon / 青岚 | The Cloud Stair | 云梯问天 |
| 03 | 8.25 to 12.00 s | Medium (中景) | Celadon / 青岚 | Mirror Lake | 天池镜影 |
| 04 | 12.00 to 15.50 s | Close (近景) | Dusk / 暮金 | Peach Blossom Village | 桃源人家 |
| 05 | 15.50 to 18.50 s | Extreme close-up (特写) | Dusk / 暮金 | A Grain of Dust | 一芥行人 |
| 06 | 18.50 to 22.00 s | Medium wide (中远景) | Dusk / 暮金 | Bridge to Penglai | 蓬莱飞阁 |
| 07 | 22.00 to 25.00 s | Wide (远景) | Moonlit / 月夜 | Sea of Clouds | 云海俯瞰 |
| 08 | 25.00 to 28.00 s | End card (片尾) | Moonlit / 月夜 | Title, link and edition addresses | 片名、中文版网址与版本入口 |

Total: 28.00 seconds, 672 frames at 24 fps. Cuts land on 4.50, 8.25, 12.00, 15.50, 18.50, 22.00 and 25.00 seconds with a 0.44 second fade through black centred on each cut. Opening fade is 0.75 s; closing fade runs from 27.22 s to 28.00 s.

## Rebuild

Requirements: Node 20 or newer, a local Chromium browser (Edge, Chrome, Thorium or Chromium), `ffmpeg` and `ffprobe` on PATH, and Python 3 with Pillow for the graphics step.

```bash
npm install
npm run video                       # English edition, resumes existing frames
npm run video -- --force            # recapture all 672 English frames
npm run video:zh                    # Chinese edition, resumes existing frames
npm run video:zh -- --force         # recapture all 672 Chinese frames
npm run video -- --skip-frames --skip-audio    # re-encode English from existing files
npm run video:zh -- --skip-frames --skip-audio # re-encode Chinese from existing files
```

`npm run video` and `npm run video:zh` run `scripts/video-render.mjs` (the latter is `--lang zh`):

1. Starts a private Vite server and opens `video.html` or `video-zh.html` at 1920 × 1080.
2. Audits overlay copy and layout at 113 timestamps across the timeline. The English audit requires zero CJK characters; the Chinese audit requires zero Latin letters outside the film URL, Han characters present at every sample, loaded Chinese fonts, and zero overflow, zero text overlaps and hidden chrome during the end card. Any failed check stops the run.
3. Captures the 8 storyboard stills and the poster.
4. Steps all 672 frames with `window.__VIDEO_APP.setFrame(i)` and saves full-range JPEG frames at quality 96. Existing valid frames are skipped, so an interrupted run resumes where it stopped. Chinese working frames live in `frames-zh/`, English in `frames/`.
5. Renders the 28.0 second soundtrack offline with `OfflineAudioContext` and downloads it as a 48 kHz, 24 bit stereo WAV (`audio-zh/` for Chinese, `audio/` for English).
6. Measures loudness, runs a two-pass `loudnorm` to -16 LUFS and -1.5 dBTP, encodes H.264 High at CRF 16 with BT.709 limited range yuv420p, muxes AAC 192 kbps stereo and writes a faststart MP4. The Chinese edition also carries Chinese title metadata and `zho` stream language tags.
7. Writes `ffprobe.json`, `render-info.json` and `dom-audit.json` to `final/` (English) or `final/zh/` (Chinese), then calls `scripts/video_graphics.py` with `--lang zh` for Chinese to build the storyboard and QA sheets.

## Film source

| File | Role |
| --- | --- |
| `../video.html` | English fixed 1920 × 1080 stage, static English overlay DOM and loading cover |
| `../video-zh.html` | Chinese fixed 1920 × 1080 stage (`lang="zh-CN"`), static Chinese overlay DOM and loading cover |
| `../src/video.css` | Shared film typography, scrims and layouts, plus `html[lang="zh-CN"]` Chinese typography overrides |
| `../src/video.js` | Language selection, font loading, localized copy table, film timeline, camera moves, theme switches, frame renderer and capture API |
| `../src/video-audio.js` | Offline Web Audio soundtrack renderer and 24 bit WAV encoder (shared by both editions) |
| `../scripts/video-render.mjs` | Capture, audit, soundtrack, loudnorm, ffmpeg encode, metadata and graphics orchestration; select edition with `--lang en` or `--lang zh` |
| `../scripts/video_graphics.py` | Storyboard sheet and QA contact sheet composer; select edition with `--lang en` or `--lang zh` |

### Capture API

`video.html?capture=1` and `video-zh.html?capture=1` expose the same `window.__VIDEO_APP`:

```js
__VIDEO_APP.setTime(17.0);          // render the film at 17.0 s
__VIDEO_APP.setFrame(408);          // render frame 408 at 24 fps
__VIDEO_APP.stills('s05', 0.5);     // render the middle of shot 05
__VIDEO_APP.shots;                  // localized shot table (type, mood, title, timing)
__VIDEO_APP.state();                // ready, time, shot, theme, camera
__VIDEO_APP.edition;                // 'en' or 'zh'
__VIDEO_APP.SITE_URL;               // URL shown on the end card
```

Add `poster=1` for the clean poster layout. The English stage uses the English copy and English building plaques; the Chinese stage uses Chinese copy, Chinese fonts and Chinese building plaques (南天门, 承露殿, 紫宸殿, 天阙宫, 映月亭, 瀛洲台), so no English copy appears in any Chinese frame apart from the end-card URL.

## Typography

- **English:** Cormorant Garamond 600 for titles and labels, 500 italic for captions and verse lines; 146 px opening title, 132 px end-card title, 84 px shot titles.
- **Chinese:** Ma Shan Zheng (brush calligraphy) for the wordmark, opening title, shot titles and end-card title; Noto Serif SC 400 / 600 for kickers, lower-third lines, end-card details, URL and timecodes. Opening title 208 px, end-card title 200 px, shot titles 108 px, verse lines 35 px with 0.14em tracking. Both fonts are loaded locally through `@fontsource` and preloaded for every glyph used by overlays and plaques before the world is built.
- **Shared palette:** gold `#ffd79e` accents, paper `#fff7ea` text, warm ivory-to-gold gradient on display titles, top and bottom scrims, vignette and static grain.

## Soundtrack

`src/video-audio.js` builds one 28 second stereo arrangement shared by both editions, in D gong pentatonic: layered wind and waterfall noise beds, a low sub drone, eight overlapping pad chords (one per shot), guzheng-like plucks, a breathy reed lead in the dusk and night sections, cut bells, a low gong at the opening and finale, and soft risers into each cut. There is no spoken narration. It is rendered with `OfflineAudioContext`, encoded to 24 bit PCM WAV, then loudness normalised during mux. Both editions use the same soundtrack.

## QA

- 672 frames, 28.00 s, 24 fps, 1920 × 1080.
- H.264 High, yuv420p, BT.709, AAC LC 48 kHz stereo, 192 kbps, faststart.
- Integrated loudness near -16 LUFS, true peak under -1.5 dBTP.
- English edition: zero CJK hits across 113 timeline samples, zero frame overflow, zero text overlaps, chrome hidden during the end card.
- Chinese edition: zero Latin letters outside the film URL, Han copy present and Chinese fonts loaded at every sample, zero frame overflow, zero text overlaps, chrome hidden during the end card.
- Visual review of both 12-frame QA sheets, 16 stills, both posters and both storyboard sheets.

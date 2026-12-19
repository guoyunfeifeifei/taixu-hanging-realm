# The Hanging Realm: 28 second film

A 28.0 second, 1920 × 1080, 24 fps film rendered from the live Three.js world in this repository. Every frame is English only. The picture, the titles and the sound are all generated locally from code.

## Deliverables

| File | What it is |
| --- | --- |
| `final/the-hanging-realm.mp4` | Finished film: H.264 High, yuv420p, BT.709, 24 fps, AAC 48 kHz stereo, 28.00 s |
| `final/ffprobe.json`, `final/render-info.json` | Stream metadata and measured loudness |
| `poster.jpg` | 1920 × 1080 key art with the opening title lockup |
| `storyboard.jpg` | 8 panel storyboard sheet with shot scale, timing, title and caption |
| `storyboard.md` | Full shot breakdown, camera map, on-screen copy, sound map and QA checklist |
| `qa-sheet.jpg` | 12 frames sampled from the finished MP4 |
| `stills/shot-01.jpg` … `shot-08.jpg` | One key still per shot |
| `final/dom-audit.json` | Copy and layout audit over the whole timeline |

The MP4, WAV and frame sequence stay local and are not committed to the site repository because of their size. The storyboard, poster, stills, scripts and source are small enough to keep in git.

## Shot scales and timing

| # | Time | Scale | Mood | Title |
| --- | --- | --- | --- | --- |
| 01 | 0.00 to 4.50 s | Extreme wide | Dawn | The Hanging Realm (title card) |
| 02 | 4.50 to 8.25 s | Medium | Celadon | The Cloud Stair |
| 03 | 8.25 to 12.00 s | Medium | Celadon | Mirror Lake |
| 04 | 12.00 to 15.50 s | Close | Dusk | Peach Blossom Village |
| 05 | 15.50 to 18.50 s | Extreme close-up | Dusk | A Grain of Dust |
| 06 | 18.50 to 22.00 s | Medium wide | Dusk | Bridge to Penglai |
| 07 | 22.00 to 25.00 s | Wide | Moonlit | Sea of Clouds |
| 08 | 25.00 to 28.00 s | End card | Moonlit | Title, link and edition addresses |

Total: 28.00 seconds, 672 frames at 24 fps. Cuts land on 4.50, 8.25, 12.00, 15.50, 18.50, 22.00 and 25.00 seconds with a 0.44 second fade through black centred on each cut.

## Rebuild

Requirements: Node 20 or newer, a local Chromium browser (Edge, Chrome, Thorium or Chromium), `ffmpeg` and `ffprobe` on PATH, and Python 3 with Pillow for the graphics step.

```bash
npm install
npm run video                    # full pipeline, resumes existing frames
npm run video -- --force         # recapture all 672 frames
npm run video -- --skip-frames --skip-audio   # re-encode from existing files
```

`npm run video` runs `scripts/video-render.mjs`:

1. Starts a private Vite server for `video.html`.
2. Audits the overlay copy for CJK characters, frame bounds and overlaps at 113 timestamps.
3. Captures the 8 storyboard stills and `poster.jpg`.
4. Steps all 672 frames with `window.__VIDEO_APP.setFrame(i)` and saves full-range JPEG frames at quality 96. Existing valid frames are skipped, so an interrupted run picks up where it stopped.
5. Renders the 28.0 second soundtrack offline with `OfflineAudioContext` and downloads it as a 48 kHz, 24 bit stereo WAV.
6. Measures loudness, runs a second pass `loudnorm` to -16 LUFS and -1.5 dBTP, encodes H.264 High at CRF 16 with BT.709 limited range yuv420p, muxes AAC 192 kbps and writes a faststart MP4.
7. Writes `ffprobe.json`, `render-info.json` and calls `scripts/video_graphics.py` to build the storyboard and QA sheets.

## Film source

| File | Role |
| --- | --- |
| `../video.html` | Fixed 1920 × 1080 stage, overlay DOM and loading cover |
| `../src/video.css` | Film typography, scrims, title card, lower thirds, end card, progress line |
| `../src/video.js` | Film timeline, camera moves, theme switches, frame renderer and deterministic capture API |
| `../src/video-audio.js` | Offline Web Audio soundtrack renderer and 24 bit WAV encoder |
| `../scripts/video-render.mjs` | Capture, soundtrack, loudnorm, ffmpeg encode and metadata |
| `../scripts/video_graphics.py` | Storyboard sheet and QA contact sheet |

### Capture API

`video.html?capture=1` exposes `window.__VIDEO_APP`:

```js
__VIDEO_APP.setTime(17.0);          // render the film at 17.0 s
__VIDEO_APP.setFrame(408);          // render frame 408 at 24 fps
__VIDEO_APP.stills('s05', 0.5);     // render the middle of shot 05
__VIDEO_APP.shots;                  // shot table
__VIDEO_APP.state();                // ready, time, shot, theme, camera
```

Add `poster=1` for the clean poster layout. The capture stage uses the English edition copy and English building plaques, so no Chinese text appears in any frame.

## Soundtrack

`src/video-audio.js` builds a 28 second stereo arrangement in D gong pentatonic: layered wind and waterfall noise beds, a low sub drone, eight overlapping pad chords (one per shot), guzheng-like plucks, a breathy reed lead in the dusk and night sections, cut bells, a low gong at the opening and finale, and soft risers into each cut. It is rendered with `OfflineAudioContext`, encoded to 24 bit PCM WAV, then loudness normalised during mux.

## QA

- 672 frames, 28.00 s, 24 fps, 1920 × 1080.
- H.264 High, yuv420p, BT.709, AAC LC 48 kHz stereo, 192 kbps, faststart.
- Integrated loudness near -16 LUFS, true peak under -1.5 dBTP.
- Overlay copy audit: zero CJK hits across the timeline, zero frame overflow, zero text overlaps, chrome hidden during the end card.
- Visual review of the 12 frame QA sheet, 8 stills, poster and storyboard.
# The Hanging Realm

A colossal Chinese shanshui fairyland suspended above a sea of clouds, built procedurally with Three.js. No external models, textures, skyboxes or audio files are loaded: every mountain, roof tile, cloud bank, crane and lantern is generated at runtime.

**Live site:** [English edition](https://guoyunfeifeifei.github.io/taixu-hanging-realm/) · [中文版](https://guoyunfeifeifei.github.io/taixu-hanging-realm/zh.html)  
**Repository:** https://github.com/guoyunfeifeifei/taixu-hanging-realm

![The Hanging Realm](screenshots/hero-ui.png)

## Editions

| Edition | Source page | Local dev | GitHub Pages |
| --- | --- | --- | --- |
| English (default) | `index.html` | `http://127.0.0.1:5173/` | https://guoyunfeifeifei.github.io/taixu-hanging-realm/ |
| Chinese | `zh.html` | `http://127.0.0.1:5173/zh.html` | https://guoyunfeifeifei.github.io/taixu-hanging-realm/zh.html |

Both pages share the same WebGL scene and differ only in copy. A globe button in the top bar switches language. In the English edition, interface labels, view captions, toasts, page metadata, number plaques on the buildings and the sound controls are all in English.

## Film

Two 28 second films, English and Chinese, were rendered from this world at 1920 × 1080 and 24 fps with the same original procedural soundtrack. Both move through extreme wide, medium, close and extreme close-up shots.

**English edition, *The Hanging Realm*** (`video.html`)

- Final film (kept locally, not committed because of size): `video/final/the-hanging-realm.mp4` (28.00 s, 672 frames, H.264 High, yuv420p, BT.709, AAC 48 kHz stereo, about -16 LUFS).
- Storyboard: `video/storyboard.md` and `video/storyboard.jpg`.
- Poster: `video/poster.jpg`.
- QA contact sheet and stills: `video/qa-sheet.jpg` and `video/stills/`.
- Rebuild: `npm run video`.

**Chinese edition, 《太虚悬境》** (`video-zh.html`)

- Final film (kept locally, not committed because of size): `video/final/the-hanging-realm-zh.mp4` (28.00 s, 672 frames, H.264 High, yuv420p, BT.709, AAC 48 kHz stereo, about -16 LUFS; Chinese on-screen copy, Chinese building plaques and a Chinese end card linking to `/zh.html`).
- Storyboard: `video/storyboard.zh.md` and `video/storyboard-zh.jpg`.
- Poster: `video/poster-zh.jpg`.
- QA contact sheet and stills: `video/qa-sheet-zh.jpg` and `video/stills-zh/`.
- Rebuild: `npm run video:zh`.

Requirements and pipeline details are in `video/README.md`.

![Storyboard](video/storyboard.jpg)

## Run it

```bash
npm install
npm run dev      # English at /, Chinese at /zh.html
npm run build    # builds both pages into docs/ for GitHub Pages
npm run preview  # serves docs/
npm run shoot    # optional: recapture the showcase stills into screenshots/
npm run qa       # optional: smoke test both editions, desktop and mobile
```

`npm run shoot` and `npm run qa` start their own preview server and drive a local Chromium browser. Microsoft Edge, Google Chrome, Thorium and Chromium are detected automatically; set `CHROME_PATH` to point at a specific browser.

## What is in the world

- **One enormous floating island** about 1,350 by 1,000 world units across, with peaks rising roughly 750 units. The rock root below narrows into hanging spires, and the underside never pokes through valleys on the surface.
- **Sky Pillar Peak and the right massif**: karst spires, passes and cloud-wrapped shoulders in the azurite, malachite and ochre palette of *qinglü shanshui* (blue-green landscape painting).
- **The Celestial Palace**: three ascending terraces (Hall of Receiving Dew, Hall of Purple Stars, Celestial Palace) with curved golden hip roofs, bracket bands, marble balustrades, lattice windows, hanging lanterns and twin teal pavilions.
- **The Cloud Stair**: more than 320 stone steps from the Southern Gate of Heaven around the west shore of the lake and up to the palace, lined with balustrades and lantern posts.
- **Mirror Lake**: a pavilion on an islet (Moon Pavilion), a zigzag bridge, lotus pads, two boats, a cascade dropping from the palace terrace into the water, and a stream that leaves the lake and spills over the island rim as a long sky waterfall.
- **Peach Blossom Village**: tiled houses, a lakeside pavilion, bamboo fences, golden rapeseed and tea plots, bamboo groves and a giant peach tree hung with lanterns, red wishing ribbons and drifting petals.
- **Penglai East Islet**: a nine-tier octagonal pagoda about 120 units tall with its finial, a lantern-lined stone arch bridge, a landing walkway, pines, peach trees and a waterfall off the rim.
- **Yingzhou West Islet**: a double-eave pavilion and a wind-bent giant pine.
- **Four waterfalls**: the rim fall, the east and west islet falls, and the palace cascade.
- **A moving sky**: a procedural dome with sun or moon disc, cirrus, stars, two scrolling cloud-sea sheets, instanced billboard clouds, cloud banks around the peaks, mist where the falls vanish, drifting debris rocks and far floating ranges.
- **Small inhabitants**: about forty robed figures, some carrying lanterns, walk the cloud stair and the bridge and gather at the gate, village, lake and pagodas. Sixteen red-crowned cranes wheel around the peaks, while peach petals and fireflies drift through the scene.
- **Procedural soundscape** (optional, toggle with the Sound button or `M`): wind, distant waterfall wash, a D-gong drone pad, guqin-like plucks and soft bells, all synthesised live with the Web Audio API.

## Scale

A tiny person is about 2.3 to 2.6 world units tall. The main peak reaches around 750 units, the palace halls are 15 to 25 units, the pagoda is about 120 units and the giant peach tree is around 105 units. Walking figures, boats, lantern posts and balustrades show how small a human is beside these mountains.

## Controls

| Input | Action |
| --- | --- |
| Drag | Orbit the camera |
| Wheel or pinch | Zoom in and out |
| Right-drag or two-finger drag | Pan |
| `1` to `6` | Jump to a view |
| `H` | Hide or show the interface |
| `P` | Start or stop the six-view tour |
| `M` | Toggle the procedural soundscape |
| `Esc` | Stop the tour |

The top bar switches between four lighting moods, toggles sound and tour, switches language and hides the interface. Touch screens support one-finger orbit and pinch zoom.

### Six views

| No. | English | Chinese | What it shows |
| --- | --- | --- | --- |
| I | The Hanging Realm | 天阙远眺 | The whole floating realm, both satellite isles, sun or moon and cloud sea |
| II | The Cloud Stair | 云梯问天 | The cloud stair, lanterns, palace and palace cascade from the west |
| III | Mirror Lake | 天池镜影 | Lake, zigzag bridge, Moon Pavilion and the cascade dropping from the bluff |
| IV | Peach Blossom Village | 桃源人家 | Giant peach tree, houses, fields, bamboo and drifting petals |
| V | Penglai Pagoda | 蓬莱飞阁 | Stone bridge, pagoda islet, cranes and the cloud sea below |
| VI | Sea of Clouds | 云海俯瞰 | High three-quarter view of the archipelago adrift in cloud |

### Four moods

- **Dawn**: cool blue sky, apricot horizon, warm key light and soft lantern halos.
- **Celadon**: bright daytime teal with white clouds.
- **Dusk**: violet to orange sky, strong rim light, lanterns and fireflies coming on.
- **Moonlit**: indigo night, silver moon, stars and glowing palaces, bridges and pagoda.

## URL parameters

| Parameter | Values | Description |
| --- | --- | --- |
| `view` | `hero`, `stairs`, `lake`, `village`, `pagoda`, `abyss` | Initial view |
| `theme` | `dawn`, `qinglan`, `dusk`, `moon` | Initial mood |
| `ui` | `0` or `1` | `0` hides all UI and overlays, including the restore button, for clean stills |
| `intro` | `0` or `1` | `0` skips the opening camera flight |
| `t` | number in seconds | Freezes world time at that value |
| `spin` | `1` | Enables slow camera auto-rotation |
| `quality` | `low` | Reduces shadow map size and pixel ratio |

Examples:

- `/?view=pagoda&theme=dusk&ui=0&intro=0&t=0` (English)
- `/zh.html?view=lake&theme=moon&intro=0` (Chinese)

## Deterministic hooks

`window.__app` exposes an API for screenshots, capture and tests:

```js
__app.view('lake', { instant: true }); // switch view (instant by default)
__app.theme('moon');                   // switch mood
__app.setTime(12.5);                   // freeze world time
__app.seekFrame(48, 24);               // jump to frame 48 at 24 fps
__app.resume();                        // resume time
__app.views(); __app.themes();
__app.state();                         // edition, view, theme, time, camera, tour, ...
```

## Project layout

```
index.html                  English edition (default, served at /)
zh.html                     Chinese edition (served at /zh.html)
src/
  main.js                   scene assembly, renderer, post-processing, camera moves, UI
  i18n.js                   bilingual dictionary (views, moods, toasts, loader notes, plaques)
  style.css                 glass interface, loader, bilingual typography, responsive rules
  audio.js                  Web Audio soundscape
  textures.js               canvas cloud sprites, roof tiles, plaques, grain
  world/
    layout.js               peaks, pads, paths, bridges, people, camera views
    noise.js                deterministic RNG, value noise, fBm, ridged noise
    terrain.js              polar floating islands, undersides, height field, rock material
    themes.js               four lighting, sky, water and emissive configurations
    materials.js            shared PBR materials for architecture, foliage and props
    sky.js                  sky dome shader, stars, cloud-sea sheets, instanced clouds
    water.js                lake shader, stream, waterfall ribbons, boats, lotus
    architecture.js         roofs, halls, pavilions, pagoda, gate, stairs, bridges, lanterns
    vegetation.js           instanced forests, peach trees, bamboo, giant trees, floating rocks
    life.js                 tiny people, cranes, petals, fireflies
public/
  favicon.svg, og-image.jpg  site icon and share card
docs/                       production build committed for GitHub Pages
scripts/
  browser.mjs               local Chromium lookup used by the test scripts
  shoot.mjs                 starts vite preview and captures the stills in screenshots/
  qa.mjs                    bilingual desktop and mobile smoke test
  video-render.mjs          frame capture, soundtrack render, loudnorm encode and QA for both film editions
  video_graphics.py         storyboard sheets and QA contact sheets for both editions
video.html, video-zh.html, src/video.*  fixed 1920x1080 capture stages (English / Chinese), overlays and Web Audio soundtrack
video/                      storyboards, posters, stills, QA sheets and local final MP4s
screenshots/                final captured stills
```

## Implementation notes

- **Deterministic procedural content.** Every placement comes from a seeded generator or an analytic height function, so the scene is identical on each load.
- **Terrain.** The main island is a 51k-vertex polar mesh driven by an analytic height field: karst peaks, ridged detail, a lake basin, a carved stream channel, flat building shelves and the cloud-stair corridor. The same height field drives tree placement, building pads, waterfall lips and where each tiny person stands. A patched `MeshStandardMaterial` adds procedural strata, fractures and lichen in the fragment shader so cliffs stay detailed up close.
- **Roofs.** Hip roofs and octagonal pagoda eaves are parametric grids with concave slopes and upturned corners, finished with tube-based golden eave outlines, hip ridges and ridge ornaments. Tiles use a repeating canvas rib texture. Plaques are canvas textures localised per edition: brush calligraphy in the Chinese page, serif lettering in the English page.
- **Clouds.** Billboarding runs in an instanced vertex shader, with one draw call per cloud texture. Texture RGB stores soft directional luminance and alpha stores the feathered silhouette, so layered puffs shade from a sunlit crown to a cool belly. The cloud-sea sheets below use fBm shaders with fake directional lighting.
- **Post-processing.** HDR render target, UnrealBloom, OutputPass for ACES tone mapping and sRGB, then a light grade pass with saturation, split toning, a subtle vignette and static grain. MSAA is enabled on desktop; mobile and low quality modes lower sample count, shadow resolution and pixel ratio.
- **Night lighting.** Lantern bodies are instanced ellipsoids. Their halos are one additive points draw with per-item size, alpha and tint. Window, lantern and pearl emissive intensities follow the active mood. Four warm point lights add local pools of light at the palace, village, lake pavilion and pagoda.
- **Offline assets.** Noto Serif SC, Ma Shan Zheng and Cormorant Garamond are bundled through `@fontsource` packages. The site makes no network requests at runtime.
- **Responsive camera.** Each view has a `mobileScale` factor. On portrait screens the camera pulls back so the floating world still fits the frame.

## GitHub Pages

The production build lives in `docs/` on the `main` branch and Pages is configured to serve that folder.

```bash
npm run build
git add docs && git commit -m "Update site build"
git push
```

`docs/index.html` is the English edition at the site root, `docs/zh.html` is the Chinese edition and both pages reference the shared `docs/assets/` bundle with relative paths. `.nojekyll` is included so GitHub Pages serves the files as-is.

## Screenshots

| File | Description |
| --- | --- |
| `hero-ui.png` | English desktop hero with interface (1920×1080) |
| `hero-ui-zh.png` | Chinese desktop hero with interface (1920×1080) |
| `ui-lake-moon.png` | English interface, Mirror Lake and palace cascade in Moonlit mood |
| `ui-lake-moon-zh.png` | Chinese interface, same view and mood |
| `hero-dawn.png`, `hero-qinglan.png`, `hero-dusk.png`, `hero-moon.png` | Clean hero stills in each mood (1920×1080) |
| `view-stairs.png`, `view-lake.png`, `view-village.png`, `view-pagoda.png`, `view-abyss.png` | Remaining five views in dawn light |
| `mobile-hero.png`, `mobile-village.png` | English edition at 390×844 |
| `mobile-hero-zh.png` | Chinese edition at 390×844 |

## License

Code and generated stills in this repository are provided for the project owner's use. Third-party dependencies keep their own licenses: Three.js (MIT), Vite (MIT) and the SIL Open Font License fonts bundled through `@fontsource`.

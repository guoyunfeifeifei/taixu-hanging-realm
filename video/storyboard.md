# The Hanging Realm: Storyboard

A 28 second procedural film built from the live Three.js world. Every frame is rendered from the real scene with the English edition copy, an original Web Audio soundtrack and film overlays drawn in HTML above the canvas.

## Film specs

| Item | Value |
| --- | --- |
| Runtime | 28.00 seconds, 672 frames |
| Frame rate and size | 24 fps, 1920 × 1080, 16:9 |
| Picture | H.264 High, yuv420p, BT.709 limited range, CRF 16, faststart |
| Sound | AAC LC, 48 kHz stereo, 192 kbps, about -16 LUFS integrated |
| Language | English only in every frame and in the soundtrack metadata |
| Deliverables | `video/final/the-hanging-realm.mp4`, `video/poster.jpg`, `video/storyboard.jpg`, `video/qa-sheet.jpg` |
| Source stage | `video.html` + `src/video.js` + `src/video.css` |

## Idea

The film moves through four distances on a single floating world: **extreme wide, medium, close, extreme close-up**. Each distance does a different job.

1. **Wide** shows the whole hanging island and makes the cloud sea feel endless.
2. **Medium** shows how the palace, lake, bridge and pagoda sit inside the landscape.
3. **Close** shows lanterns, petals and the lives of the village.
4. **Extreme close-up** shows one pilgrim with one lantern. The scale of the mountains only lands when a person is a few hundred pixels tall beside them.

The four lighting moods carry the emotional arc: Dawn opens the film, Celadon keeps the middle bright, Dusk warms the village and bridge, and Moonlit closes on the cloud sea and the end card.

## Shot list

| Shot | Time | Length | Scale | Mood | Subject | Camera |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 0.00 to 4.50 s | 4.50 s | Extreme wide | Dawn | Whole floating realm and opening title | Slow push in from high over the cloud sea |
| 02 | 4.50 to 8.25 s | 3.75 s | Medium | Celadon | Cloud Stair, palace and cascade | Descending push along the cliff |
| 03 | 8.25 to 12.00 s | 3.75 s | Medium | Celadon | Mirror Lake, Moon Pavilion and cascade | Low glide over the lake toward the palace |
| 04 | 12.00 to 15.50 s | 3.50 s | Close | Dusk | Peach Blossom Village and giant peach tree | Push in from the meadow toward the tree and lanterns |
| 05 | 15.50 to 18.50 s | 3.00 s | Extreme close-up | Dusk | Pilgrim with lantern on the upper Cloud Stair | Tracking push behind the walker, palace above |
| 06 | 18.50 to 22.00 s | 3.50 s | Medium wide | Dusk | Stone bridge, Penglai East Islet and pagoda | Crane forward past the bridge toward the pagoda |
| 07 | 22.00 to 25.00 s | 3.00 s | Wide | Moonlit | Whole archipelago under the moon and lanterns | Descending aerial drift over the cloud sea |
| 08 | 25.00 to 28.00 s | 3.00 s | End card | Moonlit | Title, site address, edition links | Continues the Shot 07 drift under a dark scrim |

## Shot breakdown

### Shot 01: The Hanging Realm (Extreme wide, Dawn)

- **Time:** 0.00 to 4.50 s.
- **Camera:** position (260, 380, 1860) to (100, 268, 1400); target (-14, 166, -22) to (4, 232, -38); vertical FOV 37° to 44°; eased in and out.
- **Frame:** the main island sits centre frame, both satellite isles fit at the edges, the sun burns in the upper right and the cloud sea fills the lower third.
- **Copy:** opening title card, faded in from 0.70 s and out from 3.68 s.
  - Kicker: `TAIXU · A CELESTIAL LANDSCAPE`
  - Title: `The Hanging Realm`
  - Subtitle: `A world adrift above the clouds`
- **Persistent chrome:** top left emblem with `THE HANGING REALM`; top right slate `01 / 07 · EXTREME WIDE · DAWN`; footer progress line and `00:0x / 00:28`.
- **Transition in:** fade from black, 0 to 0.75 s. **Transition out:** 0.44 s fade through black centred on 4.50 s.

### Shot 02: The Cloud Stair (Medium, Celadon)

- **Time:** 4.50 to 8.25 s.
- **Camera:** position (-394, 202, 316) to (-326, 176, 252); target (-152, 184, 24) to (-132, 190, 2); vertical FOV 42° to 39°.
- **Frame:** the stair sweeps from the lower left up to the palace terraces, with the palace cascade dropping down the right side. Daytime teal cliffs fill the background.
- **Lower third** (in 0.30 s, out 0.50 s before the cut):
  - Kicker: `SHOT 02 · MEDIUM · CELADON`
  - Title: `The Cloud Stair`
  - Line: `Stone steps climb a thousand feet; travelers pass like seeds of dust.`
- **Sound cue:** soft D major bell on the cut; a flowing pluck phrase rises with the stair.

### Shot 03: Mirror Lake (Medium, Celadon)

- **Time:** 8.25 to 12.00 s.
- **Camera:** position (182, 150, 364) to (66, 122, 300); target (-68, 124, 44) to (-84, 134, 34); vertical FOV 48° to 46°.
- **Frame:** the lake fills the lower half; Moon Pavilion, the zigzag bridge, the cascade and the palace terraces stack up the cliff. The low move keeps the pavilion and falling water in the same diagonal.
- **Lower third:**
  - Kicker: `SHOT 03 · MEDIUM · CELADON`
  - Title: `Mirror Lake`
  - Line: `A cascade falls from the palace; a pavilion floats on the mirror.`
- **Sound cue:** B bell on the cut; waterfall wash rises under the lake; plucks trace the water line.

### Shot 04: Peach Blossom Village (Close, Dusk)

- **Time:** 12.00 to 15.50 s.
- **Camera:** position (140, 174, 364) to (204, 152, 322); target (322, 116, 140) to (344, 106, 146); vertical FOV 45° to 39°.
- **Frame:** the giant peach tree dominates the upper half, its base wrapped in lantern glow and petals. Houses and lit windows sit below; the pagoda peeks over the hill in the upper right.
- **Lower third:**
  - Kicker: `SHOT 04 · CLOSE · DUSK`
  - Title: `Peach Blossom Village`
  - Line: `Petals drift past lantern light while the old tree keeps its years.`
- **Sound cue:** A bell on the cut; a B minor pad turns the mood warm; a breathy reed line answers the plucked phrase.

### Shot 05: A Grain of Dust (Extreme close-up, Dusk)

- **Time:** 15.50 to 18.50 s.
- **Subject:** the beige robed pilgrim with a lantern, PEOPLE stair walker 9 in `src/world/life.js`.
- **Camera:** computed each frame from the walker position on the upper stair. It begins 8.6 units downhill inside the stair corridor and closes to 6.8 units; lateral offset moves from -1.1 to -0.85; camera height eases from +1.5 to +1.25 above the step; aim leans ahead of the walker toward the palace; vertical FOV 38° to 35°.
- **Frame:** the pilgrim grows from about half frame height to about three fifths. Stair railings lead the eye up the steps, the lantern burns in the foreground, palace roofs and terrace balustrades sit above, and the dusk sky opens on the right.
- **Lower third:**
  - Kicker: `SHOT 05 · EXTREME CLOSE-UP · DUSK`
  - Title: `A Grain of Dust`
  - Line: `One lantern, a few stone steps, and a mountain that does not notice.`
- **Sound cue:** thin texture; single plucks and a quiet reed note keep this the most intimate shot.

### Shot 06: Bridge to Penglai (Medium wide, Dusk)

- **Time:** 18.50 to 22.00 s.
- **Camera:** position (548, 184, 302) to (676, 218, 300); target (758, 172, 20) to (806, 174, -4); vertical FOV 41° to 38.5°.
- **Frame:** the lit stone bridge climbs in from the lower left; the nine tier pagoda stands centre right against a lavender and orange sunset; lantern halos glow along the bridge and around the islet. A distant floating peak sits just off frame right.
- **Lower third:**
  - Kicker: `SHOT 06 · MEDIUM WIDE · DUSK`
  - Title: `Bridge to Penglai`
  - Line: `A stone span crosses the blue void; lanterns wake one by one.`
- **Sound cue:** G add9 pad; rising pluck figure; B bell; soft riser into the moonlit cut.

### Shot 07: Sea of Clouds (Wide, Moonlit)

- **Time:** 22.00 to 25.00 s.
- **Camera:** position (430, 832, 1768) to (520, 724, 1610); target (0, 160, -24) to (0, 150, -10); vertical FOV 44° to 42°.
- **Frame:** the full archipelago floats in an indigo cloud sea. Every lantern path is lit: palace, stair, lake pavilion, village, bridge and pagoda.
- **Lower third:**
  - Kicker: `SHOT 07 · WIDE · MOONLIT`
  - Title: `Sea of Clouds`
  - Line: `Three floating isles, a thousand lanterns, one piece of jade in the dark.`
- **Sound cue:** D add9 pad resolves the progression; D6 bell; a high plucked phrase and reed line lift before the last cut.

### Shot 08: End card (Moonlit)

- **Time:** 25.00 to 28.00 s.
- **Camera:** continues the Shot 07 drift, position (520, 724, 1610) to (560, 688, 1556); target (0, 150, -10) to (0, 152, -8); FOV 42°.
- **Overlay:** dark navy radial scrim fades in from 25.28 s; text block fades up over 0.85 s.
  - Kicker: `A PROCEDURAL LANDSCAPE IN THREE.JS`
  - Title: `The Hanging Realm`
  - Line: `A world adrift above the clouds.`
  - Meta: `Six views · Four moods · One floating world`
  - URL: `guoyunfeifeifei.github.io/taixu-hanging-realm`
  - Edition line: `English edition at the root · Chinese edition at /zh.html`
  - Credit: `Procedural world, camera and sound · Three.js + Web Audio`
- **Transition out:** fade to black from 27.22 s to 28.00 s. Fade to black between all earlier shots also runs 0.22 s before and after each cut.

## Overlay and typography system

- **Typefaces:** Cormorant Garamond 600 for titles and labels, Cormorant Garamond 500 italic for captions and verse lines. No Chinese is used on any frame.
- **Titles:** 146 px opening title, 132 px end card title, 84 px shot titles. Warm ivory to gold gradient on display titles.
- **Micro labels:** 17 to 22 px uppercase with wide letter spacing. Gold accent `#ffd79e`, paper `#fff7ea`.
- **Chrome:** top left emblem and wordmark, top right slate (`shot / 07 · scale · mood`), bottom progress hairline with `elapsed / 00:28`. Chrome fades out for the end card.
- **Scrims:** gradient top and bottom scrims plus a vignette keep copy readable without hiding the scene. A light static grain sits over the canvas.
- **Readability rule:** lower thirds live only in the dark bottom-left gradient; the closing card owns the full frame; no text overlaps the footer or the frame edge.

## Sound design

The soundtrack is synthesised offline with the Web Audio API in `src/video-audio.js` and then loudness normalised to -16 LUFS (true peak limit -1.5 dBTP).

| Layer | Role |
| --- | --- |
| Wind and air noise | Constant soft bed, slow gain modulation |
| Waterfall wash | Rises in the lake and bridge passages |
| Sub drone | D2 octave below the pad, holds the film together |
| Pad chords | D → G → D → Bm → A → G add9 → D add9 → D final, one chord per shot, overlapping releases |
| Plucked strings | Guzheng style phrases in D gong pentatonic across all shots |
| Reed lead | Breathy, vibrato line in the dusk and moonlit shots |
| Bells and low gong | Mark the two big openings and every cut |
| Risers | Short filtered noise and low swell into each cut |

## Production pipeline

1. `video.html?capture=1` loads the English world build with a fixed 1920 × 1080 stage and deterministic `window.__VIDEO_APP`.
2. `scripts/video-render.mjs` runs a local Vite server, takes stills and poster, audits overlay copy for CJK characters and layout overlaps, then steps all 672 frames with `setFrame(i)` and saves full-range JPEGs at quality 96. Existing frames are skipped, so an interrupted run resumes cleanly.
3. The same page renders the 28.0 s soundtrack with `OfflineAudioContext` and downloads it as a 48 kHz stereo 24 bit WAV.
4. `ffmpeg` runs a two pass `loudnorm` to -16 LUFS / -1.5 dBTP, encodes H.264 High at CRF 16 with BT.709 limited range yuv420p, muxes AAC 192 kbps stereo and writes `video/final/the-hanging-realm.mp4`.
5. `ffprobe` metadata is written to `video/final/ffprobe.json` and `video/final/render-info.json`.
6. `scripts/video_graphics.py` composes this storyboard sheet and a QA contact sheet from the finished MP4.

## QA checklist

- [ ] 672 frames, 28.00 s, 24 fps, 1920 × 1080.
- [ ] H.264 High, yuv420p, BT.709 metadata, AAC 48 kHz stereo.
- [ ] Integrated loudness near -16 LUFS, true peak under -1.5 dBTP.
- [ ] No Chinese characters in any DOM text over the whole timeline.
- [ ] All overlay text inside frame bounds; lower third clear of footer; chrome hidden during end card.
- [ ] Every shot scale present: extreme wide, wide, medium, medium wide, close, extreme close-up.
- [ ] Full playback checked on the final MP4, plus storyboard, poster and QA sheets reviewed.
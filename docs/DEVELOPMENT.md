# Development and release checks

[Project overview](../README.md) · [Player guide](PLAYING.md) · [LAN setup](PLAYING.md#run-a-lan-server)

Use Node.js 22 or later. Run `npm test` for the typing, campaign, record, server and match tests. Run `npm start` to test locally. All imports and assets are relative so GitHub Pages can serve this project under `/typequest/`.

## Browser tests

For an optional browser check, install Playwright locally with `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium`. With the local server running, run `node tests/interface.browser.cjs`. This checks the map, menus, health bar and reading settings in an isolated browser profile. Set `CHROMIUM_PATH` to use a specific Chromium executable.

Run `node tests/backspace.browser.cjs` to exercise keyboard and mobile deletion, replay a passage without duplicating points, and check that the search field still edits normally.

Run `node tests/palette.browser.cjs` to check black fades on mobile and desktop, hero swaps, the reading preview, and typing colors through corrections, rune capture and Overdrive.

Run `node tests/boss-duel.browser.cjs` to exercise all 64 encounters. It compares 128 rendered attacks and checks repeated misses, corrections, restarts, clean parries and reduced motion.

Run `node tests/cinematics.browser.cjs` to sample 2,048 frames across every encounter, check costume details against the original sprite sheets, and exercise the reflection meter, preview and reduced motion at phone and desktop sizes.

Run `node tests/guardians.browser.cjs` to check 3,520 animation samples for clipping, visibility, duplicate key poses and loop seams. It also exercises the guide and combat transitions and reports render timings for 1,920 samples at three viewport widths. The measurement includes canvas pixel readback and covers only the guardian and its effects.

Run `node tests/leaderboard.browser.cjs` with the same setup to check two independent profiles, an acknowledged write that was never stored, a reload and retry, and live rankings. The test intercepts all WebSockets in memory so no test score reaches a public board.

## Gameplay captures

Run `node tests/gallery.browser.cjs` against the local server. To replace only two shots, use `node tests/gallery.browser.cjs cleave results`. Chromium writes WebP screenshots directly to `docs/gameplay/`. The game loads none of these images during play.

The script opens a clean browser context per shot, selects stages through a temporary save, types the real passage and checks HP against accepted input. It uses a 1600 × 980 viewport for desktop and a 430 × 932 portrait viewport at 2× density. It blocks sockets and never posts scores. Timing, particles and WPM vary. Review each frame before committing, especially short cut-ins and spell titles. Keep visible text intact and update the README captions if the scene changes.

## Measuring performance

Run `node tests/render-budget.browser.cjs` with other browser tests stopped. For a deployed build, set `TYPEQUEST_URL` to the public game URL, including the trailing slash. This also works for the capture script. Use the same Chromium version, machine and power settings for comparisons.

Each viewport loads level 39, waits 1.5 seconds, triggers Fury with three mistakes and requests one correct key every 95 ms for 4.4 seconds. The check rejects script errors, missing animation frames and a mismatch between accepted input and damage. Compare the frame rate with the median and 95th percentile interval between animation frames. A larger interval means a longer visible gap. Timers can run late, so compare damage to the number of keys actually dispatched.

This is a browser scheduling measurement. The guardian test above measures just one layer with forced pixel readback. Neither establishes frame rates on another computer or real phone. When reviewing a release, try a full passage at native resolution, turn on Soft particles, rewind across a rune, and switch between Focus and the arena. Check that the caret, trail origin and next glyph remain aligned.

## Code map

| Code | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `app.js` | Layout, keyboard and touch input, menus and game state |
| `atlas.css`, `assets/binding.svg`, `assets/northstar.svg`, `assets/meridian.svg`, `assets/weave.svg` | Shared colours, scalable brass frames, compass, rules and cloth texture |
| `opening.js`, `folio.js`, `assets/grimoire.webp` | The compass cover, page projection, illustrated map and hero arrival |
| `controls.js`, `interface.css` | Reading preferences, keyboard controls, level search and Flow display |
| `engine.js`, `profile.js`, `rhythm.js` | Typing rules, scoring, local records and cadence estimation |
| `score.js`, `score-view.js`, `score.css` | Multipliers, per-hit awards, live feedback and score breakdown |
| `stage-arts.js`, `stage-cast.js` | 64 optional objectives and illustrated spell seals |
| `library-view.js`, `library-view.css`, `chronicle.js` | Story, chapter navigation, replay and discovery records |
| `armaments.js`, `illustration.js` | Weapon attachments, costume lighting, platform engraving and crests |
| `battle.js`, `encounters.js`, `battle.css` | Health, phase thresholds, team damage and battle UI |
| `boss-combat.js`, `boss-effects.js` | Local Fury chains, timing, incoming attacks and parries |
| `boss-styles-early.js`, `boss-styles-late.js` | Encounter-specific choreography and lore, in campaign order |
| `exchange.js`, `boss-cinema.js`, `duel.css`, `duel-study.js` | Cadence-based reflections, banners, impacts and isolated special previews |
| `regalia.js`, `boss-guardians.js`, `invocation-early.js`, `invocation-late.js` | Portrait detail, guardian rigs and 64 animated relics |
| `guardian-motion.js`, `guardian-stage.js`, `guardian-fx.js` | Per-encounter choreography, projectile contacts and a bounded particle pool |
| `arena.js`, `frames.js`, `preload.js` | Sprite and island placement, shield rings and decoded scene cache |
| `heroes.js`, `heroes.css`, `player.js` | Selection, ability charge, battlefield placement and pose timing |
| `poses.js`, `combat.js`, `flourish.js` | Hero drawings, foot pivots, weapon tips, interrupted attacks and follow-through |
| `ward-light.js` | Timed arcs on the current ring and hero-specific facets at contact |
| `summon.js`, `spell-trails.js` | Eight-frame companions, spell ribbons and impacts |
| `runner.js`, `arcanist.js`, `ranger.js` | Articulated fallback heroes while a sprite sheet loads or if the image is unavailable |
| `runes.js`, `rune-view.js`, `runes.css` | Word targets, rewards, progress markers and hero cut-ins |
| `techniques.js`, `surge.js`, `spark-field.js` | Up to 320 letter and edge particles, plus 240 sky and edge sparks drawn in four batches |
| `interlude.js`, `journey.js`, `cinema.css`, `procession.js` | Transition timing, camera movement, animated chapter landmarks and entrances |
| `finale.js` | Campaign celebration and replay |
| `magic-early.js`, `magic-late.js` | 64 hand-coded pairs of animated spells |
| `quotes.js` | Campaign text, authors, dates, context and sources |
| `matches.js`, `rooms.js`, `socket.js` | Round state, room membership and online transports |
| `server.mjs` | Static server and four-seat LAN relay |
| `scenery.js`, `panorama.js`, `detail-worker.js`, `assets/scenes/` | 64 original panoramas, device-scale framing and off-thread sharpening |
| `living-world.js`, `weather-front.js`, `backdrop.js` | Animated landmarks, ambient creatures, weather and spells |
| `leaderboard.js`, `score-relays.js` | Opt-in signed scores, saved retries, readback confirmation and live rankings |
| `delivery.js` | Per-seat delivery windows, progress coalescing and ordered replay |
| `routes.js` | Direct connection setup, encrypted fallback and shared seat admission |
| `sounds.js`, `audio/` | Decoded keyboard and reward sound effects |

## Rendering and asset budgets

The opening two scenes each use a 2,172 × 724 WebP. From level 3 onward, each 1,774 × 887 file contains two full-width scenes. The renderer crops inside the shared seam, follows device pixel density up to a six-megapixel plate and moves the camera in whole display pixels. On larger displays the game enlarges these sources. When enlargement exceeds 12%, compatible browsers restore edge contrast once per crop in a worker. Weather and spells render on separate surfaces. The cache keeps the current and neighboring landscape sheets, and travel reuses the destination image. Older `assets/world-*.webp` sheets load only if the corresponding HD image fails.

The moving hero canvas has a 1.45 MP budget. The large-screen layout keeps it at native density on a 3840 × 2160 viewport at 1×. The static ward and platform details are drawn on resize, hero changes and phase transitions. The shared impact clock drives the arc and shards. Adaptive effects can drop secondary detail and move keystroke trails onto a smaller surface around the text. The bounds of the passage are measured in viewport coordinates and translated once into that local surface. For especially wide lines a 1024 × 424 tile moves in steps with the caret. Surviving sparks retain their screen positions when the tile moves.

## Release

Version changed stylesheets and modules in `index.html` so returning players receive matching files. Check `git diff --check`, run the unit and browser suites, inspect the screenshots and verify a fresh and returning profile.

GitHub Pages publishes the root of `gh-pages`. After testing a release on `main`, fast-forward the publishing branch to the same revision with `git push origin main:gh-pages`. Confirm the Pages deployment succeeded and play a round at the public URL.

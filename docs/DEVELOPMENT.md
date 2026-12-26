# Development and release checks

[Project overview](../README.md) · [Player guide](PLAYING.md) · [LAN setup](PLAYING.md#run-a-lan-server)

Use Node.js 22 or later. Run `npm test` for the typing, campaign, record, server and match tests. Run `npm start` to test locally. All imports and assets are relative so GitHub Pages can serve this project under `/typequest/`.

## Browser tests

For an optional browser check, install Playwright locally with `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium`. With the local server running, run `node tests/interface.browser.cjs`. This checks the map, menus, health bar and reading settings in an isolated browser profile. Set `CHROMIUM_PATH` to use a specific Chromium executable.

Run `node tests/key-art.browser.cjs` to render all 285 moves in Chromium at full and reduced detail. The test fixes the travel angle, position, scale and hand so motion along the flight path cannot disguise a repeated drawing. `node tests/practice.browser.cjs` checks typing, on-screen keys, Shift, touch, reduced motion, idle rendering and resuming the original hero and passage.

Run `node tests/menu-polish.browser.cjs` to interrupt menu transitions, navigate the Chronicle and swap heroes by keyboard. The test types immediately after closing menus, checks focus and streak continuity, and repeats at 320 × 568 with reduced motion.

Run `node tests/combat.browser.cjs` for six ordered team releases, charge indicators, an invariant reading panel, all three solo finishers, camera targets and limits, a simultaneous final-key finisher and assist, and the 24-slot mobile path. Set `CAPTURE_COMBAT` to an output directory to save the corresponding gameplay WebPs. The test uses isolated profiles and a controlled page clock. See [the combat review](COMBAT.md) for the captures and performance results.

Run `node tests/live-combat.browser.cjs` with real browser timers to type a full passage, check the cursor on each accepted key and track the typing panel during two assists and a combo finisher. Set `CAPTURE_LIVE` to a file path such as `docs/combat/rome.webm` to save a muted recording. Playwright needs its FFmpeg binary to record video. Keep recording separate from the performance benchmark.

Run `node tests/combat-audio.browser.cjs` to check the actual Web Audio clip offsets and rates during a call, the handoff to the impact, muting and the lifetime of the 24 Light spark nodes over five restarts. Chromium mutes the speaker output. This checks scheduling and cleanup, without measuring sound at the speaker.

Run `node tests/input-burst.browser.cjs` for controlled 100 and 160 WPM keyboard input. It checks corrections, repeat suppression, touch composition, simultaneous rune and ally awards, interruption and a single-key handoff to the next passage. These simulated intervals test correctness. Use the real-time benchmark below to measure frame gaps.

Run `node tests/team.browser.cjs` to call both allies with each hero, interrupt a call with a mistake, rewind and replay a cast, and verify damage, points and saved discoveries. The small layouts use touch and reduced motion. The tests in `tests/team.test.mjs` cover both ally orders on all 64 passages.

Run `node tests/clean-combat.browser.cjs` to check all five streak thresholds, partial fills, recovery after a miss, rewind, reduced motion and the saved Combat FPS preference. It also checks that old benchmark links leave the meter off.

Run `node tests/backspace.browser.cjs` to exercise keyboard and mobile deletion, replay a passage without duplicating points, and check that the search field still edits normally.

Run `node tests/palette.browser.cjs` to check black fades on mobile and desktop, hero swaps, the reading preview, and typing colors through corrections, rune capture and Overdrive.

Run `node tests/boss-duel.browser.cjs` to exercise all 64 encounters. It compares 128 rendered attacks and checks repeated misses, corrections, restarts, clean parries and reduced motion.

Run `node tests/cinematics.browser.cjs` to sample 2,048 frames across every encounter, check costume details against the original sprite sheets, and exercise the reflection meter, preview and reduced motion at phone and desktop sizes.

Run `node tests/guardians.browser.cjs` to check 3,520 animation samples for clipping, visibility, duplicate key poses and loop seams. It also exercises the guide and combat transitions and reports render timings for 1,920 samples at three viewport widths. The measurement includes canvas pixel readback and covers only the guardian and its effects.

Run `node tests/render-pipeline.browser.cjs` in Chromium to verify native-width scenery, resizing, worker failure recovery, the combat FPS switch and the positions of the animated HP, ability, passage and pacer bars after typing, Backspace and restart.

Run `node tests/guardian-atlas.browser.cjs` for image comparisons across all 64 guardians at two densities and two detail levels. It checks that the packed parts have transparent gutters and compares their silhouettes and colors against the original paths. Its isolated timings include a pixel readback.

Run `node tests/leaderboard.browser.cjs` with the same setup to check two independent profiles, an acknowledged write that was never stored, a reload and retry, and live rankings. The test intercepts all WebSockets in memory so no test score reaches a public board.

### Versus and invites

- Run `node tests/lobby.browser.cjs` for invite links, room codes, native and fallback copying, roster edits and an interrupted countdown. It opens its own ephemeral LAN server.
- With `npm start` running, run `node tests/versus.browser.cjs` to play from isolated browser contexts. Set `CLASH_ONLY=1` for the two-player capture, undo, miss and return to classic. The full suite adds four-player rune ownership, reciprocal attacks and guard damage, corrections, ranking, rematches, switching among four players, shared wins and returning to co-op and solo. Set `VERSUS_TIMEOUT=1` to also wait for the real grace timer, check an unfinished result and advance to another passage. Use the local HTTP server for this test.
- Run `node tests/rival.browser.cjs` against the same server to check leftward projectile flight and impact, mirrored hero actions, coalesced specials, resets and reduced motion at two sizes.
- `tests/versus.test.mjs` covers the [HP formula](PLAYING.md#how-a-duel-is-decided) independently of animation and transport. The Match suite uses real local sockets. The encrypted router suite replaces the external broadcast service with a test double.
- `tests/clash.test.mjs` checks all 64 passages, ties, undo, ownership on timeout and the last winning millisecond. `tests/clash-effects.test.mjs` checks the collision and capture renderer.
- Run `node tests/series.browser.cjs` with the local server to play a 2–1 Versus match and a 2–3 Rune Clash match across desktop and phone viewports. It checks the mirrored winner, all three moves, independent skipping, round receipts, every player’s stats across all maps, rematch and reusing an invite.
- Run `node tests/party-recap.browser.cjs` to finish a three-map Rune Clash on four screens. It checks a guest champion, long matching nicknames, identical heroes, narrow layouts and the expanded stats for all four seats.
- Run `node tests/party-finish.browser.cjs` for four seats, a winner outside the selected camera, reduced motion and interruption. The match tests also exercise draws, rollover, retransmissions and invalid format combinations.

Protocol v6 carries `format` (1, 3 or 5), `seriesRound` and per-seat `roundWins` separately from cumulative room wins. Only the confirmed standings award a crown. The host advances after 5.2 seconds, with a new round identifier even on a draw. A draw keeps the current level. A decisive round advances by one level modulo the campaign length. A champion ends automatic advancement. Clients present the finisher locally and can skip it without changing any match timers.

Each client keeps a copy of the settled roster for each round, in seat order, until the series resets. The next sync includes only the preceding round’s scores, so the guest can recover a missing result after lost retries. The receiver checks that the reconstructed verdict agrees with the authoritative win tally. Recovery cannot award another win, replay a finisher or credit XP. The report groups rounds by their number so a repeated map stays visible. The local reward summary uses actual profile awards.

The host sends the `clash` flag in the lobby and synchronized start. Rune Clash uses the Versus transport. Each score includes only the reached checkpoints in order, as clean elapsed milliseconds or zero for a miss. The receiver checks passage positions, elapsed times, previous stamps, deletion counts and cumulative misses. Only finishers own runes when results settle. The visual layer compares snapshots to trigger each collection effect. Switching the watched seat changes only the camera.

The host repeats the final roster at sync. Peers transmit aggregate animation counters and use host-confirmed results. The host retries outstanding results and guests acknowledge duplicates without counting another win. Peers calculate the standings from the same accepted snapshots. The host limits the chase and marks uncompleted seats. Clients still report their own counts and times. Use trusted invitations for friendly games. Refresh all open tabs after upgrading from an older protocol.

## Per-key combat

The two keyboard banks in `key-motion.js` cover printable ASCII. Index 47 is Space. Use `keyMove(heroId, character, acceptedPosition)` to select a precomputed sequence. The two hand variants share the same pose order. Each technique selects a release, guard, recovery, timing, reach and trajectory. The existing combat clock samples it between pivots. Specials, guards, ally attacks and finishers retain control of the body while subsequent keys still draw their individual weapons.

`key-art.js` draws the class weapon in local coordinates with positive X pointing toward the target. Keep the art inside x −65 to 32 and y ±40 at a radius of 20. Update the matching name in `key-names.js`. Run `npm test` to check coverage of every quote, independent movement sequences, bounds and interrupted gestures.

In multiplayer the passage position reproduces each accepted character without sharing raw input. For two or three accepted characters in one update spanning at most 240 ms, the rival renders supporting projectiles. Only the newest drives recoil, clashes and special feedback. Older batches never queue a backlog. No additional packets or changes to scoring are required.

### Solo input and presentation

The accepted cursor in `Run` drives `BattleScore`, rune collection, stage objectives and `SoloCombo`. Selecting an ally never calls `Run.press`. A miss invalidates a partial call. Undo restores a shallow score snapshot, recalculates the multiplier from the surviving streak and checks both the original lead and invalidated calls. Mistakes, time, the furthest cursor, a spent finisher and the boss banner cooldown survive undo. A new passage resets the solo technique. The 35-second automatic banner cooldown lives in the existing `Exchange` instance across passages.

Solo key 35 primes a subsequent rune or class special. The finisher gate uses the exact ratio of accepted keys to accepted keys plus errors. At a streak of at least 50 and a ratio of at least 0.98, the next space or final key fires once. The same key can qualify and release. Hits carry a tier, rolling speed and quality to rendering. No technique state goes into room packets, result standings, XP or style points.

The separate roadmap was unavailable when this revision was built. The chosen presentation formula weights precision three times as heavily as speed. It uses the existing sixth-power accuracy curve. For N accepted timestamps within the last five active seconds, use zero until there are two samples. Then use `round(12000 × (N − 1) / max(500, lastMs − firstMs))` WPM. Quality is `0.75 × accuracy⁶ + 0.25 × min(1, rollingWpm / 160)` with accuracy in [0, 1]. Undo removes a timestamp, leaving correction time in the next gap. Solo menus pause the window. No raw timing log is saved.

`assist-stage.js` samples the lead, guest and projectile from one 1,120 ms timeline. The launch is at 40% and contact at 72%. It holds at most one additional attack through interruptions. The compact 880 ms solo move takes priority and contacts at 66%. Last-key assists use a 680 ms timeline. HP and results settle synchronously, with the remaining animation inside a skippable transparent opening of the interlude. Multiplayer victory scenes remain in `finisher.js`.

## Gameplay captures

Set `CAPTURE_SERIES` to an existing temporary directory when running `tests/series.browser.cjs` to save full-size desktop and phone WebPs during attacks, at match point and on the scorecard. The gallery uses the desktop frames for Vanguard round 1, Arcanist round 1, Ranger round 3 and the first Rune Clash scorecard.

Run `node tests/gallery.browser.cjs` against the local server. Use `node tests/gallery.browser.cjs map settings` to refresh just the two menu screenshots. Use `node tests/gallery.browser.cjs practice` to capture the Ranger’s Forest Cyclone release in Attack practice. These capture the dialog bounds after the entrance animation. Chromium writes WebP screenshots directly to `docs/gameplay/`. The game loads none of these images during play.

For the duel shot, set `CAPTURE_VERSUS` to an existing temporary directory when running the Versus browser test. Review `vs-arena.webp`, `clash-intro.webp`, `clash-arena.webp` and `clash-results.webp`. Copy the approved captures to `docs/gameplay/` as `versus.webp`, `faceoff.webp`, `clash.webp` and `clash-results.webp` respectively. Keep the lobby capture private because it contains a test invite.

The solo gallery script opens a clean browser context per shot, selects stages through a temporary save, types the real passage and checks HP against accepted input. It uses a 1600 × 980 viewport for desktop and a 430 × 932 portrait viewport at 2× density. It blocks sockets and never posts scores. Timing, particles and WPM vary. Use `node tests/gallery.browser.cjs eclipse ember moonbow` to capture the three joint attacks with Playwright’s clock paused during projectile flight. Review each frame before committing, especially short cut-ins and spell titles. Keep visible text intact and update the README captions if the scene changes.

## Measuring performance

Run `node tests/launch.browser.cjs` to check immediate input, a busy idle queue, bitmap failure and low-memory startup. The renderer can prepare a detached, stage-sized sample of the encounter during an idle window. The first strike cancels outstanding preparation. The hidden sample never starts an exchange, emits audio or changes HP. Challenge captions use one reusable strip per stage context and refresh after a font load or a size change.

For cold starts, launch a new browser process for every sample. Keep the three opening misses and both partner calls. `missBurstMs` times the three misses together. `firstClearMs` measures from the first input to the next foreground clear, before the browser presents the completed frame. `openingMs` records the longest interval starting in the first second. `--max-ms=50` adds a separate check on the first clear and every subsequent battle interval. The usual FPS and p95 checks still run independently.

For a quick check, turn on **Settings → Effects → Combat FPS**. The game samples completed arena draws using their animation timestamps. It updates the meter once a second, discarding partial samples on idle, resize or pause. Only the saved browser preference enables the meter. The default is off. Timing data stays in the tab.

With `npm start` running and other tests stopped, run `node tests/render-budget.browser.cjs`. Add `--team` for both assists. The `inputP95ms` column times synchronous keystroke dispatch. `maxMs` shows the largest individual frame gap. Add `--repeat=3` to keep the browser process alive across three fresh pages and apply the same thresholds to every run. See [the 2× measurements](RETINA.md) for alternating control runs. See [the GPU runs](COMBAT.md#performance-measurements) for reference values. The default headless run compares 1366 × 768, 3840 × 2160 and 390 × 844 at 1× density. Select one with `--viewport=laptop`, `--viewport=4k` or `--viewport=phone`. Use `--viewport=hidpi` for 1920 × 1080 at 2× density. Both 4K tests target 3840 × 2160 device pixels, with different CSS layouts. To test a deployment, set `TYPEQUEST_URL` to its public URL including the trailing slash. The capture script accepts the same variable.

Add `--team` to the benchmark to call both allies during the timed passage. The test checks that both attacks completed and the arrow keys dealt no extra damage. Leave the flag off to compare against the original solo run.

For a 60 FPS check, use a 4K monitor with hardware acceleration enabled, keep the browser in the foreground and run each command separately. Use `--channel=msedge` for installed Edge or omit the channel to use `CHROMIUM_PATH` or Playwright's Chromium.

```sh
node tests/render-budget.browser.cjs --headed --channel=chrome --viewport=4k --require-gpu --min-fps=60 --p95-ms=17
node tests/render-budget.browser.cjs --headed --channel=chrome --viewport=hidpi --require-gpu --min-fps=60 --p95-ms=17
```

Each run loads level 39 as the Arcanist, waits 1.5 seconds after the arena is ready, triggers Fury with three mistakes and requests one correct key every 95 ms for 4.4 seconds. Timers can run late. The test checks the actual key count against boss damage and rejects script errors, missing frames or an unexpected viewport.

* `raf` counts browser animation callbacks. `battle` counts distinct document timeline ticks when the foreground `#motes` canvas clears for a new frame. The probe leaves frame pacing unchanged and reads no pixels.
* `fps` divides each count by actual elapsed seconds. `medianMs` and `p95Ms` show the median and 95th percentile gaps between successive frames. `over25ms` counts gaps longer than 25 ms. The optional limits apply to unrounded **battle** values. The commands above fail below 60 FPS or above a 17 ms p95. A strict 60 FPS average leaves little margin for timing variation on a 60 Hz display.
* `inputP95ms` is the 95th percentile of synchronous dispatch time for the benchmark’s correct keydown events. It includes JavaScript listeners and excludes OS input, compositor and display latency. Arrow selections and initial misses are outside this sample.
* Chromium reports the renderer, compositing, Canvas 2D and rasterization status through the DevTools Protocol. `--require-gpu` rejects unknown or recognized software renderers and requires enabled GPU compositing and accelerated Canvas 2D. These are browser capabilities. They cannot confirm hardware use for every draw or how many frames reached the display.

For comparisons, repeat each run three times on the same machine with the same browser version, refresh rate and power settings. Record the renderer alongside the results. Check a full passage at native resolution, turn on Soft particles, rewind across a rune and switch between Focus and the arena. Verify that the caret, trail origin and next glyph remain aligned.

## Code map

| Code | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `app.js` | Layout, keyboard and touch input, menus and game state |
| `atlas.css`, `assets/astrolabe.svg`, `assets/orrery.svg`, `assets/meridian.svg` | Shared HUD colours, reading surface, scalable corner engraving, compass seals and menu dividers |
| `opening.js`, `folio.js`, `assets/grimoire.webp` | The compass cover, page projection, illustrated map and hero arrival |
| `controls.js`, `interface.css` | Reading preferences, keyboard controls, level search and Flow display |
| `engine.js`, `profile.js`, `rhythm.js` | Typing rules, scoring, local records and cadence estimation |
| `score.js`, `score-view.js`, `score.css` | Multipliers, per-hit awards, live feedback and score breakdown |
| `solo-combo.js`, `combo-spell.js` | Solo timing checkpoints, empowerment, exact finisher eligibility and the three battlefield finishers |
| `combat-feedback.js`, `combat.css`, `assets/assist-seal.svg` | Reusable Light sparks, camera impulses, engraved partner controls, charge pips and technique labels |
| `strike-particles.js` | Pooled directional weapon and contact fragments |
| `sprite-manifest.js`, `mantle.js` | Density selection, plate fallback and secondary movement |
| `team.js`, `team-view.js`, `team.css` | Solo partner choices, clean-key checks, HUD controls and discovery history |
| `assist-stage.js`, `assist-action.js`, `assist-spell.js` | Shared clock for guest movement and weapon release, queued effects during cut-ins and hit timing |
| `stage-arts.js`, `stage-cast.js` | 64 optional objectives and illustrated spell seals |
| `library-view.js`, `library-view.css`, `chronicle.js` | Story, chapter navigation, page transitions, replay and discovery records |
| `armaments.js`, `illustration.js` | Weapon attachments, costume lighting, platform engraving and crests |
| `battle.js`, `encounters.js`, `battle.css` | Health, phase thresholds, team damage and battle UI |
| `boss-combat.js`, `boss-effects.js` | Local Fury chains, timing, incoming attacks and parries |
| `boss-styles-early.js`, `boss-styles-late.js` | Encounter-specific choreography and lore, in campaign order |
| `exchange.js`, `boss-cinema.js`, `duel.css`, `duel-study.js` | Cadence-based reflections, banners, impacts and isolated special previews |
| `regalia.js`, `boss-guardians.js`, `invocation-early.js`, `invocation-late.js` | Portrait detail, guardian rigs and 64 animated relics |
| `guardian-motion.js`, `guardian-stage.js`, `guardian-fx.js` | Per-encounter choreography, projectile contacts and a bounded particle pool |
| `arena.js`, `frames.js`, `preload.js` | Sprite and island placement, shield rings and decoded scene cache |
| `heroes.js`, `heroes.css`, `player.js` | Selection, ability charge, battlefield placement and pose timing |
| `key-motion.js`, `key-names.js`, `practice.js` | Attack choreography, names and the practice range |
| `key-art.js`, `key-blades.js`, `key-arcana.js`, `key-arrows.js` | Per-character weapon effects shared by the arena, rival and practice target |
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
| `series-report.js`, `series-report.css` | End-of-series standings, map comparisons, tiebreaks and rune captures |
| `versus.js`, `versus-view.js`, `versus.css` | Guard pressure, accuracy, speed, chase timer and results |
| `faceoff.js`, `faceoff.css`, `clash-effects.js` | Synchronized introductions, projectile intersections and rune collection |
| `duel-impact.js`, `finisher.js`, `finisher-art.js`, `series.css` | Mirrored hits, local victory choreography, weapon effects and series scorecards |
| `rival.js`, `rival.css`, `lobby.css` | Remote hero layers, attack playback and party controls |
| `matches.js`, `rooms.js`, `socket.js` | Round state, room membership and online transports |
| `server.mjs` | Static server and four-seat LAN relay |
| `scenery.js`, `panorama.js`, `detail-worker.js`, `assets/scenes/` | 64 original panoramas, device-scale framing and off-thread sharpening |
| `living-world.js`, `vista-worker.js`, `weather-front.js`, `halo.js` | Animated landmarks, pressure waves and cached lights |
| `backdrop.js`, `frame-meter.js` | Combat clock, weather, spells and optional display timing |
| `leaderboard.js`, `score-relays.js` | Opt-in signed scores, saved retries, readback confirmation and live rankings |
| `delivery.js` | Per-seat delivery windows, progress coalescing and ordered replay |
| `routes.js` | Direct connection setup, encrypted fallback and shared seat admission |
| `sounds.js`, `audio/` | Decoded keyboard and reward sound effects |

## Rendering and asset budgets

The first two backgrounds have 2,172 × 724 and 4,344 × 1,448 exports. Each subsequent pair uses 1,774 × 887 and 3,548 × 1,774 sheets. A backing surface at least 1,920 pixels wide selects the dense export if the original crop would need over 12% enlargement. Calculate the crop in the original grid, then scale its coordinates, including the six-pixel guard. The six-megapixel canvas cap, active and neighbor cache, and worker backpressure stay in effect. Only enlarged base art needs the optional edge filter. Travel reuses the destination sheet. A failed dense image falls through to the original HD sheet, then to legacy artwork.

The base painting is opaque. A separate transparent canvas draws moving landmarks and weather. On sufficiently large displays the browser transfers this canvas to a module worker. Combat and camera motion stay on the main clock. At most one frame is in flight. If the renderer is busy, its next job uses the newest state, including up to eight weather crests. No full frames pass through JavaScript. A worker error replaces only this canvas and continues on the main thread. Desktop worker surfaces use up to 4.2 MP to avoid resampling at UHD. The compact and fallback paths retain the 0.85 MP cap. Check the `data-renderer` attribute on `#vista` to identify the active path.

Each guardian reuses one sheet of rigid costume details up to 1024 × 768 pixels. Joints, attacks and reactions still follow the battle clock. Large close-ups and fading poses use the original paths. The three heroes use the same on-demand lighting cache as before. Browsers with idle callbacks can prepare one unlit frame per idle period for the equipped hero. Switching heroes cancels pending preparation.

The particle layer groups additive sparks by ink, caches both edges from a single gradient strip and skips glints whose tails are fully offscreen. Health, charge, progress and pacer animations use transforms. The moving tip and its pulse have their own transform so they keep their shape.

The moving hero canvas has a 1.45 MP budget. The large-screen layout keeps it at native density on a 3840 × 2160 viewport at 1×. The static ward and platform details are drawn on resize, hero changes and phase transitions. The shared impact clock drives the arc and shards. Adaptive effects can drop secondary detail and move keystroke trails onto a smaller surface around the text. The bounds of the passage are measured in viewport coordinates and translated once into that local surface. For especially wide lines a 1024 × 424 tile moves in steps with the caret. Surviving sparks retain their screen positions when the tile moves.

### Combat rendering

Register actor sheets in `sprite-manifest.js` with exact whole-sheet multiples of the logical dimensions. Scale source pixels and lighting margins while retaining logical feet, sockets and headwear pins. All ten hero sheets have 2× exports with the alpha matte baked in. Keep the second alpha pass on the 1× path only. A screen change retains the last good actor until a replacement decodes. Save Data and devices reporting 4 GiB or less use 1× art.

Run `node tests/sprite-density.browser.cjs` to check alpha, pose registration, attachment points, lazy ally requests and monitor changes. Run `node tests/retina.browser.cjs` for the live 4K battle, HiDPI layout and blocked-asset fallback. Set `CAPTURE_RETINA` to a directory to keep native-size PNGs. See [the artwork and performance review](RETINA.md) for the offline export command and benchmark results.

The 128-slot `strike-particles.js` pool batches fragments by ink. Sample the derivative of the projectile at launch and contact. Angular speed, drag, gravity and lifetime use seconds. The 1.25 MP ceiling applies only to the transparent passage and edge overlay. New input can draw on the next frame regardless of its decorative cadence. Under pressure the engine reduces overlapping jets, weather, extra glows and panorama refresh before changing actor detail. A single pending worker job retains the newest state. Light mode uses 24 prebuilt DOM nodes and reusable Web Animations targeting CSS opacity and transform. The layout cache supplies all coordinates.

Only battlefield canvases receive camera impulses. The normal heavy envelope peaks at 2.37 CSS pixels over 104 ms, and the rare envelope peaks at 3.83 pixels over 144 ms. Overlapping shakes replace one another. Reduced motion and Focus bypass movement. Sound cues reuse decoded effects, cap concurrent sources at 24 and skip suspended devices.

## Release

Version changed stylesheets and modules in `index.html` so returning players receive matching files. Module workers have their own import graph. Also version the worker URL in `living-world.js` and its changed imports in `vista-worker.js`. Check `git diff --check`, run the unit and browser suites, inspect the screenshots and verify a fresh and returning profile.

GitHub Pages publishes the root of `gh-pages`. After testing a release on `main`, fast-forward the publishing branch to the same revision with `git push origin main:gh-pages`. Confirm the Pages deployment succeeded and play a round at the public URL.

Set `TYPEQUEST_URL` to the published project URL with its trailing slash and run `node tests/pages.browser.cjs`. Set `CAPTURE_PAGES` to save the report and screenshots in a specific directory. Four fresh profiles exercise levels 1, 2, 39 and 40 on an emulated 8 GiB device at 2× density. The test compares the browser’s WebP responses byte for byte with the checkout, checks the active actor and panorama, calls an ally and finishes a solo passage. It blocks sockets and submissions. Run it from the revision being verified.

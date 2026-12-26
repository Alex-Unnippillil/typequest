# TypeQuest combat review

[Watch a passage at normal speed](combat/rome.webm) · [Play the opening attack](PLAYING.md) · [Run the tests](DEVELOPMENT.md)

In Rome as Vanguard, type **The h**, press **←**, then type **app**. The three diamonds fill as you type. Keep going to see the hit while your next word is already underway.

The [recording](combat/rome.webm) follows one uninterrupted 69-character passage in Chromium. A test player sent a key about every 94 ms and finished at 129 WPM. The run fired Eclipse Blade, Ember Volley and Phoenix Requiem. The cursor advanced once per accepted key, including 32 keys during those three moves. The measured top edge of the typing panel stayed fixed. The recording is muted.

## Before and after

The left column uses the original game at `4daa9eb`. Both sides show the same encounters and attacks, captured directly from the game. Particle placement and capture times vary. Open an image to inspect the text, caret and HUD at full size.

| Attack | Before | After |
| --- | --- | --- |
| Eclipse Blade in Rome | [![Original blade](combat/before-eclipse.webp)](combat/before-eclipse.webp) | [![Vanguard and Arcanist launch the eclipse](gameplay/eclipse.webp)](gameplay/eclipse.webp) |
| Ember Volley at the castle | [![Original volley](combat/before-ember.webp)](combat/before-ember.webp) | [![Fire catches the Ranger’s shot](gameplay/ember.webp)](gameplay/ember.webp) |
| Moonbow at the harbour | [![Original Moonbow](combat/before-moonbow.webp)](combat/before-moonbow.webp) | [![The crescent over the harbour](gameplay/moonbow.webp)](gameplay/moonbow.webp) |
| Solar Cleave at ten keys | [![Original Solar Cleave](combat/before-cleave.webp)](combat/before-cleave.webp) | [![Vanguard’s crossing arcs](gameplay/cleave.webp)](gameplay/cleave.webp) |

## How a call plays out

Compare [ready](combat/ready.webp), [selected](combat/call-0.webp), [first key](combat/call-1.webp) and [second key](combat/call-2.webp). Each frame uses the same panel position. The third key completes the call and adds 250 points. The following frames sample one continuous 1,120 ms action with the game clock under test control.

| Entrance at 265 ms | Flight at 625 ms | Contact at 840 ms | Retreat at 1,005 ms |
| --- | --- | --- | --- |
| ![Lift](combat/entrance.webp) | ![Blade](combat/vanguard-left.webp) | ![Cut](combat/impact.webp) | ![Retreat](combat/retreat.webp) |

On a touch viewport, compare the [portrait charge](combat/phone-charge.webp) with [Moonbow in flight](combat/phone-flight.webp). These frames use the Light particle setting. On the [last key of level 3](combat/last-key.webp), a finisher and an assist can share the same input. The game saves the result before showing the remaining attacks. You can skip the animation.

## Six ways to lead

Each row uses the same stage and flight time. Left Arrow uses Full effects here and Right Arrow uses Soft. The path and silhouette identify the leader even with fewer sparks.

| Technique | First lead | Reverse lead |
| --- | --- | --- |
| Eclipse Blade | **Vanguard** sweeps through the lens to make one blade. ![Vanguard leads Eclipse Blade](combat/vanguard-left.webp) | **Arcanist** splits the disk around a descending cut. ![Arcanist leads Eclipse Blade](combat/arcanist-left.webp) |
| Ember Volley | **Vanguard** ignites a spreading fan of arrows. ![Vanguard leads Ember Volley](combat/vanguard-right.webp) | **Ranger** drills a wind tunnel for the fire wave. ![Ranger leads Ember Volley](combat/ranger-left.webp) |
| Moonbow | **Arcanist** gathers stars into a single curved shot. ![Arcanist leads Moonbow](combat/arcanist-right.webp) | **Ranger** threads an arrow through gates into three paths. ![Ranger leads Moonbow](combat/ranger-right.webp) |

## Solo finishers

[Empowered](combat/empowered.webp) appears at 35 consecutive keys. At 50 or more with at least 98% exact accuracy, a space or the final character can release a finisher. A rewind cannot replay a spent finisher. See also [the gathering field](combat/collapse-prep.webp) and [the final wind strike](combat/tempest-impact.webp).

| Phoenix Requiem | Astral Collapse | Jade Tempest |
| --- | --- | --- |
| ![Vanguard sends a phoenix through the ward](combat/vanguard-solo.webp) | ![Arcanist compresses a star field](combat/arcanist-solo.webp) | ![Ranger fires a jade flight of arrows](combat/ranger-solo.webp) |

## Regression checks

The original suite passed all 240 tests on Node 22. On Node 24, 11 multiplayer tests timed out because mocked timers held work needed by live sockets. The poll helper now processes the current instant without advancing the simulated match clock. The expanded suite passed all **261 tests** on both versions.

- The keyboard and IME tests exercised 100 and 160 WPM input, corrections, repeated letters, spaces, smart punctuation and shared rune and assist triggers.
- Local multiplayer checks covered two to four seats, a real timeout, shared wins, guest champions, rematches, series results, co-op and returning to solo. They ran against the local server.
- Chromium rendered 3,990 key-art frames across 285 attacks, 2,048 cinematic frames and all 128 boss casts. Actor and particle tests sampled 30, 60, 120, 144 and 240 Hz with simulated clocks.
- A Web Audio check observed the call and contact clips in order and silence after mute. Five restarts reused the same 24 Light spark elements. Audio timing at a physical speaker and long-session memory consumption remain unmeasured.

## Performance measurements

The reference PC ran Windows on an Intel Core Ultra 9 285K with 31.4 GiB of usable RAM. Headless Chromium 145.0.7632.6 reported an NVIDIA GeForce RTX 5080 through ANGLE D3D11, driver 32.0.16.1692. Chromium reported accelerated compositing, Canvas 2D and rasterization. Each run used the same local level 39 Arcanist test, three deliberate errors, 95 ms input intervals, two assists and 4.4 seconds of sampling. All 16 accelerated benchmark samples counted 46 accepted keys and 46 HP of damage.

The first three values in each series come from the tuning pass. The last is an isolated repeat on game commit `7b859f3` after fixing detail recovery and the trajectory of miss fragments. The baseline is a single run of the original checkout, so use it as a reference only. Frame gaps are the 95th percentile of intervals between distinct foreground paints. The input column measures synchronous dispatch of a synthetic keydown, excluding the physical keyboard, compositor and display.

| CSS viewport and density | Baseline FPS / p95 ms | Combat FPS | p95 frame gap in ms | p95 input in ms |
| --- | --- | --- | --- | --- |
| 1366 × 768 at 1× | 133.35 / 16.7 | 152.37, 145.22, 142.35, 139.46 | 16.6, 16.6, 16.7, 16.6 | 2.7, 2.6, 2.4, 2.9 |
| 3840 × 2160 at 1× | 116.33 / 16.7 | 144.91, 124.49, 160.12, 136.49 | 16.6, 16.6, 12.5, 16.6 | 2.7, 2.9, 2.6, 2.7 |
| 390 × 844 at 1× | 190.95 / 8.4 | 193.42, 169.59, 183.06, 159.36 | 8.4, 12.4, 8.5, 12.5 | 2.3, 2.5, 2.5, 3.0 |
| 1920 × 1080 at 2× | 97.97 / 20.9 | 132.71, 102.24, 125.04, 102.23 | 16.7, **25.0**, **20.9**, **20.9** | 2.1, 2.6, 2.5, 3.2 |

Every accelerated run averaged over 60 combat paints per second. Three of four HiDPI runs failed the 17 ms p95 check. The benchmark counts canvas work and cannot confirm panel scanout. With software rendering, one pass measured 56.58, 33.09, 57.34 and 35.31 FPS in the same viewport order. Software 4K remains below target. Touch input and phone layout were emulated on this PC. Physical mobile GPUs and power use remain unmeasured.

In a separate HiDPI comparison, reducing the overlay to 0.95 MP and slowing ambient redraws produced p95 intervals of 20.8, 20.8 and 16.6 ms. The same three runs with the original settings yielded 20.8, 16.7 and 16.7 ms. The change did not consistently improve pacing, so the build retains the 1.25 MP ceiling.

### Reproduce

Start the [local game and Playwright environment](DEVELOPMENT.md). Run the following separately with other tests and video capture stopped.

```sh
node tests/render-budget.browser.cjs --team --channel=chromium --require-gpu --min-fps=60 --p95-ms=17
node tests/render-budget.browser.cjs --team --channel=chromium --require-gpu --min-fps=60 --p95-ms=17 --viewport=hidpi
```

The [development guide](DEVELOPMENT.md) covers capture options, headed measurements and the timing formula. The new density manifest uses the original illustrated cels. Tests simulate higher-density sheets to verify that feet, weapons and source rectangles stay aligned. The package includes no newly painted 2× sheets.

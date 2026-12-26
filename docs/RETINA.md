# Large-screen artwork and frame pacing

[Development guide](DEVELOPMENT.md) · [Combat review](COMBAT.md)

Every hero and all 64 environments now have dense artwork. The original compositions, animation coordinates and passage typography are unchanged. Local neural super-resolution reconstructed details from the existing illustrations. All 45 exports use the original 1× artwork as their source.

## Compare at display size

The left column shows the original render at `c2e5809`. The right column shows the new sheets. Open a capture at 100% zoom. Check the helmet trim, the bow and string, the Arcanist’s hair, the Colosseum arches and the clockwork windows.

| Battle | Original | Dense |
| --- | --- | --- |
| Rome, Vanguard | [![Original Rome](retina/before-vanguard.webp)](retina/before-vanguard.webp) | [![Dense Rome](retina/vanguard.webp)](retina/vanguard.webp) |
| Castle of Storms, Ranger | [![Original castle](retina/before-ranger.webp)](retina/before-ranger.webp) | [![Dense castle](retina/ranger.webp)](retina/ranger.webp) |
| Clockwork Hall, Arcanist | [![Original clockwork](retina/before-arcanist.webp)](retina/before-arcanist.webp) | [![Dense clockwork](retina/arcanist.webp)](retina/arcanist.webp) |

All six images come from 3,840 × 2,160 game captures. Rome and Clockwork Hall use a 1,920 × 1,080 layout at 2×. The castle uses 3,840 × 2,160 at 1×. The same input drives both versions under a controlled page clock. Idle animation, particles and flight times can vary slightly. Capture and timing tests run separately.

[![Vanguard armor and Rome at native resolution, original on the left and new on the right](retina/detail.webp)](retina/detail.webp)

## What the game loads

| Set | Files | 2× resolution |
| --- | ---: | --- |
| Combat, action and running poses | 7 | 3,072 × 2,048 |
| Companions | 3 | 3,548 × 1,774 |
| Roster and rune close-ups | 2 | 3,072 × 2,048 |
| First two panoramas | 2 | 4,344 × 1,448 |
| Remaining 62 panoramas | 31 | 3,548 × 1,774 |

The 45 extra WebPs total about 63 MiB. The game requests a subset according to screen size, available memory, data-saving preferences, selected hero and current encounter. A partner call requests the selected ally’s two sheets. A 2× hero sheet decodes to 24 MiB. Baking the alpha matte offline avoids two full-size canvas copies for each guest. Lower-density sheets still use the original compositing path.

The registration check compares 72 combat poses and 190 weapon and headwear positions. The live browser check verifies application of the larger paintings, correct input and damage during the first assist, a fixed reading area and automatic recovery after all 2× requests are blocked.

Browsers that support ImageBitmap decode the compressed sprite bytes asynchronously. This avoids a costly second decode when a partner first appears. Across a monitor change the old drawing stays available until the new sheet is usable. On compact layouts up to 700 CSS pixels and 1,200 physical pixels wide, a standing hero is at most 299 physical pixels tall. The original sheets already supply that resolution.

On displays covering at least six million physical pixels, Full mode uses reusable sparks near the caret and keeps Canvas effects in the arena. During overlapping attacks the renderer trims ambient detail first. Team attacks and finishers keep their extra highlights while frame time permits. The guardian can switch between both detail levels on the same texture. The next encounter starts prefetching outside the first input transaction.

## Cold launch follow-up

In three pairs of fresh HiDPI browser launches, the median of the longest gaps fell from **58.4 to 41.6 ms**. The game now uses an idle window to prepare the first cast at the battlefield's backing resolution. It caches the challenge text, batches engraved rays, limits redraws behind the banner and replaces repeated miss animations. A keystroke cancels pending preparation. The artwork and combat clocks are unchanged.

The [launch measurements](retina/launch.csv) compare `3b6760c` with the renderer in `4f667ff` on the same RTX 5080 PC described below. Both builds used the same updated runner. The first three rows alternate control and release at 1,920 × 1,080 and 2× density. Three additional viewport tests ran in order in a separate browser. Each test processed 46 accepted keys, 46 damage and both partner calls.

| HiDPI run | Longest gap before → after (ms) | Gaps over 25 ms before → after | Release p95 (ms) | First foreground clear (ms) | Input p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 58.3 → 41.6 | 9 → 9 | 12.5 | 10.3 | 3.0 |
| 2 | 62.5 → 54.2 | 14 → 6 | 12.5 | 6.6 | 2.9 |
| 3 | 58.4 → 37.5 | 10 → 4 | 8.5 | 6.9 | 2.6 |

All six release measurements passed the 60 FPS and 17 ms p95 checks. Native 4K reached 157.44 FPS at 12.5 ms p95. The extra 50 ms maximum-gap check failed in one of three HiDPI release runs and all three controls. Cold starts can still drop frames. System load varied during testing, and these are local browser timings. The first foreground clear measures when the game starts drawing the next frame. Display latency and network downloads are outside this measure.

Use a new browser process for each cold launch. The [development guide](DEVELOPMENT.md#measuring-performance) explains the measurements.

```sh
node tests/render-budget.browser.cjs --team --channel=chromium --require-gpu --min-fps=60 --p95-ms=17 --max-ms=50 --viewport=hidpi
```

## Original 2× frame times

The [raw results](retina/benchmark.csv) cover foreground battle paints and browser animation callbacks separately. The table uses battle paints. All 12 samples executed two assists, accepted 46 keys and dealt 46 HP of damage apiece. The input column measures synchronous keydown dispatch. Physical keyboard latency and display presentation are outside this measurement.

On Windows, the test machine had an Intel Core Ultra 9 285K, 31.4 GiB usable RAM and a GeForce RTX 5080 with driver 32.0.16.1692. Headless Chromium 145.0.7632.6 reported ANGLE D3D11, hardware compositing, accelerated Canvas 2D and rasterization. Each sample ran level 39 with the Arcanist, three initial misses, both partners, 95 ms between accepted keys and 4.4 seconds of measurement.

The first six tests alternated the original combat overhaul at `c2e5809` with the dense build. Each used a fresh Chromium process and a 1,920 × 1,080 viewport at 2× density. The remaining three screens ran in order in a separate browser.

| Build and layout | Battle FPS | p95 gap (ms) | Longest gap (ms) | Gaps over 25 ms | Input p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original HiDPI 1 | 127.66 | 16.8 | 70.9 | 20 | 2.7 |
| Dense HiDPI 1 | 187.42 | 8.4 | 79.2 | 11 | 2.5 |
| Original HiDPI 2 | 136.59 | 16.7 | 66.7 | 15 | 2.7 |
| Dense HiDPI 2 | 186.06 | 8.4 | 95.8 | 10 | 2.4 |
| Original HiDPI 3 | 126.13 | 20.8 | 83.2 | 15 | 3.5 |
| Dense HiDPI 3 | 184.58 | 12.3 | 62.5 | 12 | 2.6 |
| Laptop 1,366 × 768 | 159.07 | 12.5 | 62.5 | 11 | 2.6 |
| Native 3,840 × 2,160 | 215.60 | 8.3 | 33.3 | 3 | 2.2 |
| Phone viewport 390 × 844 | 198.29 | 8.4 | 70.8 | 7 | 2.6 |

Across the paired runs, gaps longer than 25 ms fell from 50 to 33. **Cold-launch spikes remain.** The worst gap rose from 83.2 to 95.8 ms. In a separate process running three fresh HiDPI pages, p95 was 12.5, 8.3 and 8.3 ms. The longest gaps were 70.9, 25.0 and 29.1 ms. All nine dense-build samples met the 60 FPS and 17 ms p95 thresholds on this PC. Results depend on load and browser state. The phone measurements use viewport emulation on the same desktop GPU.

Run these commands separately with the game served locally and other test processes stopped. To reproduce the comparison, use the same runner with `TYPEQUEST_URL` pointing to a local server for each revision.

```sh
node tests/render-budget.browser.cjs --team --channel=chromium --require-gpu --min-fps=60 --p95-ms=17 --viewport=hidpi
node tests/render-budget.browser.cjs --team --channel=chromium --require-gpu --min-fps=60 --p95-ms=17
node tests/render-budget.browser.cjs --team --channel=chromium --require-gpu --min-fps=60 --p95-ms=17 --viewport=hidpi --repeat=3
```

## Rebuild artwork offline

The game itself needs neither a neural model nor an image encoder. The offline export uses [Real-CUGAN ncnn Vulkan release 20220728](https://github.com/nihui/realcugan-ncnn-vulkan/releases/tag/20220728) with its bundled `models-pro`, scale 2, noise setting −1 and automatic tiles. Keep the models next to the executable. The original 1× WebPs are the inputs. Run from the repository root with an optional output directory outside the checkout.

```sh
npm install --no-save --package-lock=false sharp@0.34.5
node tools/build-retina.cjs /path/to/realcugan-ncnn-vulkan ../retina-preview
```

Use the Windows executable path on Windows. Set `REALCUGAN_GPU` if the Vulkan adapter is not device 0. Omitting the output directory rebuilds the dense files under `assets/`. The build checks dimensions and alpha, squares the transparency of character cutouts, restores local contrast on opaque paintings and encodes WebP at quality 94 for sprites and 91 for opaque images. Compare the result before replacing an existing export. The runtime uses no external image service.

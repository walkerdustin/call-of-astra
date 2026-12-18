# ASTRA • Cold Start

A first-person drone trial in a sunlit hangar above the Swiss Alps. The 10-second opening starts on the Vesper’s iris. The camera pulls back through the door’s inspection port into a first-person sprint on the snowy access bridge. The operator plants a C4 pack, moves behind cover, opens the doors with the blast and runs straight into the first wave. All three drones survive the opening. The bridge and damaged doors remain accessible during the trial. Walking back outside brings up the wind and changes the sound of your steps.

## Play in Chrome

Open [Cold Start.html](release/Cold%20Start.html) in desktop Chrome. From File Explorer you can drag it onto a Chrome window. The entire game travels in that one file. It works offline and needs no install.

Press **Enter** or choose **Deploy** to play. Choose **Play without intro** for repeat runs. Both request fullscreen and capture your mouse and movement keys. The clock starts on your first move, jump or shot. You can look around, switch weapons, aim and press **V** to inspect either weapon before starting the timer.

Choose **Replay intro** or press **I** on the main menu or results screen to watch the opening on its own. It returns to the same menu and preserves your results. Press **P** to pause or **Space** to skip back to the menu.

Clear three waves of 3, 4 and 5 Vesper drones. They strafe and fly in from overhead, and never shoot back. A hit on the bright red core drops a drone with either weapon and earns a bonus. The Shrike can also take out the central housing in one shot. Hits on the rotors need a follow-up. Quick consecutive takedowns build a chain. A miss or a gap longer than 2.725 seconds breaks it. Finishing quickly and accurately adds points. The S grade starts at 3,075.

| Action                                           | Input                                                                |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| Move and look                                    | WASD or arrow keys, mouse                                            |
| Draw rifle or pistol                             | 1 for the Kestrel, 2 for the Shrike                                  |
| Swap weapons                                     | Q or mouse wheel                                                     |
| Aim                                              | Hold right mouse                                                     |
| Fire                                             | Left click for a single shot, hold for automatic fire with the rifle |
| Sprint                                           | Hold Shift while moving forward                                      |
| Crouch and jump                                  | Hold either Ctrl or C, tap X to toggle crouch, Space to jump         |
| Reload and inspect                               | R, V                                                                 |
| Hide or show the HUD and FPS counter             | H                                                                    |
| Pause and resume                                 | P or Esc                                                             |
| Toggle fullscreen and audio                      | F, M                                                                 |
| Show controls in a menu                          | K                                                                    |
| Skip the opening                                 | Space or Enter                                                       |
| Replay the opening from the main menu or results | I                                                                    |
| Play again on the results screen                 | Enter                                                                |

### P-12 Shrike

Press **2** to draw the 12-round semiautomatic pistol. Press **V** to turn it over and check the chamber. The orange front post sits between two pale dots on the rear sight. Put the orange dot on the target. Aiming takes 167 ms, and you can strafe faster while aiming with the Shrike than with the Kestrel.

Sprint with **Shift + W** to carry the pistol high in one hand. Click as you come out of the sprint and the game keeps that first shot until the pistol comes level. Tap **R** for a quick magazine change. Fire the last round and the slide locks open until the operator seats a fresh magazine and releases it. Switching weapons preserves each magazine’s round count.

### Phones and tablets

Phones and tablets get touch controls automatically. Add `?touch` to the address to force them on, or `?desktop` to force them off. Hold the device sideways. In portrait the game pauses and asks you to rotate it.

| Action                  | Touch                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------- |
| Move                    | Put your left thumb anywhere on the left side. The stick appears under it             |
| Sprint                  | Push the stick forward past its ring until it turns orange                            |
| Look                    | Drag anywhere on the right side                                                       |
| Fire                    | The large round button. Keep your thumb on it and drag to track a target while firing |
| Aim                     | Tap the sight button to toggle, or hold it and release to lower the sight             |
| Jump, crouch            | Up and down chevrons. Crouch toggles                                                  |
| Reload, inspect         | Circular arrow, eye                                                                   |
| Switch weapon           | The tag that names the other weapon                                                   |
| Pause, skip the opening | Top-left bars, the Skip button in the bottom-right                                    |

Looking slows slightly while the view crosses a live drone, so a thumb can settle on a small target. It never pulls the view. **Look sensitivity** in **Settings** scales the swipe speed. The score panel and the Shrike's magazine move to the top of the screen to stay clear of your thumbs.

On touch devices, adaptive quality tops out at 100% render resolution with floor reflections, and the render target is capped at about one million pixels. The Deploy button requests fullscreen and a landscape lock where the browser allows them. iPhone Safari allows neither, so play continues inside the browser UI there. The automated phone test emulates an 844 × 390 touch screen in desktop Chrome. Real phone GPUs haven't been measured yet.

### Display and controls

The gray **FPS** counter in the top-right updates twice a second. The title screen caps rendering at about 30 FPS to reduce GPU usage. The opening and gameplay run at full speed.

Mouse sensitivity defaults to **1.0×**, which matches the previous **0.30×** speed both at the hip and through the sight. Older custom settings are converted to the new scale. **Restore defaults** selects 1.0×.

Hold **Ctrl** with WASD to crouch. The game uses [Chrome’s Keyboard Lock API](https://developer.chrome.com/docs/capabilities/web-apis/keyboard-lock) in fullscreen to capture shortcuts such as Ctrl+W and Ctrl+S. Pausing or finishing releases the keys. If Chrome refuses capture or you leave fullscreen, use **C** or **X** to avoid browser shortcuts. Press **F** in the game to restore fullscreen. The HUD shows **Crouched** above your score when you’re low.

Chrome can release the mouse when you change windows or exit fullscreen. Resume from the pause screen or click the view to recapture. Your preferences and best score stay in Chrome's local storage when available.

The game targets desktop Chrome on Windows with hardware acceleration, WebGL 2 and floating-point color buffers. At 1080p, 120% render resolution draws at 2304 × 1296.

### Adaptive quality

**Adaptive quality** is on by default. It adjusts render resolution and floor reflections to hold at least about 60 FPS, then climbs back when there's headroom. It moves along nine steps, from 120% with reflections down to 50%. Reflections switch off at 100%, before the resolution drops further. While it's on, **Settings** shows the current choice, such as **Auto 120%**. Moving the resolution slider or the reflections checkbox switches to manual, and ticking **Adaptive quality** hands control back.

- **Starting step:** while loading, the game times a few gameplay frames at full quality and starts from the highest step expected to hold 60 FPS. On the GTX 1070 that's the top step.
- **Desktop:** GPU timer queries measure each frame's GPU time. Quality drops when the GPU needs more than about 14 ms per frame. It rises one step at a time, at most every 2.5 seconds, when the next step should still fit in 12 ms. If frames are slow while the GPU is idle, the CPU is the limit, so the picture stays as it is.
- **Phones and machines without GPU timers:** the controller reads frame intervals instead. A one-second window below about 55 FPS steps down. On a high-refresh screen, short intervals show headroom directly. On a 60 Hz screen, vsync hides headroom, so the controller occasionally tries one step higher. If that step drops frames, it returns and waits longer before trying again. If two steps down in a row don't speed up frames, resolution isn't the limit. The controller restores the earlier step and holds it for a minute, then longer each time.
- **Opening:** quality can drop during the opening but only rises in play, so the cinematic never sharpens partway through a shot.

The film and trailer exports set their own resolution and aren't affected. Mouse sensitivity, vertical field of view, walk motion, music, master volume and announcements are adjustable.

## Trailer and gameplay

- [38.5-second gameplay showcase at 1080p](release/Cold%20Start%20-%20Showcase%201080p.mp4) · [4K copy](release/Cold%20Start%20-%20Showcase%204K.mp4)
- [25-second trailer in 4K](release/Cold%20Start%20-%20Trailer%204K.mp4) · [1080p copy](release/Cold%20Start%20-%20Trailer%201080p.mp4)
- [10-second opening in 4K](release/Cold%20Start%20-%20Hook%204K.mp4) · [1080p copy](release/Cold%20Start%20-%20Hook%201080p.mp4) · [48 kHz, 24-bit stereo mix](release/Cold%20Start%20-%20Hook.wav)
- [22-second Shrike run at 1080p](release/Cold%20Start%20-%20Shrike.mp4) · [21.75-second Kestrel run at 1080p](release/Cold%20Start%20-%20Gameplay.mp4)
- [P-12 Shrike in 4K](release/Stills/22%20-%20P-12%20Shrike%204K.png) · [Iron sights in 4K](release/Stills/23%20-%20Sight%20picture%204K.png) · [All stills](release/Stills)

The movies use 60 fps H.264 video and stereo AAC audio. The opening is 600 frames. For the film export, the renderer samples the scene eight times per frame to accumulate subpixel detail and motion blur.

The showcase opens on the drone and follows the breach straight into a single run through all three waves. Both the Kestrel and the Shrike get a full inspection, a sprint, aimed shots, hip fire and a reload. The Shrike also runs dry for a slide-lock reload before the final shot. The gameplay export uses six samples per frame and the in-game sound mix, with the room ambience carried across the handoff.

The trailer continues directly from the opening through one uninterrupted 12.5-second run. Its HUD fades in after the inspection. A dedicated score accompanies the game sounds, and the final 2.5 seconds show the title. The separate gameplay recordings show complete trials with the regular HUD, in-game mix and results screen. The Shrike run includes the chamber check, sprint, iron sights, hip fire and both reloads. All runs use scripted controls, the actual simulation and real scoring. The movies are frame-by-frame exports. The playable build renders live.

## Visual reference

I used the supplied Black Ops 4 footage to compare [sight alignment](https://youtu.be/UeLyjrROL4w?t=779), [framing at rest](https://youtu.be/UeLyjrROL4w?t=804) and [the transition out of a sprint](https://youtu.be/UeLyjrROL4w?t=820). The Kestrel sits low on the right, sweeps inward during a sprint and settles on the centerline when aiming. Its wider glass keeps the small moving cores visible. White and orange markings, hard skylight and dark equipment help separate the silhouettes. The hangar, equipment, drones, graphics and action are original. This is a single-room visual and movement study.

## Build from source

The generated models, textures and compressed audio are committed under `public/`. Only Node.js and npm are needed for development and packaging. Tested with Node.js 26 on Windows.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the loopback address Vite prints. For a release, run `npm.cmd run build`. This creates the offline file in `release/` and a site in `dist/`, also packaged as [Cold Start - Web.zip](release/Cold%20Start%20-%20Web.zip). Serve the contents of `dist/` over HTTP with `index.html` at the root, or test it with `npm.cmd run preview`. Both versions include third-party notices. Build outputs, media, test captures and the local Python environment are ignored by Git.

### Deploy to Cloudflare Workers

The `call-of-astra` Worker serves only the static files in `dist/`. For a Git-connected deployment, connect this repository in Workers Builds, select `main` as the production branch, and use the repository root. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.

For a local deployment after `npm ci`, run `npx wrangler login` once and then `npm run deploy` to rebuild and publish. To check the configuration without publishing, run `npm run deploy -- --dry-run`.

### Checks

- `npm.cmd run verify` runs the motion and scoring tests, builds the game and launches isolated Chrome sessions for a full trial, stress tests, and checks of both production versions. The offline test blocks network requests.
- `npm.cmd run check:opening` samples the camera path at 120 Hz, checks the handoff and nine skips, and tests movement and shots around the threshold.
- `npm.cmd run profile` measures batched render throughput on the local GPU, including forced readback. The report in `.work/renderer.json` excludes monitor presentation timing.
- `npm.cmd run playtest -- --pictures` saves review frames in `.work/`.
- `npm.cmd run check:pistol -- --pictures` uses Chrome mouse and keyboard events to switch weapons, check sight alignment, fire out of a sprint, interrupt a reload, empty a magazine and complete a pistol-only trial.
- `npm.cmd run check:media` checks the exported video frames, cuts, duration and audio. Run `npm.cmd run check:playback` separately to play the files in headless Chrome and log the browser's dropped-frame counts in `.work/playback.json`.
- Append `-- --showcase-only` to either media check to test just the two showcase files. The focused playback report is in `.work/showcase-playback.json`.

The browser checks use the installed Chrome, disposable profiles and muted system output for the test browser. They leave the desktop sound level alone.

### Optional asset and film tools

The following steps regenerate local assets and exports. They are unnecessary for playing or building from the committed assets. Use Windows PowerShell, Python 3.12 and uv, with the working directory at the repository root.

```powershell
uv venv --python 3.12 .venv
uv pip install --python .venv/Scripts/python.exe -r tools/requirements.txt
npm.cmd run art
& .\tools\voices.ps1
npm.cmd run sound
npm.cmd run build
npm.cmd run film
npm.cmd run showcase
npm.cmd run reel
npm.cmd run shrike
npm.cmd run trailer
npm.cmd run stills -- --clean
npm.cmd run check:media
```

The art tools construct the geometry, draw stencils and wear maps, and trace 256 samples per shading point with Embree. The smoke generator bakes 64 volumetric frames for the door impact. During the blast the renderer samples the volume against scene depth. The two source images used for the mountain backdrop and concrete came from the built-in Image Generation tool. Their exact prompts are in [Art sources](assets/ART.md).

The sound tools synthesize the score, impacts, movement, motors and ambience. The three PA phrases use Microsoft Zira Desktop through Windows Speech. The film tools use installed Chrome and the FFmpeg binary from `imageio-ffmpeg` or the `FFMPEG` environment variable. The opening export uses `.work/intro.wav` when available and can fall back to the shipped Ogg. Generating the sound first also makes the separate lossless WAV available. The trailer and showcase require the 4K opening. Run the movie exports before extracting stills.

The renderer uses Three.js and three-mesh-bvh. Teko, Barlow Condensed and IBM Plex Mono ship locally through Fontsource. The combined licenses are in `dist/THIRD_PARTY.txt` and embedded in the offline HTML.

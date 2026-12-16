# Ring AR

## Run locally
From this folder (the one containing `shared/` and `water/`):
    py -m http.server 8000
Open http://localhost:8000/water/  (camera on a phone needs HTTPS, e.g. a cloudflared tunnel or GitHub Pages)

## Hub page (one QR for all rings)
`index.html` at the root scans for any of the 4 rings and redirects to `/water/`, `/fire/`, `/earth/` or `/air/`.
1. Open /tools/compile.html, select the 4 target images at once (name them 1-water, 2-fire, 3-earth, 4-air).
2. Save the result as `targets.mind` in the project root.
The order is defined in `shared/js/hub.js` (ELEMENTS).

## Scan target for a single ring (optional)
1. Open /tools/compile.html (via the local server), choose the ring's target image, click Compile.
2. Save the downloaded `target.mind` into that ring's folder (e.g. `water/target.mind`).
If `target.mind` is missing the scan is skipped and the experience opens directly.
Dev shortcut: add `?noscan` to the URL to skip the scan.

## Music
Optional: add `water/assets/music.mp3` (looped).

## How it works
The scanner (shared/js/scanner.js, MindAR) looks for the target once, then stops.
It calls `window.startExperience()`, which shows the story. The camera stays on as a blurred background.

# Camera Text Scanner

A single-page web app for iPhone and iPad (Safari) that watches the camera and answers maths questions hands-free using Gemini.

## How it works

- Tap the camera area once: the camera and read-aloud start. **Nothing is sent until you press the button** (earphone play/pause, AirPods stem, or Ask now).
- Gemini (Flash-Lite, thinking off) only **reads** the question and returns it as a calculator expression; the answer is worked out **exactly on the device** (`solver.js`, math.js) and shown and read aloud as just the number (fractions as fractions, e.g. 7/6).
- Handles arithmetic, percentages (`40% of 580`), fractions, decimals and one-unknown equations (`3x + 4 = 19`, quadratics) exactly on the device.
- **Any other question** (card games like higher or lower, probability, odds, expected value, Kelly bet sizing, logic, multiple choice) is passed to a stronger Gemini Flash model that thinks it through and returns only the short final answer (~3–6 s). This can be switched off for speed.
- **Free-tier limits**: each Gemini model allows about 15 requests a minute. The app keeps under that, and when one model is used up it switches straight to the next available model (each has its own allowance) instead of waiting.
- **Earphones**: play/pause (middle button on wired earphones, or squeeze an AirPods stem) asks Gemini immediately.
- Full camera picture (no cropping), iPad layout, and a watchdog that restarts the camera if it freezes or goes black.

## Setup

1. Get a free API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Open the app, paste the key, tap **Save & test** — it should say "key works ✓".
3. Tap the camera area to start.

The key is stored only in your browser and sent only to Google.

## Hosting

Camera access needs HTTPS. Use GitHub Pages (Settings → Pages → deploy from `main`) or any HTTPS host.

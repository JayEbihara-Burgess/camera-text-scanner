# Camera Text Scanner

A single-page web app for iPhone and iPad (Safari) that watches the camera and answers maths questions hands-free using Gemini.

## How it works

- Tap the camera area once: the camera and read-aloud start. **Nothing is sent until you press the button** (earphone play/pause, AirPods stem, or Ask now).
- Each press sends the picture to **two models at once**:
  - **Flash-Lite** (no thinking) reads it. If it's a plain calculation (arithmetic, percentages, fractions, decimals, one-unknown equations), the answer is worked out **exactly on the device** in about a second and the other request is cancelled.
  - **Gemini Flash** (thinking level Low / Medium / High, default Medium) answers everything else — Higher or Lower, the Trading Game, odds, bet sizing — following the **Rules & strategy** box, which is sent with every request and can be edited on the device.
- Answers are shown and read aloud as just the answer ("89", "7/6", "Lower 50%", "Buy 5").
- The games model defaults to the long-established `gemini-2.5-flash` (newest models are the busiest) and can be changed in a dropdown. If a model is overloaded it retries once, then moves to the next Flash model.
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

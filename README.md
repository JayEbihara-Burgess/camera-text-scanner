# Camera Text Scanner

A single-page web app for iPhone and iPad (Safari) that watches the camera and answers maths questions hands-free using Gemini.

## How it works

- Tap the camera area once: the camera and read-aloud start. **Nothing is sent until you press the button** (earphone play/pause, AirPods stem, or Ask now).
- Each press sends **one** small picture to **Gemini Flash-Lite** (thinking off by default, for speed) together with the **Rules & strategy** box (editable on the device).
  - Plain calculations (arithmetic, percentages, fractions, decimals, one-unknown equations) are worked out **exactly on the device** from Gemini's reading.
  - **Trading Game P&L, Trading Game quotes/trades and Higher or Lower** are also read into numbers (cards, trades, prices, settle value, turned cards) and worked out **exactly on the device** following the rules: P&L flips each bot trade for the market maker; fair value = face-up total + 8 per hidden card (12 / 4.5 after market events); quotes are centred on fair value at the minimum spread; taker trades need an edge of 2+ (size 5, or 10 at 4+); Higher or Lower counts exactly what's left and stakes (bigger − smaller) / (higher + lower), rounded down, with target-mode adjustments.
  - Anything else uses Gemini's answer, following the rules.
- Answers are shown and read aloud as just the answer ("89", "7/6", "Lower 33%", "Buy 5").
- If a model is overloaded it retries once, then moves to the next model (Flash models are used only as a backup).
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

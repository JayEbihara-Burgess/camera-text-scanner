# Camera Text Scanner

A single-page web app for iPhone and iPad (Safari) that watches the camera and answers maths questions hands-free using Gemini.

## How it works

- Tap the camera area once: the camera and read-aloud start. **Nothing is sent until you press the button** (earphone play/pause, AirPods stem, or Ask now).
- Each press sends one small picture to **two models at once**:
  - **Gemini Flash-Lite** (fast) — mental maths and Higher or Lower. If it reads one of those, the answer is worked out exactly on the device in about a second and the other request is cancelled.
  - **Gemini Flash** (`gemini-2.5-flash` first, low thinking) — reads Trading Game screens (and anything Flash-Lite can't make out): cards, who is "You" and who is the market maker, bid/ask, trades, settlement value.
  - Calculations, Trading Game P&L, quotes/trades and Higher or Lower are worked out **exactly on the device** following the rules (fair value uses the exact average of the cards left in the 52-card deck; P&L uses the results printed on screen when shown). Anything else uses Gemini's answer, following the **Rules & strategy** box.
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

# Practice Answers

A small web app for iPad/iPhone (Safari) to check answers in practice games: **mental maths** and **Higher or Lower**.

**One press = one photo = one answer.** Press play/pause on your earphones (or **Ask**), the camera takes one photo of the screen, Gemini Flash-Lite reads the question, and the answer is worked out on the device and read aloud.

## How answers are worked out

Gemini only *reads* the question. The maths is done in `game.js`:

- **Mental maths**: exact — arithmetic, percentages (`40% of 580`), fractions (kept as fractions, e.g. `7/6`), decimals, one-unknown equations.
- **Higher or Lower**: exact count of cards left above and below the showing card (13-card or full deck, using the "Turned so far" row); stake = (bigger − smaller) ÷ (higher + lower), rounded down; target mode: ×1.5 when behind, "to target" when close, stand aside once reached.

Every answer shows its working, and **What Gemini read** shows what was read from the photo.

## Tests

```
npm i mathjs
node tests.js
```

## Setup

1. Free API key: [aistudio.google.com/apikey](https://aistudio.google.com/apikey). Paste it and tap **Save & test**.
2. Tap the camera area to start. Keep **Read answers aloud** on.
3. Press play/pause (wired earphones' middle button, or squeeze an AirPods stem) for each question.

The page checks `version.json` and switches to the newest version automatically. The key is stored only in your browser and sent only to Google.

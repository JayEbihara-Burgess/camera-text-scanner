# Practice Answers

A small web app for iPad/iPhone (Safari) to check answers in practice games: the Trading Game, Higher or Lower, and mental maths.

**One press = one photo = one answer.** Press play/pause on your earphones (or **Ask**), the camera takes one photo of the screen, Gemini Flash-Lite copies the screen's text and card values, and the answer is worked out on the device and read aloud.

## How answers are worked out

Gemini only *reads* the screen. The maths is done in `game.js`, with fixed rules:

- **Trading Game P&L**
  - Uses the results printed on screen when shown ("netting you +8", "(you lost 10)").
  - Otherwise: settlement from "the market settles at …", or the **total of the cards** when every card is face up and no settle value is printed.
  - As market maker each bot trade is flipped to your side; unpriced bot trades are at your quote (bots buy at your ask, sell at your bid).
- **Trading Game decisions**: fair value = face-up total + hidden cards × the exact average of the cards left in the 52-card deck. Taker: buy/sell with an edge of 2+ (5 units, or 10 at 4+; shorts capped at 5 when 3+ cards are hidden), otherwise skip. Market maker: a quote that contains fair value, centred at the minimum spread. Your role comes from which player is marked **You** and which is the **Market Maker**.
- **Higher or Lower**: exact count of cards left above and below; stake = (bigger − smaller) ÷ (higher + lower), rounded down.
- **Mental maths**: exact (fractions stay fractions, percentages handled).

Every answer shows its working, and **What Gemini read** shows exactly what was read from the photo.

## Tests

```
npm i mathjs
node tests.js
```

27 cases taken from real practice screens.

## Setup

1. Free API key: [aistudio.google.com/apikey](https://aistudio.google.com/apikey). Paste it and tap **Save & test**.
2. Tap the camera area to start. Keep **Read answers aloud** on.
3. Press play/pause (wired earphones' middle button, or squeeze an AirPods stem) for each question.

The page checks `version.json` and switches to the newest version automatically. The key is stored only in your browser and sent only to Google.

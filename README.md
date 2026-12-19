# Practice Answers

A small web app for iPad/iPhone (Safari) to check answers in practice games: the **Trading Game**, **Higher or Lower** and **mental maths**.

**One press = one photo = one answer.** Press play/pause on your earphones (or **Ask**), the camera takes one photo of the screen, Gemini Flash-Lite reads the question, and the answer is worked out on the device and read aloud.

## How answers are worked out

Gemini only *reads* the question. The maths is done in `game.js`:

- **Trading Game** (cards 2–10, J=11, Q=12, K=13, A=14; 3, 5 or more cards; S = sum of all of them):
  - FV = face-up total + 8 per face-down card (market events: "only 7 or less" → 4.5 each, "only 10 or higher" → 12 each; black/red/even/odd stay 8).
  - Bot is market maker: buy if Ask ≤ FV − 2, sell if Bid ≥ FV + 2, otherwise skip; 5 units for an edge of 2–3, 10 for 4+; risk check against the budget (worst case = face-up + 14 per face-down card), sizing down if needed.
  - You are market maker: Bid = FV − 1, Ask = FV + 1.
  - P&L: bought → units × (S − price); sold → units × (price − S); one signed whole number. Press while all the cards are face up (they show for about 5 seconds); the app remembers S for that round so a press after they flip back still works. If it never saw all the cards it says so — it never guesses.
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

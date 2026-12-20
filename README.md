# Practice Answers

A small web app for iPad/iPhone (Safari) to check answers in practice games: the **Trading Game**, **Higher or Lower** and **mental maths**.

**One press = one photo = one answer.** Press play/pause on your earphones (or **Ask**), the camera takes one photo of the screen, Gemini Flash-Lite reads the question, and the answer is worked out on the device and read aloud.

## How answers are worked out

Gemini only *reads* the question. The maths is done in `game.js`:

- **Trading Game** (cards 2–10, J=11, Q=12, K=13, A=14; 3, 5 or more cards; S = sum of all of them):
  - FV = face-up total + 8 per face-down card (market events: "only 7 or less" → 4.5 each, "only 10 or higher" → 12 each; "Card X is worth Y" → that rank counts as Y and hidden cards average (104 − X + Y) ÷ 13; black/red/even/odd stay 8). U ≈ 4 / 5 / 6–7 for 1 / 2 / 3 hidden.
  - Bot is market maker: trade the side with the edge, sized by hidden cards — 1 hidden: skip under 2, 5–10 units for 2–3, 15–20 for 4–7, max at 8+; 2 hidden: skip under 3, 5–10 for 3–4, 15–20 for 5–9, max at 10+; 3+ hidden: skip under 3, 5–10 for 3–6, 15–20 for 7–12, max at 13+. 0 hidden (or no possible loss) → max. Every size is capped so the worst-case loss is at most half the budget (buy: ask − (face-up + 2 per hidden); sell: (face-up + 14 per hidden) − bid).
  - You are market maker: centred on FV; 0 hidden → S at S + 1; any card hidden → the widest spread the game allows (read from the screen, otherwise 6 — TraderMath's default).
  - P&L: bought → units × (S − price); sold → units × (price − S); one signed whole number. Press while all the cards are face up (they show for about 5 seconds); the app remembers S for that round so a press after they flip back still works. If it never saw all the cards it says so — it never guesses.
- **Mental maths**: exact — arithmetic, percentages (`40% of 580`), fractions (kept as fractions, e.g. `7/6`), decimals, one-unknown equations.
- **Higher or Lower**: exact count of cards left above and below the showing card (13-card or full deck). Uses the screen's own "Higher N · Lower N" counts when shown, otherwise every card either of the two readings saw in the "Turned so far" row, and says "Press again" if that disagrees with a card count on screen.
  - **Grow mode:** stake = (bigger − smaller) ÷ (higher + lower), rounded down (Kelly).
  - **Target mode, 13 cards:** the stake with the **highest chance of reaching the target**, worked out exactly on the phone over every order the remaining cards can come in (with 13 different ranks only the order matters, so it's about 90 positions). Says "No bet" once the target is safe without betting, "100%" on a certain card, "Stand aside" once reached, and falls back to the Kelly stake if the target can no longer be reached. It reads your capital and the target (e.g. 12×) from the screen. On the user's 12× game it gives 27%, 4%, 49%, 37%, then no bet, against the game's own best stakes of 29%, 1%, 50%, 39%, then no bet.
  - **Target mode, 52 cards:** scored on log capital capped at the target, so Kelly, but never more than a win needs to reach the target (rounded up); Stand aside once reached.
  - **Grow mode** is scored by g(f) = (W·ln(1+f) + L·ln(1−f)) / N; ties count in N but do not change the best stake, so Kelly (W−L)/(W+L) is exact.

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

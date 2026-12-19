// Run with: npm i mathjs && node tests.js
// Every case is a screen from a real practice game, as Gemini would read it, with the correct answer.
globalThis.math = require('mathjs');
const { solveScreen } = require('./game.js');

const cases = [
  // ---- Trading Game: P&L ----
  ['Maker, results printed (you made)', '+24', { game: 'trading', cards: [2, 4, 5], hidden: 0,
    text: 'All cards revealed: the market settles at 11.\nYour quote 13 - 15 (spread: 2)\nPlayer 2 bought 3 units at 15 (you made 12)\nPlayer 4 bought 3 units at 15 (you made 12)' }],
  ['Maker, results printed (you lost)', '-30', { game: 'trading', cards: [10, 11, 2], hidden: 0,
    text: 'All cards revealed: the market settles at 23.\nYour quote 17 - 18 (spread: 1)\nPlayer 1 bought 2 units at 18 (you lost 10)\nPlayer 2 bought 2 units at 18 (you lost 10)\nPlayer 4 bought 2 units at 18 (you lost 10)' }],
  ['Maker, netting you (summary wording)', '+9', { game: 'trading',
    text: 'You were the market maker and quoted 27 at 28. The actual realization was 33 (fair value 27.8).\nPlayer 1 bought 2 units, netting you -10.\nPlayer 2 sold 4 units, netting you +24.\nPlayer 3 bought 1 unit, netting you -5.' }],
  ['Maker, netting you, small', '-8', { game: 'trading',
    text: 'You were the market maker and quoted 23 at 24. The actual realization was 22 (fair value 23).\nPlayer 1 sold 5 units, netting you -5.\nPlayer 2 sold 3 units, netting you -3.' }],
  ['Maker, netting you, mixed', '+7', { game: 'trading',
    text: 'You were the market maker and quoted 18 at 19. The actual realization was 15.\nPlayer 1 bought 2 units, netting you +8.\nPlayer 2 bought 2 units, netting you +8.\nPlayer 3 sold 3 units, netting you -9.' }],
  ['Maker, no results, no prices, quote shown', '+9', { game: 'trading',
    text: 'All cards revealed: the market settles at 33. You were the market maker and quoted 27 at 28. Player 1 bought 2 units. Player 2 sold 4 units. Player 3 bought 1 unit.' }],
  ['Maker, settle not printed (= card total)', '+24', { game: 'trading', cards: [4, 9, 14], hidden: 0,
    text: 'You are the market maker. Your quote 29 - 30\nPlayer 2 bought 3 units\nPlayer 4 bought 5 units\nReport your P&L' }],
  ['Taker, settle printed', '-10', { game: 'trading', text: 'All cards revealed: the market settles at 24.\nMarket 23 at 28\nYour trade\nYou sold 10 at 23' }],
  ['Taker, settle printed 2', '+40', { game: 'trading', text: 'All cards revealed: the market settles at 28.\nMarket 32 at 33 True value 28 Fair value 22\nYour trade\nYou sold 10 at 32' }],
  ['Taker, settle printed 3', '+10', { game: 'trading', text: 'All cards revealed: the market settles at 32.\nMarket 33 at 38\nYou sold 10 at 33' }],
  ['Taker, settle = card total', '+110', { game: 'trading', cards: [4, 14, 10], hidden: 0, text: 'All cards revealed\nYour trade: You sold 10 at 39\nReport your P&L' }],
  ['Taker, settle = card total, buy', '+120', { game: 'trading', cards: [13, 3, 13], hidden: 0, text: 'Your trade: You bought 10 at 17\nWhat is your profit / loss?' }],
  ['Taker, summary wording', '-10', { game: 'trading', text: 'Player 2 quoted 21 at 25. The actual realization was 23 (fair value 18.2).\nYou sold 5 at 21.' }],
  ['No trade', '0', { game: 'trading', text: 'All cards revealed: the market settles at 36.\nMarket 30 at 36 True value 36 Fair value 29.8\nYour trade No trade' }],
  ['P&L asked before the cards are revealed', '≈ +40', { game: 'trading', cards: [8], hidden: 2,
    text: 'Round 1 of 4\nPlayer 1 Bot\nMarket Maker\nBid Ask\n28 31\nPlayer 4 You\nYou sold 10 units at 28.\nWhat was your profit or loss this round?' }],
  // ---- Trading Game: decisions ----
  ['Taker, Player 2 is MM, sell', 'Sell 5', { game: 'trading', cards: [12], hidden: 2,
    text: 'Round 2 of 4\nPlayer 1 Bot Score: 474\nPlayer 2 Bot Market Maker Bid Ask 30 36 Score: 502\nPlayer 3 You Score: 450\nPlayer 4 Bot Score: 504\nTrading phase: You can buy, sell, or skip.' }],
  ['Taker, skip', 'Skip', { game: 'trading', cards: [14], hidden: 2, text: 'Player 4 Bot Market Maker Bid Ask 30 36\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.' }],
  ['Taker, buy 10', 'Buy 10', { game: 'trading', cards: [13], hidden: 2, text: 'Player 1 Bot Market Maker Bid Ask 15 17\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.' }],
  ['Taker, sell 10', 'Sell 10', { game: 'trading', cards: [6], hidden: 2, text: 'Player 3 Bot Market Maker Bid Ask 33 38\nPlayer 4 You\nTrading phase: You can buy, sell, or skip.' }],
  ['Maker quote, fair value 18.2, spread 1', '18 at 19', { game: 'trading', cards: [2], hidden: 2, text: 'Player 3 You Market Maker\nSet your bid and ask. Minimum spread: 1' }],
  ['Maker quote, fair value 14.2, spread 2', '13 at 15', { game: 'trading', cards: [2, 4], hidden: 1, text: 'Player 3 You Market Maker\nEnter your bid and ask. Minimum spread: 2' }],
  ['TraderMath: taker, P1 is MM 25/27 (skip)', 'Skip', { game: 'trading', cards: [2, 13], hidden: 1, bid: 25, ask: 27, youAreMaker: false,
    text: 'Round 1\nPlayer 1 Bot\nMarket Maker\nBid Ask\n25 27\nScore: 500\nPlayer 2 Bot\nScore: 500\nPlayer 3 You\nScore: 500\nPlayer 4 Bot\nScore: 500\nTrading phase: You can buy, sell, or skip.\nOrder amount 1 5 10 Custom\nBuy Sell Skip' }],
  ['…same, jumbled text, no "trading phase"', 'Skip', { game: 'trading', cards: [2, 13], hidden: 1, bid: 25, ask: 27, youAreMaker: false,
    text: 'Round 1 Player 1 Bot Player 2 Bot Player 3 You Player 4 Bot Market Maker Bid Ask Score: 500 25 27 Score: 500' }],
  ['…same, bid/ask only in Gemini fields', 'Skip', { game: 'trading', cards: [2, 13], hidden: 1, bid: 25, ask: 27, youAreMaker: false,
    text: 'Round 1\nPlayer 3 You\nBudget: 500' }],
  ['…taker but bid/ask not read: no guess', 'Press again', { game: 'trading', cards: [2, 13], hidden: 1,
    text: 'Round 1\nPlayer 3 You\nBuy Sell Skip' }],
  ['…I really am the MM (Gemini field only)', '23 at 24', { game: 'trading', cards: [2, 13], hidden: 1, youAreMaker: true,
    text: 'Round 2 Player 3 You Budget: 500' }],
  // ---- Higher or Lower ----
  ['Hi-Lo 9, gone 2 5 J', 'Lower 33%', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11] }],
  ['Hi-Lo 7, left A 4 8 Q K', 'Higher 20%', { game: 'hilo', deck: 13, showing: 7, turned: [2, 3, 5, 6, 9, 10, 11] }],
  ['Hi-Lo first card 7', 'Stand aside', { game: 'hilo', deck: 13, showing: 7, turned: [] }],
  // ---- Mental maths ----
  ['40% of 580', '232', { game: 'calc', expr: '40%*580' }],
  ['712 ÷ 8', '89', { game: 'calc', expr: '712/8' }],
  ['18.3 × 25.5', '466.65', { game: 'calc', expr: '18.3*25.5' }],
  ['1/2 + 2/3', '7/6', { game: 'calc', expr: '(1/2)+(2/3)' }],
];

let pass = 0;
for (const [name, want, out] of cases) {
  const r = solveScreen(JSON.parse(JSON.stringify(out)));
  const got = r ? r.answer : 'null';
  const ok = got === want;
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(42)} want ${want.padEnd(11)} got ${got.padEnd(11)} ${r ? '| ' + r.input : ''}`);
}
console.log(`\n${pass}/${cases.length} passed`);
process.exit(pass === cases.length ? 0 : 1);

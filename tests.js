// Run with: npm i mathjs && node tests.js
// Mental maths and Higher or Lower: what Gemini reads from the screen, and the correct answer.
globalThis.math = require('mathjs');
const { solveScreen } = require('./game.js');

const cases = [
  // ---- Trading Game: P&L (S = sum of the 3 cards) ----
  ['Sold, 3 cards face up', '+110', { game: 'trading', cards: [4, 14, 10], hidden: 0, text: 'You sold 10 units at 39.\nWhat was your profit or loss this round?' }],
  ['Bought, 3 cards face up', '+120', { game: 'trading', cards: [13, 3, 13], hidden: 0, text: 'You bought 10 units at 17.\nWhat was your profit or loss this round?' }],
  ['Sold, loss, 3 cards face up', '-10', { game: 'trading', cards: [3, 8, 13], hidden: 0, text: 'You sold 10 units at 23.\nWhat was your profit or loss this round?' }],
  ['Cards flipped back, S remembered (27)', '+10', { game: 'trading', cards: [8], hidden: 2, rememberedS: 27, text: 'You sold 10 units at 28.\nWhat was your profit or loss this round?' }],
  ['Cards flipped back, nothing remembered', "Didn't see all the cards", { game: 'trading', cards: [8], hidden: 2, text: 'You sold 10 units at 28.\nWhat was your profit or loss this round?' }],
  ['Settle printed', '+40', { game: 'trading', text: 'All cards revealed: the market settles at 28.\nYou sold 10 at 32' }],
  ['Maker, results printed', '+7', { game: 'trading', text: 'You were the market maker and quoted 18 at 19.\nPlayer 1 bought 2 units, netting you +8.\nPlayer 2 bought 2 units, netting you +8.\nPlayer 3 sold 3 units, netting you -9.' }],
  ['Maker, unpriced bot trades, 3 cards up', '+24', { game: 'trading', cards: [4, 9, 14], hidden: 0, text: 'You are the market maker. Your quote 29 - 30\nPlayer 2 bought 3 units\nPlayer 4 bought 5 units\nWhat was your profit or loss this round?' }],
  ['Reveal right after a trade, no question yet', '+25', { game: 'trading', cards: [9, 9, 9], hidden: 0, text: 'Round 2 of 4\nPlayer 1 Bot Market Maker Bid Ask 18 22\nPlayer 4 You\nYou bought 5 units at 22.' }],
  ['Reveal, no trade shown → S', 'S = 27', { game: 'trading', cards: [9, 9, 9], hidden: 0, text: 'Round 2 of 4\nPlayer 1 Bot Market Maker Bid Ask 18 22\nPlayer 4 You' }],
  ['No trade', '0', { game: 'trading', text: 'All cards revealed: the market settles at 36.\nYour trade No trade' }],
  // ---- Trading Game: decisions (FV = face-up + 8 per face-down) ----
  ['Bot MM 30/36, Q up, 2 down → FV 28 (edge 2 < 3)', 'Skip', { game: 'trading', cards: [12], hidden: 2, budget: 500, text: 'Player 2 Bot Market Maker Bid Ask 30 36\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.' }],
  ['Bot MM 30/36, A up → FV 30', 'Skip', { game: 'trading', cards: [14], hidden: 2, text: 'Player 4 Bot Market Maker Bid Ask 30 36\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.' }],
  ['Bot MM 15/17, K up → FV 29 (can\'t lose)', 'Buy max', { game: 'trading', cards: [13], hidden: 2, budget: 500, text: 'Player 1 Bot Market Maker Bid Ask 15 17\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.' }],
  ['Bot MM 33/38, 6 up → FV 22 (edge 11, 2 hidden → max, capped)', 'Sell 250', { game: 'trading', cards: [6], hidden: 2, budget: 500, text: 'Player 3 Bot Market Maker Bid Ask 33 38\nPlayer 4 You\nTrading phase: You can buy, sell, or skip.' }],
  ['TraderMath 25/27, 2 + K up, 1 down → FV 23', 'Sell 5', { game: 'trading', cards: [2, 13], hidden: 1, bid: 25, ask: 27, youAreMaker: false, budget: 500,
    text: 'Round 1 Player 1 Bot Player 2 Bot Player 3 You Player 4 Bot Market Maker Bid Ask Score: 500 25 27 Score: 500' }],
  ['Sell, half-budget cap (budget 100)', 'Sell 4', { game: 'trading', cards: [], hidden: 3, bid: 30, ask: 34, budget: 100, text: 'Player 1 Bot Market Maker Bid Ask 30 34\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.\nBudget: 100' }],
  ['Buy can\'t lose (two Aces up)', 'Buy max', { game: 'trading', cards: [14, 14], hidden: 1, bid: 18, ask: 20, budget: 100, text: 'Player 2 Bot Market Maker Bid Ask 18 20\nPlayer 3 You\nTrading phase: You can buy, sell, or skip.\nBudget: 100' }],
  ['Taker, quote not read → no guess', 'Press again', { game: 'trading', cards: [2, 13], hidden: 1, text: 'Round 1\nPlayer 3 You\nBuy Sell Skip' }],
  ['I am MM, 2 up, 2 down → FV 18, spread 6', '15 at 21', { game: 'trading', cards: [2], hidden: 2, text: 'Player 3 You Market Maker\nSet your bid and ask.' }],
  ['I am MM (Gemini field), 2 + K up, 1 down → FV 23, spread 6', '20 at 26', { game: 'trading', cards: [2, 13], hidden: 1, youAreMaker: true, text: 'Round 2 Player 3 You Budget: 500' }],
  // ---- This game (card positions) ----
  ['R1: all 3 down, 21/23 → skip', 'Skip', { game: 'trading', slots: ['hidden', 'hidden', 'hidden'], bid: 21, ask: 23, youAreMaker: false, text: 'Player 2 You\nTrading phase: You can buy, sell, or skip.' }],
  ['R2: J up, 8 down, 3 up, I am MM → spread 6', '19 at 25', { game: 'trading', slots: ['J', 'hidden', '3'], youAreMaker: true, text: 'Player 2 You Market Maker\nSet your bid and ask.' }],
  ['R2 even if "cards" missed the J', '19 at 25', { game: 'trading', slots: ['J', 'hidden', '3'], cards: [3], hidden: 2, youAreMaker: true, text: 'Set your bid and ask.' }],
  ['R3: 8 up, 2 down, A up, 21/23 → can\'t lose', 'Buy max', { game: 'trading', slots: ['8', 'hidden', 'A'], bid: 21, ask: 23, youAreMaker: false, budget: 502, text: 'Trading phase: You can buy, sell, or skip.' }],
  ['R4: K up, 2 down, 25/27 → edge 2 < 3', 'Skip', { game: 'trading', slots: ['hidden', 'hidden', 'K'], bid: 25, ask: 27, youAreMaker: false, budget: 512, text: 'Trading phase: You can buy, sell, or skip.' }],
  ['R4 P&L at the reveal', '-5', { game: 'trading', slots: ['10', '3', 'K'], text: 'You bought 5 units at 27.\nWhat was your profit or loss this round?' }],
  ['Game 2 R2: J up, 4 + 6 down, 27/29 → skip', 'Skip', { game: 'trading', slots: ['hidden', 'hidden', 'J'], bid: 27, ask: 29, youAreMaker: false, text: 'Trading phase: You can buy, sell, or skip.' }],
  ['Game 2 R4: J + 4 up, 1 down, MM → spread 6', '20 at 26', { game: 'trading', slots: ['J', 'hidden', '4'], youAreMaker: true, text: 'Set your bid and ask.' }],
  // ---- 5-card games with market events ----
  ['5 cards all down, I am MM (the −570 round) → spread 6', '37 at 43', { game: 'trading', slots: ['hidden', 'hidden', 'hidden', 'hidden', 'hidden'], youAreMaker: true,
    text: 'Player 1 You Market Maker\nSet your bid and ask.\nEvent: Only black cards this round.' }],
  ['5 cards, 2 up (9, K), 3 down, I am MM → 43 at 49', '43 at 49', { game: 'trading', slots: ['9', 'hidden', 'K', 'hidden', 'hidden'], youAreMaker: true, text: 'Set your bid and ask.' }],
  ['5 cards, event 7 or less, 4 down, 1 up (5) → FV 23', '20 at 26', { game: 'trading', slots: ['5', 'hidden', 'hidden', 'hidden', 'hidden'], youAreMaker: true,
    text: 'Set your bid and ask.\nEvent: Only cards worth 7 or less this round.' }],
  ['5 cards, bot MM 37/39, 2 up (7, 9) 3 down → FV 40 → skip', 'Skip', { game: 'trading', slots: ['7', 'hidden', '9', 'hidden', 'hidden'], bid: 37, ask: 39, youAreMaker: false,
    text: 'Trading phase: You can buy, sell, or skip.\nEvent: Only black cards this round.' }],
  ['5 cards, bot MM 30/32, all down → edge 8 → 15, capped', 'Buy 11', { game: 'trading', slots: ['hidden', 'hidden', 'hidden', 'hidden', 'hidden'], bid: 30, ask: 32, youAreMaker: false, budget: 500,
    text: 'Trading phase: You can buy, sell, or skip.' }],
  ['5-card P&L at the reveal', '+50', { game: 'trading', slots: ['10', '4', '9', 'K', 'A'], text: 'You sold 10 units at 55.\nWhat was your profit or loss this round?' }],
  ['5-card P&L, one card still down', "Didn't see all the cards", { game: 'trading', slots: ['10', '4', 'hidden', 'K', 'A'], text: 'You sold 10 units at 55.\nWhat was your profit or loss this round?' }],
  // ---- Strategy table ----
  ['1 hidden, edge 2 → 5', 'Buy 5', { game: 'trading', slots: ['8', '9', 'hidden'], bid: 21, ask: 23, youAreMaker: false, text: 'Trading phase' }],
  ['1 hidden, edge 3 → 10', 'Buy 10', { game: 'trading', slots: ['8', '9', 'hidden'], bid: 20, ask: 22, youAreMaker: false, text: 'Trading phase' }],
  ['1 hidden, edge 5 → 15', 'Sell 15', { game: 'trading', slots: ['8', '9', 'hidden'], bid: 30, ask: 32, youAreMaker: false, text: 'Trading phase' }],
  ['1 hidden, edge 6 → can\'t lose → max', 'Sell max', { game: 'trading', slots: ['8', '9', 'hidden'], bid: 31, ask: 33, youAreMaker: false, text: 'Trading phase' }],
  ['1 hidden, edge 1 → skip', 'Skip', { game: 'trading', slots: ['8', '9', 'hidden'], bid: 26, ask: 28, youAreMaker: false, text: 'Trading phase' }],
  ['2 hidden, edge 4 → 10', 'Buy 10', { game: 'trading', slots: ['9', 'hidden', 'hidden'], bid: 19, ask: 21, youAreMaker: false, text: 'Trading phase' }],
  ['3 hidden, edge 3 → 5', 'Sell 5', { game: 'trading', slots: ['hidden', 'hidden', 'hidden'], bid: 27, ask: 29, youAreMaker: false, text: 'Trading phase' }],
  ['0 hidden, any edge → max', 'Sell max', { game: 'trading', slots: ['9', '9', '9'], bid: 28, ask: 30, youAreMaker: false, text: 'Trading phase: You can buy, sell, or skip.' }],
  ['0 hidden, I am MM → S at S+1', '27 at 28', { game: 'trading', slots: ['9', '9', '9'], youAreMaker: true, text: 'Set your bid and ask.' }],
  // ---- "Card X is worth Y" events ----
  ['R7: 9 worth −10, 9 3 5 4 up, 1 down, I am MM → 5 at 11', '5 at 11', { game: 'trading', slots: ['9', '3', '5', '4', 'hidden'], youAreMaker: true,
    text: 'Player 3 You Market Maker\nSet your bid and ask.\nEvent: Card 9 is worth -10 this round.' }],
  ['R7 P&L at the reveal: S = −10+3+5+4+12 = 14 (sold 10 at 27)', '+130', { game: 'trading', slots: ['9', '3', '5', '4', 'Q'],
    text: 'You sold 10 units at 27.\nWhat was your profit or loss this round?\nEvent: Card 9 is worth -10 this round.' }],
  ['Ace worth 30, bot MM 20/22, A up, 2 down → FV ≈ 46 → buy max (capped)', 'Buy max', { game: 'trading', slots: ['A', 'hidden', 'hidden'], bid: 20, ask: 22, youAreMaker: false,
    text: 'Trading phase: You can buy, sell, or skip.\nEvent: Card A is worth 30 this round.' }],
  ['King worth 0, K + 5 up, 1 down → FV 12, ask 11 → edge 1', 'Skip', { game: 'trading', slots: ['K', '5', 'hidden'], bid: 9, ask: 11, youAreMaker: false,
    text: 'Trading phase: You can buy, sell, or skip.\nEvent: Card King is worth 0 this round.' }],
  ['Q worth 25, 4 cards all down, I am MM → FV 36 → 33 at 39', '33 at 39', { game: 'trading', slots: ['hidden', 'hidden', 'hidden', 'hidden'], youAreMaker: true,
    text: 'Player 4 You Market Maker\nSet your bid and ask.\nEvent: Card Q is worth 25 this round.' }],
  ['Spread limit read from screen (1–6)', '15 at 21', { game: 'trading', slots: ['2', 'hidden', 'hidden'], youAreMaker: true, text: 'Set your bid and ask. Spread must be between 1 and 6.' }],
  ['Spread limit read from screen (max 3)', '16 at 19', { game: 'trading', slots: ['2', 'hidden', 'hidden'], youAreMaker: true, text: 'Set your bid and ask. Maximum spread: 3' }],
  // ---- Higher or Lower ----
  ['Hi-Lo 9, gone 2 5 J', 'Lower 33%', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11] }],
  ['Hi-Lo 7, left A 4 8 Q K', 'Higher 20%', { game: 'hilo', deck: 13, showing: 7, turned: [2, 3, 5, 6, 9, 10, 11] }],
  ['Hi-Lo first card 7', 'Stand aside', { game: 'hilo', deck: 13, showing: 7, turned: [] }],
  ['Hi-Lo first card 6', 'Higher 16%', { game: 'hilo', deck: 13, showing: 6, turned: [] }],
  ['Hi-Lo first card K', 'Lower 100%', { game: 'hilo', deck: 13, showing: 13, turned: [] }],
  ['Hi-Lo full deck, first 9', 'Lower 33%', { game: 'hilo', deck: 52, showing: 9, turned: [] }],
  ['Hi-Lo target, capital not read → Kelly', 'Lower 33%', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11], mode: 'target', targetStatus: 'behind' }],
  ['Hi-Lo target, reached', 'Stand aside', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11], mode: 'target', targetStatus: 'reached' }],
  // grow mode: Kelly from the user's 20.2× game (cards 4,A,2,9,J,Q,6,K,3,8,7,10,5)
  ['Hi-Lo grow bet 4', 'Lower 11%', { game: 'hilo', deck: 13, showing: 9, turned: [4, 1, 2], mode: 'grow' }],
  ['Hi-Lo grow bet 7', 'Higher 33%', { game: 'hilo', deck: 13, showing: 6, turned: [4, 1, 2, 9, 11, 12], mode: 'grow' }],
  ['Hi-Lo grow bet 9', 'Higher 100%', { game: 'hilo', deck: 13, showing: 3, turned: [4, 1, 2, 9, 11, 12, 6, 13], mode: 'grow' }],
  ['Hi-Lo grow bet 11', 'Stand aside', { game: 'hilo', deck: 13, showing: 7, turned: [4, 1, 2, 9, 11, 12, 6, 13, 3, 8], mode: 'grow' }],
  ['Hi-Lo grow bet 12', 'Lower 100%', { game: 'hilo', deck: 13, showing: 10, turned: [4, 1, 2, 9, 11, 12, 6, 13, 3, 8, 7], mode: 'grow' }],
  ['Hi-Lo missed card, screen counts win', 'Higher 33%', { game: 'hilo', deck: 13, showing: 6, turned: [4, 1, 9, 11, 12], higherLeft: 4, lowerLeft: 2, mode: 'grow' }],
  ['Hi-Lo missed card, count mismatch', 'Press again', { game: 'hilo', deck: 13, showing: 6, turned: [4, 1, 9, 11, 12], cardsLeft: 6, mode: 'grow' }],
  // full deck, target: Kelly capped so a win lands on the target
  ['Hi-Lo 52 target, far from target → Kelly', 'Lower 33%', { game: 'hilo', deck: 52, showing: 9, turned: [], mode: 'target', capital: 1000, target: 12 }],
  ['Hi-Lo 52 target, close → just enough', 'Lower 20%', { game: 'hilo', deck: 52, showing: 9, turned: [], mode: 'target', capital: 10000, target: 12 }],
  ['Hi-Lo 52 target, reached', 'Stand aside', { game: 'hilo', deck: 52, showing: 9, turned: [], mode: 'target', capital: 12000, target: 12 }],
  ['Hi-Lo 52 grow, ties ignored', 'Lower 33%', { game: 'hilo', deck: 52, showing: 9, turned: [], mode: 'grow' }],
  // target mode, 13 cards, from the user's 12× game (the game's own best stakes: 29%, 1%, 50%, 39%, 15%, no bet, no bet)
  ['Hi-Lo 12× target, bet 1', 'Higher 27%', { game: 'hilo', deck: 13, showing: 4, turned: [], mode: 'target', capital: 1000, start: 1000, target: 12 }],
  ['Hi-Lo 12× target, bet 2', 'Higher 4%', { game: 'hilo', deck: 13, showing: 7, turned: [4], mode: 'target', capital: '$1,500', target: '12×' }],
  ['Hi-Lo 12× target, bet 3', 'Higher 49%', { game: 'hilo', deck: 13, showing: 2, turned: [4, 7], mode: 'target', capitalX: 1.365, target: 12 }],
  ['Hi-Lo 12× target, bet 4', 'Higher 37%', { game: 'hilo', deck: 13, showing: 3, turned: [4, 7, 2], mode: 'target', capital: 2457, target: 12 }],
  ['Hi-Lo 12× target, bet 6 safe', 'No bet', { game: 'hilo', deck: 13, showing: 6, turned: [4, 7, 2, 3, 12], mode: 'target', capital: 7611, target: 12 }],
  ['Hi-Lo 12× target, reached', 'Stand aside', { game: 'hilo', deck: 13, showing: 6, turned: [4, 7, 2, 3, 12], mode: 'target', capital: 12500, target: 12 }],
  ['Hi-Lo target, certain higher', 'Higher 100%', { game: 'hilo', deck: 13, showing: 10, turned: [1, 2, 3, 4, 5, 6, 7, 8, 9], mode: 'target', capital: 1000, target: 12 }],
  ['Hi-Lo target, 4 left, still reachable', 'Higher 59%', { game: 'hilo', deck: 13, showing: 4, turned: [1, 2, 5, 6, 7, 8, 9, 10], mode: 'target', capital: 1000, target: 12 }],
  ['Hi-Lo target out of reach (3 left, max 8×)', 'Higher 33%', { game: 'hilo', deck: 13, showing: 4, turned: [2, 3, 7, 8, 9, 10, 11, 12, 13], mode: 'target', capital: 1000, target: 12 }],
  // ---- Mental maths ----
  ['40% of 580', '232', { game: 'calc', expr: '40%*580' }],
  ['712 ÷ 8', '89', { game: 'calc', expr: '712/8' }],
  ['18.3 × 25.5', '466.65', { game: 'calc', expr: '18.3*25.5' }],
  ['1/2 + 2/3', '7/6', { game: 'calc', expr: '(1/2)+(2/3)' }],
  ['3/4 - 1/6', '7/12', { game: 'calc', expr: '(3/4)-(1/6)' }],
  ['3x + 4 = 19', '5', { game: 'calc', expr: '3*x+4=19' }],
  ['5 - 12', '-7', { game: 'calc', expr: '5-12' }],
  ['no question', 'null', { game: 'none' }],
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

// Run with: npm i mathjs && node tests.js
// Mental maths and Higher or Lower: what Gemini reads from the screen, and the correct answer.
globalThis.math = require('mathjs');
const { solveScreen } = require('./game.js');

const cases = [
  // ---- an equation on screen wins over cards ----
  ['Equation with a card showing', '5', { game: 'hilo', deck: 13, showing: 9, turned: [], expr: '3*x+4=19' }],
  ['Sum with a card showing', '89', { game: 'calc', showing: 9, expr: '712/8' }],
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

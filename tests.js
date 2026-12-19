// Run with: npm i mathjs && node tests.js
// Mental maths and Higher or Lower: what Gemini reads from the screen, and the correct answer.
globalThis.math = require('mathjs');
const { solveScreen } = require('./game.js');

const cases = [
  // ---- Higher or Lower ----
  ['Hi-Lo 9, gone 2 5 J', 'Lower 33%', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11] }],
  ['Hi-Lo 7, left A 4 8 Q K', 'Higher 20%', { game: 'hilo', deck: 13, showing: 7, turned: [2, 3, 5, 6, 9, 10, 11] }],
  ['Hi-Lo first card 7', 'Stand aside', { game: 'hilo', deck: 13, showing: 7, turned: [] }],
  ['Hi-Lo first card 6', 'Higher 16%', { game: 'hilo', deck: 13, showing: 6, turned: [] }],
  ['Hi-Lo first card K', 'Lower 100%', { game: 'hilo', deck: 13, showing: 13, turned: [] }],
  ['Hi-Lo full deck, first 9', 'Lower 33%', { game: 'hilo', deck: 52, showing: 9, turned: [] }],
  ['Hi-Lo target, behind', 'Lower 50%', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11], mode: 'target', targetStatus: 'behind' }],
  ['Hi-Lo target, reached', 'Stand aside', { game: 'hilo', deck: 13, showing: 9, turned: [2, 5, 11], mode: 'target', targetStatus: 'reached' }],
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

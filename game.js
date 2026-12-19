/*
 * game.js — works out the answer on the device from what Gemini read off the screen.
 * Trading Game (P&L, quotes, trades), Higher or Lower, and mental maths.
 * Works in the browser (window.math from math.js) and in Node (require('mathjs')) for testing.
 *   arithmetic:   712/8   40%*580   (1/2)+(2/3)   18.3*25.5
 *   checking:     2+3=6   (says whether it's right)
 *   one unknown:  3*x+4=19   x^2-5*x+6=0   2^x=32
 */
(function (root) {
  const math = root.math || (typeof require !== 'undefined' ? require('mathjs') : null);
  const FUNC_RE = /sqrt|log10|log|sin|cos|tan|abs|pi/g;

  // ---------- number formatting ----------
  function toFraction(x, maxDen = 1000) {
    let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (let i = 0; i < 30; i++) {
      const a = Math.floor(b);
      [h1, h0] = [a * h1 + h0, h1];
      [k1, k0] = [a * k1 + k0, k1];
      if (k1 > maxDen) return null;
      if (Math.abs(x - h1 / k1) < 1e-10) return [h1, k1];
      b = 1 / (b - a);
      if (!isFinite(b)) break;
    }
    return Math.abs(x - h1 / k1) < 1e-10 && k1 <= maxDen ? [h1, k1] : null;
  }

  let preferFractions = true;
  function fmt(n) {
    if (typeof n !== 'number') {
      if (n && typeof n.re === 'number') {
        if (Math.abs(n.im) < 1e-12) return fmt(n.re);
        return `${fmt(n.re)} ${n.im < 0 ? '−' : '+'} ${fmt(Math.abs(n.im))}i`;
      }
      return String(n);
    }
    if (!isFinite(n)) return n > 0 ? '∞' : n < 0 ? '−∞' : 'undefined';
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n)).replace('-', '−');
    const dec = String(+n.toPrecision(8)).replace('-', '−');
    const fr = toFraction(Math.abs(n));
    const repeating = fr && (() => { let q = fr[1]; while (q % 2 === 0) q /= 2; while (q % 5 === 0) q /= 5; return q > 1; })();
    if ((preferFractions || repeating) && fr && fr[1] > 1 && fr[1] <= 100) return `${n < 0 ? '−' : ''}${fr[0]}/${fr[1]} (≈ ${dec})`;
    return dec;
  }

  const pretty = s => s.replace(/\((\d+(?:\.\d+)?)\*0\.01\)/g, '$1%').replace(/\((\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)\)/g, '$1⁄$2').replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\s+/g, ' ')
    .replace(/ ?\^ ?/g, '^').replace(/-/g, '−').replace(/sqrt/g, '√').trim();

  // ---------- solving ----------
  function evaluateNum(expr, scope) {
    const r = math.evaluate(expr, scope || {});
    if (typeof r === 'number') return r;
    if (r && typeof r.re === 'number') return Math.abs(r.im) < 1e-12 ? r.re : r;
    if (r && typeof r.toNumber === 'function') return r.toNumber();
    throw new Error('Not a number');
  }

  function numericRoots(f) {
    const pts = [];
    for (let t = -100; t <= 100; t += 0.05) pts.push(+t.toFixed(4));
    for (let e = 2; e <= 6; e += 0.02) { pts.push(Math.pow(10, e)); pts.push(-Math.pow(10, e)); }
    pts.sort((a, b) => a - b);
    const roots = [];
    const add = r => { if (!roots.some(q => Math.abs(q - r) < 1e-6 * (1 + Math.abs(r)))) roots.push(r); };
    let pa = pts[0], fa = f(pa);
    for (let i = 1; i < pts.length; i++) {
      const pb = pts[i], fb = f(pb);
      if (isFinite(fa) && Math.abs(fa) < 1e-12) add(pa);
      if (isFinite(fa) && isFinite(fb) && fa * fb < 0) {
        let lo = pa, hi = pb, flo = fa;
        for (let k = 0; k < 100; k++) {
          const mid = (lo + hi) / 2, fm = f(mid);
          if (!isFinite(fm)) break;
          if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; }
        }
        const r = (lo + hi) / 2, fr = f(r);
        if (isFinite(fr) && Math.abs(fr) < 1e-6) add(r);      // skip poles like 1/x
      }
      pa = pb; fa = fb;
    }
    return roots;
  }

  function solveFor(v, lhs, rhs) {
    const withMul = s => s.replace(new RegExp(v + '\\s*\\(', 'g'), v + '*(');
    lhs = withMul(lhs); rhs = withMul(rhs);
    const exprStr = `(${lhs}) - (${rhs})`;
    const code = math.compile(exprStr);
    const f = t => {
      try {
        const r = code.evaluate({ [v]: t });
        if (typeof r === 'number') return r;
        if (r && typeof r.re === 'number' && Math.abs(r.im) < 1e-12) return r.re;
      } catch (e) { /* fall through */ }
      return NaN;
    };

    // Try exact polynomial route first
    try {
      const rat = math.rationalize(exprStr, {}, true);
      let c = (rat.coefficients || []).map(Number);
      if (rat.variables.length === 1 && c.length && c.every(isFinite)) {
        while (c.length > 1 && Math.abs(c[c.length - 1]) < 1e-14) c.pop();
        const deg = c.length - 1;
        if (deg === 0) {
          return Math.abs(c[0]) < 1e-12 ? 'true for every value of ' + v : 'no solution';
        }
        if (deg === 1) {
          const r = -c[0] / c[1];
          if (isFinite(f(r))) return `${v} = ${fmt(r)}`;
          return 'no solution';
        }
        if (deg === 2) {
          const [C, B, A] = c, d = B * B - 4 * A * C;
          if (Math.abs(d) < 1e-12) return `${v} = ${fmt(-B / (2 * A))}`;
          if (d > 0) {
            const r1 = (-B - Math.sqrt(d)) / (2 * A), r2 = (-B + Math.sqrt(d)) / (2 * A);
            const rs = [r1, r2].sort((a, b) => a - b).filter(r => isFinite(f(r)));
            if (!rs.length) return 'no solution';
            return rs.map(r => `${v} = ${fmt(r)}`).join(',  ');
          }
          const re = -B / (2 * A), im = Math.sqrt(-d) / (2 * Math.abs(A));
          return `no real solutions (${v} = ${fmt(re)} ± ${fmt(im)}i)`;
        }
      }
    } catch (e) { /* not a polynomial — use numeric search */ }

    const all = numericRoots(f);
    if (!all.length) return 'no real solution found';
    const near = all.sort((a, b) => Math.abs(a) - Math.abs(b)).slice(0, 4).sort((a, b) => a - b);
    return near.map(r => `${v} = ${fmt(r)}`).join(',  ') + (all.length > 4 ? ',  …' : '');
  }

  // Answer as just the number: "89", "466.65", "7/6", "-3", or "2, 3" for several solutions
  function plain(answer) {
    return String(answer)
      .replace(/\s*\(≈[^)]*\)/g, '')
      .replace(/\b[a-zA-Z]\s*=\s*/g, '')
      .replace(/−/g, '-')
      .replace(/,\s+/g, ', ')
      .replace(/^no real solutions.*$/i, 'no real solution')
      .trim();
  }

  /** Work out an expression Gemini has already read cleanly, e.g. "712/8", "40%*580", "3*x+4=19". */
  function solveExpr(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    s = s.replace(/[×✕✖∗·]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
      .replace(/(\d+(?:\.\d+)?)\s*%/g, '($1*0.01)').replace(/\bof\b/gi, '*')
      .replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/[?？]/g, '')
      .replace(/=\s*$/, '').trim();
    if (!s) return null;
    preferFractions = /\//.test(s);
    try {
      if (s.includes('=')) {
        const [lhs, rhs] = s.split('=').map(x => x.trim());
        const vars = [...new Set(s.replace(FUNC_RE, '').match(/[a-zA-Z]/g) || [])];
        if (vars.length === 1) return { input: pretty(lhs) + ' = ' + pretty(rhs), kind: 'equation', answer: plain(solveFor(vars[0], lhs, rhs)) };
        if (vars.length === 0) {
          const a = evaluateNum(lhs), b = evaluateNum(rhs);
          const ok = Math.abs(a - b) < 1e-9 * (1 + Math.abs(a));
          return { input: pretty(lhs) + ' = ' + pretty(rhs), kind: 'check', answer: plain(fmt(a)) };
        }
        return null;
      }
      return { input: pretty(s) + ' =', kind: 'arithmetic', answer: plain(fmt(evaluateNum(s))) };
    } catch (e) {
      return null;
    }
  }

  // ===================================================================
  //  Card games, worked out exactly from what Gemini reads off the screen
  // ===================================================================
  const RANK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const rankName = r => RANK[r] || String(r);
  const num = x => (x === null || x === undefined || x === '' || isNaN(+x)) ? null : +x;
  const signed = n => (n > 0 ? '+' : '') + (Math.round(n * 100) / 100);

  // Trading Game P&L. Long profits when it settles above my price.
  // As market maker, every bot trade is taken on the opposite side: a bot buying hits my ask, a bot selling hits my bid.
  function pnl(o) {
    const settle = num(o.settle);
    const trades = Array.isArray(o.trades) ? o.trades : [];
    if (!trades.length) return null;
    const maker = String(o.role || '').toLowerCase() !== 'taker';
    const qBid = num(o.bid), qAsk = num(o.ask);
    // Settlement not known yet (cards still face down): give P&L as a formula in the settle value, plus its value at fair value
    if (settle === null && !trades.some(tr => num(tr.shown) !== null)) {
      let C = 0, K = 0, ok = true;
      for (const tr of trades) {
        const units = num(tr.units);
        const byBot = String(tr.by || '').toLowerCase() !== 'me';
        const act = String(tr.action || '').toLowerCase().startsWith('b') ? 'buy' : 'sell';
        let price = num(tr.price);
        if (price === null && maker && byBot) price = act === 'buy' ? qAsk : qBid;
        const mine = byBot && maker ? (act === 'buy' ? 'sell' : 'buy') : act;
        if (units === null || price === null) { ok = false; break; }
        if (mine === 'buy') { K += units; C -= units * price; } else { K -= units; C += units * price; }
      }
      if (ok && K !== 0) {
        const cards = (Array.isArray(o.cards) ? o.cards : Array.isArray(o.faceup) ? o.faceup : []).map(num).filter(v => v !== null);
        const hidden = num(o.hidden);
        const formula = `${C} ${K < 0 ? '−' : '+'} ${Math.abs(K)} × settle`;
        if (hidden !== null && hidden > 0) {
          const fv = fairValue(cards, hidden, '');
          const ev = Math.round((C + K * fv) * 10) / 10;
          return { input: `Settle not shown yet (${hidden} card${hidden > 1 ? 's' : ''} face down): P&L = ${formula}; at fair value ${Math.round(fv * 10) / 10} → ${signed(ev)}`,
                   kind: 'game', answer: `≈ ${signed(Math.round(ev))}` };
        }
        return { input: `Settle not shown: P&L = ${formula}`, kind: 'game', answer: formula };
      }
    }
    let total = 0;
    const steps = [];
    for (const tr of trades) {
      const units = num(tr.units), shown = num(tr.shown);
      const byBot = String(tr.by || '').toLowerCase() !== 'me';
      const botAction = String(tr.action || '').toLowerCase().startsWith('b') ? 'buy' : 'sell';
      let price = num(tr.price);
      if (price === null && maker && byBot) price = botAction === 'buy' ? qAsk : qBid;   // price not printed: it's my quote
      let mine = botAction;
      if (byBot && maker) mine = botAction === 'buy' ? 'sell' : 'buy';                    // flip each bot trade
      let calc = null;
      if (settle !== null && units !== null && price !== null) calc = mine === 'buy' ? (settle - price) * units : (price - settle) * units;
      // A result printed on screen ("netting you -10") beats my own working, unless it's a 0 that my working contradicts
      let v = calc;
      if (shown !== null && (calc === null || shown !== 0 || calc === 0)) v = shown;
      if (v === null) return null;
      total += v;
      steps.push(`${mine === 'buy' ? 'bought' : 'sold'} ${units ?? '?'}${price !== null ? '@' + price : ''}: ${signed(v)}`);
    }
    if (o.fromShown) return { input: `P&L from the results on screen: ${trades.map(tr => signed(num(tr.shown))).join(' ')}`, kind: 'game', answer: signed(total) };
    if (!trades.some(tr => num(tr.units))) return { input: 'No trade this round', kind: 'game', answer: '0' };
    return { input: `P&L${settle !== null ? ` (settle ${settle}${o.settleFromCards ? ' = card total' : ''})` : ''} · ${steps.join(' · ')}`, kind: 'game', answer: signed(total) };
  }

  // Fair value = face-up total + hidden cards × average of the cards still in the deck.
  // A full deck (2–14, four of each) averages 8; the exact remaining average matches the game (e.g. 2 face up, 2 hidden → 18.2).
  function fairValue(faceup, hidden, ev) {
    const left = {};
    for (let v = 2; v <= 14; v++) left[v] = 4;
    faceup.forEach(v => { if (left[v] > 0) left[v]--; });
    let vals = Object.keys(left).map(Number);
    if (/high|10/.test(ev)) vals = vals.filter(v => v >= 10);        // market event: only 10 or higher
    else if (/low|7/.test(ev)) vals = vals.filter(v => v <= 7);      // market event: only 7 or lower
    let n = 0, sum = 0;
    vals.forEach(v => { n += left[v]; sum += v * left[v]; });
    const avg = n ? sum / n : 8;
    return faceup.reduce((a, b) => a + b, 0) + hidden * avg;
  }

  // Trading Game decisions
  function trade(o) {
    const faceup = (Array.isArray(o.faceup) ? o.faceup : []).map(num).filter(v => v !== null);
    const hidden = num(o.hidden);
    if (hidden === null) return null;
    const fv = fairValue(faceup, hidden, String(o.event || '').toLowerCase());
    const role = String(o.role || '').toLowerCase();
    const bid = num(o.bid), ask = num(o.ask);
    const fvTxt = `fair value ${Math.round(fv * 10) / 10}`;
    if (role !== 'maker' && bid === null && ask === null) return null;   // taker but no bid/ask read: don't guess
    if (role === 'maker') {
      const spread = num(o.minSpread) || 1;
      // bid and ask are whole numbers; choose the quote whose range contains fair value with its centre closest to it
      let best = null;
      for (let b = Math.floor(fv - spread) - 1; b <= Math.ceil(fv) + 1; b++) {
        if (b - 1e-9 > fv || b + spread + 1e-9 < fv) continue;
        const d = Math.abs(b + spread / 2 - fv);
        if (!best || d < best.d - 1e-9) best = { b, d };
      }
      const b = best ? best.b : Math.floor(fv - spread / 2);
      return { input: `Market maker · ${fvTxt} · min spread ${spread}`, kind: 'game', answer: `${b} at ${b + spread}` };
    }
    const buyEdge = ask !== null ? fv - ask : -Infinity;
    const sellEdge = bid !== null ? bid - fv : -Infinity;
    if (buyEdge >= 2) return { input: `Taker · ${fvTxt} · ask ${ask}`, kind: 'game', answer: `Buy ${buyEdge >= 4 ? 10 : 5}` };
    if (sellEdge >= 2) {
      let size = sellEdge >= 4 ? 10 : 5;
      if (hidden >= 3) size = Math.min(size, 5);              // keep shorts small when lots of cards are hidden
      return { input: `Taker · ${fvTxt} · bid ${bid}`, kind: 'game', answer: `Sell ${size}` };
    }
    return { input: `Taker · ${fvTxt} · bid ${bid ?? '–'} / ask ${ask ?? '–'}`, kind: 'game', answer: 'Skip' };
  }

  // Higher or Lower: exact counts of what's left, stake = (bigger − smaller) / (higher + lower), rounded down
  function hilo(o) {
    let s = num(o.showing);
    if (s === 14) s = 1;
    if (s === null || s < 1 || s > 13) return null;
    const deck = num(o.deck) === 52 ? 52 : 13;
    const turned = (Array.isArray(o.turned) ? o.turned : []).map(num).filter(v => v !== null).map(v => v === 14 ? 1 : v);
    const left = {};
    for (let r = 1; r <= 13; r++) left[r] = deck === 52 ? 4 : 1;
    turned.forEach(r => { if (left[r] > 0) left[r]--; });
    if (deck === 13 && left[s] === 0) { /* showing card was listed as turned too */ } else left[s]--;
    let W = 0, L = 0;
    for (let r = 1; r <= 13; r++) { if (r > s) W += left[r]; if (r < s) L += left[r]; }
    const info = `${rankName(s)} showing · higher ${W} · lower ${L}`;
    const status = String(o.targetStatus || '').toLowerCase();
    const target = String(o.mode || '').toLowerCase() === 'target';
    if (W === L || W + L === 0) return { input: info, kind: 'game', answer: 'Stand aside' };
    const dir = W > L ? 'Higher' : 'Lower';
    if (target && status === 'reached') return { input: info + ' · target reached', kind: 'game', answer: 'Stand aside' };
    if (target && status === 'close') return { input: info + ' · close to target', kind: 'game', answer: `${dir}, to target` };
    let f = Math.abs(W - L) / (W + L);
    if (target && status === 'behind') f = Math.min(1, f * 1.5);
    return { input: info, kind: 'game', answer: `${dir} ${Math.floor(f * 100 + 1e-9)}%` };
  }

  // ===================================================================
  //  Read the Trading Game straight from the screen's text (transcribed word for word by Gemini).
  //  Fixed patterns are more reliable than asking a model to interpret the screen.
  // ===================================================================
  const N = '([+\\-−]?\\d+(?:\\.\\d+)?)';
  const toNum = x => +String(x).replace('−', '-');
  function fromText(o) {
    const text = String(o.text || '').replace(/\s+/g, ' ');
    if (!text) return o;
    const low = text.toLowerCase();

    // Who am I and who is the market maker? Split the text into "Player N …" blocks.
    const blocks = {};
    const re = /player\s*(\d)/gi; let m, idx = [];
    while ((m = re.exec(text))) idx.push({ p: m[1], at: m.index });
    idx.forEach((x, k) => { blocks[x.p] = (blocks[x.p] || '') + ' ' + text.slice(x.at, k + 1 < idx.length ? idx[k + 1].at : text.length); });
    let me = null, maker = null;
    for (const [pl, bt] of Object.entries(blocks)) {
      if (/\byou\b(?!r)/i.test(bt.replace(/you (can|were|bought|sold|did|reported|quoted)/gi, ''))) me = me || pl;
      if (/market\s*maker/i.test(bt)) maker = maker || pl;
    }
    const youMaker = typeof o.youAreMaker === 'boolean' ? o.youAreMaker : (String(o.youAreMaker).toLowerCase() === 'true' ? true : String(o.youAreMaker).toLowerCase() === 'false' ? false : null);
    if (/you were the market maker|you are the market maker|enter your (bid|quote)|set your (bid|quote)|your quote/i.test(text)) o.role = 'maker';
    else if (/trading phase|you can buy|buy.{0,40}sell.{0,40}skip|order amount/i.test(text)) o.role = 'taker';
    else if (me && maker) o.role = me === maker ? 'maker' : 'taker';
    else if (youMaker !== null) o.role = youMaker ? 'maker' : 'taker';
    else o.role = 'taker';
    delete o.me; delete o.maker;

    // After settlement: P&L
    const settleM = text.match(new RegExp('settles at ' + N, 'i')) || text.match(new RegExp('(?:actual realization was|true value) ' + N, 'i'));
    const shown = [];
    const rs = new RegExp('(netting you|you made|you lost)\\s*' + N, 'gi');
    while ((m = rs.exec(text))) { let v = toNum(m[2]); if (/lost/i.test(m[1]) && v > 0) v = -v; shown.push(v); }
    const myTrades = [];
    const rm = new RegExp('you (bought|sold) ' + N + '(?: units?)? at ' + N, 'gi');
    while ((m = rm.exec(text))) myTrades.push({ by: 'me', action: /b/i.test(m[1]) ? 'buy' : 'sell', units: toNum(m[2]), price: toNum(m[3]) });
    const botTrades = [];
    const rb = new RegExp('player \\d (bought|sold) ' + N + ' units?(?: at ' + N + ')?', 'gi');
    while ((m = rb.exec(text))) botTrades.push({ by: 'bot', action: /b/i.test(m[1]) ? 'buy' : 'sell', units: toNum(m[2]), price: m[3] ? toNum(m[3]) : null });
    const isResult = !!settleM || shown.length || /you reported|your report|report|p&l|p ?& ?l|profit|loss/i.test(low);
    if (isResult && (shown.length || myTrades.length || botTrades.length || /did not trade|no trade/i.test(low))) {
      const q = text.match(new RegExp('quoted ' + N + ' at ' + N, 'i')) || text.match(new RegExp('your quote ' + N + ' ?[-–] ?' + N, 'i'));
      o.kind = 'pnl';
      if (settleM) o.settle = toNum(settleM[1]);
      settleFromCards(o);
      if (q) { o.bid = toNum(q[1]); o.ask = toNum(q[2]); }
      if (shown.length) { o.trades = shown.map(v => ({ by: 'bot', action: 'buy', units: 1, price: null, shown: v })); o.fromShown = true; }
      else if (myTrades.length) { o.trades = myTrades; o.role = 'taker'; }
      else if (botTrades.length) { o.trades = botTrades; o.role = 'maker'; }
      else o.trades = [{ by: 'me', action: 'buy', units: 0, price: 0, shown: 0 }];    // no trade: P&L 0
      return o;
    }

    // Before settlement: a decision. Bid/ask shown by the market maker.
    const ba = text.match(new RegExp('bid\\s*(?:ask\\s*)?' + N + '\\s*(?:ask\\s*)?' + N, 'i'));
    if (/trading phase|market maker|bid|ask/i.test(low) && (o.kind === 'trade' || o.kind === 'pnl' || o.kind === 'other' || o.kind === 'none' || !o.kind)) {
      o.kind = 'trade';
      if (o.role !== 'maker') {
        if (ba) { o.bid = toNum(ba[1]); o.ask = toNum(ba[2]); }
        else { o.bid = num(o.bid); o.ask = num(o.ask); }
      }
      const sp = text.match(new RegExp('(?:min(?:imum)?\\.? spread|spread (?:of|at least|minimum))\\D{0,12}' + N, 'i'));
      if (sp) o.minSpread = toNum(sp[1]);
    }
    return o;
  }

  // The market settles at the total of all the cards: use that when every card is face up and no settle value is printed
  function settleFromCards(o) {
    if (num(o.settle) !== null) return;
    const cards = (Array.isArray(o.cards) ? o.cards : Array.isArray(o.faceup) ? o.faceup : []).map(num).filter(v => v !== null);
    const hidden = num(o.hidden) || 0;
    if (cards.length >= 2 && hidden === 0) { o.settle = cards.reduce((a, b) => a + b, 0); o.settleFromCards = true; }
  }

  // Work out my role from the player marked "You" and the player labelled "Market Maker", when both were read
  function fixRole(o) {
    const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (o && o.me && o.maker) o.role = norm(o.me) === norm(o.maker) ? 'maker' : 'taker';
    return o;
  }

  function solveGame(o) {
    try {
      fixRole(o);
      fromText(o);
      const k = String(o && o.kind || '').toLowerCase();
      if (k === 'pnl') { settleFromCards(o); return pnl(o); }
      if (k === 'trade') return trade(o);
      if (k === 'hilo') return hilo(o);
    } catch (e) {}
    return null;
  }

  // One entry point: Gemini's reading of the screen in, the answer out
  const TRADING = /settles at|netting you|you made|you lost|market maker|trading phase|\bbid\b|\bask\b|you (sold|bought)|player \d (bought|sold)|p ?& ?l|profit|loss/i;
  function solveScreen(out) {
    out = out || {};
    const g = String(out.game || out.kind || '').toLowerCase();
    const text = String(out.text || '');
    if (g === 'none' && !text.trim()) return null;
    if (g === 'calc' && out.expr) { const r = solveExpr(String(out.expr)); if (r) return r; }
    if (g === 'hilo') { const r = solveGame(Object.assign({}, out, { kind: 'hilo' })); if (r) return r; }
    if (g === 'trading' || TRADING.test(text)) {
      const cards = Array.isArray(out.cards) ? out.cards : [];
      const o = { kind: 'trade', text, cards, faceup: cards, hidden: out.hidden, bid: out.bid, ask: out.ask, minSpread: out.minSpread, youAreMaker: out.youAreMaker };
      const r = solveGame(o);
      if (r) return r;
      return { input: 'Couldn\'t work this out from the photo — see What Gemini read', kind: 'game', answer: 'Press again' };
    }
    if (out.expr) { const r = solveExpr(String(out.expr)); if (r) return r; }
    if (out.answer && g !== 'none') return { input: 'Gemini', kind: 'gemini', answer: plain(String(out.answer)) };
    return null;
  }

  const api = { solveExpr, solveGame, solveScreen, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Game = api;
})(typeof window !== 'undefined' ? window : globalThis);

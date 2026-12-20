/*
 * game.js — works out the answer on the device from what Gemini read off the screen.
 * Trading Game (the user's rules), Higher or Lower, and mental maths.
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

  // ===================================================================
  //  Trading Game — the user's rules
  //  Cards: 2–10, J=11, Q=12, K=13, A=14. 3, 5 or more cards from a 52-card deck. Settlement S = sum of all of them.
  // ===================================================================
  const cardsOf = o => (Array.isArray(o.cards) ? o.cards : Array.isArray(o.faceup) ? o.faceup : []).map(num).filter(v => v !== null && v >= 2 && v <= 14);

  // P&L. Bought: units × (S − price). Sold: units × (price − S). As market maker each bot trade is the opposite side.
  function pnl(o) {
    const trades = Array.isArray(o.trades) ? o.trades : [];
    const shown = trades.map(tr => num(tr.shown));
    if (shown.length && shown.every(v => v !== null)) {
      return { input: `P&L from the results on screen: ${shown.map(signed).join(' ')}`, kind: 'game', answer: signed(shown.reduce((a, b) => a + b, 0)) };
    }
    if (!trades.some(tr => num(tr.units))) return { input: 'No trade this round', kind: 'game', answer: '0' };
    // S: printed settle value, else the 3 face-up cards, else a total remembered from a photo taken while they were face up
    let S = num(o.settle), how = 'settles at';
    const worth = cardWorth(o.text);
    const cards = applyWorth(cardsOf(o), worth), hidden = num(o.hidden) || 0;
    if (S === null && cards.length >= 3 && hidden === 0) { S = cards.reduce((a, b) => a + b, 0); how = cards.join(' + ') + (worth ? ` (event: ${worth.rank} = ${worth.value})` : ''); }
    if (S === null && num(o.rememberedS) !== null) { S = num(o.rememberedS); how = `remembered from the reveal`; }
    if (S === null) return { input: 'Every card must be face up to work out S — press while they show', kind: 'game', answer: "Didn't see all the cards" };
    const maker = String(o.role || '').toLowerCase() === 'maker';
    const qBid = num(o.bid), qAsk = num(o.ask);
    let total = 0;
    const steps = [];
    for (const tr of trades) {
      const units = num(tr.units);
      const byBot = String(tr.by || '').toLowerCase() !== 'me';
      const act = String(tr.action || '').toLowerCase().startsWith('b') ? 'buy' : 'sell';
      let price = num(tr.price);
      if (price === null && maker && byBot) price = act === 'buy' ? qAsk : qBid;   // bots trade at my quote
      const mine = byBot && maker ? (act === 'buy' ? 'sell' : 'buy') : act;
      if (units === null || price === null) return { input: 'Couldn\'t read a trade price', kind: 'game', answer: 'Press again' };
      const v = mine === 'buy' ? units * (S - price) : units * (price - S);
      total += v;
      steps.push(`${mine === 'buy' ? 'bought' : 'sold'} ${units}@${price}: ${signed(v)}`);
    }
    return { input: `S = ${S} (${how}) · ${steps.join(' · ')}`, kind: 'game', answer: signed(total) };
  }

  // Market events change what a face-down card is worth (average, lowest, highest):
  // only 7 or less → 4.5 (2–7); only 10 or higher → 12 (10–14); black / red / even / odd ("uneven") → 8 (2–14)
  // "Card 9 is worth -10 this round": that rank counts at the new value
  const RANKWORD = { a: 14, ace: 14, aces: 14, k: 13, king: 13, kings: 13, q: 12, queen: 12, queens: 12, j: 11, jack: 11, jacks: 11 };
  function cardWorth(text) {
    const m = String(text || '').match(/cards?\s+(10|[2-9]|[ajqk]|aces?|kings?|queens?|jacks?)s?\s+(?:is|are)?\s*worth\s+([+\-−]?\s*\d+)/i);
    if (!m) return null;
    const r = String(m[1]).toLowerCase();
    const rank = RANKWORD[r] || +r;
    const value = +String(m[2]).replace('−', '-').replace(/\s+/g, '');
    return rank >= 2 && rank <= 14 && !isNaN(value) ? { rank, value } : null;
  }
  const applyWorth = (cards, w) => w ? cards.map(v => v === w.rank ? w.value : v) : cards;

  function eventValues(text) {
    const t = String(text || '').toLowerCase();
    const w = cardWorth(text);
    if (w) {
      const per = (104 - w.rank + w.value) / 13;                                // average card with that rank re-valued
      return { per: Math.round(per * 100) / 100, lo: Math.min(2, w.value), hi: Math.max(14, w.value), worth: w,
               note: `event: ${w.rank === 14 ? 'A' : w.rank === 13 ? 'K' : w.rank === 12 ? 'Q' : w.rank === 11 ? 'J' : w.rank} = ${w.value} · hidden ≈ ${Math.round(per * 10) / 10} each` };
    }
    if (/(worth|value[sd]?|cards?)\s*(of\s*)?7\s*(or|and)\s*(less|lower|below|under)|7 or lower|≤\s*7|below 8/.test(t)) return { per: 4.5, lo: 2, hi: 7, note: 'event: 7 or less → 4.5 each' };
    if (/10\s*(or|and)\s*(more|higher|above|over)|≥\s*10|above 9|ten or higher/.test(t)) return { per: 12, lo: 10, hi: 14, note: 'event: 10 or higher → 12 each' };
    return { per: 8, lo: 2, hi: 14, note: '' };
  }

  // Strategy: FV = face-up + 8 per hidden card; U ≈ 4 / 5 / 6–7 for 1 / 2 / 3 hidden.
  // Bot market maker: size by edge and hidden cards (table); 0 hidden or no possible loss → max;
  // cap every size so the worst-case loss ≤ half the budget.
  // Me market maker: centre on FV; 0 hidden → S at S+1; any card hidden → the widest spread the game allows (6 unless the screen says otherwise).
  const SIZE_TABLE = {            // [skip below, band A (5–10) up to, band B (15–20) up to]; at or above band B's end → max
    1: { skip: 2, a: 4, b: 8 },
    2: { skip: 3, a: 5, b: 10 },
    3: { skip: 3, a: 7, b: 13 }
  };
  function sizeFor(edge, hidden) {
    const r = SIZE_TABLE[Math.min(3, hidden)];
    if (edge < r.skip) return 0;
    if (edge < r.a) return edge < (r.skip + r.a) / 2 ? 5 : 10;
    if (edge < r.b) return edge < (r.a + r.b) / 2 ? 15 : 20;
    return Infinity;              // max
  }

  function trade(o) {
    const ev = eventValues(o.text);
    const cards = applyWorth(cardsOf(o), ev.worth), hidden = num(o.hidden);
    if (hidden === null) return null;
    const up = cards.reduce((a, b) => a + b, 0);
    const fv = up + ev.per * hidden;
    const U = hidden === 0 ? 0 : hidden === 1 ? 4 : hidden === 2 ? 5 : '6–7';
    const n = cards.length + hidden;
    const info = `${n} cards · FV ${Math.round(fv * 10) / 10} · U ${U}${ev.note ? ' · ' + ev.note : ''}`;
    const role = String(o.role || '').toLowerCase();

    if (role === 'maker') {
      // Widest spread the game allows whenever a card is hidden (bots know more than us); read the limit from the screen, else 5
      const txt = String(o.text || '');
      const rng = txt.match(/spread[^0-9]{0,40}(\d+)\s*(?:–|-|to|and)\s*(\d+)/i);
      const mx = txt.match(/max(?:imum)?\.?\s*spread[^0-9]{0,15}(\d+)/i) || txt.match(/spread[^0-9]{0,20}(?:at most|up to|max(?:imum)?)\D{0,5}(\d+)/i);
      const maxSpread = rng ? +rng[2] : mx ? +mx[1] : 6;      // TraderMath default: spread 1–6
      const minSpread = rng ? +rng[1] : 1;
      const spread = hidden === 0 ? minSpread : maxSpread;
      const bid = hidden === 0 ? fv : Math.floor(fv - spread / 2 + 1e-9);
      return { input: `You are market maker · ${info} · spread ${spread}`, kind: 'game', answer: `${bid} at ${bid + spread}` };
    }

    const bid = num(o.bid), ask = num(o.ask);
    if (bid === null && ask === null) return null;                               // taker but no quote read: don't guess
    const budget = num(o.budget) ?? 500;
    const lowest = up + ev.lo * hidden, highest = up + ev.hi * hidden;
    const buyEdge = ask !== null ? fv - ask : -Infinity, sellEdge = bid !== null ? bid - fv : -Infinity;
    const side = buyEdge >= sellEdge ? 'Buy' : 'Sell';
    const edge = Math.max(buyEdge, sellEdge);
    if (!(edge > 0)) return { input: `${info} · bid ${bid ?? '–'} / ask ${ask ?? '–'} · no edge`, kind: 'game', answer: 'Skip' };
    const price = side === 'Buy' ? ask : bid;
    const lossPerUnit = side === 'Buy' ? price - lowest : highest - price;        // worst case per unit
    const e = Math.round(edge * 10) / 10;
    if (lossPerUnit <= 0) {                                                       // can't lose (e.g. 0 hidden): free money
      return { input: `${info} · ${side.toLowerCase()} at ${price} · edge ${e} · can't lose`, kind: 'game', answer: `${side} max` };
    }
    let units = hidden === 0 ? Infinity : sizeFor(edge, hidden);
    if (!units) return { input: `${info} · ${side.toLowerCase()} edge ${e} is under ${SIZE_TABLE[Math.min(3, hidden)].skip}`, kind: 'game', answer: 'Skip' };
    const cap = Math.floor((budget / 2) / lossPerUnit);                            // worst-case loss ≤ half the budget
    const capped = units > cap;
    units = Math.min(units, cap);
    if (units <= 0) return { input: `${info} · too risky for the budget`, kind: 'game', answer: 'Skip' };
    return { input: `${info} · ${side.toLowerCase()} at ${price} · edge ${e} · worst case −${lossPerUnit}/unit${capped ? ` · capped at ${cap} (half budget)` : ''}`,
             kind: 'game', answer: `${side} ${units}` };
  }

  // Higher or Lower, target mode, 13-card deck: the stake with the highest chance of reaching the target.
  // With 13 different ranks only the ORDER of the cards matters, so a position is just
  // (m cards left, j of them below the showing card). u = ln(capital ÷ target) on a grid; u ≥ 0 = reached.
  const TG = { G: 241, UMIN: -6, NF: 51, memo: {} };
  TG.du = -TG.UMIN / (TG.G - 1);
  function tgAt(A, x) {                      // A on the grid; past the top = reached (1), below = 0
    if (x >= TG.G - 1) return 1;
    if (x < 0) return 0;
    const i = x | 0, t = x - i;
    return A[i] + (A[i + 1] - A[i]) * t;
  }
  function tgV(m, j) {                       // chance of reaching the target from (m left, j lower), for each grid u
    const key = m * 16 + j;
    if (TG.memo[key]) return TG.memo[key];
    const v = new Float64Array(TG.G);
    if (m > 0) {
      const kids = [];
      for (let t = 0; t < m; t++) kids.push(tgV(m - 1, t));   // next card is the t-th lowest left; higher if t ≥ j
      for (let i = 0; i < TG.G; i++) v[i] = tgBest(kids, m, j, i).p;
    }
    return (TG.memo[key] = v);
  }
  function tgBest(kids, m, j, x, fine) {
    let none = 0;
    for (let t = 0; t < m; t++) none += tgAt(kids[t], x);
    none /= m;
    let best = { p: none, side: null, f: 0, none };
    const n = fine ? 100 : TG.NF - 1;
    for (let k = 1; k <= n; k++) {
      const f = k / n, xu = x + Math.log1p(f) / TG.du, xd = f >= 1 ? -1 : x + Math.log(1 - f) / TG.du;
      let ph = 0, pl = 0;
      for (let t = 0; t < m; t++) {
        const w = tgAt(kids[t], xu), l = tgAt(kids[t], xd);
        if (t >= j) { ph += w; pl += l; } else { ph += l; pl += w; }
      }
      if (ph / m > best.p + 1e-7) best = { p: ph / m, side: 'Higher', f, none };
      if (pl / m > best.p + 1e-7) best = { p: pl / m, side: 'Lower', f, none };
    }
    return best;
  }
  // m cards left, j of them lower than the showing card, ratio = capital ÷ target
  function targetStake(m, j, ratio) {
    const kids = [];
    for (let t = 0; t < m; t++) kids.push(tgV(m - 1, t));
    const b = tgBest(kids, m, j, (Math.log(ratio) - TG.UMIN) / TG.du, true);
    return { side: b.side, pct: Math.round(b.f * 100), p: b.p, none: b.none };
  }

  // Higher or Lower: exact counts of what's left. Grow: stake = (bigger − smaller) / (higher + lower), rounded down.
  // Target (13 cards, capital and target read): the stake with the best chance of reaching the target.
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
    // The screen's own "higher N · lower N" counts beat our count from the turned row (a missed card changes everything)
    const hS = num(o.higherLeft), lS = num(o.lowerLeft);
    let from = '';
    if (hS !== null && lS !== null && hS >= 0 && lS >= 0) {
      if (hS !== W || lS !== L) from = ' (counts read from screen)';
      W = hS; L = lS;
    } else {
      const cl = num(o.cardsLeft);                       // a card count shown on screen must agree with the turned row
      if (cl !== null && cl !== W + L && cl !== W + L + 1)
        return { input: `${rankName(s)} showing · turned row gives ${W + L} cards left but the screen says ${cl}`, kind: 'game', answer: 'Press again' };
    }
    const info = `${rankName(s)} showing · higher ${W} · lower ${L}${from}`;
    const status = String(o.targetStatus || '').toLowerCase();
    const target = String(o.mode || '').toLowerCase() === 'target';
    if (W + L === 0) return { input: info, kind: 'game', answer: 'Stand aside' };
    const dir = W > L ? 'Higher' : 'Lower';
    // capital as a multiple of the start: "4.35×" read directly, or capital ÷ starting capital (default $1,000)
    const n2 = x => num(x === null || x === undefined ? null : String(x).replace(/[$,£×xX\s]/g, '') || null);
    const cap = n2(o.capital), capX = n2(o.capitalX) || (cap ? cap / (n2(o.start) || 1000) : null);
    const goal = n2(o.target);
    if (target && deck === 13 && capX > 0 && goal > 0) {
      const ratio = capX / goal;
      const tinfo = `${info} · ${+capX.toFixed(2)}× of ${goal}× target`;
      if (ratio >= 1) return { input: tinfo + ' · target reached', kind: 'game', answer: 'Stand aside' };
      if (W === 0 || L === 0) return { input: tinfo + ' · certain', kind: 'game', answer: `${dir} 100%` };
      const t = targetStake(W + L, L, ratio);                                 // 13 different ranks: only the counts matter
      if (t.p < 1e-4) {                                                        // target out of reach: fall back to the growth stake
        const fk = Math.floor(Math.abs(W - L) / (W + L) * 100 + 1e-9);
        return { input: tinfo + ' · target out of reach, growth stake', kind: 'game', answer: W === L ? 'Stand aside' : `${dir} ${fk}%` };
      }
      const chance = `${Math.min(99.9, t.p * 100).toFixed(1)}% to reach`;
      if (!t.side || t.pct === 0) return { input: `${tinfo} · ${chance} without betting`, kind: 'game', answer: 'No bet' };
      const dollars = cap ? ` · $${Math.floor(cap * t.pct / 100).toLocaleString('en-US')}` : '';
      return { input: `${tinfo} · ${chance}${dollars}`, kind: 'game', answer: `${t.side} ${t.pct}%` };
    }
    if (target && status === 'reached') return { input: info + ' · target reached', kind: 'game', answer: 'Stand aside' };
    if (W === L) return { input: info, kind: 'game', answer: 'Stand aside' };
    // Full deck, target: scored on log capital, capped at the target. So Kelly, but never more than a win needs to land on the target.
    if (target && capX > 0 && goal > 0) {
      if (capX >= goal) return { input: `${info} · target reached`, kind: 'game', answer: 'Stand aside' };
      const kelly = Math.abs(W - L) / (W + L), need = goal / capX - 1;
      if (need < kelly) {
        const pct = Math.max(1, Math.min(Math.floor(kelly * 100 + 1e-9), Math.ceil(need * 100 - 1e-9)));   // round up so a win really lands on the target
        return { input: `${info} · ${+capX.toFixed(2)}× of ${goal}× · a ${pct}% win reaches the target (Kelly ${Math.floor(kelly * 100 + 1e-9)}%)`, kind: 'game', answer: `${dir} ${pct}%` };
      }
      return { input: `${info} · ${+capX.toFixed(2)}× of ${goal}× · Kelly`, kind: 'game', answer: `${dir} ${Math.floor(kelly * 100 + 1e-9)}%` };
    }
    let f = Math.abs(W - L) / (W + L);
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
    // All 3 cards face up = the reveal: nothing left to trade, so any trade on screen means it's P&L time
    const upCards = (Array.isArray(o.cards) ? o.cards : []).map(Number).filter(v => v >= 2 && v <= 14);
    const allUp = upCards.length >= 3 && !(+o.hidden);
    const isResult = !!settleM || shown.length || allUp || /you reported|your report|report|p&l|p ?& ?l|profit|loss/i.test(low);
    if (isResult && (shown.length || myTrades.length || botTrades.length || /did not trade|no trade/i.test(low))) {
      const q = text.match(new RegExp('quoted ' + N + ' at ' + N, 'i')) || text.match(new RegExp('your quote ' + N + ' ?[-–] ?' + N, 'i'));
      o.kind = 'pnl';
      if (settleM) o.settle = toNum(settleM[1]);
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
    }
    return o;
  }

  function solveGame(o) {
    try {
      const k = String(o && o.kind || '').toLowerCase();
      if (k === 'hilo') return hilo(o);
      fromText(o);
      if (o.kind === 'pnl') return pnl(o);
      const up = (Array.isArray(o.cards) ? o.cards : []).map(Number).filter(v => v >= 2 && v <= 14);
      const deciding = /trading phase|you can buy|buy.{0,40}sell.{0,40}skip|set your (bid|quote)|enter your (bid|quote)/i.test(String(o.text || ''));
      if (up.length >= 3 && !(+o.hidden) && !deciding) {                    // reveal with no trade shown: just give S
        const S = up.reduce((a, b) => a + b, 0);
        return { input: `All ${up.length} cards face up: ${up.join(' + ')} (remembered for the P&L)`, kind: 'game', answer: `S = ${S}` };
      }
      if (o.kind === 'trade') return trade(o);
    } catch (e) {}
    return null;
  }

  // Card positions ["J", "hidden", "3"] -> face-up values and the face-down count
  const RANKV = { A: 14, K: 13, Q: 12, J: 11 };
  function fromSlots(out) {
    if (!Array.isArray(out.slots) || !out.slots.length) return out;
    const cards = [], hid = [];
    out.slots.forEach(x => {
      const v = String(x).trim().toUpperCase().replace(/^1$/, 'A');
      if (/HIDDEN|DOWN|BACK|^\?$/.test(v)) hid.push(1);
      else if (RANKV[v[0]] && v.length <= 2 && !/^10/.test(v)) cards.push(RANKV[v[0]]);
      else if (+v >= 2 && +v <= 10) cards.push(+v);
    });
    if (cards.length + hid.length === out.slots.length) { out.cards = cards; out.hidden = hid.length; }
    return out;
  }

  // One entry point: Gemini's reading of the screen in, the answer out
  const TRADING = /settles at|netting you|you made|you lost|market maker|trading phase|\bbid\b|\bask\b|you (sold|bought)|player \d (bought|sold)|profit|loss/i;
  function solveScreen(out) {
    out = fromSlots(out || {});
    const g = String(out.game || out.kind || '').toLowerCase();
    const text = String(out.text || '');
    if (g === 'none' && !text.trim()) return null;
    if (g === 'calc' && out.expr) { const r = solveExpr(String(out.expr)); if (r) return r; }
    if (g === 'hilo') { const r = solveGame(Object.assign({}, out, { kind: 'hilo' })); if (r) return r; }
    if (g === 'trading' || TRADING.test(text)) {
      const o = { kind: 'trade', text, cards: out.cards, hidden: out.hidden, bid: out.bid, ask: out.ask, budget: out.budget,
                  youAreMaker: out.youAreMaker, rememberedS: out.rememberedS };
      return solveGame(o) || { input: 'Couldn\'t work this out from the photo — see What Gemini read', kind: 'game', answer: 'Press again' };
    }
    if (out.expr) { const r = solveExpr(String(out.expr)); if (r) return r; }
    if (out.answer && g !== 'none') return { input: 'Gemini', kind: 'gemini', answer: plain(String(out.answer)) };
    return null;
  }

  const api = { solveExpr, solveGame, solveScreen, fromSlots, fmt, warm: () => tgV(12, 0) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Game = api;
})(typeof window !== 'undefined' ? window : globalThis);

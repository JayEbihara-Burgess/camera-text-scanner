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

  function solveGame(o) {
    try { if (String(o && o.kind || '').toLowerCase() === 'hilo') return hilo(o); } catch (e) {}
    return null;
  }

  // One entry point: Gemini's reading of the screen in, the answer out
  function solveScreen(out) {
    out = out || {};
    const g = String(out.game || out.kind || '').toLowerCase();
    if (g === 'none' && !out.expr) return null;
    if (out.expr) { const r = solveExpr(String(out.expr)); if (r) return r; }     // an equation on screen always wins, even with cards showing
    if (g === 'hilo') { const r = hilo(out); if (r) return r; }
    if (out.answer && g !== 'none') return { input: 'Gemini', kind: 'gemini', answer: plain(String(out.answer)) };
    return null;
  }


  const api = { solveExpr, solveGame, solveScreen, fmt, warm: () => tgV(12, 0) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Game = api;
})(typeof window !== 'undefined' ? window : globalThis);

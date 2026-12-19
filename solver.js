/*
 * Equation detection and solving for OCR'd text.
 * Works in the browser (uses window.math from math.js) and in Node (require('mathjs')) for testing.
 *
 * Handles:
 *   - arithmetic:        12 × 7 =      3 + 4 × 2     (2+3)^2 = ?
 *   - checking:          2 + 3 = 5     (says whether it's right)
 *   - one-variable eqns: 3x + 4 = 19   x^2 - 5x + 6 = 0   2^x = 32
 */
(function (root) {
  const math = root.math || (typeof require !== 'undefined' ? require('mathjs') : null);
  const FUNC_RE = /sqrt|log10|log|sin|cos|tan|abs|pi/g;

  // ---------- clean up OCR text into something math.js can read ----------
  function normalize(raw) {
    let s = String(raw || '');
    s = s
      .replace(/[×✕✖∗·•]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–—‐]/g, '-')
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/π/g, 'pi')
      .replace(/√\s*(\d+(?:\.\d+)?|\([^)]*\))/g, 'sqrt($1)')
      .replace(/(\d+(?:\.\d+)?)\s*%/g, '($1*0.01)')                // 20% -> (20*0.01)
      .replace(/\)\s*of\b/gi, ')*')                                  // "20% of 190"
      .replace(/[[{]/g, '(').replace(/[\]}]/g, ')')
      .replace(/[?？]/g, '')
      .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')       // 1,000 -> 1000
      .replace(/\bln\s*\(/g, 'LN(')
      .replace(/\blog\s*\(/g, 'log10(')
      .replace(/LN\(/g, 'log(');
    // Allow at most one stray OCR character, then drop it
    const stray = s.match(/[^0-9a-zA-Z+\-*/^().=\s]/g) || [];
    if (stray.length > 1) return null;
    s = s.replace(/[^0-9a-zA-Z+\-*/^().=\s]/g, '');
    s = s.replace(/\s+/g, ' ').trim();
    // "3 x 4" or "3x4" means multiply
    s = s.replace(/(\d|\))\s*[xX]\s*(?=\d|\()/g, '$1*');
    s = s.replace(/={2,}/g, '=');
    // Common OCR misreads of powers: superscript "x²" read as "x2", caret "x^2" read as "x*2"
    s = s.replace(/(^|[^a-zA-Z])([a-zA-Z])\*?(\d)(?![\d.])/g, '$1$2^$3');
    // Treat capital X / Y as the same unknown as x / y
    s = s.replace(/(^|[^a-zA-Z])([A-Z])(?![a-zA-Z])/g, (m, p, c) => p + c.toLowerCase());
    return s;
  }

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

  /** Look at one line of text. Returns null if it isn't maths, else { input, kind, answer }. */
  function analyse(rawLine) {
    const s = normalize(rawLine);
    if (!s || !/\d/.test(s) || s.length < 3) return null;
    const stripped = s.replace(FUNC_RE, '');
    if (/[a-zA-Z]{2,}/.test(stripped)) return null;               // words, not maths
    const letters = [...new Set(stripped.match(/[a-zA-Z]/g) || [])];
    // Only answer with fractions when the question itself has division or fractions
    preferFractions = /\//.test(s);
    const parts = s.split('=');
    if (parts.length > 2) return null;
    const lhs = parts[0].trim(), rhs = parts.length === 2 ? parts[1].trim() : null;
    if (!lhs) return null;
    // Reject fragments cut off by the camera, e.g. "+ 4 =" or "3x + = 19"
    const partial = e => /^[+*/^]/.test(e) || /[+\-*/^(]$/.test(e) || /\(\s*\)/.test(e);
    if (partial(lhs) || (rhs && partial(rhs))) return null;
    const hasOp = e => /[+\-*/^]/.test(e.replace(/^\s*-/, '')) || /sqrt|log|sin|cos|tan|abs/.test(e);

    try {
      // Arithmetic: "3 + 4 × 2" or "12 × 7 ="
      if (!rhs && letters.length === 0) {
        if (!hasOp(lhs)) return null;
        if (rhs === null && /^\d+\s*([/\-])\s*\d+\s*\1\s*\d+$/.test(lhs)) return null; // dates like 19/12/2026
        if (rhs === null && /^\d{3,}\s*-\s*\d{3,}$/.test(lhs)) return null;            // phone / ref numbers
        const val = evaluateNum(lhs);
        return { input: pretty(lhs) + ' =', kind: 'arithmetic', answer: fmt(val) };
      }
      // Checking a finished sum: "2 + 3 = 5"
      if (rhs && letters.length === 0) {
        if (!hasOp(lhs) && !hasOp(rhs)) return null;
        const a = evaluateNum(lhs), b = evaluateNum(rhs);
        const ok = Math.abs(a - b) < 1e-9 * (1 + Math.abs(a));
        return {
          input: pretty(lhs) + ' = ' + pretty(rhs), kind: 'check',
          answer: ok ? '✓ correct' : `✗ not quite — ${pretty(lhs)} = ${fmt(a)}`
        };
      }
      // One unknown: "3x + 4 = 19"
      if (rhs && letters.length === 1) {
        const v = letters[0];
        return { input: pretty(lhs) + ' = ' + pretty(rhs), kind: 'equation', answer: solveFor(v, lhs, rhs) };
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  /** Find every line in a block of OCR text that is solvable maths. */
  function findEquations(text) {
    const out = [], seen = new Set();
    String(text || '').split(/\n+/).forEach(line => {
      const r = analyse(line);
      if (r && !seen.has(r.input)) { seen.add(r.input); out.push(r); }
    });
    return out;
  }

  const api = { normalize, analyse, findEquations, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EquationSolver = api;
})(typeof window !== 'undefined' ? window : globalThis);

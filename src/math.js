/* Exportly — LaTeX to readable text, for the Word writer. Markdown keeps the original LaTeX. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

const SUP = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','=':'⁼','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ','x':'ˣ','a':'ᵃ','b':'ᵇ','c':'ᶜ','d':'ᵈ','e':'ᵉ','f':'ᶠ','g':'ᵍ','h':'ʰ','j':'ʲ','k':'ᵏ','l':'ˡ','m':'ᵐ','o':'ᵒ','p':'ᵖ','r':'ʳ','s':'ˢ','t':'ᵗ','u':'ᵘ','v':'ᵛ','w':'ʷ','y':'ʸ','z':'ᶻ' };
const SUB = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','=':'₌','(':'₍',')':'₎','a':'ₐ','e':'ₑ','h':'ₕ','i':'ᵢ','j':'ⱼ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','o':'ₒ','p':'ₚ','r':'ᵣ','s':'ₛ','t':'ₜ','u':'ᵤ','v':'ᵥ','x':'ₓ' };

const SYMBOLS_UNICODE = {
  approx: '≈', circ: '°', degree: '°', times: '×', cdot: '·', pm: '±', mp: '∓',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', infty: '∞', to: '→',
  rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', leftrightarrow: '↔',
  partial: '∂', nabla: '∇', sqrt: '√', int: '∫', oint: '∮', sum: '∑', prod: '∏',
  sim: '∼', simeq: '≃', propto: '∝', equiv: '≡', ll: '≪', gg: '≫', in: '∈', notin: '∉',
  subset: '⊂', supset: '⊃', cup: '∪', cap: '∩', forall: '∀', exists: '∃', angle: '∠',
  perp: '⊥', parallel: '∥', prime: '′', dots: '…', ldots: '…', cdots: '⋯',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ',
  eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
  pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ',
  psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', hbar: 'ℏ', ell: 'ℓ', percent: '%', degree_C: '°C'
};

const SYMBOLS_ASCII = {
  approx: '~', circ: '°', degree: '°', times: 'x', cdot: '*', pm: '+/-', mp: '-/+',
  le: '<=', leq: '<=', ge: '>=', geq: '>=', ne: '!=', neq: '!=', infty: 'inf', to: '->',
  rightarrow: '->', leftarrow: '<-', Rightarrow: '=>', leftrightarrow: '<->',
  partial: 'd', nabla: 'grad', sqrt: 'sqrt', int: 'integral', oint: 'contour integral',
  sum: 'sum', prod: 'product', sim: '~', simeq: '~=', propto: 'proportional to', equiv: '==',
  ll: '<<', gg: '>>', in: 'in', notin: 'not in', subset: 'subset', supset: 'supset',
  cup: 'union', cap: 'intersect', forall: 'for all', exists: 'exists', angle: 'angle',
  perp: 'perp', parallel: '||', prime: "'", dots: '...', ldots: '...', cdots: '...',
  alpha: 'alpha', beta: 'beta', gamma: 'gamma', delta: 'delta', epsilon: 'epsilon',
  varepsilon: 'epsilon', zeta: 'zeta', eta: 'eta', theta: 'theta', iota: 'iota', kappa: 'kappa',
  lambda: 'lambda', mu: 'mu', nu: 'nu', xi: 'xi', pi: 'pi', rho: 'rho', sigma: 'sigma',
  tau: 'tau', upsilon: 'upsilon', phi: 'phi', varphi: 'phi', chi: 'chi', psi: 'psi',
  omega: 'omega', Gamma: 'Gamma', Delta: 'Delta', Theta: 'Theta', Lambda: 'Lambda', Xi: 'Xi',
  Pi: 'Pi', Sigma: 'Sigma', Phi: 'Phi', Psi: 'Psi', Omega: 'Omega', hbar: 'h-bar', ell: 'l',
  percent: '%'
};

function readGroup(text, start) {
  // text[start] is '{' ; returns [content, nextIndex]
  if (text[start] !== '{') return [text[start] || '', start + 1];
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return [text.slice(start + 1, i), i + 1];
    }
  }
  return [text.slice(start + 1), text.length];
}

function isCompound(value) {
  return /[+\-=/ ]/.test(value.trim()) && value.trim().length > 1;
}

function toScript(content, table, marker, convert) {
  const plain = convert(content).trim();
  if (plain.length === 1 && !/[A-Za-z0-9]/.test(plain)) return plain;
  let out = '';
  for (const ch of plain) {
    if (table[ch]) out += table[ch];
    else return marker + '(' + plain + ')';
  }
  return out || marker + '( )';
}

/* core conversion; symbols is either the Unicode or the ASCII table */
function convertMath(input, symbols, supTable, subTable) {
  let out = '';
  let i = 0;
  const src = String(input);
  const readArg = () => {
    while (src[i] === ' ') i++;
    if (src[i] === '{') {
      const [content, next] = readGroup(src, i);
      i = next;
      return content;
    }
    if (src[i] === '\\') {
      const m = /^\\[A-Za-z]+/.exec(src.slice(i));
      if (m) { i += m[0].length; return m[0]; }
    }
    const ch = src[i] || '';
    i++;
    return ch;
  };

  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      const name = /^\\[A-Za-z]+/.exec(src.slice(i));
      if (name) {
        const word = name[0].slice(1);
        i += name[0].length;
        if (word === 'frac') {
          const a = convertMath(readArg(), symbols, supTable, subTable).trim();
          const b = convertMath(readArg(), symbols, supTable, subTable).trim();
          out += (isCompound(a) ? '(' + a + ')' : a) + '/' + (isCompound(b) ? '(' + b + ')' : b);
          continue;
        }
        if (word === 'sqrt') {
          const a = convertMath(readArg(), symbols, supTable, subTable).trim();
          out += (symbols.sqrt === '√' ? '√' : 'sqrt ') + (isCompound(a) ? '(' + a + ')' : a);
          continue;
        }
        if (word === 'text' || word === 'mathrm' || word === 'mathbf' || word === 'operatorname' || word === 'textrm') {
          const a = readArg();
          out += a.replace(/[{}]/g, '');
          continue;
        }
        if (word === 'left' || word === 'right') continue;
        if (word === 'quad' || word === 'qquad') { out += '  '; continue; }
        if (word === 'frac' || word === 'cdot' || word === 'ldots') { /* handled above */ }
        if (symbols[word] !== undefined) {
          out += symbols[word];
          if ((word === 'int' || word === 'sum' || word === 'prod' || word === 'oint')) {
            // attach limits that follow immediately
            let limits = '';
            while (src[i] === '_' || src[i] === '^') {
              const kind = src[i];
              i++;
              const arg = convertMath(readArg(), symbols, supTable, subTable).trim();
              limits += kind === '_' ? toScript(arg, subTable, '_', (x) => convertMath(x, symbols, supTable, subTable))
                                     : toScript(arg, supTable, '^', (x) => convertMath(x, symbols, supTable, subTable));
            }
            out += limits;
          }
          continue;
        }
        // spacing commands and unknown commands
        if (/^(,|;|:|!| )$/.test(word)) { out += ' '; continue; }
        out += word;
        continue;
      }
      const next = src[i + 1] || '';
      i += 2;
      if (next === ',' || next === ';' || next === ':' || next === '!') { out += ' '; continue; }
      if (next === '\\') { out += ' '; continue; }
      if ('{}%$#&_'.includes(next)) { out += next; continue; }
      out += next;
      continue;
    }
    if (ch === '^' || ch === '_') {
      i++;
      const arg = convertMath(readArg(), symbols, supTable, subTable).trim();
      const piece = ch === '^' ? toScript(arg, supTable, '^', (x) => convertMath(x, symbols, supTable, subTable))
                               : toScript(arg, subTable, '_', (x) => convertMath(x, symbols, supTable, subTable));
      out += piece;
      if (piece === '°' || piece === '′') while (src[i] === ' ') i++;
      continue;
    }
    if (ch === '{' || ch === '}') { i++; continue; }
    out += ch;
    i++;
  }
  return out;
}

function replaceMathSegments(text, transform) {
  return String(text)
    .replace(/\\\[([\s\S]*?)\\\]/g, (m, body) => transform(body))
    .replace(/\\\(([\s\S]*?)\\\)/g, (m, body) => transform(body))
    .replace(/\$\$([\s\S]*?)\$\$/g, (m, body) => transform(body))
    .replace(/\$([^$\n]+)\$/g, (m, body) => transform(body))
    .replace(/[ \t]{2,}/g, ' ');
}


/* blocksWithMath lives in the site writer */ function _unused(blocks, transform) {
  return blocks.map((block) => {
    if (block.type === 'code') return block;
    const copy = Object.assign({}, block);
    if (typeof copy.text === 'string') copy.text = transform(copy.text);
    if (Array.isArray(copy.header)) copy.header = copy.header.map(transform);
    if (Array.isArray(copy.rows)) copy.rows = copy.rows.map((row) => row.map(transform));
    return copy;
  });
}

function mathToUnicode(text) {
  return replaceMathSegments(text, (body) => convertMath(body, SYMBOLS_UNICODE, SUP, SUB));
}

function mathToAscii(text) {
  return replaceMathSegments(text, (body) => convertMath(body, SYMBOLS_ASCII, {}, {}));
}


  E.mathToUnicode = function (text) {
    return replaceMathSegments(text, function (body) { return convertMath(body, SYMBOLS_UNICODE, SUP, SUB); });
  };

  E.mathToAscii = function (text) {
    return replaceMathSegments(text, function (body) { return convertMath(body, SYMBOLS_ASCII, {}, {}); });
  };
  /* ---- Office Math (OMML) ---- */
/* LaTeX -> OMML (Office Math). Word renders these as editable equations. */

const SYM = {
  approx: '≈', circ: '°', degree: '°', times: '×', cdot: '·', pm: '±', mp: '∓',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', infty: '∞', to: '→',
  rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', partial: '∂', nabla: '∇',
  sim: '∼', simeq: '≃', propto: '∝', equiv: '≡', ll: '≪', gg: '≫', in: '∈', notin: '∉',
  cup: '∪', cap: '∩', forall: '∀', exists: '∃', prime: '′', dots: '…', ldots: '…',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
  rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ',
  Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = (text, plain) => `<m:r>${plain ? '<m:rPr><m:nor/></m:rPr>' : ''}<m:t xml:space="preserve">${esc(text)}</m:t></m:r>`;

/* Reads one argument: {…}, a single command, or a single character. */
function readArg(src, state) {
  while (src[state.i] === ' ') state.i++;
  if (src[state.i] === '{') {
    let depth = 0;
    const start = state.i;
    for (; state.i < src.length; state.i++) {
      if (src[state.i] === '{') depth++;
      else if (src[state.i] === '}') {
        depth--;
        if (depth === 0) { const out = src.slice(start + 1, state.i); state.i++; return out; }
      }
    }
    return src.slice(start + 1);
  }
  if (src[state.i] === '\\') {
    const m = /^\\[A-Za-z]+/.exec(src.slice(state.i));
    if (m) { state.i += m[0].length; return m[0]; }
  }
  const ch = src[state.i] || '';
  state.i++;
  return ch;
}

/* Parses a script run of atoms; returns OMML for the sequence. */
function parseSeq(src, state, stopAtBrace) {
  let out = '';
  let pendingBase = null;
  const flushBase = () => {
    if (pendingBase !== null) { out += pendingBase; pendingBase = null; }
  };

  while (state.i < src.length) {
    const ch = src[state.i];
    if (stopAtBrace && ch === '}') break;

    if (ch === '\\') {
      const name = /^\\[A-Za-z]+/.exec(src.slice(state.i));
      if (!name) {
        const next = src[state.i + 1] || '';
        state.i += 2;
        if (next === ',' || next === ';' || next === ':' || next === '!') { flushBase(); out += run(' '); continue; }
        if ('{}%$#&_'.includes(next)) { flushBase(); out += run(next); continue; }
        flushBase(); out += run(next);
        continue;
      }
      const word = name[0].slice(1);
      state.i += name[0].length;

      if (word === 'frac') {
        const num = readArg(src, state);
        const den = readArg(src, state);
        const node = `<m:f><m:num>${ommlForLatex(num)}</m:num><m:den>${ommlForLatex(den)}</m:den></m:f>`;
        if (pendingBase !== null) { out += wrapScripts(pendingBase, src, state); pendingBase = null; }
        out += node;
        continue;
      }
      if (word === 'sqrt') {
        const arg = readArg(src, state);
        out += `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${ommlForLatex(arg)}</m:e></m:rad>`;
        continue;
      }
      if (word === 'int' || word === 'sum' || word === 'prod' || word === 'oint') {
        const chr = word === 'sum' ? '∑' : word === 'prod' ? '∏' : word === 'oint' ? '∮' : '∫';
        let sub = '';
        let sup = '';
        while (src[state.i] === '_' || src[state.i] === '^') {
          const kind = src[state.i];
          state.i++;
          const arg = readArg(src, state);
          if (kind === '_') sub = ommlForLatex(arg); else sup = ommlForLatex(arg);
        }
        out += `<m:nary><m:naryPr><m:chr m:val="${chr}"/><m:limLoc m:val="subSup"/></m:naryPr>` +
          `<m:sub>${sub}</m:sub><m:sup>${sup}</m:sup><m:e>${parseSeq(src, state, stopAtBrace)}</m:e></m:nary>`;
        return out;
      }
      if (word === 'text' || word === 'mathrm' || word === 'operatorname') {
        out += run(readArg(src, state).replace(/[{}]/g, ''), true);
        continue;
      }
      if (word === 'left' || word === 'right') continue;
      if (word === 'quad' || word === 'qquad') { out += run(' '); continue; }
      if (SYM[word] !== undefined) {
        flushBase();
        out += run(SYM[word]);
        if (SYM[word] === '°') while (src[state.i] === ' ') state.i++;
        continue;
      }
      flushBase();
      out += run(word);
      continue;
    }

    if (ch === '^' || ch === '_') {
      state.i++;
      const arg = readArg(src, state);
      const script = ommlForLatex(arg);
      const base = pendingBase !== null ? pendingBase : run('');
      pendingBase = null;
      if (ch === '^') {
        if (src[state.i] === '_') { state.i++; const lower = ommlForLatex(readArg(src, state));
          out += `<m:sSubSup><m:e>${base}</m:e><m:sub>${lower}</m:sub><m:sup>${script}</m:sup></m:sSubSup>`; }
        else {
          out += `<m:sSup><m:e>${base}</m:e><m:sup>${script}</m:sup></m:sSup>`;
          if (script.includes('°')) while (src[state.i] === ' ') state.i++;
        }
      } else {
        if (src[state.i] === '^') { state.i++; const upper = ommlForLatex(readArg(src, state));
          out += `<m:sSubSup><m:e>${base}</m:e><m:sub>${script}</m:sub><m:sup>${upper}</m:sup></m:sSubSup>`; }
        else out += `<m:sSub><m:e>${base}</m:e><m:sub>${script}</m:sub></m:sSub>`;
      }
      continue;
    }

    if (ch === '{' || ch === '}') { state.i++; continue; }
    if (/[A-Za-z0-9]/.test(ch)) {
      let word = '';
      while (state.i < src.length && /[A-Za-z0-9.]/.test(src[state.i])) { word += src[state.i]; state.i++; }
      flushBase();
      pendingBase = run(word);
      continue;
    }
    flushBase();
    out += run(ch);
    state.i++;
  }
  flushBase();
  return out;
}

function wrapScripts(baseXml, src, state) {
  if (src[state.i] === '^') {
    state.i++;
    return `<m:sSup><m:e>${baseXml}</m:e><m:sup>${ommlForLatex(readArg(src, state))}</m:sup></m:sSup>`;
  }
  if (src[state.i] === '_') {
    state.i++;
    return `<m:sSub><m:e>${baseXml}</m:e><m:sub>${ommlForLatex(readArg(src, state))}</m:sub></m:sSub>`;
  }
  return baseXml;
}

function ommlForLatex(latex) {
  const state = { i: 0 };
  return parseSeq(String(latex), state, false);
}

/* Splits text into plain and maths segments. */
function splitMath(text) {
  const parts = [];
  const pattern = /\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)|\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push({ plain: text.slice(last, match.index) });
    const body = match[1] || match[2] || match[3] || match[4] || '';
    parts.push({ math: body, display: Boolean(match[1] || match[3]) });
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push({ plain: text.slice(last) });
  return parts;
}

function ommlInline(text) {
  return splitMath(text).map((part) => {
    if (part.plain !== undefined) return null;
    return `<m:oMath>${ommlForLatex(part.math)}</m:oMath>`;
  }).filter(Boolean).join('');
}

  E.ommlForLatex = ommlForLatex;
  E.splitMath = splitMath;
  E.ommlInline = ommlInline;

})();

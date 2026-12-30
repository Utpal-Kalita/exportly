/* Exportly — DOM to Markdown. Tuned for ChatGPT's rendered answers. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

  const SKIP_TAGS = /^(button|svg|style|script|noscript|template|select|textarea|audio|video|canvas|iframe|form|nav)$/i;

  function shouldSkip(el) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'input') return el.type !== 'checkbox';
    if (SKIP_TAGS.test(tag)) return true;
    if (el.getAttribute('aria-hidden') === 'true') return true;
    const cls = el.getAttribute('class') || '';
    if (/(^|\s)(sr-only|visually-hidden)(\s|$)/.test(cls)) return true;
    if (el.matches('[data-testid*="reasoning"], [class*="reasoning"], [data-testid*="copy-code"]')) return true;
    return false;
  }

  function collapse(text) {
    return String(text || '').replace(/[ \t\r\n]+/g, ' ');
  }

  function escapeText(text) {
    return collapse(text)
      .replace(/\\/g, '\\\\')
      .replace(/<(?=[A-Za-z/!?])/g, '\\<');
  }

  function texOf(el) {
    const annotation = el.querySelector('annotation[encoding="application/x-tex"]');
    if (annotation && annotation.textContent.trim()) return annotation.textContent.trim();
    const math = el.querySelector('math');
    if (math) {
      const fallback = math.querySelector('annotation');
      if (fallback && fallback.textContent.trim()) return fallback.textContent.trim();
    }
    return null;
  }

  function isMathNode(el) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'math') return true;
    const cls = el.getAttribute('class') || '';
    return /(^|\s)katex(-display)?(\s|$)/.test(cls);
  }

  function isDisplayMath(el) {
    const tag = el.tagName.toLowerCase();
    if (el.classList.contains('katex-display')) return true;
    if (tag === 'math') return el.getAttribute('display') === 'block';
    const parent = el.parentElement;
    return !!(parent && parent.classList && parent.classList.contains('katex-display'));
  }

  function inlineCode(text) {
    let fence = '`';
    while (text.indexOf(fence) !== -1) fence += '`';
    const pad = /^`|`$/.test(text) ? ' ' : '';
    return fence + pad + text + pad + fence;
  }

  function langFromPre(pre, code) {
    const cls = (code.getAttribute('class') || '') + ' ' + (pre.getAttribute('class') || '');
    const match = cls.match(/language-([A-Za-z0-9+#._-]{1,24})/);
    if (match) return match[1];
    const header = pre.firstElementChild;
    if (header && header !== code && !header.contains(code)) {
      const text = collapse(header.innerText || header.textContent).trim();
      const cleaned = text.replace(/copy code|copy|edit|run|download|save|share/gi, '').trim();
      if (/^[A-Za-z0-9+#._-]{1,24}$/.test(cleaned)) return cleaned;
    }
    return '';
  }

  function renderPre(pre) {
    const code = pre.querySelector('code') || pre;
    let text = code.textContent || '';
    text = text.replace(/\r\n/g, '\n').replace(/\n+$/, '');
    if (!text.trim()) return '';
    let fence = '```';
    while (text.indexOf(fence) !== -1) fence += '`';
    const lang = langFromPre(pre, code);
    return '\n\n' + fence + lang + '\n' + text + '\n' + fence + '\n\n';
  }

  function renderLink(el, ctx) {
    const raw = el.getAttribute('href') || '';
    const text = walk(el, ctx).trim();
    if (!raw || /^javascript:/i.test(raw)) return text;
    let href = raw;
    try {
      href = new URL(raw, location.href).href;
    } catch (err) {
      href = raw;
    }
    if (!text || text === href) return '<' + href + '>';
    return '[' + text.replace(/\]/g, '\\]') + '](' + href.replace(/\)/g, '%29') + ')';
  }

  function renderImage(el) {
    const src = el.getAttribute('src') || el.getAttribute('data-src') || '';
    const alt = collapse(el.getAttribute('alt') || '').replace(/[[\]]/g, '').trim() || 'image';
    if (!src) return '';
    if (/^blob:/i.test(src)) return '\n\n![' + alt + '](image-attached-in-chatgpt)\n\n';
    return '\n\n![' + alt + '](' + src + ')\n\n';
  }

  function renderQuote(el, ctx) {
    const inner = walk(el, ctx).trim();
    if (!inner) return '';
    const quoted = inner
      .split('\n')
      .map(function (line) {
        return line ? '> ' + line : '>';
      })
      .join('\n');
    return '\n\n' + quoted + '\n\n';
  }

  function cellText(cell, ctx) {
    return walk(cell, ctx)
      .replace(/\s*\n+\s*/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  }

  function renderTable(table, ctx) {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (!rows.length) return '';
    const grid = rows.map(function (row) {
      return Array.from(row.children)
        .filter(function (cell) {
          return /^(td|th)$/i.test(cell.tagName);
        })
        .map(function (cell) {
          return cellText(cell, ctx);
        });
    }).filter(function (row) { return row.length; });
    if (!grid.length) return '';

    const columns = Math.max.apply(null, grid.map(function (row) { return row.length; }));
    const normalised = grid.map(function (row) {
      const copy = row.slice();
      while (copy.length < columns) copy.push('');
      return copy;
    });

    const aligns = Array.from(rows[0].children)
      .filter(function (cell) { return /^(td|th)$/i.test(cell.tagName); })
      .map(function (cell) {
        const style = (cell.getAttribute('style') || '').toLowerCase();
        if (style.indexOf('center') !== -1) return 'center';
        if (style.indexOf('right') !== -1) return 'right';
        if (style.indexOf('left') !== -1) return 'left';
        return '';
      });

    const line = function (cells) { return '| ' + cells.join(' | ') + ' |'; };
    const divider = '| ' + Array.from({ length: columns }).map(function (_, i) {
      if (aligns[i] === 'center') return ':---:';
      if (aligns[i] === 'right') return '---:';
      if (aligns[i] === 'left') return ':---';
      return '---';
    }).join(' | ') + ' |';

    const head = normalised[0];
    const body = normalised.slice(1);
    return '\n\n' + [line(head), divider].concat(body.map(line)).join('\n') + '\n\n';
  }

  function renderListItem(li, ctx) {
    const parts = [];
    const nested = [];
    const children = Array.from(li.childNodes);
    for (const child of children) {
      if (child.nodeType === 1 && /^(ul|ol)$/i.test(child.tagName)) {
        const sub = renderList(child, ctx).trim();
        if (sub) {
          nested.push(sub.split('\n').map(function (line) { return line ? '  ' + line : ''; }).join('\n'));
        }
      } else {
        parts.push(one(child, ctx));
      }
    }
    const main = parts.join('').replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
    return [main].concat(nested).filter(Boolean).join('\n');
  }

  function renderList(list, ctx) {
    const ordered = list.tagName.toLowerCase() === 'ol';
    const start = parseInt(list.getAttribute('start') || '1', 10) || 1;
    const items = Array.from(list.children).filter(function (child) {
      return child.tagName.toLowerCase() === 'li';
    });
    if (!items.length) return walk(list, ctx);

    const lines = items.map(function (li, i) {
      const marker = ordered ? start + i + '. ' : '- ';
      const body = renderListItem(li, ctx);
      const pad = ' '.repeat(marker.length);
      const parts = body.split('\n');
      return marker + parts[0] + parts.slice(1).map(function (line) {
        return line ? '\n' + pad + line : '\n';
      }).join('');
    });
    return '\n\n' + lines.join('\n') + '\n\n';
  }

  function one(node, ctx) {
    if (node.nodeType === 3) return escapeText(node.nodeValue);
    if (node.nodeType !== 1) return '';
    const el = node;
    if (shouldSkip(el)) return '';

    if (isMathNode(el)) {
      const tex = texOf(el);
      if (tex) {
        return isDisplayMath(el) ? '\n\n$$\n' + tex + '\n$$\n\n' : '$' + tex + '$';
      }
    }

    const tag = el.tagName.toLowerCase();
    switch (tag) {
      case 'pre':
        return renderPre(el);
      case 'code':
        return inlineCode(el.textContent || '');
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': {
        const text = walk(el, ctx).replace(/\s+/g, ' ').trim();
        return text ? '\n\n' + '#'.repeat(Number(tag[1])) + ' ' + text + '\n\n' : '';
      }
      case 'p': {
        const text = walk(el, ctx).trim();
        return text ? '\n\n' + text + '\n\n' : '\n\n';
      }
      case 'br':
        return '  \n';
      case 'hr':
        return '\n\n---\n\n';
      case 'strong': case 'b': {
        const text = walk(el, ctx);
        return text.trim() ? '**' + text + '**' : text;
      }
      case 'em': case 'i': {
        const text = walk(el, ctx);
        return text.trim() ? '*' + text + '*' : text;
      }
      case 'del': case 's': case 'strike': {
        const text = walk(el, ctx);
        return text.trim() ? '~~' + text + '~~' : text;
      }
      case 'a':
        return renderLink(el, ctx);
      case 'img':
        return renderImage(el);
      case 'ul': case 'ol':
        return renderList(el, ctx);
      case 'li':
        return walk(el, ctx);
      case 'blockquote':
        return renderQuote(el, ctx);
      case 'table':
        return renderTable(el, ctx);
      case 'input':
        return el.type === 'checkbox' ? (el.checked ? '[x] ' : '[ ] ') : '';
      case 'summary': {
        const text = walk(el, ctx).trim();
        return text ? '\n\n**' + text + '**\n\n' : '';
      }
      case 'details': case 'figure': case 'figcaption': {
        const text = walk(el, ctx).trim();
        return text ? '\n\n' + text + '\n\n' : '';
      }
      default:
        return walk(el, ctx);
    }
  }

  function walk(node, ctx) {
    let out = '';
    const kids = node.childNodes;
    for (let i = 0; i < kids.length; i++) out += one(kids[i], ctx);
    return out;
  }

  /* Collapse blank runs and trailing spaces, but never inside fenced code. */
  function tidy(markdown) {
    const lines = String(markdown).replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inFence = null;
    for (const line of lines) {
      const fenceMatch = line.match(/^(`{3,})/);
      if (fenceMatch) {
        if (!inFence) inFence = fenceMatch[1];
        else if (line.trim().startsWith(inFence) && line.trim() === inFence) inFence = null;
        out.push(line);
        continue;
      }
      if (inFence) {
        out.push(line);
        continue;
      }
      const trimmed = line.replace(/[ \t]+$/, '');
      if (!trimmed && out.length && !out[out.length - 1]) continue;
      out.push(trimmed);
    }
    while (out.length && !out[0]) out.shift();
    while (out.length && !out[out.length - 1]) out.pop();
    return out.join('\n') + '\n';
  }

  E.nodeToMarkdown = function (root) {
    return tidy(walk(root, { depth: 0 }));
  };

  E.answerMarkdown = function (turn) {
    return E.nodeToMarkdown(turn.root);
  };

  E.buildMarkdown = function (turns, opts) {
    const options = opts || {};
    const settings = E.settings;
    const parts = [];

    const head = [];
    if (settings.includeTitle) {
      head.push('# ' + (options.title || 'ChatGPT answer'));
      const meta = [];
      if (settings.includeDate) meta.push('Exported from ChatGPT on ' + E.dateTokens(new Date()).pretty);
      if (options.url) meta.push('Source: ' + options.url);
      if (meta.length) head.push('_' + meta.join(' · ') + '_');
    }

    turns.forEach(function (turn, i) {
      const chunk = [];
      if (turns.length > 1) chunk.push('## Answer ' + (i + 1));
      if (settings.includeQuestion && turn.question) {
        chunk.push('> **You:** ' + turn.question.replace(/\n+/g, ' '));
      }
      chunk.push(E.nodeToMarkdown(turn.root).trim());
      parts.push(chunk.join('\n\n'));
    });

    const body = parts.join('\n\n---\n\n');
    return tidy(head.length ? head.join('\n\n') + '\n\n' + body : body);
  };
})();

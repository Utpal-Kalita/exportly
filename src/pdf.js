/* Exportly — PDF renderer.
   Clones the answer, inlines its CSS, rasterises it with an SVG foreignObject,
   then writes one JPEG per page into a PDF built here. No third-party code. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

  const PAGE_WIDTH_PX = 794; // A4 at 96 dpi
  const PAGE_SIZES = {
    a4: { width: 595.28, height: 841.89 },
    letter: { width: 612, height: 792 }
  };
  const MARGIN_PT = { none: 0, narrow: 18, normal: 36 };

  function collectCss() {
    let css = '';
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = sheet.cssRules;
        if (!rules) continue;
        for (const rule of Array.from(rules)) css += rule.cssText + '\n';
      } catch (err) {
        /* cross-origin sheet: skip */
      }
    }
    return css;
  }

  const BASE_CSS = `
    .exply-root, .exply-root * { box-sizing: border-box; }
    .exply-root {
      font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 15px; line-height: 1.6; color: #111827; background: #ffffff;
      padding: 4px 0 8px; width: ${PAGE_WIDTH_PX}px; word-wrap: break-word;
    }
    .exply-root h1, .exply-root h2, .exply-root h3,
    .exply-root h4, .exply-root h5, .exply-root h6 {
      color: #0b1220; line-height: 1.25; margin: 1.2em 0 0.5em; font-weight: 650;
    }
    .exply-root h1 { font-size: 26px; } .exply-root h2 { font-size: 21px; }
    .exply-root h3 { font-size: 18px; } .exply-root h4 { font-size: 16px; }
    .exply-root p { margin: 0 0 0.85em; }
    .exply-root ul, .exply-root ol { margin: 0 0 0.9em 1.4em; padding: 0; }
    .exply-root li { margin: 0.25em 0; }
    .exply-root pre {
      background: #f6f7f9; border: 1px solid #e3e6ea; border-radius: 8px;
      padding: 12px 14px; margin: 0 0 1em; overflow: visible; white-space: pre-wrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
      font-size: 12.5px; line-height: 1.5; color: #1f2937;
    }
    .exply-root code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
      font-size: 12.5px; background: #f3f4f6; border-radius: 4px; padding: 1px 4px;
    }
    .exply-root pre code { background: transparent; padding: 0; font-size: 12.5px; }
    .exply-root table { border-collapse: collapse; width: 100%; margin: 0 0 1em; font-size: 13px; }
    .exply-root th, .exply-root td { border: 1px solid #d7dbe0; padding: 6px 9px; text-align: left; vertical-align: top; }
    .exply-root th { background: #f3f4f6; font-weight: 600; }
    .exply-root blockquote { border-left: 3px solid #d7dbe0; margin: 0 0 1em; padding: 0 0 0 14px; color: #374151; }
    .exply-root img { max-width: 100%; height: auto; }
    .exply-root hr { border: none; border-top: 1px solid #e3e6ea; margin: 1.4em 0; }
    .exply-root .katex-display { margin: 0.8em 0; text-align: center; }
    .exply-root .exply-img-missing {
      display: inline-block; border: 1px dashed #c7ccd3; border-radius: 6px;
      padding: 6px 10px; color: #6b7280; font-size: 12px;
    }
    .exply-root .exply-tex {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 13px; color: #111827;
    }
    .exply-root .exply-tex--block { display: block; margin: 0.7em 0; text-align: center; }
    .exply-header { border-bottom: 1px solid #e3e6ea; padding-bottom: 14px; margin-bottom: 20px; }
    .exply-header h1 { margin: 0 0 6px; font-size: 24px; }
    .exply-header .exply-meta { color: #6b7280; font-size: 12px; }
  `;


  function prepareMath(root) {
    const nodes = Array.from(root.querySelectorAll('.katex, .katex-display, math'));
    nodes.forEach(function (node) {
      if (!root.contains(node)) return;
      const annotation = node.querySelector('annotation[encoding="application/x-tex"]') ||
        node.querySelector('annotation');
      const tex = annotation && annotation.textContent ? annotation.textContent.trim() : '';
      if (!tex) return;
      const display = node.classList.contains('katex-display') || node.getAttribute('display') === 'block';
      const replacement = document.createElement(display ? 'div' : 'span');
      replacement.className = 'exply-tex' + (display ? ' exply-tex--block' : '');
      replacement.textContent = display ? '$$ ' + tex + ' $$' : '$' + tex + '$';
      const outer = node.closest('.katex-display') || node;
      if (outer.parentNode) outer.replaceWith(replacement);
    });
  }

  function stripChrome(root) {
    const clone = root.cloneNode(true);
    clone.querySelectorAll('button, [data-testid*="copy-code"], [class*="copy-code"]').forEach(function (node) {
      node.remove();
    });
    clone.querySelectorAll('[data-testid*="reasoning"], [class*="reasoning"]').forEach(function (node) {
      node.remove();
    });
    clone.querySelectorAll('[aria-hidden="true"]').forEach(function (node) {
      if (node.tagName && node.tagName.toLowerCase() === 'svg') return;
      node.remove();
    });
    prepareMath(clone);
    return clone;
  }

  async function inlineImages(root) {
    const images = Array.from(root.querySelectorAll('img'));
    for (const img of images) {
      const src = img.getAttribute('src') || '';
      let dataUrl = null;
      if (/^data:/i.test(src)) {
        dataUrl = src;
      } else if (src) {
        try {
          const response = await fetch(src, { credentials: 'include' });
          if (response.ok) {
            const blob = await response.blob();
            if (blob.size < 8 * 1024 * 1024) dataUrl = await E.blobToDataUrl(blob);
          }
        } catch (err) {
          dataUrl = null;
        }
      }
      if (dataUrl) {
        img.setAttribute('src', dataUrl);
      } else {
        const placeholder = document.createElement('span');
        placeholder.className = 'exply-img-missing';
        placeholder.textContent = '[image: ' + (img.getAttribute('alt') || 'not available offline') + ']';
        img.replaceWith(placeholder);
      }
    }
  }

  function buildSvg(width, height, html) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' +
      '<foreignObject x="0" y="0" width="100%" height="100%">' +
      '<div xmlns="http://www.w3.org/1999/xhtml">' + html + '</div>' +
      '</foreignObject></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('render-failed')); };
      img.src = src;
    });
  }

  async function rasterise(content, cssText) {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + PAGE_WIDTH_PX +
      'px;background:#ffffff;z-index:-1;';
    const style = document.createElement('style');
    style.textContent = cssText + BASE_CSS;
    host.appendChild(style);
    const root = document.createElement('div');
    root.className = 'exply-root';
    root.appendChild(content);
    host.appendChild(root);
    document.body.appendChild(host);

    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const height = Math.ceil(host.getBoundingClientRect().height);
      if (!height) throw new Error('empty-render');
      const html = '<style>' + (cssText + BASE_CSS).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</style>' +
        new XMLSerializer().serializeToString(root);
      const image = await loadImage(buildSvg(PAGE_WIDTH_PX, height, html));
      return { image: image, width: PAGE_WIDTH_PX, height: height };
    } finally {
      host.remove();
    }
  }

  /* Minimal PDF writer: one JPEG image per page. */
  function bytesFromJpegDataUrl(dataUrl) {
    const base64 = String(dataUrl).split(',')[1] || '';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function fmt(n) {
    return (Math.round(n * 100) / 100).toString();
  }

  function assemblePdf(pages, pageWidth, pageHeight, margin) {
    const encoder = new TextEncoder();
    const parts = [];
    const offsets = [];
    let position = 0;

    const write = function (data) {
      const bytes = typeof data === 'string' ? encoder.encode(data) : data;
      parts.push(bytes);
      position += bytes.length;
    };
    const startObject = function (number) {
      offsets[number - 1] = position;
      write(number + ' 0 obj\n');
    };

    write('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    startObject(1);
    write('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    const kids = pages.map(function (_, i) { return (3 + i * 3) + ' 0 R'; }).join(' ');
    startObject(2);
    write('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids + '] >>\nendobj\n');

    pages.forEach(function (page, index) {
      const pageNumber = 3 + index * 3;
      const contentNumber = pageNumber + 1;
      const imageNumber = pageNumber + 2;

      startObject(pageNumber);
      write('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + fmt(pageWidth) + ' ' + fmt(pageHeight) + '] ' +
        '/Resources << /XObject << /Im0 ' + imageNumber + ' 0 R >> >> /Contents ' + contentNumber + ' 0 R >>\nendobj\n');

      const content = 'q\n' + fmt(page.drawWidth) + ' 0 0 ' + fmt(page.drawHeight) + ' ' +
        fmt(margin) + ' ' + fmt(pageHeight - margin - page.drawHeight) + ' cm\n/Im0 Do\nQ\n';
      startObject(contentNumber);
      write('<< /Length ' + encoder.encode(content).length + ' >>\nstream\n' + content + 'endstream\nendobj\n');

      startObject(imageNumber);
      write('<< /Type /XObject /Subtype /Image /Width ' + page.width + ' /Height ' + page.height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + page.bytes.length + ' >>\nstream\n');
      write(page.bytes);
      write('\nendstream\nendobj\n');
    });

    const infoNumber = 3 + pages.length * 3;
    startObject(infoNumber);
    write('<< /Producer (Exportly) /Creator (Exportly for ChatGPT) >>\nendobj\n');

    const xrefPosition = position;
    const total = infoNumber + 1;
    let xref = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (let i = 0; i < infoNumber; i++) {
      xref += String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n';
    }
    write(xref);
    write('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info ' + infoNumber + ' 0 R >>\n' +
      'startxref\n' + xrefPosition + '\n%%EOF\n');

    return new Blob(parts, { type: 'application/pdf' });
  }

  function sliceToPdf(image, widthPx, heightPx, options) {
    const page = PAGE_SIZES[options.page] || PAGE_SIZES.a4;
    const margin = MARGIN_PT[options.margin] != null ? MARGIN_PT[options.margin] : MARGIN_PT.normal;
    const usableWidth = page.width - margin * 2;
    const usableHeight = page.height - margin * 2;
    const scale = options.quality === 'standard' ? 1.5 : 2;
    const pageHeightPx = Math.floor((usableHeight / usableWidth) * widthPx);
    const pageCount = Math.max(1, Math.ceil(heightPx / pageHeightPx));
    const pages = [];

    for (let index = 0; index < pageCount; index++) {
      const sliceTop = index * pageHeightPx;
      const sliceHeight = Math.min(pageHeightPx, heightPx - sliceTop);
      if (sliceHeight <= 0) break;

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(widthPx * scale);
      canvas.height = Math.round(sliceHeight * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, sliceTop, widthPx, sliceHeight, 0, 0, canvas.width, canvas.height);

      if (pageCount > 1) {
        ctx.fillStyle = '#9aa0a6';
        ctx.font = (11 * scale) + 'px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText((index + 1) + ' / ' + pageCount, canvas.width - 24 * scale, canvas.height - 14 * scale);
      }

      pages.push({
        bytes: bytesFromJpegDataUrl(canvas.toDataURL('image/jpeg', 0.9)),
        width: canvas.width,
        height: canvas.height,
        drawWidth: usableWidth,
        drawHeight: (sliceHeight / widthPx) * usableWidth
      });
      canvas.width = 0;
      canvas.height = 0;
    }

    return assemblePdf(pages, page.width, page.height, margin);
  }

  E.buildPdf = async function (turns, options) {
    const opts = Object.assign({ page: 'a4', margin: 'normal', quality: 'high', title: 'ChatGPT answer' }, options || {});

    const holder = document.createElement('div');
    const header = document.createElement('div');
    header.className = 'exply-header';
    const heading = document.createElement('h1');
    heading.textContent = opts.title || 'ChatGPT answer';
    const meta = document.createElement('div');
    meta.className = 'exply-meta';
    meta.textContent = 'Exported from ChatGPT · ' + E.dateTokens(new Date()).pretty +
      (opts.url ? ' · ' + opts.url : '');
    header.appendChild(heading);
    header.appendChild(meta);
    holder.appendChild(header);

    turns.forEach(function (turn, index) {
      if (turns.length > 1) {
        const label = document.createElement('h2');
        label.textContent = 'Answer ' + (index + 1);
        holder.appendChild(label);
      }
      if (E.settings.includeQuestion && turn.question) {
        const quote = document.createElement('blockquote');
        quote.textContent = 'You: ' + turn.question;
        holder.appendChild(quote);
      }
      holder.appendChild(stripChrome(turn.root));
      if (index < turns.length - 1) {
        holder.appendChild(document.createElement('hr'));
      }
    });

    try {
      await inlineImages(holder);
      const raster = await rasterise(holder, '');
      return sliceToPdf(raster.image, raster.width, raster.height, opts);
    } catch (err) {
      throw new Error('Could not render this answer as a PDF. Try Markdown instead.');
    }
  };
})();

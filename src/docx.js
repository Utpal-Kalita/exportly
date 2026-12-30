/* Exportly — Markdown to Word (.docx). No dependencies: a stored ZIP plus the OOXML parts. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

  function stripInline(text) {
    return String(text)
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/<[^>]+>/g, '')
      .trim();
  }

  function splitRow(line) {
    return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (cell) {
      return stripInline(cell.trim());
    });
  }

  function parseBlocks(markdown) {
    const lines = markdown.split('\n');
    const blocks = [];
    let paragraphLines = [];
    let code = null;

    function flushParagraph() {
      if (paragraphLines.length) {
        blocks.push({ type: 'p', text: stripInline(paragraphLines.join(' ').trim()) });
        paragraphLines = [];
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^(`{3,}|~{3,})(.*)$/);
      if (code) {
        if (fence && line.trim().indexOf(code.fence) === 0) {
          blocks.push({ type: 'code', lang: code.lang, text: code.lines.join('\n') });
          code = null;
        } else {
          code.lines.push(line);
        }
        continue;
      }
      if (fence) {
        flushParagraph();
        code = { fence: fence[1], lang: (fence[2] || '').trim(), lines: [] };
        continue;
      }
      if (!line.trim()) { flushParagraph(); continue; }
      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) {
        flushParagraph();
        blocks.push({ type: 'h', level: heading[1].length, text: stripInline(heading[2]) });
        continue;
      }
      if (/^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/.test(line.trim())) {
        flushParagraph();
        blocks.push({ type: 'hr' });
        continue;
      }
      if (/^>\s?/.test(line)) {
        flushParagraph();
        blocks.push({ type: 'quote', text: stripInline(line.replace(/^>\s?/, '')) });
        continue;
      }
      const bullet = line.match(/^(\s*)[-*+]\s+(.*)$/);
      if (bullet) {
        flushParagraph();
        blocks.push({ type: 'li', ordered: false, depth: Math.floor(bullet[1].length / 2), text: stripInline(bullet[2]) });
        continue;
      }
      const numbered = line.match(/^(\s*)(\d+)[.)]\s+(.*)$/);
      if (numbered) {
        flushParagraph();
        blocks.push({ type: 'li', ordered: true, marker: numbered[2], depth: Math.floor(numbered[1].length / 2), text: stripInline(numbered[3]) });
        continue;
      }
      if (/^\|.*\|$/.test(line.trim()) && /^\|[\s:|-]+\|$/.test((lines[i + 1] || '').trim())) {
        flushParagraph();
        const rows = [];
        const header = splitRow(line);
        i += 2;
        while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
          rows.push(splitRow(lines[i]));
          i++;
        }
        i--;
        blocks.push({ type: 'table', header: header, rows: rows });
        continue;
      }
      paragraphLines.push(line.trim());
    }
    if (code) blocks.push({ type: 'code', lang: code.lang, text: code.lines.join('\n') });
    flushParagraph();
    return blocks;
  }

  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zipStore(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

    files.forEach(function (file) {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = typeof file.data === 'string' ? encoder.encode(file.data) : file.data;
      const crc = crc32(dataBytes);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      local.set(nameBytes, 30);
      chunks.push(local, dataBytes);

      const entry = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(entry.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      entry.set(nameBytes, 46);
      central.push(entry);

      offset += local.length + dataBytes.length;
    });

    const centralSize = central.reduce(function (sum, entry) { return sum + entry.length; }, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    const all = chunks.concat(central, [end]);
    const total = all.reduce(function (sum, part) { return sum + part.length; }, 0);
    const out = new Uint8Array(total);
    let at = 0;
    all.forEach(function (part) { out.set(part, at); at += part.length; });
    return out;
  }

  function xmlEscape(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function runsFrom(text, options) {
    const opts = options || {};
    return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map(function (piece) {
      const bold = /^\*\*[^*]+\*\*$/.test(piece);
      const code = /^`[^`]+`$/.test(piece);
      const body = bold ? piece.slice(2, -2) : code ? piece.slice(1, -1) : piece;
      const props = [];
      if (bold) props.push('<w:b/>');
      if (code || opts.mono) {
        props.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>');
        props.push('<w:color w:val="B3121B"/>');
      }
      return '<w:r>' + (props.length ? '<w:rPr>' + props.join('') + '</w:rPr>' : '') +
        '<w:t xml:space="preserve">' + xmlEscape(body) + '</w:t></w:r>';
    }).join('');
  }

  function runsWithMath(text) {
    const split = E.splitMath;
    if (!split || !E.ommlForLatex) return runsFrom(text);
    return split(String(text)).map(function (part) {
      if (part.plain !== undefined) return part.plain ? runsFrom(part.plain) : '';
      const body = '<m:oMath>' + E.ommlForLatex(part.math) + '</m:oMath>';
      return part.display ? '<m:oMathPara>' + body + '</m:oMathPara>' : body;
    }).join('');
  }

  function paragraph(text, style, extra) {
    const pPr = (style ? '<w:pStyle w:val="' + style + '"/>' : '') + (extra || '');
    return '<w:p>' + (pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '') + runsWithMath(text) + '</w:p>';
  }

  E.buildDocx = function (turns, opts) {
    const options = opts || {};
    const title = options.title || 'ChatGPT answer';
    let markdown = E.buildMarkdown(turns, { title: title, url: options.url });
    const lines = markdown.split('\n');
    let meta = '';
    if (lines[0] && /^#\s+/.test(lines[0])) lines.shift();
    for (let i = 0; i < Math.min(lines.length, 3); i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (/^_.+_$/.test(line)) {
        meta = line.replace(/^_+/, '').replace(/_+$/, '');
        lines.splice(i, 1);
      }
      break;
    }
    markdown = lines.join('\n').replace(/^\s+/, '');

    const mathify = function (t) { return t; }; // OMML typesets maths; text keeps its LaTeX
    const blocks = parseBlocks(markdown).map(function (block) {
      if (block.type === 'code') return block;
      const copy = Object.assign({}, block);
      if (typeof copy.text === 'string') copy.text = mathify(copy.text);
      if (Array.isArray(copy.header)) copy.header = copy.header.map(mathify);
      if (Array.isArray(copy.rows)) copy.rows = copy.rows.map(function (row) { return row.map(mathify); });
      return copy;
    });
    const body = [paragraph(title, 'Heading1')];
    if (meta) body.push(paragraph(meta, 'Quote'));

    blocks.forEach(function (block) {
      if (block.type === 'h') {
        body.push(paragraph(block.text, 'Heading' + Math.min(block.level, 3)));
      } else if (block.type === 'p') {
        body.push(paragraph(block.text));
      } else if (block.type === 'quote') {
        body.push(paragraph(block.text, 'Quote'));
      } else if (block.type === 'li') {
        body.push(paragraph((block.ordered ? (block.marker || '1') + '. ' : '\u2022 ') + block.text, null,
          '<w:ind w:left="' + (360 + block.depth * 360) + '"/>'));
      } else if (block.type === 'hr') {
        body.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D9D9E3"/></w:pBdr></w:pPr></w:p>');
      } else if (block.type === 'code') {
        block.text.split('\n').forEach(function (line) {
          body.push('<w:p><w:pPr><w:shd w:val="clear" w:fill="F4F5F7"/></w:pPr>' +
            '<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="18"/></w:rPr>' +
            '<w:t xml:space="preserve">' + xmlEscape(line || ' ') + '</w:t></w:r></w:p>');
        });
      } else if (block.type === 'table') {
        const rows = [block.header].concat(block.rows);
        let cols = 1;
        rows.forEach(function (row) { cols = Math.max(cols, row.length); });
        const cellXml = function (text, header) {
          return '<w:tc><w:tcPr><w:tcW w:w="' + Math.floor(9000 / cols) + '" w:type="dxa"/>' +
            (header ? '<w:shd w:val="clear" w:fill="F3F4F6"/>' : '') + '</w:tcPr>' +
            '<w:p><w:r>' + (header ? '<w:rPr><w:b/></w:rPr>' : '') +
            '<w:t xml:space="preserve">' + xmlEscape(text || '') + '</w:t></w:r></w:p></w:tc>';
        };
        const rowXml = rows.map(function (row, index) {
          const cells = [];
          for (let c = 0; c < cols; c++) cells.push(cellXml(row[c] || '', index === 0));
          return '<w:tr>' + cells.join('') + '</w:tr>';
        }).join('');
        body.push('<w:tbl><w:tblPr><w:tblBorders>' +
          ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
            .map(function (side) { return '<w:' + side + ' w:val="single" w:sz="4" w:color="D9D9E3"/>'; }).join('') +
          '</w:tblBorders></w:tblPr>' + rowXml + '</w:tbl><w:p/>');
      }
    });

    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>' +
      body.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>' +
      '</w:body></w:document>';

    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:pPr><w:ind w:left="567"/></w:pPr><w:rPr><w:i/><w:color w:val="4B5563"/></w:rPr></w:style>' +
      '</w:styles>';

    const bytes = zipStore([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>' },
      { name: 'word/document.xml', data: documentXml },
      { name: 'word/styles.xml', data: stylesXml }
    ]);

    return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  };
})();

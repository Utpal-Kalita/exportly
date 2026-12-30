/* Exportly — shared helpers. Runs in the content-script world. */
(function () {
  'use strict';
  const E = (window.EXPORTLY = window.EXPORTLY || {});

  E.VERSION = '1.0.0';
  E.BRAND = 'Exportly';

  E.DEFAULTS = {
    format: 'md', // md | pdf | both
    includeTitle: true,
    includeDate: true,
    includeQuestion: true,
    filenameTemplate: '{title} - {date}',
    pdfPage: 'a4', // a4 | letter
    pdfMargin: 'normal', // none | narrow | normal
    pdfQuality: 'high', // standard | high
    buttonVisibility: 'always', // always | hover
    license: null
  };

  E.settings = Object.assign({}, E.DEFAULTS);

  E.loadSettings = function () {
    return new Promise(function (resolve) {
      try {
        chrome.storage.sync.get(E.DEFAULTS, function (stored) {
          E.settings = Object.assign({}, E.DEFAULTS, stored || {});
          resolve(E.settings);
        });
      } catch (err) {
        resolve(E.settings);
      }
    });
  };

  E.saveSettings = function (patch) {
    Object.assign(E.settings, patch);
    return new Promise(function (resolve) {
      try {
        chrome.storage.sync.set(patch, function () {
          resolve(E.settings);
        });
      } catch (err) {
        resolve(E.settings);
      }
    });
  };

  const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]/g;

  E.slug = function (input, max) {
    let s = String(input == null ? '' : input)
      .replace(ILLEGAL, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/, '');
    if (!s) s = 'chatgpt-export';
    if (max && s.length > max) s = s.slice(0, max).trim();
    return s;
  };

  E.pad = function (n) {
    return String(n).padStart(2, '0');
  };

  E.dateTokens = function (date) {
    const d = date || new Date();
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December'];
    const hours = d.getHours();
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours < 12 ? 'am' : 'pm';
    return {
      iso: d.getFullYear() + '-' + E.pad(d.getMonth() + 1) + '-' + E.pad(d.getDate()),
      time: E.pad(d.getHours()) + '-' + E.pad(d.getMinutes()),
      pretty:
        d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() +
        ', ' + h12 + ':' + E.pad(d.getMinutes()) + ' ' + ampm
    };
  };

  E.buildFilename = function (opts) {
    const now = E.dateTokens(new Date());
    const tokens = {
      '{title}': E.slug(opts.title || 'ChatGPT', 70),
      '{date}': now.iso,
      '{time}': now.time,
      '{index}': String(opts.index || 1),
      '{count}': String(opts.count || 1),
      '{format}': opts.ext || 'md'
    };
    let name = E.settings.filenameTemplate || '{title} - {date}';
    Object.keys(tokens).forEach(function (key) {
      name = name.split(key).join(tokens[key]);
    });
    name = E.slug(name, 110);
    if (opts.count > 1) name += ' - ' + opts.count + ' answers';
    return name + '.' + opts.ext;
  };

  E.download = function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 60000);
  };

  E.blobToDataUrl = function (blob) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result));
      };
      reader.onerror = function () {
        reject(reader.error);
      };
      reader.readAsDataURL(blob);
    });
  };

  E.copyText = async function (text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      area.remove();
      return ok;
    }
  };
})();

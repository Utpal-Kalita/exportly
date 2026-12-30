/* Exportly — the Download button on each answer. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

  const ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' +
    '<path fill="currentColor" d="M8 1.6a.75.75 0 0 1 .75.75v6.2l2.02-2.02a.75.75 0 1 1 1.06 1.06L8.53 10.9a.75.75 0 0 1-1.06 0L4.17 7.59a.75.75 0 1 1 1.06-1.06l2.02 2.02v-6.2A.75.75 0 0 1 8 1.6ZM2.75 11a.75.75 0 0 1 .75.75v1.5c0 .14.11.25.25.25h8.5c.14 0 .25-.11.25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-1.5A.75.75 0 0 1 2.75 11Z"/>' +
    '</svg>';

  let toastHost = null;

  function ensureToastHost() {
    if (toastHost && document.body.contains(toastHost)) return toastHost;
    toastHost = document.createElement('div');
    toastHost.className = 'exply-toasts';
    document.body.appendChild(toastHost);
    return toastHost;
  }

  E.toast = function (message, kind, ms) {
    const host = ensureToastHost();
    const el = document.createElement('div');
    el.className = 'exply-toast' + (kind ? ' exply-toast--' + kind : '');
    el.setAttribute('role', 'status');
    el.textContent = message;
    host.appendChild(el);
    const life = ms || (kind === 'error' ? 6000 : 3600);
    setTimeout(function () {
      el.classList.add('exply-toast--out');
      setTimeout(function () { el.remove(); }, 250);
    }, life);
  };

  function closeMenus(except) {
    document.querySelectorAll('.exply-menu:not([hidden])').forEach(function (menu) {
      if (menu !== except) menu.hidden = true;
    });
    document.querySelectorAll('.exply-bar--open').forEach(function (bar) {
      if (!except || !bar.contains(except)) bar.classList.remove('exply-bar--open');
    });
  }

  document.addEventListener('click', function () { closeMenus(null); }, true);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeMenus(null);
  }, true);

  function buildBar(turn) {
    const bar = document.createElement('div');
    bar.className = 'exply-bar';
    bar.setAttribute('data-exply-index', String(turn.index));

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'exply-btn';
    button.title = 'Download this answer';
    button.setAttribute('aria-label', 'Download this answer');
    button.innerHTML = ICON + '<span>Download</span>';
    button.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      E.runExport({ scope: 'one', index: turn.index, format: E.settings.format });
    });

    const caret = document.createElement('button');
    caret.type = 'button';
    caret.className = 'exply-caret';
    caret.title = 'Choose a format';
    caret.setAttribute('aria-label', 'Choose a format');
    caret.textContent = '▾';

    const menu = document.createElement('div');
    menu.className = 'exply-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'menu');
    menu.innerHTML =
      '<button type="button" role="menuitem" data-exply-act="md">Markdown <span>.md</span></button>' +
      '<button type="button" role="menuitem" data-exply-act="pdf">PDF <span>.pdf</span></button>' +
      '<button type="button" role="menuitem" data-exply-act="word">Word <span>.docx</span></button>' +
      '<button type="button" role="menuitem" data-exply-act="all">All formats</button>' +
      '<div class="exply-menu-sep"></div>' +
      '<button type="button" role="menuitem" data-exply-act="copy">Copy Markdown</button>';

    caret.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      const open = menu.hidden;
      closeMenus(menu);
      menu.hidden = !open;
      bar.classList.toggle('exply-bar--open', open);
    });

    menu.addEventListener('click', function (event) {
      const item = event.target.closest('[data-exply-act]');
      if (!item) return;
      event.preventDefault();
      event.stopPropagation();
      menu.hidden = true;
      bar.classList.remove('exply-bar--open');
      E.runExport({ scope: 'one', index: turn.index, format: item.getAttribute('data-exply-act') });
    });

    bar.appendChild(button);
    bar.appendChild(caret);
    bar.appendChild(menu);
    return bar;
  }

  function actionRow(host) {
    return host.querySelector('[data-markdown-copy="exclude"]');
  }

  E.mountButtons = function () {
    const turns = E.getTurns();
    const seen = new Set();

    turns.forEach(function (turn) {
      const host = turn.node;
      if (!host || !host.isConnected) return;
      seen.add(host);
      if (host.querySelector('.exply-bar')) return;

      const row = actionRow(host);
      if (row) {
        host.classList.add('exply-host--row');
        const bar = buildBar(turn);
        bar.classList.add('exply-bar--row');
        row.insertBefore(bar, row.firstChild);
      } else {
        if (getComputedStyle(host).position === 'static') {
          host.style.position = 'relative';
          host.setAttribute('data-exply-positioned', '1');
        }
        host.classList.add('exply-host');
        host.appendChild(buildBar(turn));
      }
    });

    document.querySelectorAll('.exply-bar').forEach(function (bar) {
      const host = bar.closest('[data-transcript-key], [data-message-role], [data-message-author-role]');
      if (!host || !seen.has(host)) bar.remove();
    });
  };

  E.observe = function () {
    let pending = null;
    const schedule = function () {
      if (pending) return;
      pending = setTimeout(function () {
        pending = null;
        E.mountButtons();
      }, 300);
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    ['pushState', 'replaceState'].forEach(function (name) {
      const original = history[name];
      history[name] = function () {
        const result = original.apply(this, arguments);
        schedule();
        return result;
      };
    });
    setInterval(schedule, 2500);
  };
})();

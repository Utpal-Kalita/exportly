/* Exportly — popup. */
(function () {
  'use strict';

  const DEFAULTS = { format: 'md' };
  const statusEl = document.getElementById('status');
  const formatEl = document.getElementById('format');
  const exportOne = document.getElementById('export-one');
  const exportAll = document.getElementById('export-all');
  const copyOne = document.getElementById('copy-one');
  const settingsLink = document.getElementById('settings');

  let currentTab = null;
  let state = { format: 'md', answers: 0 };

  function setStatus(text, kind) {
    statusEl.textContent = text;
    if (kind) statusEl.setAttribute('data-kind', kind);
    else statusEl.removeAttribute('data-kind');
  }

  function setButtonsEnabled(enabled) {
    [exportOne, exportAll, copyOne].forEach(function (button) {
      button.disabled = !enabled;
    });
  }

  function paintFormat() {
    Array.from(formatEl.querySelectorAll('button')).forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.format === state.format));
    });
  }

  function send(message) {
    return new Promise(function (resolve) {
      if (!currentTab || !currentTab.id) return resolve(null);
      try {
        chrome.tabs.sendMessage(currentTab.id, message, function (response) {
          if (chrome.runtime.lastError) return resolve(null);
          resolve(response || null);
        });
      } catch (err) {
        resolve(null);
      }
    });
  }

  async function init() {
    document.getElementById('version').textContent = 'v' + (chrome.runtime.getManifest().version || '1.0.0');

    const stored = await new Promise(function (resolve) {
      chrome.storage.sync.get(DEFAULTS, function (value) { resolve(value || DEFAULTS); });
    });
    state.format = stored.format || 'md';
    paintFormat();

    const tabs = await new Promise(function (resolve) {
      chrome.tabs.query({ active: true, currentWindow: true }, resolve);
    });
    currentTab = tabs && tabs[0] ? tabs[0] : null;

    if (!currentTab || !/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(currentTab.url || '')) {
      setStatus('Open a ChatGPT conversation to export an answer.', 'error');
      setButtonsEnabled(false);
      return;
    }

    const live = await send({ type: 'EXPLY_STATE' });
    if (!live) {
      setStatus('This page has not finished loading. Reload the ChatGPT tab, then open Exportly again.', 'warn');
      setButtonsEnabled(false);
      return;
    }

    if (!live.answers) {
      setStatus('No answer on this page yet. Ask something first.', 'warn');
      setButtonsEnabled(false);
      return;
    }

    setStatus(live.answers + (live.answers === 1 ? ' answer' : ' answers') + ' on this page' +
      (live.title ? ' · ' + live.title : '') + (live.streaming ? ' · still writing' : ''));
    setButtonsEnabled(true);
  }

  async function run(scope, format) {
    setButtonsEnabled(false);
    setStatus('Preparing your download…');
    const result = await send({ type: 'EXPLY_EXPORT', scope: scope, format: format });
    setButtonsEnabled(true);
    if (!result || !result.ok) {
      setStatus('Download failed. Reload the ChatGPT tab and try again.', 'error');
      return;
    }
    if (format === 'copy') setStatus('Copied to clipboard.', 'ok');
    else setStatus('Saved to your Downloads folder.', 'ok');
    setTimeout(function () { window.close(); }, 900);
  }

  formatEl.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-format]');
    if (!button) return;
    state.format = button.dataset.format;
    paintFormat();
    chrome.storage.sync.set({ format: state.format });
  });

  exportOne.addEventListener('click', function () { run('one', state.format); });
  exportAll.addEventListener('click', function () { run('all', state.format); });
  copyOne.addEventListener('click', function () { run('one', 'copy'); });
  settingsLink.addEventListener('click', function (event) {
    event.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  init();
})();

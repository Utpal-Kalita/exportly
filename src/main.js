/* Exportly — bootstrap and export pipeline. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

  function turnsFor(scope, index) {
    const turns = E.getTurns();
    if (!turns.length) return [];
    if (scope === 'all') return turns;
    if (index) {
      const match = turns.filter(function (turn) { return turn.index === index; });
      if (match.length) return match;
    }
    return [turns[turns.length - 1]];
  }

  E.runExport = async function (request) {
    const scope = request.scope === 'all' ? 'all' : 'one';
    const format = request.format || E.settings.format || 'md';
    const turns = turnsFor(scope, request.index);

    if (!turns.length) {
      E.toast('No answer found on this page yet.', 'error');
      return { ok: false, error: 'no-answers' };
    }
    if (E.isStreaming()) {
      E.toast('ChatGPT is still writing. Exporting what is there so far.', 'warn');
    }

    const title = E.getChatTitle();
    const url = E.getConversationUrl();

    try {
      if (format === 'copy') {
        const markdown = E.buildMarkdown(turns, { title: title, url: url });
        const ok = await E.copyText(markdown);
        E.toast(ok ? 'Markdown copied to clipboard.' : 'Could not reach the clipboard.', ok ? 'ok' : 'error');
        return { ok: ok };
      }

      let saved = 0;
      if (format === 'md' || format === 'both') {
        const markdown = E.buildMarkdown(turns, { title: title, url: url });
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        E.download(blob, E.buildFilename({ title: title, index: turns[0].index, count: turns.length, ext: 'md' }));
        saved++;
      }

      if (format === 'pdf' || format === 'both') {
        const blob = await E.buildPdf(turns, {
          page: E.settings.pdfPage,
          margin: E.settings.pdfMargin,
          quality: E.settings.pdfQuality,
          title: title,
          url: url
        });
        E.download(blob, E.buildFilename({ title: title, index: turns[0].index, count: turns.length, ext: 'pdf' }));
        saved++;
      }

      if (saved === 1) E.toast('Saved to your Downloads folder.', 'ok');
      else if (saved > 1) E.toast('Saved ' + saved + ' files to your Downloads folder.', 'ok');
      return { ok: true, saved: saved, count: turns.length };
    } catch (err) {
      E.toast('Export failed: ' + (err && err.message ? err.message : 'unknown error'), 'error');
      return { ok: false, error: String((err && err.message) || err) };
    }
  };

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || !message.type) return;
    if (message.type === 'EXPLY_STATE') {
      const turns = E.getTurns();
      sendResponse({
        ok: true,
        answers: turns.length,
        title: turns.length ? E.getChatTitle() : '',
        streaming: E.isStreaming()
      });
      return true;
    }
    if (message.type === 'EXPLY_EXPORT') {
      E.runExport(message).then(sendResponse).catch(function (err) {
        sendResponse({ ok: false, error: String(err) });
      });
      return true;
    }
  });

  E.loadSettings().then(function () {
    E.mountButtons();
    E.observe();
    chrome.storage.onChanged.addListener(function (changes) {
      E.loadSettings().then(function () { E.mountButtons(); });
    });
  });
})();

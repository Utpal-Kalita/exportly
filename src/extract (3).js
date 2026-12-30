/* Exportly — finds the answers on the page.
   ChatGPT has shipped three different renderers; all three are handled:
   1. current signed-in app:  [data-transcript-key^="assistant-message"] + [data-markdown-text-style="assistant-message"]
   2. share / mobile view:    [data-message-role="assistant"] + [data-assistant-markdown-root]
   3. older message blocks:   [data-message-author-role="assistant"] + .markdown
*/
(function () {
  'use strict';
  const E = window.EXPORTLY;

  const TURN_SEL = '[data-transcript-key^="assistant-message"], [data-transcript-key^="user-message"], ' +
    '[data-message-role], [data-message-author-role]';
  const CONTENT_SEL = '[data-markdown-text-style="assistant-message"], [data-markdown-text-style="user-message"], ' +
    '[data-assistant-markdown-root], [data-assistant-markdown], [data-markdown-copy="contents"], .markdown';
  const USER_SEL = '[data-transcript-key^="user-message"], [data-message-role="user"], [data-message-author-role="user"]';

  function roleOf(node) {
    const key = node.getAttribute('data-transcript-key') || '';
    if (key.indexOf('assistant-message') === 0) return 'assistant';
    if (key.indexOf('user-message') === 0) return 'user';
    return node.getAttribute('data-message-role') || node.getAttribute('data-message-author-role') || '';
  }

  function contentRoot(node) {
    return node.querySelector(CONTENT_SEL) || node;
  }

  function clean(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  function outermost(nodes) {
    return nodes.filter(function (node) {
      const parent = node.parentElement;
      return !(parent && parent.closest(TURN_SEL));
    });
  }

  E.getTurns = function () {
    const turns = [];
    let lastQuestion = '';
    let nodes = outermost(Array.from(document.querySelectorAll(TURN_SEL)));

    if (!nodes.length) nodes = Array.from(document.querySelectorAll('.markdown'));

    for (const node of nodes) {
      const role = roleOf(node);
      const root = contentRoot(node);
      if (!root) continue;

      if (role === 'user') {
        lastQuestion = clean(root.innerText || root.textContent);
        continue;
      }
      if (role && role !== 'assistant') continue;

      const text = clean(root.innerText || root.textContent);
      if (!text) continue;

      turns.push({
        node: node,
        root: root,
        question: lastQuestion,
        messageId: node.getAttribute('data-message-id') || node.id || '',
        index: turns.length + 1
      });
    }
    return turns;
  };

  E.isStreaming = function () {
    return !!document.querySelector(
      '[data-testid="stop-button"], button[aria-label="Stop streaming"], ' +
      'button[aria-label="Stop generating"], button[aria-label="Stop"], ' +
      '[data-message-role="assistant"][aria-busy="true"]'
    );
  };

  E.getChatTitle = function () {
    const docTitle = clean(document.title).replace(/\s*[|·-]\s*ChatGPT\s*$/i, '').trim();
    if (docTitle && !/^chatgpt$/i.test(docTitle)) return docTitle;

    const heading = document.querySelector('[data-testid="conversation-title"], h1');
    if (heading) {
      const text = clean(heading.textContent);
      if (text && !/^chatgpt$/i.test(text)) return text;
    }

    const firstUser = document.querySelector(USER_SEL);
    if (firstUser) {
      const root = contentRoot(firstUser);
      const text = clean(root.innerText || root.textContent);
      if (text) return text.slice(0, 70);
    }
    return 'ChatGPT';
  };

  E.getConversationUrl = function () {
    return location.origin + location.pathname;
  };
})();

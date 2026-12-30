/* Exportly — settings page. */
(function () {
  'use strict';

  const DEFAULTS = {
    format: 'md',
    includeTitle: true,
    includeDate: true,
    includeQuestion: true,
    filenameTemplate: '{title} - {date}',
    pdfPage: 'a4',
    pdfMargin: 'normal',
    pdfQuality: 'high',
    buttonVisibility: 'always'
  };

  const textFields = ['format', 'filenameTemplate', 'pdfPage', 'pdfMargin', 'pdfQuality', 'buttonVisibility'];
  const checkFields = ['includeTitle', 'includeDate', 'includeQuestion'];
  const savedEl = document.getElementById('saved');
  let savedTimer = null;

  function flashSaved() {
    savedEl.textContent = 'Saved';
    savedEl.classList.add('saved--on');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () { savedEl.classList.remove('saved--on'); }, 1400);
  }

  function paint(settings) {
    textFields.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.value = settings[id];
    });
    checkFields.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.checked = !!settings[id];
    });
  }

  function read() {
    const patch = {};
    textFields.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) patch[id] = el.value;
    });
    checkFields.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) patch[id] = el.checked;
    });
    return patch;
  }

  document.getElementById('version').textContent = 'v' + (chrome.runtime.getManifest().version || '1.0.0');

  chrome.storage.sync.get(DEFAULTS, function (settings) {
    paint(Object.assign({}, DEFAULTS, settings || {}));
  });

  document.addEventListener('change', function (event) {
    if (!event.target.closest('.card')) return;
    const patch = read();
    if (!patch.filenameTemplate || !patch.filenameTemplate.trim()) {
      patch.filenameTemplate = DEFAULTS.filenameTemplate;
      document.getElementById('filenameTemplate').value = patch.filenameTemplate;
    }
    chrome.storage.sync.set(patch, flashSaved);
  });

  document.getElementById('reset').addEventListener('click', function () {
    chrome.storage.sync.set(DEFAULTS, function () {
      paint(DEFAULTS);
      flashSaved();
    });
  });
})();

# Exportly — ChatGPT answers as clean files

A **Download** button on every ChatGPT answer that saves it as Markdown, PDF or Word. Headings, tables, code blocks and maths come through intact, with none of the chat UI.

Chrome extension, Manifest V3, no dependencies, no network calls except fetching an image the answer already shows.

## Install on Windows Chrome (unpacked)

1. Download `exportly-1.0.0.zip` from <https://exportly.pages.dev/exportly-1.0.0.zip>, or this repository: green **Code** button -> **Download ZIP**.
2. Unzip it somewhere permanent, for example `C:\Users\<you>\Exportly`.
3. Open Chrome and go to `chrome://extensions`.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and pick the unzipped folder, the one that contains `manifest.json`.
6. Pin it: click the puzzle-piece icon in the toolbar, then the pin next to **Exportly**.

Chrome only needs the folder to stay where you put it; it loads from there on every start.

## Using it

- Open any ChatGPT conversation. Every answer carries a small **Download** button in its own action row, next to Copy, visible without hovering.
- Click **Download** and the answer is saved in your default format.
- Click the small arrow beside it for Markdown, PDF, Word, all three, or Copy Markdown.
- The toolbar popup downloads the last answer, or every answer in the conversation.
- Right-click the toolbar icon -> **Options** for the default format, file name pattern, what to include, and PDF page size and margins.

Files land in your normal Downloads folder. The button keeps working when you switch conversations inside ChatGPT without a page reload.

## Maths

Markdown keeps the original LaTeX, which is correct for Markdown. The Word file gets Office Math (`m:f`, `m:sSup`, `m:sSub`, `m:nary`), so Word shows stacked fractions and real integrals that stay editable. The PDF is rendered from the page, so maths appears exactly as ChatGPT draws it.

## What is in here

```
manifest.json        Manifest V3, permissions: storage, host chatgpt.com
src/common.js        settings, file names, download helper
src/extract.js       finds answers on the page (signed-in and shared views)
src/markdown.js      DOM to Markdown: headings, lists, tables, code, LaTeX
src/math.js          LaTeX to readable text and to Office Math
src/docx.js          Word writer: stored ZIP plus OOXML parts
src/pdf.js           self-contained PDF writer (A4, selectable text)
src/license.js       paid-tier hook, switched off in this build
src/ui.js            the per-answer Download control and its format menu
src/main.js          wiring, shortcuts, popup messages
popup/               toolbar popup
options/             settings page
styles/content.css   control styling, light and dark
icons/               16, 32, 48, 128
STORE-LISTING.md     Chrome Web Store copy, with unverified claims marked
```

## Privacy

Exportly runs in your browser: it reads the answer on your screen and writes a file. Nothing you download is uploaded, nothing is logged, there is no account, no analytics and no remote code. Your settings stay in `chrome.storage.local`.

One exception, named plainly: when a PDF includes an image from the answer, Exportly fetches that image from the address the page already loaded it from so it can be embedded. Nothing else goes out.

Permissions: `storage` keeps your settings on your device; access to `chatgpt.com` lets it see the answer you want to download. There is no background worker.

## Build

Nothing to build. Load the folder unpacked, or zip it:

```
zip -qr exportly-1.0.0.zip . -x '.*'
```

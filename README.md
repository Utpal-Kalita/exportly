# Exportly — ChatGPT answers as clean files

One button on every ChatGPT answer that saves it as Markdown or a readable PDF. Headings, tables, code blocks and LaTeX come through intact, with none of the chat UI.

Chrome extension, Manifest V3, no dependencies.

## Install on Windows Chrome (unpacked)

1. Download this repository: green **Code** button → **Download ZIP**, then unzip it somewhere permanent, for example `C:\Users\<you>\Exportly`.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder — the one that contains `manifest.json`.
5. Pin it: click the puzzle-piece icon in the toolbar, then the pin next to **Exportly**.

Chrome only needs the folder to stay where you put it; it loads from there on every start.

## Using it

- Open any ChatGPT conversation. Every answer gets a small **Export** button at its top right.
- Click it and choose Markdown, PDF, Both files, or Copy Markdown.
- The toolbar icon exports the last answer or every answer in the chat, with the format picker.
- Right-click the icon → Options for the default format, the file name pattern, what to include, and the PDF page size and margins.

Files land in your normal Downloads folder.

## Privacy

Exportly runs in your browser: it reads the answer on your screen and writes a file. Nothing you export is uploaded, nothing is logged, there is no account, no analytics and no remote code. Your settings are stored on this device only.

One exception, named plainly: when a PDF export includes an image from the answer, Exportly fetches that image from the address the page already loaded it from so it can be embedded in the PDF. Nothing is sent anywhere.

Permissions: `storage` keeps your settings on your device; access to `chatgpt.com` lets it see the answer you want to export. There is no background worker and no network request other than the image fetch above.

## What is in here

```
manifest.json        Manifest V3, permissions: storage only
src/common.js        settings, file names, download helper
src/extract.js       finds the answers on the page (both ChatGPT renderers)
src/markdown.js      DOM to Markdown: tables, code fences, LaTeX, images
src/pdf.js           PDF writer: rasterise the answer, one JPEG per page
src/ui.js            the Export button, menu and toasts
src/main.js          wiring, export pipeline
src/license.js       entitlement hook, disabled in this release
popup/               toolbar popup
options/             settings page
styles/content.css   button styles
icons/               16, 32, 48, 128
```

## Notes

- Works on `chatgpt.com` and `chat.openai.com`.
- ChatGPT renders conversations two different ways depending on the surface; both are handled.
- The paid tier is designed in but switched off (`License.ENABLED = false`), so everything is free here.
- Not affiliated with OpenAI.

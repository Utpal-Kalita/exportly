# Chrome Web Store listing

Written from Muse's draft, with two claims held back until they are verified (marked below).

## Name
Exportly — Export ChatGPT chats to PDF, Word & Markdown

## Short description (132 characters max)
Turn a ChatGPT answer into a clean PDF, Word or Markdown file. Headings, tables, code and maths stay intact.

## Long description
Exportly saves a ChatGPT answer as a document you can keep, share or edit.

- Download as PDF, Word (.docx) or Markdown
- Headings, tables, lists, code blocks and maths formatting come through clean
- Maths is typeset: a stacked fraction stays a fraction in Word, and the PDF prints it properly
- No chat UI, no sidebar, no buttons, no "Copy" labels in the file
- Nothing is stored after the download: the file is built in your browser and saved to your Downloads folder
- No account, no analytics, no remote code

How it works: open a ChatGPT conversation. Each answer gets a small Download button in its own action row, next to Copy, visible without hovering. One click saves your default format; the small arrow beside it lets you pick Markdown, PDF, Word, or all three, or copy the answer as Markdown. Right-click the toolbar icon for options: default format, file name, PDF page size and margins.

On the website, https://exportly.pages.dev, you can paste a ChatGPT share link and get the same three formats without installing anything.

## What it does not do
It does not send your conversation anywhere. There is no server, no login and no telemetry. The only network request it can make is fetching an image that the answer already shows, so that image can be placed in the PDF.

## Permission justifications
- `storage`: saves your format, file name and PDF preferences on your device.
- Host access to `chatgpt.com` and `chat.openai.com`: reads the answer you asked to download. No other site is touched.

## Single purpose statement
Download a ChatGPT answer as a clean document (Markdown, PDF or Word) from a button on the answer itself.

## Screenshot captions (five)
1. A Download button on every answer, next to Copy
2. One click saves PDF, Word or Markdown
3. Headings, tables and code come through clean
4. Maths arrives typeset, not as LaTeX
5. Nothing is stored after the download

## Claims held back until verified
- "The Download button appears in ChatGPT's own action row on a signed-in conversation." Verified only on a replica of that page, not on a live signed-in conversation. Enable this sentence once someone sees it live.
- Word export in the store copy: shipped and tested (Office Math in the .docx), so it is claimed above.
- `chatgpt.com/s/t_...` share links: supported on the website and verified live there. The extension does not read links at all, so this claim belongs to the site only.
- Paid unlock: not claimed. The gate is in the code but switched off, and nothing is charged.

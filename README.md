# ChatGPT File Prepper

A standalone, browser-based, local-first file preparation workspace for ChatGPT, Claude, Gemini, Copilot and other AI chat tools. It does not call an AI model or AI API; selected provider and model settings only guide deterministic local packaging. It is also linked from [Ultimate File Suite](https://github.com/pages01/ultimatefilesuite).

## Live website

Once GitHub Pages finishes its first deployment:

**https://pages01.github.io/ChatgptFileprep/**

## What it does

- Import multiple files or whole folders using the browser file picker or drag-and-drop.
- Select exactly which files should be prepared.
- Build labeled image contact sheets with configurable columns, image detail, output format and file-size targets. Large sheets are split automatically.
- Combine text and source code into readable, source-labeled text bundles.
- Extract searchable text from PDFs, DOCX Word documents and XLSX/XLS/ODS spreadsheets.
- Create optional video storyboards with representative frames and timestamps.
- Keep original files beside generated versions, or omit originals for processed categories.
- Generate a source manifest, group outputs into upload batches, download individual files, or package batches/all outputs into ZIP archives.
- Use a dark or light theme and responsive mobile layout.

## Privacy

Files are read and processed in the browser session. This project has no upload endpoint and does not call an AI model or AI API. The selected provider and model are used only to choose local packaging recommendations. It does not send source files to ChatGPT, OpenAI or a file-processing server. The optional PDF, Word, spreadsheet and ZIP libraries are downloaded from public CDNs when those features are used; file contents are not sent to those CDNs. The source-file library is session-only. Download prepared outputs before closing or refreshing the page.

## GitHub Pages

The repository includes a GitHub Actions workflow in `.github/workflows/pages.yml`. It builds and deploys the static site automatically when changes are pushed to `main`.

If GitHub Pages is not enabled for the repository yet, open **Settings → Pages** and choose **GitHub Actions** as the build and deployment source. Then re-run the workflow from the Actions tab if needed.

## Compatibility notes

- Image decoding and video thumbnails depend on browser codecs and supported image formats.
- PDF extraction works for text-based PDFs; scanned PDFs need OCR and are not OCR-processed by this app.
- DOCX and spreadsheet extraction use optional client-side libraries loaded only when requested.
- Legacy binary DOC and PowerPoint formats are preserved as originals but are not parsed into text.
- The batch profile is an organizer, not a live validation of account-specific ChatGPT upload limits. Verify limits in the ChatGPT interface before uploading.
- Very large files can use substantial browser memory. Text files over 60 MB are not merged into bundles.

## Development

This is a static site. No build step or package manager is required. Open `index.html` in a static web server or deploy the repository with GitHub Pages.


## Smart AI bundling update

The browser app now has destination presets for ChatGPT, Claude, Google Gemini, Microsoft Copilot, Perplexity, and custom models. Plans and model selections adjust conservative text-packing targets and recommended batch groupings. Gemini ZIP exports omit audio/video because Gemini documents that these file types cannot be included in ZIP uploads. Claude chat and project limits are shown separately in the guidance. The profile is a local organizer, not a live account connection or upload-limit check.

The app produces a handoff manifest and a copyable prompt, splits extracted text using a conservative token estimate, creates count- and size-aware ZIP batches, and avoids duplicating already bundled text/code files unless the user opts in. Files remain local to the browser.

Custom model names can be entered for platforms that expose a model other than the preset list. The selected model label is recorded in the manifest and handoff prompt; the token budget remains a user-editable estimate.


## AI-free by design

All core operations are deterministic browser-side processing. No model is downloaded or invoked, and no API key or account connection is required. Provider and model selections are packaging presets only. Token counts use a rough byte-to-token estimate and leave a safety margin; they cannot measure a provider's actual context usage or predict changes to account limits. Optional WebP optimization creates alternate files and never alters source files. Some expensive processing still runs on the browser's main thread; very large images and videos may use substantial device memory.


## Simple platform-first workflow

Choose the AI platform (ChatGPT, Claude, Google Gemini, Microsoft Copilot, Perplexity, or Other) and its plan. The app uses automatic/current-model assumptions; selecting an exact model is not required for file preparation. Plan and platform presets adjust text packaging, size warnings, and output grouping. ZIP batches now fill toward the selected platform's configured per-file upload ceiling (with a 1 MB safety margin), instead of stopping after a small default file count. ChatGPT defaults to 500 MB under its documented 512 MB file ceiling; Claude to 490 MB under its 500 MB chat attachment ceiling; Gemini to 95 MB under its 100 MB ZIP ceiling. Other providers stay at cautious presets where a single universal file cap is not documented.

## Single-bundle output and deduplication

The normal result is one ZIP containing the prepared content. The app checks the actual compressed ZIP size and only creates multiple ZIP parts when the selected platform's archive size or entry-count limits require it. Gemini archives observe the documented 100 MB and 10-entry limits and omit audio/video because Gemini ZIPs do not accept them. A single START-HERE.txt file combines the manifest and handoff prompt.

Images are combined into contact sheets; a sheet is split only when browser canvas or per-image size constraints require it. Text, code, and extracted document text are consolidated into shared context bundle(s). Successfully represented originals are excluded by default, preventing duplicate source and processed copies; Advanced > Keep original files can be enabled when the original formats are needed.

# PESU Slides Merger v0.4.0

A Chromium extension that adds class-selection checkboxes directly to PESU Academy's Course Units table and merges the selected classes' slide PDFs into one local PDF.

## Features
- Checkbox beside each class row that has slides; rows without slides are disabled.
- Header checkbox selects/deselects all classes with slides.
- Floating, collapsible Slide Merger panel.
- Editable output filename.
- Optional title page before each class.
- Dedicated merge tab with per-class status and progress.
- PDF processing happens locally in the browser. No PESU credentials are requested or stored by this extension.

## Install
1. Run `npm install` in this project folder.
2. Run `npm run build`.
3. Open `brave://extensions` (or `chrome://extensions`).
4. Enable Developer mode and choose **Load unpacked**.
5. Select the generated `dist` folder.
6. Refresh your already-open PESU Academy tab.
7. Open a course and a Unit tab. Checkboxes and the floating panel should appear in the Course Units table.

## Use
1. Tick the classes you want, or use the checkbox in the table header.
2. Edit the output filename if desired.
3. Choose whether to add a title page before each class.
4. Click **Merge & download PDF**.
5. A new extension tab fetches the files and merges PDFs in the same order as the course table.

## Notes and limitations
- This version uses the PESU Academy class-row inline handler and reference-material request format observed in the public reference implementation. PESU may change these internal page details; if it does, selectors or request parameters may need updating.
- The current extractor recognizes PDF/reference-material IDs. Non-PDF resources are not merged; the merge tab reports/skips them.
- Some course rows may contain no slide content even when a count is displayed; review the merge status.
- Use only with your own PESU account and materials you are authorized to access. Do not redistribute course materials.
- Temporary signed URLs and document identifiers are handled in memory for the active merge. Do not share DevTools request URLs or commit session data.

## Permissions
- `storage`: remembers the title-page preference and passes the merge job to the merge tab.
- PESU Academy host access: reads the selected course's slide references using the student's active session.
- `files.pesuacademy.com`: permits retrieval of PESU-hosted slide files.

## Development
`npm run build` bundles the service worker and merge script with esbuild, then copies extension static assets to `dist/`.

## Attribution
The page-integration approach is informed by the public MIT-licensed `Tejas-022/pesu-slide-merger` project. This project is an independent adaptation and is not affiliated with PES University.

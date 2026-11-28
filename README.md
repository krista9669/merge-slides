# PESU Slides Merger v0.4.0

A Chromium extension that adds class-selection checkboxes directly to PESU Academy's Course Units table and merges the selected classes' slide PDFs into one local PDF.

## Features
- Checkbox beside each class row that has slides; rows without slides are disabled.
- Header checkbox selects/deselects all classes with slides.
- Floating, collapsible panel with live selected class and slide counts.
- Editable output filename.
- Optional title page before each class.
- Dedicated merge tab with extraction/download/merge progress and class/slide-specific errors.
- PDF processing happens locally in the browser. No PESU credentials are requested or stored by this extension.

## Install
1. Run `npm install` in this project folder.
2. Run `npm run build`.
3. Open `brave://extensions` (or `chrome://extensions`).
4. Enable Developer mode and choose **Load unpacked**.
5. Select the generated `dist` folder.
6. Refresh your already-open PESU Academy tab.
7. Refresh the PESU Academy tab, open a course and a Unit tab. Checkboxes and the floating panel should appear in the Course Units table.

## Use
1. Tick the classes you want, or use the checkbox in the table header.
2. Edit the output filename if desired.
3. Choose whether to add a title page before each class.
4. Click **Merge & download PDF**.
5. A new extension tab fetches the dynamically discovered PDF references and merges files in course-table order. Progress and completion status are also reflected in the page panel.

## Notes and limitations
- Extraction reads the class-row handler and requests that class's slide listing through the active PESU page session. It discovers reference-material/PDF URLs from the returned page; no URL, UUID, signature, cookie, or session token is hardcoded.
- PESU may change its internal table markup or request format. This environment has not been tested against a live authenticated PESU course, so confirm that the listing request returns all slide documents and in the expected order before relying on the output.
- Classes without an explicit positive slide count are not selectable when the table reports zero or no slides. Review each class's reported result and every failed slide.
- A temporary document URL may expire; reopen the material in PESU and retry. The extension does not bypass login or access restrictions.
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

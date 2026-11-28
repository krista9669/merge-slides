# PESU Slides Merger v0.3.0

## What's new
- **Scan this unit** attempts to walk the active Course Units table, open each class's Slides control, and click visible eye/view controls so the extension can capture the PDF requests.
- Results can be collapsed/expanded.
- Clear results removes only the extension's discovered list; it does not delete downloaded files.
- Selection can be cleared separately.
- Existing manual refresh, download, and PDF merge remain.

## Install/update
1. Back up your current project.
2. Replace the project files with this version.
3. Run `npm install` then `npm run build`.
4. Open `brave://extensions` (or `chrome://extensions`), click Reload on the extension.
5. Open PESU Academy > a course > Course Units > select the unit tab.
6. Click **Scan this unit** and keep the PESU tab open until it finishes.
7. Click Refresh if PDF requests finish after the scan status appears.

## Important limitations
PESU's exact DOM varies by page and may change. The unit scanner uses generic table/header and visible eye/view-control heuristics; it is a first implementation and may need selector tuning against the live page. Review the scan results before merging. It only captures PDFs served from `files.pesuacademy.com/elearning/`. It does not bypass login, access controls, or course permissions.

Signed PDF URLs are temporary bearer links. They are stored locally in the extension's browser storage so downloads/merging can use them; do not export, publish, or commit them. Clearing results removes those stored links from the extension's discovered list.

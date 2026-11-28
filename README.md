# PESU Slides Merger — Chrome Extension (v0.1.0)

A local-first Manifest V3 Chrome extension for discovering PDF links on PESU Academy pages, downloading selected files, and merging selected PDFs in the chosen order.

## Current capabilities
- Uses the student's existing signed-in PESU Academy browser session; it does not ask for or store PESU passwords.
- Scans PDF links on visited Academy pages and watches for dynamically added links.
- Groups discovered files by a best-effort subject label derived from the current page.
- Stores discovered link metadata locally in `chrome.storage.local`.
- Downloads selected links using Chrome's download manager.
- Merges selected PDFs in the background using `pdf-lib` (in the order they appear in the discovered list).

## Important limitations
- This is an initial connector, not a verified PESU-specific parser. PESU's actual course/material pages may expose files through buttons, JavaScript handlers, embedded viewers, or API responses rather than ordinary PDF anchors. Those require inspecting the real portal DOM/network behavior and adapting the content script.
- Automatic discovery runs on pages the student visits. It does not crawl every course in the account or bypass access controls.
- The current subject label is heuristic. A later adapter should read the actual course/unit breadcrumbs from PESU's page structure.
- PDF merging works only when the fetched resource is a readable PDF and the portal permits the browser extension origin to fetch it with the existing session. Some authenticated endpoints may need a different user-authorised download flow.
- Files are not uploaded to a server. Each student's discovery list stays in their own browser profile.

## Build
Requires Node.js 18+ and npm.

```bash
npm install
npm run build
```

The unpacked extension is generated in `dist/`.

## Load in Chrome
1. Sign in to PESU Academy in Chrome.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select this project's `dist/` folder.
5. Open a PESU Academy course/materials page.
6. Click the extension and choose **Scan page**.
7. Select discovered PDFs, then download or merge them.

## Privacy and permissions
- No credentials are collected or transmitted.
- Slide URLs and titles are stored locally in Chrome storage.
- `downloads` is used only after the student clicks Download or Merge.
- Host access is restricted to PESU Academy.
- Do not redistribute course materials without checking PESU's and the instructors' sharing/copyright rules.

## Next engineering step
Inspect the authenticated course page's DOM and permitted network requests using a test student account, then implement a dedicated PESU page adapter for accurate subject/unit names and any non-anchor document controls. Never commit credentials, cookies, or session tokens.

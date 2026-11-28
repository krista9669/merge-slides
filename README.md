# PESU Slides Merger — Chrome Extension v0.2.0

Local-first Manifest V3 extension for capturing PDFs requested by the PESU Academy embedded materials viewer, then downloading or merging them locally.

## What changed in 0.2.0

- Watches requests to `https://files.pesuacademy.com/elearning/*` with the Chrome `webRequest` API.
- Captures only PDF URLs, never cookies, authorization headers, or request bodies.
- Associates captured PDFs with the latest page context reported by the PESU content script.
- Stores metadata and signed URLs in `chrome.storage.local` in the student's browser profile only.
- Adds the `files.pesuacademy.com` host permission required to download/merge the captured PDF.
- Retains direct PDF-anchor scanning as a fallback.

## Build

Requires Node.js 18+ and npm.

```powershell
npm install
npm run build
```

Load the generated `dist` folder from `chrome://extensions` (Developer mode → Load unpacked).

## Test

1. Sign in to PESU Academy.
2. Open a course and a class's Slides tab.
3. Open/click the slide so the embedded PDF viewer requests the document.
4. Open the extension and click **Refresh**. The detected PDF should appear.
5. Select it and test **Download selected**. Test merge with two or more PDFs.

If no PDF appears, keep the Network panel open and confirm the request host/path is still `files.pesuacademy.com/elearning/...pdf`. Some browser versions may attribute the PDF viewer request to an internal viewer tab in a way that prevents the extension from receiving a usable `tabId`; if so, the next fallback is a small user-triggered capture flow in the page itself.

## Privacy and safety

- No PESU credentials are collected or transmitted.
- Signed PDF URLs are temporary bearer links. They are stored only in local Chrome storage and must not be pasted into chats, committed to Git, or shared.
- The extension does not crawl courses the student has not opened or bypass PESU access controls.
- Use downloaded course materials only in accordance with PESU and instructor rules.

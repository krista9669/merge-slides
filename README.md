# Slides Merger

A Chrome extension for selecting slide documents from a supported course page and combining them into a single PDF.

## Features

- Select individual classes or use the table's select-all checkbox.
- See selected class and slide totals in a floating panel.
- Keep the panel hidden until at least one class is selected.
- Choose an output filename.
- Track extraction, download, and merge progress.
- Review class- and slide-specific errors.
- Process PDF files locally in the browser; sign-in details are not requested or stored.

## Install

1. In the project folder, run `npm install`.
2. Run `npm run build`.
3. Open `chrome://extensions` or `brave://extensions`.
4. Enable **Developer mode** and select **Load unpacked**.
5. Choose the generated `dist` folder.
6. Open or refresh a supported page. Select a class with slides to show the merger panel.

## Use

1. Select one or more classes in the page table.
2. Set the output filename.
3. Select **Merge & Download PDF**.
4. Follow progress in the page panel or the merge tab. The output contains the selected PDFs in page-table order, without added title pages.

## Privacy and access

- The extension uses your existing signed-in browser session to locate and download documents you can access.
- It does not bypass sign-in or access restrictions.
- Document links and PDF data are handled locally in the browser. Do not share temporary document links or session details.
- If a temporary document link expires, reopen the document in the supported site and retry.

## Notes

- Extraction depends on the supported page's table markup and document-listing behavior; changes to the site may require updates.
- The extraction flow has not been validated against a live authenticated session. Confirm that all documents are found and ordered correctly before relying on a merged file.
- Rows with zero or unavailable slide counts cannot be selected. Check the merge tab for any reported failures.

## Development

Run `npm run build` to bundle the service worker and merge script, then copy the extension's static files into `dist/`.
# PESU Merge Slides

A browser extension that helps PES University students select lecture
classes and merge their available slide PDFs into a single document.

## Features

-   Select individual classes or select all eligible classes.
-   Discover available lecture slides for the selected classes.
-   View the selected class and slide counts.
-   Merge selected PDFs into one document.
-   Choose a custom filename for the merged PDF.
-   Track extraction and merging progress.
-   Process PDFs locally in the browser.

## Installation

1.  Download or clone this repository.

2.  Open a terminal in the project directory.

3.  Install the dependencies:

    ``` bash
    npm install
    ```

4.  Build the extension:

    ``` bash
    npm run build
    ```

5.  Open Chrome or Brave and navigate to the extensions page:

    -   Chrome: `chrome://extensions`
    -   Brave: `brave://extensions`

6.  Enable **Developer mode**.

7.  Select **Load unpacked** and choose the generated `dist` folder.

## Usage

1.  Sign in to PESU Academy in your browser.
2.  Open the page containing the classes whose slides you want to
    download.
3.  Use the extension's class-selection controls to select the required
    classes.
4.  Review the available slides and selected counts in the merger panel.
5.  Start the merge and wait for the process to finish.
6.  Save the generated PDF.

The exact classes and slides available depend on your PESU Academy
access and the content published for your courses.

## Privacy and Security

-   The extension uses your existing signed-in PESU Academy browser
    session to access course content.
-   It does not ask you to enter or store your PESU Academy password.
-   PDF extraction and merging are performed in your browser.
-   Do not share session information, authentication tokens, or
    temporary signed PDF URLs.

## Compatibility and Testing

The extension's extraction and merging workflow has been tested by the
maintainer using their own authenticated PESU Academy account.
Availability and behaviour may vary across courses, accounts, and
changes to the PESU Academy website. Further testing across different
accounts and courses is welcome.

## Disclaimer

This is an independent student project and is not an official PES
University application. Use it responsibly and only to access course
materials you are authorized to view.

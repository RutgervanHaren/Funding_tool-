# Funding Tool Chrome Extension

A small Manifest V3 Chrome extension starter.

## Run locally

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this project folder.
4. Click the Funding Tool icon in the toolbar to open the persistent sidebar.

The sidebar reads visible form questions from the top-level page in each tab, including controls in open shadow DOM. It supports native inputs, textareas, select menus, radio groups, checkbox groups, ARIA radio groups, checkboxes, switches, comboboxes, listboxes, textboxes, sliders, spinbuttons, and file-upload fields. It detects both native file inputs (including hidden inputs backing a visible control) and common custom drag-and-drop upload zones. For upload fields it reports accepted file types, whether multiple files are permitted, and capture requirements. It reports built-in input constraints such as required status, character limits, min/max values, steps, validation patterns, ARIA value bounds, and common upload limits. It also captures the nearest section heading and section description, alongside labels from HTML labels, legends, headings, and ARIA names.

Closed shadow DOM is protected by the browser and cannot be inspected. Embedded frames are deliberately excluded, so only the page itself is read.

The sidebar remains open until you close it. Chrome blocks extensions from inspecting protected pages such as `chrome://` pages and the Chrome Web Store.

## Questionnaire sessions

Click **Start new questionnaire** to clear the previous collection and read the page you are currently viewing. While collection is active, only the currently active tab is read; switching tabs reads the newly active page, while background tabs are ignored. The reader also rescans the active page after dynamic content changes. Duplicate questions are stored only once. You can delete individual questions or the complete collection at any time, and download Markdown, a standard `.docx` Word document with one-inch margins, or copy the hierarchical plain-text questionnaire whenever questions are available.

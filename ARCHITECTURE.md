# Architecture

## Overview

`GlyphPDF` is a frontend-only React application built with Vite. It loads PDF files in the browser, renders pages with `pdf.js`, overlays editable text blocks in React, and exports modifications with `pdf-lib`.

## Runtime Flow

1. `src/App.jsx` receives a PDF file from `Dropzone`.
2. `src/utils/pdfParser.js` loads the PDF with `pdf.js`, extracts page text items and raster image bounds, derives font metadata, preserves text rotation, and inspects drawing operators to recover text colors.
3. Each parsed page becomes a `pageData` object with canvas dimensions and a list of editable text/image blocks.
4. `src/components/PDFEditor.jsx` keeps the parsed document state, selected page, selected block, and export state.
5. `src/components/PDFPage.jsx` renders the active page canvas, places `TextBlock` overlays above it, and draws white cover layers for dirty or currently edited text.
6. `src/components/TextBlock.jsx` handles drag interactions and inline text editing.
7. `src/utils/pdfExporter.js` reopens the original bytes with `pdf-lib`, covers the original text positions, and redraws only dirty blocks before saving. It embeds a bundled Unicode fallback font when the closest PDF standard font cannot encode edited text.
8. `src/i18n.js` selects localized interface copy from the browser language and falls back to English.

## Main Modules

### `src/App.jsx`

- Owns application-level loading, error, and active-document state.
- Resolves localized copy and updates the document language/title.
- Switches between the upload screen and the editor screen.

### `src/i18n.js`

- Detects the browser language from `navigator.languages`.
- Provides localized UI messages for the app shell, upload flow, editor toolbar, and export errors.
- Falls back to English when a language is not supported.

### `src/components/BrandIcon.jsx`

- Provides the reusable GlyphPDF document-and-pencil mark for the app shell and upload surface.

### `src/components/Dropzone.jsx`

- Accepts PDF input through drag-and-drop or file selection.
- Falls back to filename validation when the browser does not provide a PDF MIME type.
- Converts the chosen file into an `ArrayBuffer` for parsing.

### `src/components/PDFEditor.jsx`

- Stores mutable page and block state derived from the parser output.
- Tracks the current page and the selected block.
- Converts drag deltas from screen coordinates back into PDF coordinates.
- Calls `exportPDF()` with the original bytes and current edited state.

### `src/components/PDFPage.jsx`

- Calls `renderPage()` when the current page changes and cancels stale render tasks during page switches.
- Adds white cover overlays for dirty blocks and the currently edited block so stale canvas text is hidden.
- Mounts one `TextBlock` per parsed text item.

### `src/components/TextBlock.jsx`

- Provides drag behavior with window-level mouse listeners.
- Opens inline edit mode on double-click.
- Applies the parsed screen rotation so overlays match rotated source text.
- Shows live text only for dirty blocks while untouched blocks remain visually backed by the original canvas text.

### `src/components/ImageBlock.jsx`

- Provides drag behavior for parsed raster image regions.
- Shows the image overlay while selected or after it has been moved.

### `src/utils/pdfParser.js`

- Bundles the `pdf.js` worker through Vite so parsing does not depend on a third-party CDN at runtime.
- Exports `SCALE = 1.5`, used consistently for rendering and overlay placement.
- Uses `getTextContent({ disableCombineTextItems: true })` so each text item is individually editable.
- Uses `getOperatorList()` to match text draw operations with inferred fill colors.
- Produces a normalized block model for the editor, including text rotation metadata.
- Detects raster image paint operations and captures rendered image-region snapshots for drag/export.

### `src/utils/pdfExporter.js`

- Loads the original document bytes with `PDFDocument.load()`.
- Pre-embeds the standard Helvetica, Times, and Courier font variants.
- Maps parsed font hints to the closest PDF standard font.
- Falls back to `public/fonts/NotoSans-Regular.ttf` for edited text that standard PDF fonts cannot encode.
- Embeds moved raster image snapshots as PNGs.
- Draws a white rectangle over the original text bounds, then redraws edited text at the current PDF coordinates using the preserved RGB color and rotation when available.

## Data Model

Each parsed text block contains:

```js
{
  id,
  pageIndex,
  x,
  y,
  origX,
  origY,
  width,
  height,
  pdfX,
  pdfY,
  pdfFontSize,
  pdfRotation,
  screenRotation,
  origPdfX,
  origPdfY,
  origWidth,
  text,
  fontInfo,
  pdfColor,
  isDirty,
}
```

Key points:

- `x` and `y` are mutable screen coordinates.
- `pdfX` and `pdfY` are mutable PDF coordinates used for export.
- `pdfRotation` and `screenRotation` preserve text orientation between PDF space and screen space.
- `orig*` fields preserve the original location for canvas coverage and export cleanup.
- `isDirty` decides whether a block must be redrawn during export.

## Coordinate Systems

- PDF coordinates use a bottom-left origin.
- Screen coordinates use a top-left origin.
- Conversion from PDF to screen:

```js
screenX = pdfX * SCALE
screenY = viewportHeight - pdfY * SCALE
```

- Conversion applied while dragging:

```js
newPdfX = oldPdfX + dx / SCALE
newPdfY = oldPdfY - dy / SCALE
```

- Rotation is derived from the text transform matrix and mirrored for screen-space rendering.

## Constraints and Tradeoffs

- The editor does not embed original source fonts during export, so visual fidelity depends on the closest standard-font match or the bundled Noto Sans fallback.
- Parsing relies on text extraction and drawing-operator order from `pdf.js`; unusual documents can still produce imperfect matches.
- The original text is covered with a white rectangle before redraw, which is most accurate for PDFs with white text backgrounds.
- Moved image export uses rendered PNG snapshots, so vector artwork and layered image compositions are not preserved as original PDF objects.
- The entire workflow is in-browser, so there is no server-side persistence or collaboration layer.

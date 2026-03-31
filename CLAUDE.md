# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# node is managed via nvm — always prefix or set PATH first
export PATH="$HOME/.nvm/versions/node/v25.8.2/bin:$PATH"

npm run dev      # start dev server (localhost:5173)
npm run build    # production build → dist/
npm run preview  # serve the production build
```

## Architecture

Pure frontend PDF editor — no backend, no server-side processing.

**Data flow:**
1. User drops a PDF → `parsePDF()` (pdf.js) extracts text blocks with PDF-space coordinates and renders each page to a `<canvas>`
2. Each text block becomes an absolutely-positioned React overlay div on top of the canvas
3. User drags/edits blocks in the overlay (canvas is a static background)
4. On export, `exportPDF()` (pdf-lib) covers original text with white rectangles and redraws modified text at new positions using Helvetica

**Coordinate systems — critical to understand:**
- PDF space: origin bottom-left, y-up, units = points
- Screen/canvas space: origin top-left, y-down, units = CSS pixels at `SCALE = 1.5`
- Conversion: `screenX = pdfX * SCALE`, `screenY = viewportHeight - pdfY * SCALE`
- On drag: `newPdfX = pdfX + dx/SCALE`, `newPdfY = pdfY - dy/SCALE`

**Key files:**
- `src/utils/pdfParser.js` — pdf.js setup (CDN worker), `parsePDF()`, `renderPage()`, exports `SCALE`
- `src/utils/pdfExporter.js` — pdf-lib export: covers original → redraws modified blocks
- `src/components/PDFEditor.jsx` — editor state, page navigation, drag/edit handlers, download
- `src/components/PDFPage.jsx` — canvas + text block overlay for one page
- `src/components/TextBlock.jsx` — single block: drag (mousedown), edit (dblclick → input)

**Block state shape:**
```js
{
  id, pageIndex,
  x, y,          // screen top-left (mutable)
  width, height, // screen px
  pdfX, pdfY,    // current PDF baseline (mutable, updated on drag)
  pdfFontSize,   // PDF units
  origPdfX, origPdfY, origWidth, // immutable original coords for white-rect cover on export
  text,          // current text (mutable)
  isDirty,       // true if moved or edited → triggers export redraw
}
```

**Limitations:**
- Export replaces fonts with Helvetica (embedded fonts can't be reused)
- Encrypted/password-protected PDFs will fail to load
- Text color is always set to black on export

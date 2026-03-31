import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export const SCALE = 1.5;

// ─── Font helpers ────────────────────────────────────────────────────────────

/**
 * Derive bold / italic / family from:
 *   1. The CSS fontFamily that pdf.js already resolved for this font
 *      (textContent.styles[fontName].fontFamily)
 *   2. The raw PostScript font name as fallback
 *
 * Returns { bold, italic, family: 'sans'|'serif'|'mono', cssFamily }
 */
export function parseFontInfo(rawFontName = '', pdfJsStyle = null) {
  // Strip the 6-char subset prefix ("ABCDEF+")
  const psName = rawFontName.replace(/^[A-Z]{6}\+/, '');
  const check = (psName + ' ' + (pdfJsStyle?.fontFamily ?? '')).toLowerCase();

  const bold   = /bold|heavy|black|demi/i.test(check);
  const italic = /italic|oblique|slanted|inclined/i.test(check);

  let family    = 'sans';
  let cssFamily = pdfJsStyle?.fontFamily ?? 'Arial, Helvetica, sans-serif';

  if (/courier|mono|typewriter|consolas|inconsolata|code|fixed/i.test(check)) {
    family    = 'mono';
    cssFamily = pdfJsStyle?.fontFamily ?? '"Courier New", Courier, monospace';
  } else if (/times|roman|garamond|palatino|georgia|caslon|bodoni|charter|minion|cambria|serif/i.test(check)) {
    family    = 'serif';
    cssFamily = pdfJsStyle?.fontFamily ?? 'Georgia, "Times New Roman", serif';
  }

  return { bold, italic, family, cssFamily, rawName: psName };
}

// ─── Color extraction via operator list ──────────────────────────────────────

/**
 * Walks the page operator list and returns an ordered array of [r,g,b] colors,
 * one entry per text-painting operator (showText / showSpacedText / etc.).
 * Properly handles graphics-state save/restore stacks.
 *
 * Values are in the 0-1 range.
 */
async function extractTextColors(page) {
  const { OPS } = pdfjsLib;
  const opList = await page.getOperatorList();

  const colors  = [];
  const stack   = [];
  let fillColor = [0, 0, 0]; // default black

  const TEXT_OPS = new Set([
    OPS.showText,
    OPS.showSpacedText,
    OPS.nextLineShowText,
    OPS.nextLineSetSpacingShowText,
  ]);

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn   = opList.fnArray[i];
    const args = opList.argsArray[i];

    switch (fn) {
      case OPS.save:
        stack.push([...fillColor]);
        break;

      case OPS.restore:
        fillColor = stack.pop() ?? [0, 0, 0];
        break;

      case OPS.setFillRGBColor:
        // rg: r g b
        fillColor = [args[0], args[1], args[2]];
        break;

      case OPS.setFillGray:
        // g: gray
        fillColor = [args[0], args[0], args[0]];
        break;

      case OPS.setFillColor:
      case OPS.setFillColorN: {
        // sc / scn: 1 (gray), 3 (RGB) or 4 (CMYK) components
        const a = args;
        if (a.length === 1) {
          fillColor = [a[0], a[0], a[0]];
        } else if (a.length === 3) {
          fillColor = [a[0], a[1], a[2]];
        } else if (a.length === 4) {
          // CMYK → RGB
          const [c, m, y, k] = a;
          fillColor = [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];
        }
        break;
      }

      default:
        if (TEXT_OPS.has(fn)) colors.push([...fillColor]);
        break;
    }
  }

  return colors;
}

// ─── PDF parsing ─────────────────────────────────────────────────────────────

export async function parsePDF(arrayBuffer) {
  const pdfDocument = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages = [];

  for (let pageNum = 1; pageNum <= pdfDocument.numPages; pageNum++) {
    const page = await pdfDocument.getPage(pageNum);
    const viewport = page.getViewport({ scale: SCALE });

    // Run both in parallel
    const [textContent, colors] = await Promise.all([
      page.getTextContent({ disableCombineTextItems: true }),
      extractTextColors(page).catch(() => []),
    ]);

    let colorIdx = 0;
    const blocks = [];

    textContent.items.forEach((item, idx) => {
      // Every text item (even empty) consumes one slot in the color list
      const pdfColor = colors[colorIdx] ?? [0, 0, 0];
      colorIdx++;

      if (!item.str || !item.str.trim()) return;

      const [a, b, , d, pdfX, pdfY] = item.transform;
      const pdfFontSize = Math.abs(d) || Math.hypot(a, b) || 12;
      const screenFontSize = pdfFontSize * SCALE;

      // PDF user-space → screen (canvas) coordinates
      const screenBaseX = pdfX * SCALE;
      const screenBaseY = viewport.height - pdfY * SCALE;

      // Font info: prefer pdf.js-resolved style, fall back to PS name parsing
      const pdfJsStyle = textContent.styles?.[item.fontName] ?? null;
      const fontInfo   = parseFontInfo(item.fontName, pdfJsStyle);

      // Width: item.width is in PDF user-space units.
      // Use character-count × fontSize estimate when item.width is 0.
      const origWidth = item.width > 0
        ? item.width
        : item.str.length * pdfFontSize * 0.55;

      const x = screenBaseX;
      const y = screenBaseY - screenFontSize;

      blocks.push({
        id: `${pageNum - 1}-${idx}`,
        pageIndex: pageNum - 1,

        // Current screen position (mutated on drag)
        x,
        y,
        // Original screen position (immutable — used to draw cover div in editor)
        origX: x,
        origY: y,

        width:  Math.max(origWidth * SCALE, screenFontSize),
        height: screenFontSize * 1.4,

        // PDF baseline (mutated on drag)
        pdfX,
        pdfY,
        pdfFontSize,

        // Original PDF coords (immutable — used for white-rect in export)
        origPdfX: pdfX,
        origPdfY: pdfY,
        origWidth,

        text: item.str,
        fontInfo,
        pdfColor, // [r, g, b] 0-1

        isDirty: false,
      });
    });

    pages.push({
      pageIndex: pageNum - 1,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      blocks,
    });
  }

  return { pdfDocument, pages };
}

// ─── Page rendering ──────────────────────────────────────────────────────────

export async function renderPage(pdfDocument, pageNum, canvas) {
  const page     = await pdfDocument.getPage(pageNum);
  const viewport = page.getViewport({ scale: SCALE });
  canvas.width   = viewport.width;
  canvas.height  = viewport.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
}
